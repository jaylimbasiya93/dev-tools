export interface HistoryEntry {
  id: string;
  toolId: string;
  timestamp: number;
  inputPreview: string;
  input: string;
  outputPreview: string;
  options?: Record<string, unknown>;
  label?: string;
}

const DB_NAME = 'nexatools-db';
const DB_VERSION = 1;
const STORE_NAME = 'tool_history';
const MAX_PER_TOOL = 50;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('toolId_timestamp', ['toolId', 'timestamp'], { unique: false });
        store.createIndex('toolId', 'toolId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function addHistoryEntry(
  entry: Omit<HistoryEntry, 'id' | 'timestamp'>,
): Promise<HistoryEntry | null> {
  try {
    const db = await openDb();
    const full: HistoryEntry = {
      ...entry,
      id: `${entry.toolId}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`,
      timestamp: Date.now(),
    };

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(full);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    // Enforce max 50 runs per tool
    const existing = await getToolHistory(entry.toolId);
    if (existing.length > MAX_PER_TOOL) {
      const toDelete = existing.slice(MAX_PER_TOOL);
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        for (const item of toDelete) {
          store.delete(item.id);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }

    db.close();
    return full;
  } catch {
    return null;
  }
}

export async function getToolHistory(toolId: string): Promise<HistoryEntry[]> {
  try {
    const db = await openDb();
    const items = await new Promise<HistoryEntry[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const idx = tx.objectStore(STORE_NAME).index('toolId');
      const req = idx.getAll(IDBKeyRange.only(toolId));
      req.onsuccess = () => resolve((req.result as HistoryEntry[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return items.sort((a, b) => b.timestamp - a.timestamp);
  } catch {
    return [];
  }
}

export async function deleteHistoryEntry(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    /* ignore */
  }
}

export async function clearToolHistory(toolId?: string): Promise<void> {
  try {
    const db = await openDb();
    if (!toolId) {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } else {
      const items = await getToolHistory(toolId);
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        for (const item of items) store.delete(item.id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }
    db.close();
  } catch {
    /* ignore */
  }
}
