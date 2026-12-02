import fs from 'node:fs';
import path from 'node:path';

/**
 * Vercel Serverless Function: /api/isa-sign/envelopes
 * Zero-Knowledge Encrypted Envelope Relay (AES-256-GCM ciphertext only; decryption key
 * never leaves the client URL #fragment).
 *
 * Persistence priority:
 * 1. Upstash / Vercel KV REST API (if KV_REST_API_URL & KV_REST_API_TOKEN are set — 100% persistent across all serverless instances)
 * 2. /tmp/.isa-sign-relay + warm-instance memory map (zero-config fallback)
 */

const memStore = new Map<string, string>();
const TMP_DIR = '/tmp/.isa-sign-relay';

async function kvSet(key: string, value: string): Promise<boolean> {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return false;
  try {
    // Store encrypted envelope with 30-day TTL (2592000s)
    const r = await fetch(`${url.replace(/\/$/, '')}/set/${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'text/plain',
      },
      body: value,
    });
    if (r.ok) {
      await fetch(`${url.replace(/\/$/, '')}/expire/${encodeURIComponent(key)}/2592000`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
      return true;
    }
  } catch {
    // fall through to /tmp
  }
  return false;
}

async function kvGet(key: string): Promise<string | null> {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  try {
    const r = await fetch(`${url.replace(/\/$/, '')}/get/${encodeURIComponent(key)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (r.ok) {
      const data = await r.json();
      if (typeof data?.result === 'string') return data.result;
    }
  } catch {
    // fall through
  }
  return null;
}

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  res.setHeader('Content-Type', 'application/json');

  if (req.method === 'POST') {
    try {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
      const id = String(body?.envelopeId || req.query?.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
      const isCompleted = String(req.query?.completed || '') === '1';
      if (!id) {
        res.status(400).json({ error: 'Missing envelopeId' });
        return;
      }
      const key = `isa_env_${id}${isCompleted ? '_done' : ''}`;
      const serialized = JSON.stringify(body);

      const savedToKv = await kvSet(key, serialized);
      memStore.set(key, serialized);
      try {
        if (!fs.existsSync(TMP_DIR)) fs.mkdirSync(TMP_DIR, { recursive: true });
        fs.writeFileSync(path.join(TMP_DIR, `${key}.json`), serialized);
      } catch {
        // ignore /tmp write errors
      }

      res.status(200).json({ ok: true, envelopeId: id, storage: savedToKv ? 'kv' : 'tmp' });
      return;
    } catch (err) {
      res.status(500).json({ error: String(err) });
      return;
    }
  }

  if (req.method === 'GET') {
    const id = String(req.query?.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const isCompleted = String(req.query?.completed || '') === '1';
    if (!id) {
      res.status(400).json({ error: 'Missing id' });
      return;
    }
    const key = `isa_env_${id}${isCompleted ? '_done' : ''}`;

    const fromKv = await kvGet(key);
    if (fromKv) {
      res.status(200).send(fromKv);
      return;
    }
    const fromMem = memStore.get(key);
    if (fromMem) {
      res.status(200).send(fromMem);
      return;
    }
    const tmpPath = path.join(TMP_DIR, `${key}.json`);
    if (fs.existsSync(tmpPath)) {
      res.status(200).send(fs.readFileSync(tmpPath, 'utf8'));
      return;
    }

    res.status(404).json({ error: 'Envelope not found' });
    return;
  }

  res.status(405).json({ error: 'Method not allowed' });
}
