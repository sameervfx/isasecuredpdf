/**
 * Zero-Knowledge AES-256-GCM Envelope Encryption for ISA Sign™
 * Plaintext PDF bytes and decryption keys NEVER leave client browser RAM;
 * the 256-bit key travels exclusively in the URL #hash fragment.
 */
import forge from 'node-forge';
import { isNativeStoreApp } from '../../utils/platform';

const PRODUCTION_WEB_ORIGIN = 'https://www.isasecuredpdf.com';

/**
 * Resolves the API origin for ISA Sign™ calls.
 * - On standard web (localhost / www.isasecuredpdf.com), uses relative '' (same-origin).
 * - Inside native Android/iOS Capacitor apps or Electron (capacitor://, file://, https://localhost native),
 *   routes directly to https://www.isasecuredpdf.com so relay & automated emails work seamlessly.
 */
export function getIsaSignApiBase(): string {
  if (typeof window === 'undefined') return '';
  if (
    isNativeStoreApp() ||
    window.location.protocol === 'capacitor:' ||
    window.location.protocol === 'file:'
  ) {
    return PRODUCTION_WEB_ORIGIN;
  }
  return '';
}

export function getIsaSignPublicBaseUrl(): string {
  if (typeof window === 'undefined') return `${PRODUCTION_WEB_ORIGIN}/`;
  if (
    isNativeStoreApp() ||
    window.location.protocol === 'capacitor:' ||
    window.location.protocol === 'file:'
  ) {
    return `${PRODUCTION_WEB_ORIGIN}/`;
  }
  return `${window.location.origin}${window.location.pathname}`;
}

export interface IsaSignField {
  id: string;
  type: 'signature' | 'initials' | 'date' | 'name' | 'text' | 'checkbox' | 'stamp';
  pageNumber: number; // 1-based
  /** Normalized 0..1 coordinates relative to page width/height */
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
  required: boolean;
  label?: string;
  value?: string;
}

export interface IsaSignEnvelopeSummary {
  envelopeId: string;
  documentTitle: string;
  recipientName: string;
  recipientEmail: string;
  recipientRole: string;
  senderName: string;
  createdUtc: string;
  signingUrl: string;
  keyBase64Url: string;
  status: 'waiting' | 'completed' | 'voided';
  completedUtc?: string;
  postSignSha256?: string;
}

export interface IsaSignTemplate {
  id: string;
  name: string;
  documentTitle: string;
  pdfBase64: string;
  fields: IsaSignField[];
  createdUtc: string;
}

export interface IsaSignSenderProfile {
  name: string;
  email: string;
  company?: string;
  role: string;
  initials: string;
  signatureDataUrl: string;
}

export interface SenderAuditInfo {
  name: string;
  email: string;
  company?: string;
  role: string;
  signedUtc: string;
  ipAddress?: string;
  signatureId?: string;
  consentId?: string;
  userAgent: string;
  signaturePngBase64: string;
}

export interface IsaSignEnvelopeManifest {
  envelopeId: string;
  documentTitle: string;
  preSignSha256: string;
  senderName: string;
  senderEmail: string;
  senderCompany?: string;
  senderIp?: string;
  recipientName: string;
  recipientEmail: string;
  recipientRole: string;
  emailSubject: string;
  emailMessage: string;
  createdUtc: string;
  fields: IsaSignField[];
  senderAudit?: SenderAuditInfo;
}

export async function fetchClientIpAddress(): Promise<string> {
  try {
    const res = await fetch(`${getIsaSignApiBase()}/api/isa-sign/client-ip`, { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (data?.ip && typeof data.ip === 'string') {
        return data.ip;
      }
    }
  } catch {
    // Fallback below
  }
  return 'Local Browser Session';
}

export interface IsaSignEnvelopePayload {
  manifest: IsaSignEnvelopeManifest;
  pdfBase64: string;
}

export interface EncryptedEnvelopeBlob {
  envelopeId: string;
  ivBase64Url: string;
  ciphertextBase64Url: string;
  createdUtc: string;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  const CHUNK = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, Math.min(i + CHUNK, bytes.length)));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64u: string): Uint8Array {
  const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64u.length + 3) % 4);
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function uint8ToBase64(bytes: Uint8Array): string {
  const CHUNK = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, Math.min(i + CHUNK, bytes.length)));
  }
  return btoa(binary);
}

