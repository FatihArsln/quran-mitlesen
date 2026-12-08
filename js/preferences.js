/** Browser-Einstellungen. Alte Schlüssel werden einmalig übernommen. */

export const STORE_PREFIX = "quran-mitlesen.";
export const LEGACY_PREFIX = "tesla-karaoke.";

const NAMES = ["offset", "reciter", "translation"];

/**
 * Liest vorhandene Werte, übernimmt alte Schlüssel und setzt Türkisch auf Deutsch.
 * @param {Pick<Storage, "getItem" | "setItem" | "removeItem">} storage
 */
export function migratePreferences(storage) {
  for (const name of NAMES) {
    let current = null;
    let legacy = null;
    try {
      current = storage.getItem(STORE_PREFIX + name);
      legacy = storage.getItem(LEGACY_PREFIX + name);
    } catch {
      return;
    }
    if (current == null && legacy == null) continue;
    let value = current != null ? current : legacy;
    if (name === "translation" && value === "tr") value = "de";
    try {
      if (current !== value) storage.setItem(STORE_PREFIX + name, String(value));
      if (legacy != null) storage.removeItem(LEGACY_PREFIX + name);
    } catch {
      return;
    }
  }
}

/** Gespeicherte Übersetzung. Der alte Wert tr bleibt Deutsch. */
export function translationChoice(stored) {
  if (stored === "elmalili") return "elmalili";
  return stored === "de" || stored === "tr" ? "de" : "off";
}
