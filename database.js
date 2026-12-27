/* My Journal - IndexedDB storage layer */
(() => {
  const DB_NAME = 'MyJournalDB';
  const DB_VERSION = 1;
  let connection;

  function openDatabase() {
    if (connection) return Promise.resolve(connection);
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('entries')) db.createObjectStore('entries', { keyPath: 'date' });
        if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings', { keyPath: 'key' });
      };
      request.onsuccess = () => { connection = request.result; connection.onversionchange = () => connection.close(); resolve(connection); };
      request.onerror = () => reject(request.error);
    });
  }

  async function requestResult(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function getAllEntries() {
    const db = await openDatabase();
    return requestResult(db.transaction('entries', 'readonly').objectStore('entries').getAll());
  }

  async function getEntry(date) {
    const db = await openDatabase();
    return requestResult(db.transaction('entries', 'readonly').objectStore('entries').get(date));
  }

  async function saveEntry(entry) {
    const db = await openDatabase();
    return requestResult(db.transaction('entries', 'readwrite').objectStore('entries').put(entry));
  }

  async function deleteEntry(date) {
    const db = await openDatabase();
    return requestResult(db.transaction('entries', 'readwrite').objectStore('entries').delete(date));
  }

  async function getSetting(key, fallback = null) {
    const db = await openDatabase();
    const item = await requestResult(db.transaction('settings', 'readonly').objectStore('settings').get(key));
    return item ? item.value : fallback;
  }

  async function setSetting(key, value) {
    const db = await openDatabase();
    return requestResult(db.transaction('settings', 'readwrite').objectStore('settings').put({ key, value }));
  }

  async function replaceAll(entries, settings) {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['entries', 'settings'], 'readwrite');
      const entryStore = tx.objectStore('entries');
      const settingsStore = tx.objectStore('settings');
      entryStore.clear(); settingsStore.clear();
      entries.forEach(entry => entryStore.put(entry));
      Object.entries(settings).forEach(([key, value]) => settingsStore.put({ key, value }));
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Restore cancelled'));
    });
  }

  window.JournalDB = { openDatabase, getAllEntries, getEntry, saveEntry, deleteEntry, getSetting, setSetting, replaceAll };
})();
