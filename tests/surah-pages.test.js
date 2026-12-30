import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { SURAHS } from "../js/surahs.js";
import {
  OG_IMAGE_CANONICAL,
  SURAH_INDEX_CANONICAL,
  surahCanonicalUrl,
  surahPageFile,
  surahPagePath,
  surahSlug,
} from "../js/surah-pages.js";

const root = path.resolve(import.meta.dirname, "..");
const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src https://text.qurancar.com https://api.quran.com; media-src https://verses.quran.com https://mirrors.quranicaudio.com; base-uri 'self'; object-src 'none'; form-action 'none'";

function read(relative) {
  return fs.readFileSync(path.join(root, relative), "utf8");
}

describe("Statische Suren-Seiten", () => {
  it("bildet stabile, lesbare Dateinamen", () => {
    assert.equal(surahSlug("Ya-Sin"), "ya-sin");
    assert.equal(surahSlug("Ali 'Imran"), "ali-imran");
    assert.equal(surahSlug("Al-Ghashiyah"), "al-ghashiyah");
    assert.equal(surahPageFile(SURAHS[35]), "36-ya-sin.html");
    assert.equal(surahPagePath(1), "sure/1-al-fatihah.html");
    assert.equal(surahCanonicalUrl(SURAHS[0]), "https://qurancar.de/sure/1-al-fatihah.html");
  });

  it("legt Index und 114 Suren an, ohne Quran-Foundation-Verscache", () => {
    assert.equal(fs.existsSync(path.join(root, "sure/index.html")), true);
    assert.equal(fs.existsSync(path.join(root, "og-qurancar.jpg")), true);
    assert.equal(fs.existsSync(path.join(root, "data/seo-verses")), false);
    for (const surah of SURAHS) {
      const page = path.join(root, "sure", surahPageFile(surah));
      assert.equal(fs.existsSync(page), true, surahPageFile(surah));
    }
    assert.equal(fs.readdirSync(path.join(root, "sure")).filter((name) => name.endsWith(".html")).length, 115);
  });

  it("liefert crawlbaren Elmalılı-Text ohne Skript und ohne QF-Verse", () => {
    const index = read("sure/index.html");
    assert.ok(index.includes(CSP));
    assert.ok(index.includes(`<link rel="canonical" href="${SURAH_INDEX_CANONICAL}" />`));
    assert.ok(index.includes(`<meta property="og:image" content="${OG_IMAGE_CANONICAL}" />`));
    assert.ok(index.includes('name="twitter:card" content="summary_large_image"'));
    assert.ok(index.includes('href="../nutzungsbedingungen.html">Nutzung</a>'));
    assert.equal(/<script\b/i.test(index), false);
    assert.match(index, /<h1>Alle Suren<\/h1>/);
    for (const surah of SURAHS) {
      assert.ok(index.includes(`href="./${surahPageFile(surah)}"`), surah.id);
    }

    const yasin = read("sure/36-ya-sin.html");
    assert.ok(yasin.includes(CSP));
    assert.ok(yasin.includes(`<link rel="canonical" href="${surahCanonicalUrl(36)}" />`));
    assert.ok(yasin.includes("Sure Ya-Sin"));
    assert.ok(yasin.includes("Yâsîn"));
    assert.match(yasin, /<h1>Sure Ya-Sin/);
    assert.ok(yasin.includes('href="../index.html?sure=36"'));
    assert.ok(yasin.includes('href="../nutzungsbedingungen.html">Nutzung</a>'));
    assert.ok(yasin.includes("Elmalılı"));
    assert.ok(yasin.includes("gemeinfrei") || yasin.includes("Gemeinfrei"));
    assert.ok(yasin.includes("Quran data provided by Quran Foundation"));
    assert.equal(yasin.includes("Zaidan"), false);
    assert.equal(/<script\b/i.test(yasin), false);
    assert.ok(yasin.includes('lang="tr"'));
    assert.match(yasin, /id="vers-1"/);
    assert.match(yasin, /id="vers-83"/);
    assert.ok(yasin.includes("Yâsîn."));
    // Kein arabischer Vers-Text und keine deutsche API-Übersetzung auf der Seite.
    assert.equal(yasin.includes("بِسْمِ"), false);
    assert.equal(yasin.includes("Im Namen Allahs, des Allerbarmers, des Barmherzigen."), false);
    assert.equal(yasin.includes("class=\"ayah-ar\""), false);
    assert.equal(yasin.includes("class=\"ayah-de\""), false);

    const fatiha = read("sure/1-al-fatihah.html");
    assert.ok(fatiha.includes("Rahmân, Rahîm Allahın ismiyle"));
    assert.equal(fatiha.includes("بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ"), false);
    assert.equal(fatiha.includes("Im Namen Allahs, des Allerbarmers, des Barmherzigen."), false);
  });

  it("steht in sitemap und Startseite", () => {
    const sitemap = read("sitemap.xml");
    assert.ok(sitemap.includes(`<loc>${SURAH_INDEX_CANONICAL}</loc>`));
    for (const surah of SURAHS) {
      assert.ok(sitemap.includes(`<loc>${surahCanonicalUrl(surah)}</loc>`), surah.id);
    }
    const home = read("index.html");
    assert.match(home, /href="\.\/sure\/"/);
    assert.ok(home.includes(`<meta property="og:image" content="${OG_IMAGE_CANONICAL}" />`));
    assert.ok(home.includes('name="twitter:card" content="summary_large_image"'));
  });

  it("baut die Seiten nur aus Elmalılı und Suren-Metadaten", async () => {
    const script = read("scripts/build-surah-pages.mjs");
    assert.equal(script.includes("seo-verses"), false);
    assert.equal(script.includes("--fetch"), false);
    assert.equal(script.includes("uthmani"), false);
    assert.equal(script.includes("TRANSLATION_ID"), false);
    assert.equal(/fetchJson|fetchSurahBundle/.test(script), false);
    assert.ok(script.includes("tr-elmalili"));
    assert.ok(script.includes("nutzungsbedingungen.html"));
    assert.ok(script.includes("quran-im-auto-hoeren"));
    assert.equal(script.includes("quran-im-tesla-hoeren"), false);
  });

  it("verlinkt Nutzung auf allen Surenseiten", () => {
    for (const surah of SURAHS) {
      const html = read(`sure/${surahPageFile(surah)}`);
      assert.ok(html.includes('href="../nutzungsbedingungen.html">Nutzung</a>'), surah.id);
    }
  });

  it("dunkelt Suren-Seiten nicht mit der Mitlesen-Opacity ab", () => {
    const css = read("css/app.css");
    assert.match(css, /#quran-stage \.ayah\s*\{[^}]*opacity:\s*0\.28/s);
    assert.match(css, /\.surah-page \.ayah\s*\{[^}]*opacity:\s*1/s);
    assert.equal(/^\.ayah\s*\{[^}]*opacity:\s*0\.28/m.test(css), false);
  });
});
