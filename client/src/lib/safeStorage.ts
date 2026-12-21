type StorageAreaName = "localStorage" | "sessionStorage";

function getStorageArea(name: StorageAreaName): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window[name] ?? null;
  } catch {
    // Safari Private Browsing and embedded webviews may throw when accessing
    // storage, not only when reading or writing it.
    return null;
  }
}

export function safeStorageGet(
  key: string,
  area: StorageAreaName = "localStorage"
): string | null {
  try {
    return getStorageArea(area)?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function safeStorageSet(
  key: string,
  value: string,
  area: StorageAreaName = "localStorage"
): boolean {
  try {
    const storage = getStorageArea(area);
    if (!storage) return false;
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function safeStorageRemove(
  key: string,
  area: StorageAreaName = "localStorage"
): boolean {
  try {
    const storage = getStorageArea(area);
    if (!storage) return false;
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
