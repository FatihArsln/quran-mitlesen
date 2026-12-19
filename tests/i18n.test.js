import assert from "node:assert/strict";
import { describe, it } from "node:test";

describe("Sprachen", () => {
  it("hat alle Texte auf Deutsch, Englisch und Türkisch", async () => {
    globalThis.document = { documentElement: {}, querySelectorAll: () => [] };
    const { hasAllKeys, detectLang, setLang, t } = await import("../js/i18n.js");
    assert.equal(hasAllKeys(), true);
    assert.equal(detectLang(["tr-TR"]), "tr");
    assert.equal(detectLang(["fr-FR", "de-DE"]), "de");
    assert.equal(detectLang(["fr-FR"]), "en");
    setLang("en");
    assert.equal(t("app.translationButton", { name: "Off" }), "Translation: Off");
    setLang("xx");
    assert.equal(t("app.surahs"), "Suren");
  });
});