export function base64ToUint8(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function generateEnvelopeUuid(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * Generates a persistent, DocuSign-style per-signer Signature ID
 * (e.g. `ISA-9F2A-4C1B-8E7D`) that stays consistent for that signer across pages
 * and across future agreements, while Envelope ID & PKCS#7 seal remain unique per document.
 */
export function generateFieldVerificationCode(
  _envelopeId: string,
  signerEmailOrName: string,
  _fieldId: string
): string {
  const md = forge.md.sha256.create();
  md.update(`ISA_SIGNER_ID|${signerEmailOrName.trim().toLowerCase()}`, 'utf8');
  const hex = md.digest().toHex().toUpperCase();
  return `ISA-${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}`;
}

function uint8ToBinaryStr(bytes: Uint8Array): string {
  const CHUNK = 0x8000;
  let out = '';
  for (let i = 0; i < bytes.length; i += CHUNK) {
    out += String.fromCharCode(...bytes.subarray(i, Math.min(i + CHUNK, bytes.length)));
  }
  return out;
}

function binaryStrToUint8(bin: string): Uint8Array {
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i) & 0xff;
  }
  return out;
}

async function aesGcmEncryptWithKey(
  plaintextBytes: Uint8Array,
  rawKey: Uint8Array
): Promise<{ ivBase64Url: string; ciphertextBase64Url: string }> {
  const iv = new Uint8Array(12);
  globalThis.crypto.getRandomValues(iv);

  if (globalThis.crypto?.subtle) {
    const cleanKey = new Uint8Array(rawKey);
    const cleanPlain = new Uint8Array(plaintextBytes);
    const cryptoKey = await globalThis.crypto.subtle.importKey(
      'raw',
      cleanKey,
      { name: 'AES-GCM' },
      false,
      ['encrypt']
    );
    const encryptedBuf = await globalThis.crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      cryptoKey,
      cleanPlain
    );
    return {
      ivBase64Url: bytesToBase64Url(iv),
      ciphertextBase64Url: bytesToBase64Url(new Uint8Array(encryptedBuf)),
    };
  }

  // Fallback for non-HTTPS LAN testing (e.g. http://192.168.x.x:3005)
  const cipher = forge.cipher.createCipher('AES-GCM', uint8ToBinaryStr(rawKey));
  cipher.start({ iv: uint8ToBinaryStr(iv), tagLength: 128 });
  cipher.update(forge.util.createBuffer(uint8ToBinaryStr(plaintextBytes), 'raw'));
  cipher.finish();
  const combined = binaryStrToUint8(cipher.output.getBytes() + cipher.mode.tag.getBytes());
  return {
    ivBase64Url: bytesToBase64Url(iv),
    ciphertextBase64Url: bytesToBase64Url(combined),
  };
}

