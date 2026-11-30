const DB_NAME = 'mrloaf_vault_db';
const DB_VERSION = 1;
const STORE_LETTERS = 'letters';
const STORE_META = 'meta';
const LS_FALLBACK_KEY = 'mr_loaf_letters_cache_v1';
const LS_META_KEY = 'mr_loaf_meta_cache_v1';

let dbPromise = null;

function openDb() {
  if (!('indexedDB' in window)) return Promise.resolve(null);
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_LETTERS)) {
            db.createObjectStore(STORE_LETTERS, { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains(STORE_META)) {
            db.createObjectStore(STORE_META, { keyPath: 'key' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (_) {
        resolve(null);
      }
    });
  }
  return dbPromise;
}

function readLsLetters() {
  try {
    const raw = localStorage.getItem(LS_FALLBACK_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (_) {
    return [];
  }
}

function writeLsLetters(list) {
  try {
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(list));
  } catch (_) {}
}

export async function getAllCachedLetters() {
  const db = await openDb();
  if (!db) return readLsLetters();
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_LETTERS, 'readonly');
      const req = tx.objectStore(STORE_LETTERS).getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => resolve(readLsLetters());
    } catch (_) {
      resolve(readLsLetters());
    }
  });
}

export async function putCachedLetters(letters) {
  if (!letters || !letters.length) return;
  const db = await openDb();
  if (!db) {
    const map = new Map(readLsLetters().map(l => [l.id, l]));
    letters.forEach(l => map.set(l.id, l));
    writeLsLetters([...map.values()]);
    return;
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_LETTERS, 'readwrite');
      const store = tx.objectStore(STORE_LETTERS);
      letters.forEach(l => store.put(l));
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch (_) {
      resolve();
    }
  });
}

export async function deleteCachedLetters(ids) {
  if (!ids || !ids.length) return;
  const db = await openDb();
  if (!db) {
    const del = new Set(ids);
    writeLsLetters(readLsLetters().filter(l => !del.has(l.id)));
    return;
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_LETTERS, 'readwrite');
      const store = tx.objectStore(STORE_LETTERS);
      ids.forEach(id => store.delete(id));
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch (_) {
      resolve();
    }
  });
}

export async function getCacheMeta(key) {
  const db = await openDb();
  if (!db) {
    try {
      const raw = localStorage.getItem(LS_META_KEY);
      return raw ? (JSON.parse(raw)[key] ?? null) : null;
    } catch (_) {
      return null;
    }
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).get(key);
      req.onsuccess = () => resolve(req.result?.value ?? null);
      req.onerror = () => resolve(null);
    } catch (_) {
      resolve(null);
    }
  });
}

export async function setCacheMeta(key, value) {
  const db = await openDb();
  if (!db) {
    try {
      const raw = localStorage.getItem(LS_META_KEY);
      const obj = raw ? JSON.parse(raw) : {};
      obj[key] = value;
      localStorage.setItem(LS_META_KEY, JSON.stringify(obj));
    } catch (_) {}
    return;
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_META, 'readwrite');
      tx.objectStore(STORE_META).put({ key, value });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch (_) {
      resolve();
    }
  });
}
