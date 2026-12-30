import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseShareQuery, shareUrl, whatsappUrl } from "../js/share.js";

describe("Links zu Sure und Vers", () => {
  it("nennt den Vers nur, wenn es nicht der erste ist", () => {
    assert.equal(shareUrl("https://qurancar.de/", 36, 1), "https://qurancar.de/?sure=36");
    assert.equal(shareUrl("https://qurancar.de/", 36, 5), "https://qurancar.de/?sure=36&vers=5");
  });

  it("nimmt aus der aktuellen Adresse nur den Ort der Seite mit", () => {
    assert.equal(
      shareUrl("https://qurancar.de/index.html?sure=2&vers=255&fbclid=abc#oben", 36, 5),
      "https://qurancar.de/?sure=36&vers=5",
    );
    assert.equal(shareUrl("https://beispiel.test/quran-mitlesen/?surah=1", 18, 1), "https://beispiel.test/quran-mitlesen/?sure=18");
  });

  it("liest Sure und Vers aus der Adresse", () => {
    for (const [query, want] of [
      ["?sure=36", { chapter: 36, verse: 1 }],
      ["?surah=36", { chapter: 36, verse: 1 }],
      ["?sure=36&vers=5", { chapter: 36, verse: 5 }],
      ["?sure=36&vers=83", { chapter: 36, verse: 83 }],
      ["?utm_source=x&sure=114&vers=6", { chapter: 114, verse: 6 }],
    ]) {
      assert.deepEqual(parseShareQuery(query), want, query);
    }
  });

  it("beginnt bei einem Vers, den es nicht gibt, am Anfang der Sure", () => {
    for (const vers of ["84", "0", "-3", "2.5", "abc", ""]) {
      assert.deepEqual(parseShareQuery(`?sure=36&vers=${vers}`), { chapter: 36, verse: 1 }, vers);
    }
  });

  it("ignoriert Adressen ohne gültige Sure", () => {
    for (const query of ["", "?", "?sure=", "?sure=0", "?sure=115", "?sure=1.5", "?sure=abc", "?vers=5"]) {
      assert.equal(parseShareQuery(query), null, query);
    }
  });

  it("gibt WhatsApp den ganzen Link, auch den Teil hinter dem &", () => {
    assert.equal(
      whatsappUrl("Yâsîn (Sure 36): https://qurancar.de/?sure=36&vers=5"),
      "https://wa.me/?text=Y%C3%A2s%C3%AEn%20(Sure%2036)%3A%20https%3A%2F%2Fqurancar.de%2F%3Fsure%3D36%26vers%3D5",
    );
  });
});