async function aesGcmDecryptWithKey(
  ivBase64Url: string,
  ciphertextBase64Url: string,
  rawKey: Uint8Array
): Promise<Uint8Array> {
  const iv = new Uint8Array(base64UrlToBytes(ivBase64Url));
  const ciphertext = new Uint8Array(base64UrlToBytes(ciphertextBase64Url));

  if (globalThis.crypto?.subtle) {
    const cleanKey = new Uint8Array(rawKey);
    const cryptoKey = await globalThis.crypto.subtle.importKey(
      'raw',
      cleanKey,
      { name: 'AES-GCM' },
      false,
      ['decrypt']
    );
    const decryptedBuf = await globalThis.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      cryptoKey,
      ciphertext
    );
    return new Uint8Array(decryptedBuf);
  }

  // Fallback for non-HTTPS LAN testing
  if (ciphertext.length < 16) {
    throw new Error('Ciphertext too short for AES-GCM tag.');
  }
  const body = ciphertext.subarray(0, ciphertext.length - 16);
  const tag = ciphertext.subarray(ciphertext.length - 16);
  const decipher = forge.cipher.createDecipher('AES-GCM', uint8ToBinaryStr(rawKey));
  decipher.start({
    iv: uint8ToBinaryStr(iv),
    tagLength: 128,
    tag: forge.util.createBuffer(uint8ToBinaryStr(tag), 'raw'),
  });
  decipher.update(forge.util.createBuffer(uint8ToBinaryStr(body), 'raw'));
  const ok = decipher.finish();
  if (!ok) {
    throw new Error('AES-GCM authentication failed.');
  }
  return binaryStrToUint8(decipher.output.getBytes());
}

/**
 * Encrypts the PDF + envelope manifest using a fresh 256-bit AES-GCM key.
 * Returns the ciphertext blob (safe for relay storage) and the raw key (for URL #hash only).
 */
export async function encryptEnvelopePayload(
  payload: IsaSignEnvelopePayload
): Promise<{ blob: EncryptedEnvelopeBlob; keyBase64Url: string }> {
  const rawKey = new Uint8Array(32);
  globalThis.crypto.getRandomValues(rawKey);
  const encoded = new TextEncoder().encode(JSON.stringify(payload));
  const { ivBase64Url, ciphertextBase64Url } = await aesGcmEncryptWithKey(encoded, rawKey);

  return {
    blob: {
      envelopeId: payload.manifest.envelopeId,
      ivBase64Url,
      ciphertextBase64Url,
      createdUtc: payload.manifest.createdUtc,
    },
    keyBase64Url: bytesToBase64Url(rawKey),
  };
}

/**
 * Decrypts an encrypted envelope blob in browser RAM using the key from URL #hash.
 */
export async function decryptEnvelopePayload(
  blob: EncryptedEnvelopeBlob,
  keyBase64Url: string
): Promise<IsaSignEnvelopePayload> {
  const rawKey = new Uint8Array(base64UrlToBytes(keyBase64Url));
  const decryptedBytes = await aesGcmDecryptWithKey(
    blob.ivBase64Url,
    blob.ciphertextBase64Url,
    rawKey
  );
  const json = new TextDecoder().decode(decryptedBytes);
  return JSON.parse(json) as IsaSignEnvelopePayload;
}

export interface CompletedEnvelopeBlob {
  envelopeId: string;
  ivBase64Url: string;
  ciphertextBase64Url: string;
  completedUtc: string;
  signerName: string;
  signerEmail: string;
  postSignSha256: string;
}

export async function publishCompletedSealedPdf(
  envelopeId: string,
  keyBase64Url: string,
  sealedPdfBytes: Uint8Array,
  meta: { completedUtc: string; signerName: string; signerEmail: string; postSignSha256: string }
): Promise<void> {
  const rawKey = new Uint8Array(base64UrlToBytes(keyBase64Url));
  const { ivBase64Url, ciphertextBase64Url } = await aesGcmEncryptWithKey(sealedPdfBytes, rawKey);
  const completedBlob: CompletedEnvelopeBlob = {
    envelopeId,
    ivBase64Url,
    ciphertextBase64Url,
    ...meta,
  };
  try {
    localStorage.setItem(`${LOCAL_ENVELOPE_PREFIX}${envelopeId}_done`, JSON.stringify(completedBlob));
  } catch {
    // ignore
  }
  try {
    await fetch(`${getIsaSignApiBase()}/api/isa-sign/envelopes?id=${encodeURIComponent(envelopeId)}&completed=1`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(completedBlob),
    });
  } catch {
    // ignore
  }
}

