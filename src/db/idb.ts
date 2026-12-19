// Minimal promise wrapper around IndexedDB.
const DB_NAME = 'skifit';
const VERSION = 1;
export const STORES = ['profiles', 'sessions', 'runs', 'kv'] as const;
export type StoreName = (typeof STORES)[number];

let dbp: Promise<IDBDatabase> | null = null;

export function openDb(): Promise<IDBDatabase> {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('profiles')) db.createObjectStore('profiles', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('sessions')) db.createObjectStore('sessions', { keyPath: 'id' }).createIndex('profileId', 'profileId');
      if (!db.objectStoreNames.contains('runs')) db.createObjectStore('runs', { keyPath: 'id' }).createIndex('profileId', 'profileId');
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

/** Close the connection (tests, and before replacing the database). */
export async function closeDb() {
  const p = dbp;
  dbp = null;
  if (p) (await p).close();
}

export async function deleteDb() {
  await closeDb();
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase(DB_NAME);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

function wrap<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function store(name: StoreName, mode: IDBTransactionMode = 'readonly'): Promise<IDBObjectStore> {
  return (await openDb()).transaction(name, mode).objectStore(name);
}

export async function getAll<T>(name: StoreName): Promise<T[]> {
  return wrap((await store(name)).getAll()) as Promise<T[]>;
}
export async function getAllBy<T>(name: 'sessions' | 'runs', profileId: string): Promise<T[]> {
  return wrap((await store(name)).index('profileId').getAll(profileId)) as Promise<T[]>;
}
export async function get<T>(name: StoreName, key: string): Promise<T | undefined> {
  return wrap((await store(name)).get(key)) as Promise<T | undefined>;
}
export async function put(name: StoreName, value: unknown, key?: string): Promise<void> {
  await wrap((await store(name, 'readwrite')).put(value, key));
}
export async function del(name: StoreName, key: string): Promise<void> {
  await wrap((await store(name, 'readwrite')).delete(key));
}
