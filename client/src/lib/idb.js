/** A few lines over IndexedDB. Stores: vaults, session, queue, cache. */
let opening;
for (const old of ['cha-sathi', 'cha-sathi-v2']) indexedDB.deleteDatabase(old); // left by earlier prototypes
const open = () => (opening ??= new Promise((resolve, reject) => {
  const r = indexedDB.open('cha-sathi-v3', 1);
  r.onupgradeneeded = () => {
    r.result.createObjectStore('vaults', { keyPath: 'login' });
    r.result.createObjectStore('session', { keyPath: 'id' });
    r.result.createObjectStore('queue', { keyPath: 'client_id' }).createIndex('owner', 'owner');
    r.result.createObjectStore('cache', { keyPath: 'owner' });
  };
  r.onsuccess = () => resolve(r.result);
  r.onerror = () => { opening = null; reject(r.error); };
}));

async function run(store, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    // Wait for the transaction, not just the request: only then is the record safely on the device.
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}
export const get = (store, key) => run(store, 'readonly', (s) => s.get(key));
export const put = (store, value) => run(store, 'readwrite', (s) => s.put(value));
export const del = (store, key) => run(store, 'readwrite', (s) => s.delete(key));
export const queueOf = (owner) => run('queue', 'readonly', (s) => s.index('owner').getAll(owner));