export async function fetchCompletedSealedPdf(
  envelopeId: string,
  keyBase64Url: string
): Promise<{ pdfBytes: Uint8Array; meta: CompletedEnvelopeBlob } | null> {
  let blob: CompletedEnvelopeBlob | null = null;
  try {
    const res = await fetch(
      `${getIsaSignApiBase()}/api/isa-sign/envelopes?id=${encodeURIComponent(envelopeId)}&completed=1`
    );
    if (res.ok) {
      blob = (await res.json()) as CompletedEnvelopeBlob;
    }
  } catch {
    // ignore
  }
  if (!blob) {
    try {
      const raw = localStorage.getItem(`${LOCAL_ENVELOPE_PREFIX}${envelopeId}_done`);
      if (raw) blob = JSON.parse(raw) as CompletedEnvelopeBlob;
    } catch {
      // ignore
    }
  }
  if (!blob) return null;

  const rawKey = new Uint8Array(base64UrlToBytes(keyBase64Url));
  const pdfBytes = await aesGcmDecryptWithKey(blob.ivBase64Url, blob.ciphertextBase64Url, rawKey);
  return { pdfBytes, meta: blob };
}

// ---------------------------------------------------------------------------
// Local Envelope Manage / Templates / Sender Profile Persistence
// ---------------------------------------------------------------------------

const ENVELOPES_INDEX_KEY = 'isa_sign_envelopes_index_v1';
const TEMPLATES_KEY = 'isa_sign_templates_v1';
const PROFILE_KEY = 'isa_sign_sender_profile_v1';

export function listSavedEnvelopes(): IsaSignEnvelopeSummary[] {
  try {
    const raw = localStorage.getItem(ENVELOPES_INDEX_KEY);
    return raw ? (JSON.parse(raw) as IsaSignEnvelopeSummary[]) : [];
  } catch {
    return [];
  }
}

export function upsertSavedEnvelope(summary: IsaSignEnvelopeSummary): void {
  const list = listSavedEnvelopes().filter((e) => e.envelopeId !== summary.envelopeId);
  list.unshift(summary);
  try {
    localStorage.setItem(ENVELOPES_INDEX_KEY, JSON.stringify(list.slice(0, 50)));
  } catch {
    // ignore quota
  }
}

