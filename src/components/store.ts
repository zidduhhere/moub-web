"use client";

// A tiny key-value store over IndexedDB: pictures are too big for localStorage.
const database = "moub";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(database, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("kv");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction("kv", mode);
      const request = work(transaction.objectStore("kv"));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export const load = <T,>(key: string) => run<T | undefined>("readonly", (s) => s.get(key));
export const save = (key: string, value: unknown) => run("readwrite", (s) => s.put(value, key));
export const remove = (key: string) => run("readwrite", (s) => s.delete(key));
/** Removes every key starting with the prefix. */
export const removeAll = (prefix: string) => run("readwrite", (s) => s.delete(IDBKeyRange.bound(prefix, `${prefix}￿`)));
