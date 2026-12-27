// 記録をiPhone（ブラウザ）の中に保存する係。
const DB_NAME = 'kakeibo';
const DB_VERSION = 1;

let opening;
function openDb() {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('records', { keyPath: 'id' }).createIndex('date', 'date');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      opening = undefined; // 次に押したとき、もう一度開き直せるようにする
      reject(request.error);
    };
  });
  return opening;
}

// 最初の保存で待たせないように、アプリを開いたときに準備しておく。
// ここで失敗しても、保存するときにもう一度開き直す
export const warmUp = () => openDb().catch((error) => console.error(error));

// 読み書きが本当に終わってから「できた」とみなす
async function run(mode, action) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('records', mode);
    const request = action(tx.objectStore('records'));
    tx.oncomplete = () => resolve(request.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

// 同じidの記録があれば上書き、なければ追加
export const saveRecord = (record) => run('readwrite', (store) => store.put(record));

export const deleteRecord = (id) => run('readwrite', (store) => store.delete(id));

// month は「2026-12」の形
export const getRecordsOfMonth = (month) =>
  run('readonly', (store) => store.index('date').getAll(IDBKeyRange.bound(`${month}-01`, `${month}-31`)));

export const getAllRecords = () => run('readonly', (store) => store.getAll());

// まだない記録だけを足す。途中で失敗したら、1件も足さなかったことになる
export const addMissingRecords = (records) => run('readwrite', (store) => {
  const keys = store.getAllKeys();
  keys.onsuccess = () => {
    const have = new Set(keys.result);
    for (const record of records) {
      if (!have.has(record.id)) store.put(record);
    }
  };
  return keys;
});
