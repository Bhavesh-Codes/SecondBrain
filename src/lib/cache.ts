/**
 * Small IndexedDB cache for query snapshots. Used by `useCachedQuery` so the
 * last synced data paints immediately on a cold start or offline launch.
 */
const DB_NAME = "brain-cache";
const DB_VERSION = 1;
const STORE = "snapshots";

const memory = new Map<string, unknown>();
let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = (db: IDBDatabase | null) => {
      if (!settled) {
        settled = true;
        resolve(db);
      }
    };

    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE);
      }
    };
    request.onsuccess = () => finish(request.result);
    request.onerror = () => finish(null);
    request.onblocked = () => finish(null);
  });
}

function getDatabase(): Promise<IDBDatabase | null> {
  dbPromise ??= openDatabase();
  return dbPromise;
}

export async function readCache<T>(key: string): Promise<T | undefined> {
  const db = await getDatabase();
  if (db === null) {
    return memory.get(key) as T | undefined;
  }
  return new Promise((resolve) => {
    try {
      const request = db
        .transaction(STORE, "readonly")
        .objectStore(STORE)
        .get(key);
      request.onsuccess = () =>
        resolve(request.result === undefined ? undefined : (request.result as T));
      request.onerror = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  });
}

export async function writeCache(key: string, value: unknown): Promise<void> {
  memory.set(key, value);
  const db = await getDatabase();
  if (db === null) {
    return;
  }
  await new Promise<void>((resolve) => {
    try {
      const request = db
        .transaction(STORE, "readwrite")
        .objectStore(STORE)
        .put(value, key);
      request.onsuccess = () => resolve();
      request.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearCache(): Promise<void> {
  memory.clear();
  const db = await getDatabase();
  if (db === null) {
    return;
  }
  await new Promise<void>((resolve) => {
    try {
      const request = db.transaction(STORE, "readwrite").objectStore(STORE).clear();
      request.onsuccess = () => resolve();
      request.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
