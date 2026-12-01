/**
 * Native IndexedDB persistence for ISA Sign™ Manage Envelopes & Saved Templates.
 * Keeps 100% of user documents/templates strictly on-device (Zero-Knowledge) while
 * removing the ~5 MB localStorage cap so users can store 200+ PDF templates and 500+ envelopes.
 * Automatically migrates any existing localStorage records on first read.
 */
import {
  listSavedEnvelopes,
  listSavedTemplates,
  type IsaSignEnvelopeSummary,
  type IsaSignTemplate,
} from './isaEnvelopeCrypto';

const DB_NAME = 'isa_sign_local_db_v1';
const DB_VERSION = 1;
const STORE_ENVELOPES = 'envelopes';
const STORE_TEMPLATES = 'templates';
const MAX_ENVELOPES = 500;
const MAX_TEMPLATES = 200;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_ENVELOPES)) {
          db.createObjectStore(STORE_ENVELOPES, { keyPath: 'envelopeId' });
        }
        if (!db.objectStoreNames.contains(STORE_TEMPLATES)) {
          db.createObjectStore(STORE_TEMPLATES, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function getAllFromStore<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve((req.result as T[]) || []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

function putInStore<T>(db: IDBDatabase, storeName: string, record: T): Promise<void> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function deleteFromStore(db: IDBDatabase, storeName: string, key: string): Promise<void> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function idbLoadEnvelopes(): Promise<IsaSignEnvelopeSummary[]> {
  const db = await openDb();
  const legacy = listSavedEnvelopes();
  if (!db) return legacy;

  let items = await getAllFromStore<IsaSignEnvelopeSummary>(db, STORE_ENVELOPES);
  // One-time merge of any legacy localStorage items into IndexedDB
  if (legacy.length > 0) {
    const existingIds = new Set(items.map((e) => e.envelopeId));
    for (const item of legacy) {
      if (!existingIds.has(item.envelopeId)) {
        await putInStore(db, STORE_ENVELOPES, item);
        items.push(item);
      }
    }
  }
  items.sort((a, b) => (b.createdUtc || '').localeCompare(a.createdUtc || ''));
  return items.slice(0, MAX_ENVELOPES);
}

export async function idbUpsertEnvelope(summary: IsaSignEnvelopeSummary): Promise<IsaSignEnvelopeSummary[]> {
  const db = await openDb();
  if (db) {
    await putInStore(db, STORE_ENVELOPES, summary);
    const all = await idbLoadEnvelopes();
    if (all.length > MAX_ENVELOPES) {
      for (const extra of all.slice(MAX_ENVELOPES)) {
        await deleteFromStore(db, STORE_ENVELOPES, extra.envelopeId);
      }
    }
    return all.slice(0, MAX_ENVELOPES);
  }
  return [summary, ...listSavedEnvelopes().filter((e) => e.envelopeId !== summary.envelopeId)].slice(0, 50);
}

export async function idbMarkEnvelopeStatus(
  envelopeId: string,
  status: IsaSignEnvelopeSummary['status'],
  extra?: { completedUtc?: string; postSignSha256?: string }
): Promise<IsaSignEnvelopeSummary[]> {
  const db = await openDb();
  if (db) {
    const all = await idbLoadEnvelopes();
    const target = all.find((e) => e.envelopeId === envelopeId);
    if (target) {
      const updated: IsaSignEnvelopeSummary = { ...target, status, ...extra };
      await putInStore(db, STORE_ENVELOPES, updated);
      return all.map((e) => (e.envelopeId === envelopeId ? updated : e));
    }
    return all;
  }
  return listSavedEnvelopes();
}

export async function idbLoadTemplates(): Promise<IsaSignTemplate[]> {
  const db = await openDb();
  const legacy = listSavedTemplates();
  if (!db) return legacy;

  let items = await getAllFromStore<IsaSignTemplate>(db, STORE_TEMPLATES);
  if (legacy.length > 0) {
    const existingIds = new Set(items.map((t) => t.id));
    for (const tpl of legacy) {
      if (!existingIds.has(tpl.id)) {
        await putInStore(db, STORE_TEMPLATES, tpl);
        items.push(tpl);
      }
    }
  }
  items.sort((a, b) => (b.createdUtc || '').localeCompare(a.createdUtc || ''));
  return items.slice(0, MAX_TEMPLATES);
}

export async function idbSaveTemplate(tpl: IsaSignTemplate): Promise<IsaSignTemplate[]> {
  const db = await openDb();
  if (db) {
    await putInStore(db, STORE_TEMPLATES, tpl);
    const all = await idbLoadTemplates();
    if (all.length > MAX_TEMPLATES) {
      for (const extra of all.slice(MAX_TEMPLATES)) {
        await deleteFromStore(db, STORE_TEMPLATES, extra.id);
      }
    }
    return all.slice(0, MAX_TEMPLATES);
  }
  return [tpl, ...listSavedTemplates().filter((t) => t.id !== tpl.id)].slice(0, 20);
}

export async function idbDeleteTemplate(id: string): Promise<IsaSignTemplate[]> {
  const db = await openDb();
  if (db) {
    await deleteFromStore(db, STORE_TEMPLATES, id);
    return idbLoadTemplates();
  }
  return listSavedTemplates().filter((t) => t.id !== id);
}
