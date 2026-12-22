// IndexedDB 的薄薄一层包装。所有资料都存在这台设备的浏览器里。
const STORES = { days: 'date', fixes: 'id', photos: 'id', kv: 'k' };
let db = null;

export function open(name = 'internlog') {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, 1);
    req.onupgradeneeded = () => {
      for (const [store, keyPath] of Object.entries(STORES)) {
        if (!req.result.objectStoreNames.contains(store)) req.result.createObjectStore(store, { keyPath });
      }
    };
    req.onsuccess = () => {
      db = req.result;
      db.onversionchange = () => db.close();
      resolve();
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('另一个分页正在使用旧版本，请先关掉它'));
  });
}

export function all(store) {
  return new Promise((resolve, reject) => {
    const req = db.transaction(store).objectStore(store).getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// 等交易真的写进磁盘才算成功
export function put(store, records) {
  const list = Array.isArray(records) ? records : [records];
  if (!list.length) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    for (const r of list) tx.objectStore(store).put(r);
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error || new Error('写入失败'));
  });
}

export function clearAll() {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(Object.keys(STORES), 'readwrite');
    for (const s of Object.keys(STORES)) tx.objectStore(s).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}
