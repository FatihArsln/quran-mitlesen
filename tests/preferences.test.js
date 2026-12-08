import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LEGACY_PREFIX, STORE_PREFIX, migratePreferences, translationChoice } from "../js/preferences.js";

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
    },
    setItem(key, value) {
      data[key] = String(value);
    },
    removeItem(key) {
      delete data[key];
    },
    data,
  };
}

describe("Gespeicherte Einstellungen", () => {
  it("setzt eine gespeicherte türkische Übersetzung auf Deutsch", () => {
    const storage = memoryStorage({
      [`${LEGACY_PREFIX}translation`]: "tr",
      [`${LEGACY_PREFIX}offset`]: "1.5",
      [`${LEGACY_PREFIX}reciter`]: "7",
    });
    migratePreferences(storage);
    assert.equal(storage.data[`${STORE_PREFIX}translation`], "de");
    assert.equal(storage.data[`${STORE_PREFIX}offset`], "1.5");
    assert.equal(storage.data[`${STORE_PREFIX}reciter`], "7");
    assert.equal(storage.data[`${LEGACY_PREFIX}translation`], undefined);
    assert.equal(storage.data[`${LEGACY_PREFIX}offset`], undefined);
    assert.equal(storage.data[`${LEGACY_PREFIX}reciter`], undefined);
    assert.equal(translationChoice("tr"), "de");
    assert.equal(translationChoice(storage.data[`${STORE_PREFIX}translation`]), "de");
  });

  it("behält Deutsch, Aus und bereits neue Schlüssel", () => {
    const storage = memoryStorage({
      [`${STORE_PREFIX}translation`]: "off",
      [`${LEGACY_PREFIX}translation`]: "tr",
      [`${STORE_PREFIX}offset`]: "0",
    });
    migratePreferences(storage);
    assert.equal(storage.data[`${STORE_PREFIX}translation`], "off");
    assert.equal(storage.data[`${LEGACY_PREFIX}translation`], undefined);
    assert.equal(translationChoice("de"), "de");
    assert.equal(translationChoice("off"), "off");
    assert.equal(translationChoice(null), "off");
  });

  it("behält die Originalmehl von Elmalılı", () => {
    const storage = memoryStorage({
      [`${STORE_PREFIX}translation`]: "elmalili",
    });
    migratePreferences(storage);
    assert.equal(storage.data[`${STORE_PREFIX}translation`], "elmalili");
    assert.equal(translationChoice("elmalili"), "elmalili");
    assert.equal(translationChoice("tr"), "de");
  });
});
