const DB_NAME = "valyza_pos_offline_v1";
const DB_VERSION = 1;

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("cache"))
        db.createObjectStore("cache", { keyPath: "id" });
      if (!db.objectStoreNames.contains("queue"))
        db.createObjectStore("queue", { keyPath: "key" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("IndexedDB open failed"));
  });
}

async function runTx(storeName, mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    let result;
    try {
      result = fn(store);
    } catch (err) {
      reject(err);
      return;
    }
    tx.oncomplete = () => {
      db.close();
      resolve(result?.result);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error("IndexedDB transaction failed"));
    };
  });
}

export async function saveCatalogCache(userId, shopId, payload) {
  try {
    await runTx("cache", "readwrite", (store) =>
      store.put({
        id: `catalog:${shopId}:${userId}`,
        shopId,
        userId,
        savedAt: new Date().toISOString(),
        ...payload,
      }),
    );
  } catch {}
}

export async function loadCatalogCache(userId, shopId) {
  try {
    return (
      (await runTx("cache", "readonly", (store) =>
        store.get(`catalog:${shopId}:${userId}`),
      )) || null
    );
  } catch {
    return null;
  }
}

export async function saveCartDraft(userId, shopId, draft) {
  try {
    await runTx("cache", "readwrite", (store) =>
      store.put({
        id: `cart:${shopId}:${userId}`,
        shopId,
        userId,
        savedAt: new Date().toISOString(),
        ...draft,
      }),
    );
  } catch {}
}

export async function loadCartDraft(userId, shopId) {
  try {
    return (
      (await runTx("cache", "readonly", (store) =>
        store.get(`cart:${shopId}:${userId}`),
      )) || null
    );
  } catch {
    return null;
  }
}

export async function clearCartDraft(userId, shopId) {
  try {
    await runTx("cache", "readwrite", (store) =>
      store.delete(`cart:${shopId}:${userId}`),
    );
  } catch {}
}

export async function enqueueOfflineSale(record) {
  await runTx("queue", "readwrite", (store) => store.put(record));
  return record;
}

export async function updateOfflineSale(key, patch) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("queue", "readwrite");
    const store = tx.objectStore("queue");
    const getReq = store.get(key);
    getReq.onsuccess = () => {
      if (!getReq.result) return;
      store.put({ ...getReq.result, ...patch });
    };
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function removeOfflineSale(key) {
  try {
    await runTx("queue", "readwrite", (store) => store.delete(key));
  } catch {}
}

export async function listOfflineSales(userId, shopId) {
  try {
    const all =
      (await runTx("queue", "readonly", (store) => store.getAll())) || [];
    return all
      .filter((r) => r.userId === userId && r.shopId === shopId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  } catch {
    return [];
  }
}

/**
 * Clears cached catalog/cart drafts on sign-out while preserving unsynced
 * offline sale transactions for safety if needed (pass clearQueue=true to wipe all).
 */
export async function clearSensitiveOfflineData(userId, shopId, clearQueue = false) {
  try {
    await runTx("cache", "readwrite", (store) => {
      if (userId && shopId) {
        store.delete(`catalog:${shopId}:${userId}`);
        store.delete(`cart:${shopId}:${userId}`);
      } else {
        store.clear();
      }
    });
    if (clearQueue) {
      await runTx("queue", "readwrite", (store) => store.clear());
    }
  } catch {}
}