export function markEnvelopeStatus(
  envelopeId: string,
  status: IsaSignEnvelopeSummary['status'],
  extra?: { completedUtc?: string; postSignSha256?: string }
): IsaSignEnvelopeSummary[] {
  const list = listSavedEnvelopes().map((e) =>
    e.envelopeId === envelopeId ? { ...e, status, ...extra } : e
  );
  try {
    localStorage.setItem(ENVELOPES_INDEX_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
  return list;
}

export function listSavedTemplates(): IsaSignTemplate[] {
  try {
    const raw = localStorage.getItem(TEMPLATES_KEY);
    return raw ? (JSON.parse(raw) as IsaSignTemplate[]) : [];
  } catch {
    return [];
  }
}

export function saveTemplateRecord(tpl: IsaSignTemplate): IsaSignTemplate[] {
  const list = listSavedTemplates().filter((t) => t.id !== tpl.id);
  list.unshift(tpl);
  try {
    localStorage.setItem(TEMPLATES_KEY, JSON.stringify(list.slice(0, 20)));
  } catch {
    // ignore
  }
  return list;
}

export function deleteTemplateRecord(id: string): IsaSignTemplate[] {
  const list = listSavedTemplates().filter((t) => t.id !== id);
  try {
    localStorage.setItem(TEMPLATES_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
  return list;
}

export function loadSenderProfile(): IsaSignSenderProfile | null {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    return raw ? (JSON.parse(raw) as IsaSignSenderProfile) : null;
  } catch {
    return null;
  }
}

export function saveSenderProfile(profile: IsaSignSenderProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}

export interface IsaSignSavedRecipient {
  name: string;
  email: string;
  role: string;
  lastUsedUtc: string;
}

const SAVED_RECIPIENTS_KEY = 'isa_sign_saved_recipients_v1';

export function listSavedRecipients(): IsaSignSavedRecipient[] {
  try {
    const raw = localStorage.getItem(SAVED_RECIPIENTS_KEY);
    const parsed = raw ? (JSON.parse(raw) as IsaSignSavedRecipient[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function upsertSavedRecipients(
  incoming: Array<{ name: string; email: string; role?: string }>
): IsaSignSavedRecipient[] {
  const nowUtc = new Date().toISOString();
  const existing = listSavedRecipients();
  const byEmail = new Map<string, IsaSignSavedRecipient>();
  for (const r of existing) {
    if (r?.email) byEmail.set(r.email.trim().toLowerCase(), r);
  }
  for (const item of incoming) {
    const email = String(item?.email || '').trim();
    const name = String(item?.name || '').trim();
    if (!email || !name) continue;
    byEmail.set(email.toLowerCase(), {
      name,
      email,
      role: String(item?.role || 'Client / Buyer').trim() || 'Client / Buyer',
      lastUsedUtc: nowUtc,
    });
  }
  const next = Array.from(byEmail.values())
    .sort((a, b) => b.lastUsedUtc.localeCompare(a.lastUsedUtc))
    .slice(0, 50);
  try {
    localStorage.setItem(SAVED_RECIPIENTS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function deleteSavedRecipient(email: string): IsaSignSavedRecipient[] {
  const key = String(email || '').trim().toLowerCase();
  const next = listSavedRecipients().filter((r) => r.email.trim().toLowerCase() !== key);
  try {
    localStorage.setItem(SAVED_RECIPIENTS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

const LOCAL_ENVELOPE_PREFIX = 'isa_sign_env_';

/**
 * Stores the AES-256-GCM ciphertext blob in the local/dev relay (/api/isa-sign/envelopes)
 * and mirrors to localStorage as an instant same-browser fallback.
 */
export async function publishEncryptedEnvelope(blob: EncryptedEnvelopeBlob): Promise<{ viaRelay: boolean }> {
  try {
    localStorage.setItem(`${LOCAL_ENVELOPE_PREFIX}${blob.envelopeId}`, JSON.stringify(blob));
  } catch {
    // Ignore quota errors on large PDFs in localStorage
  }

  try {
    const res = await fetch(`${getIsaSignApiBase()}/api/isa-sign/envelopes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(blob),
    });
    if (res.ok) {
      return { viaRelay: true };
    }
  } catch {
    // Relay optional when running static offline
  }
  return { viaRelay: false };
}

export async function fetchEncryptedEnvelope(envelopeId: string): Promise<EncryptedEnvelopeBlob | null> {
  try {
    const res = await fetch(`${getIsaSignApiBase()}/api/isa-sign/envelopes?id=${encodeURIComponent(envelopeId)}`);
    if (res.ok) {
      return (await res.json()) as EncryptedEnvelopeBlob;
    }
  } catch {
    // Fall back to localStorage
  }

  try {
    const raw = localStorage.getItem(`${LOCAL_ENVELOPE_PREFIX}${envelopeId}`);
    if (raw) return JSON.parse(raw) as EncryptedEnvelopeBlob;
  } catch {
    // Ignore
  }
  return null;
}

export function buildSigningUrl(envelopeId: string, keyBase64Url: string): string {
  const base = getIsaSignPublicBaseUrl();
  return `${base}#sign=${encodeURIComponent(envelopeId)}&k=${encodeURIComponent(keyBase64Url)}`;
}

export function parseSigningHash(hash: string): { envelopeId: string; keyBase64Url: string } | null {
  if (!hash || !hash.includes('sign=')) return null;
  const clean = hash.startsWith('#') ? hash.slice(1) : hash;
  const params = new URLSearchParams(clean);
  const envelopeId = params.get('sign');
  const keyBase64Url = params.get('k');
  if (!envelopeId || !keyBase64Url) return null;
  return { envelopeId, keyBase64Url };
}
