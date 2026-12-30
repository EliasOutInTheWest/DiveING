import { tr } from '@/lib/i18n';
// Offline helpers: a small saved-data store (IndexedDB) and a queue for posts made without internet.
// Nothing here talks to the server. It only keeps data on this device.

const DB = 'diveing-offline';
const KV = 'kv';
const QUEUE = 'queue';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error(tr('no storage')));
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(KV)) db.createObjectStore(KV);
      if (!db.objectStoreNames.contains(QUEUE)) db.createObjectStore(QUEUE, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = fn(db.transaction(store, mode).objectStore(store));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

// ---- saved copies of data, so the app can show something without internet ----
export async function saveCopy(key: string, value: unknown): Promise<void> {
  try {
    await run(KV, 'readwrite', (s) => s.put({ value, savedAt: Date.now() }, key));
  } catch {
    /* storage full or blocked: not important */
  }
}

export async function loadCopy<T>(key: string): Promise<{ value: T; savedAt: number } | null> {
  try {
    const hit = await run<{ value: T; savedAt: number } | undefined>(KV, 'readonly', (s) => s.get(key));
    return hit ?? null;
  } catch {
    return null;
  }
}

// ---- posts waiting for internet ----
export type QueuedPost = {
  id: string;
  userId: string;
  spotId: string;
  caption: string;
  isPrivate: boolean;
  plus: boolean;
  file: File;
  createdAt: number;
  error?: string; // last problem that was not about the connection
};

export const queueAdd = (p: QueuedPost) => run(QUEUE, 'readwrite', (s) => s.put(p)).then(() => notifyQueue());
export const queueDelete = (id: string) => run(QUEUE, 'readwrite', (s) => s.delete(id)).then(() => notifyQueue());
export const queueAll = async (): Promise<QueuedPost[]> => {
  try {
    const all = await run<QueuedPost[]>(QUEUE, 'readonly', (s) => s.getAll());
    return all.sort((a, b) => a.createdAt - b.createdAt);
  } catch {
    return [];
  }
};
export const notifyQueue = () => window.dispatchEvent(new Event('dv-queue'));

export const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false;
