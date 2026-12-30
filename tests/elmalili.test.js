import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { buildSurah } from "../scripts/fetch-elmalili.mjs";
import { checkElmalili } from "../scripts/check-elmalili.mjs";
import { indexElmalili } from "../js/elmalili.js";

const root = path.resolve(import.meta.dirname, "..");

const BLOCKS = [
  "6:100-101",
  "11:54-55",
  "15:14-15",
  "15:37-38",
  "15:92-93",
  "17:50-51",
  "18:23-24",
  "18:80-81",
  "20:87-88",
  "26:76-77",
  "26:92-93",
  "26:95-96",
  "28:47-48",
  "32:28-29",
  "38:59-60",
  "56:11-12",
  "56:36-37",
  "60:6-7",
  "81:8-9",
  "83:4-5",
];

function readSurah(id) {
  return JSON.parse(fs.readFileSync(path.join(root, "data", "tr-elmalili", `${id}.json`), "utf8"));
}

function verse(data, n) {
  return indexElmalili(data).get(n);
}

describe("Elmalılı, Originaltext", () => {
  it("deckt 6236 Verse ohne Lücken, Leere oder Dubletten", async () => {
    const report = await checkElmalili(root);
    assert.deepEqual(report.problems, []);
    assert.equal(report.total, 6236);
    assert.deepEqual(
      report.blocks.map((block) => `${block.surah}:${block.from}-${block.to}`),
      BLOCKS,
    );
    for (let id = 1; id <= 114; id += 1) {
      const json = fs.readFileSync(path.join(root, "data", "tr-elmalili", `${id}.json`), "utf8");
      const mod = fs.readFileSync(path.join(root, "data", "tr-elmalili", `${id}.js`), "utf8");
      assert.equal(mod, `export default ${json.trimEnd()}\n`);
    }
  });

  it("entspricht den geprüften Stellen und trennt 17:50–51 nicht nach kuran-meali.com.tr", () => {
    assert.equal(
      verse(readSurah(16), 43).text,
      "Senden evvel de Resul olarak başka değil, ancak kendilerine vahy veriyor idiğimiz erler göndermişizdir, ehli zikre sorun bilmiyorsanız",
    );
    assert.equal(verse(readSurah(103), 1).text, "Kasem olsun ki Asra");
    assert.equal(verse(readSurah(103), 2).text, "İnsan mutlak bir husranda");
    assert.equal(
      verse(readSurah(103), 3).text,
      "Ancak o kimseler başka ki iyman edip salih ameller işlediler ve hep hakka vasıyyetleştiler ve sabra vasıyyetleştiler",
    );
    assert.equal(verse(readSurah(4), 20).text.startsWith("Ve şayed bir zevceyi bırakıb da yerine diğer bir zevce almak istiyorsanız"), true);
    assert.equal(verse(readSurah(5), 7).text.startsWith("Allahın üzerinizdeki ni'metini"), true);
    for (const n of [19, 20, 23, 24, 59, 60]) {
      const current = verse(readSurah(4), n).text;
      const previous = verse(readSurah(4), n - 1).text;
      assert.notEqual(current, previous, `4:${n}`);
    }
    const joined = verse(readSurah(17), 50);
    assert.equal(joined.from, 50);
    assert.equal(joined.to, 51);
    assert.deepEqual(verse(readSurah(17), 51), joined);
    assert.equal(joined.text.includes("her hangi bir halk"), true);
    assert.equal(joined.text.includes("Tevrat"), false);
    assert.equal(joined.text.includes("herhangi"), false);
    const built = buildSurah(6, [
      { n: 100, text: "100,101. Bir de tuttular" },
      { n: 101, text: "100,101. Bir de tuttular" },
    ]);
    assert.deepEqual(built.ayahs, [{ n: 100, text: "Bir de tuttular", end: 101 }]);

    assert.equal(
      verse(readSurah(2), 48).text,
      "Ve öyle bir günden korunun ki kimse kimseden bir şey ödeyemez, kimseden şefaat de kabul edilmez, kimseden fidye de alınmaz, hem onlar kurtarılacak da değillerdir.",
    );
    assert.equal(
      verse(readSurah(2), 51).text,
      "Ve bir vakit Musaya kırk geceye vâd verdik, sonra siz onun arkasından danaya tutuldunuz zulmediyordunuz",
    );
    assert.equal(
      verse(readSurah(22), 65).text,
      "Görmedin mi Allah, hakikaten bütün yerdekileri sizin için musahhar kıldı, semâyı da izni olmaksızın yere düşmekten tutuyor. Hakikaten Allah, insanlara çok re'fetli bir rahîmdir",
    );
    const corrected = buildSurah(2, [
      { n: 48, text: "Ve öyle bir günden korunun ki kimse kimseden bir şeödeyemez, kimseden şefaat de kabul edilmez, kimseden fidye de alınmaz, hem onlar kurtarılacak da değillerdir." },
      { n: 51, text: "Ve bir vakit Musaya kırk geceye vâd verdik, sonra sionun arkasından danaya tutuldunuz zulmediyordunuz" },
    ]);
    assert.equal(corrected.ayahs[0].text, verse(readSurah(2), 48).text);
    assert.equal(corrected.ayahs[1].text, verse(readSurah(2), 51).text);
    const hac = buildSurah(22, [
      { n: 65, text: "Görmedin mi Allah, hakikaten bütün yerdekileri sizin için musahhar kıldı, semâyı da izni olmaksızın yere düşmekten tutuyor. (*) Hakikaten Allah, insanlara çok re'fetli bir rahîmdir" },
    ]);
    assert.equal(hac.ayahs[0].text, verse(readSurah(22), 65).text);
    assert.equal(hac.ayahs[0].text.includes("(*)"), false);
  });

  it("nennt die Auswahl genau und lässt die deutsche Übersetzung stehen", () => {
    const index = fs.readFileSync(path.join(root, "index.html"), "utf8");
    assert.equal(index.includes(">Türkçe – Elmalılı (orijinal)<"), true);
    assert.equal(index.includes('id="translation-tr"'), false);
    assert.equal(index.includes("Diyanet"), false);
    assert.equal(index.includes("tr.yazir"), false);
    assert.equal(index.includes("elmalili-meal"), false);
    const api = fs.readFileSync(path.join(root, "js", "quran-source.js"), "utf8");
    assert.equal(api.includes("translations: String(TRANSLATION_BUBENHEIM)"), true);
    assert.equal(api.includes("52"), false);
    const page = fs.readFileSync(path.join(root, "js", "app.js"), "utf8");
    assert.equal(page.includes('translation = "tr"'), false);
  });
});
