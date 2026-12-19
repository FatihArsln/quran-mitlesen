/** Browser-Einstellungen. */

export const STORE_PREFIX = "quran-mitlesen.";

/**
 * Setzt eine gespeicherte türkische Übersetzung auf Deutsch.
 * @param {Pick<Storage, "getItem" | "setItem" | "removeItem">} storage
 */
export function migratePreferences(storage) {
  try {
    if (storage.getItem(STORE_PREFIX + "translation") === "tr") {
      storage.setItem(STORE_PREFIX + "translation", "de");
    }
  } catch {
    /* Privater Modus */
  }
}

/** Gespeicherte Übersetzung. Der alte Wert tr bleibt Deutsch. */
export function translationChoice(stored) {
  if (stored === "elmalili") return "elmalili";
  return stored === "de" || stored === "tr" ? "de" : "off";
}
