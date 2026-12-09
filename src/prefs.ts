export const PREF_PREFIX = "extensions.zoterobse.";

export function getPref<T = unknown>(key: string): T {
  return Zotero.Prefs.get(PREF_PREFIX + key, true) as T;
}

export function setPref(key: string, value: unknown): void {
  Zotero.Prefs.set(PREF_PREFIX + key, value, true);
}
