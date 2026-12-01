"use client";

import { keyStorage, parseKeys, type Keys } from "@/lib/keys";

export function loadKeys(): Keys {
  try {
    return parseKeys(localStorage.getItem(keyStorage));
  } catch {
    return {};
  }
}

/** Throws when the browser won't keep them, so the person is told. */
export function storeKeys(keys: Keys) {
  try {
    localStorage.setItem(keyStorage, JSON.stringify(keys));
  } catch {
    throw new Error("This browser wouldn’t save your keys. Check that storage is allowed.");
  }
}

export function clearKeys() {
  try {
    localStorage.removeItem(keyStorage);
  } catch {}
}
