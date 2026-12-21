import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const root = path.resolve(import.meta.dirname, "..");
const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src https://api.quran.com; media-src https://verses.quran.com https://mirrors.quranicaudio.com; base-uri 'self'; object-src 'none'; form-action 'none'";
const OG_IMAGE = "https://qurancar.de/og-qurancar.jpg";
const HREFLANG = [
  '<link rel="alternate" hreflang="de" href="https://qurancar.de/quran-im-tesla-hoeren/" />',
  '<link rel="alternate" hreflang="en" href="https://qurancar.de/listen-to-quran-in-tesla/" />',
  '<link rel="alternate" hreflang="tr" href="https://qurancar.de/teslada-kuran-dinle/" />',
  '<link rel="alternate" hreflang="x-default" href="https://qurancar.de/quran-im-tesla-hoeren/" />',
];

const PAGES = [
  {
    file: "quran-im-tesla-hoeren/index.html",
    url: "https://qurancar.de/quran-im-tesla-hoeren/",
    lang: "de",
    locale: "de_DE",
    title: "Quran im Tesla hören und mitlesen · QuranCar",
    heading: "Quran im Tesla hören und mitlesen",
    cta: 'class="landing-cta" href="../">Jetzt QuranCar öffnen</a>',
    safety: "Bitte nicht während der Fahrt bedienen. QuranCar ist nur im Stand bzw. für Beifahrer gedacht.",
    disclaimer:
      "QuranCar ist ein privates, unabhängiges Projekt und steht in keiner Verbindung zu Tesla, Inc. oder anderen genannten Autoherstellern. „Tesla“ ist eine geschützte Marke der jeweiligen Rechteinhaber.",
    features: ["114 Suren", "12 Rezitatoren", "Wort-für-Wort-Markierung", "Bubenheim", "Elyas", "Elmalılı", "Originaltext"],
    currentLang: "Deutsch",
    switchHrefs: ['href="./"', 'href="../listen-to-quran-in-tesla/"', 'href="../teslada-kuran-dinle/"'],
    forbidden: [/umschrift/i, /transliterat/i, /latince okunuş/i],
  },
  {
    file: "listen-to-quran-in-tesla/index.html",
    url: "https://qurancar.de/listen-to-quran-in-tesla/",
    lang: "en",
    locale: "en_US",
    title: "Listen to and read along with the Quran in your Tesla · QuranCar",
    heading: "Listen to and read along with the Quran in your Tesla",
    cta: 'class="landing-cta" href="../">Open QuranCar now</a>',
    safety: "Please do not operate while driving. QuranCar is intended for use only while parked or by passengers.",
    disclaimer:
      "QuranCar is a private, independent project and is not affiliated with Tesla, Inc. or any other named car manufacturer. “Tesla” is a trademark of its respective owners.",
    features: ["114 surahs", "12 reciters", "Word-by-word highlighting", "Bubenheim", "Elyas", "Elmalılı", "original text"],
    currentLang: "English",
    switchHrefs: ['href="../quran-im-tesla-hoeren/"', 'href="./"', 'href="../teslada-kuran-dinle/"'],
    forbidden: [/transliterat/i, /latin transcription/i],
  },
  {
    file: "teslada-kuran-dinle/index.html",
    url: "https://qurancar.de/teslada-kuran-dinle/",
    lang: "tr",
    locale: "tr_TR",
    title: "Tesla'da Kur'an dinle ve okuyarak takip et · QuranCar",
    heading: "Tesla'da Kur'an dinle ve okuyarak takip et",
    cta: `class="landing-cta" href="../">QuranCar'ı şimdi aç</a>`,
    safety: "Lütfen sürüş sırasında kullanmayın. QuranCar yalnızca park halindeyken veya yolcular için tasarlanmıştır.",
    disclaimer:
      "QuranCar özel, bağımsız bir projedir ve Tesla, Inc. veya adı geçen diğer otomobil üreticileriyle hiçbir bağlantısı yoktur. „Tesla“, ilgili hak sahiplerinin tescilli markasıdır.",
    features: ["114 sure", "12 kâri", "kelime kelime takip", "Bubenheim", "Elyas", "Elmalılı", "orijinal"],
    currentLang: "Türkçe",
    switchHrefs: ['href="../quran-im-tesla-hoeren/"', 'href="../listen-to-quran-in-tesla/"', 'href="./"'],
    forbidden: [/transliterat/i, /latince okunuş/i, /latin okunuş/i],
  },
];

function read(relative) {
  return fs.readFileSync(path.join(root, relative), "utf8");
}

function jpegSize(buffer) {
  assert.equal(buffer[0], 0xff);
  assert.equal(buffer[1], 0xd8);
  let offset = 2;
  while (offset < buffer.length) {
    assert.equal(buffer[offset], 0xff);
    const marker = buffer[offset + 1];
    const size = buffer.readUInt16BE(offset + 2);
    if (marker >= 0xc0 && marker <= 0xc3) {
      return { height: buffer.readUInt16BE(offset + 5), width: buffer.readUInt16BE(offset + 7) };
    }
    offset += 2 + size;
  }
  throw new Error("jpeg-size-missing");
}

function assertNoInlineAssets(html, name) {
  assert.equal(/<style\b/i.test(html), false, `${name} inline style`);
  assert.equal(/\sstyle="/i.test(html), false, `${name} style attribute`);
  assert.equal(/<script\b/i.test(html), false, `${name} script`);
  assert.equal(html.includes("unsafe-inline"), false, name);
}

function assertShareTags(html, { url, title, locale }) {
  assert.ok(html.includes(CSP), "CSP");
  assert.match(html, /<meta name="referrer" content="no-referrer" \/>/);
  assert.ok(html.includes(`<link rel="canonical" href="${url}" />`));
  assert.match(html, /<meta name="description" content="[^"]+" \/>/);
  assert.ok(html.includes('<meta property="og:type" content="website" />'));
  assert.ok(html.includes('<meta property="og:site_name" content="QuranCar" />'));
  assert.ok(html.includes(`<meta property="og:locale" content="${locale}" />`));
  assert.ok(html.includes(`<meta property="og:title" content="${title}" />`));
  assert.ok(html.includes(`<meta property="og:url" content="${url}" />`));
  assert.ok(html.includes(`<meta property="og:image" content="${OG_IMAGE}" />`));
  assert.ok(html.includes('<meta property="og:image:width" content="1200" />'));
  assert.ok(html.includes('<meta property="og:image:height" content="630" />'));
  assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image" />'));
  assert.ok(html.includes(`<meta name="twitter:title" content="${title}" />`));
  assert.ok(html.includes(`<meta name="twitter:image" content="${OG_IMAGE}" />`));
}

function assertHreflang(html) {
  for (const tag of HREFLANG) assert.ok(html.includes(tag), tag);
}

function assertLanguageSwitcher(html, page) {
  assert.ok(html.includes('class="landing-langs"'), page.file);
  assert.ok(html.includes(">Deutsch</a>"), page.file);
  assert.ok(html.includes(">English</a>"), page.file);
  assert.ok(html.includes(">Türkçe</a>"), page.file);
  assert.match(html, new RegExp(`aria-current="page"[^>]*>${page.currentLang}<`));
  for (const href of page.switchHrefs) assert.ok(html.includes(href), `${page.file} ${href}`);
}

describe("SEO-Landingpage und Link-Vorschau", () => {
  it("liefert ein lokales 1200×630-Vorschaubild", () => {
    const file = path.join(root, "og-qurancar.jpg");
    assert.equal(fs.existsSync(file), true);
    const size = jpegSize(fs.readFileSync(file));
    assert.deepEqual(size, { width: 1200, height: 630 });
  });

  it("setzt Open Graph und Twitter Cards auf der Startseite", () => {
    const home = read("index.html");
    assertShareTags(home, {
      url: "https://qurancar.de/",
      title: "QuranCar – Quran im Auto hören und mitlesen",
      locale: "de_DE",
    });
    assert.match(home, /id="tesla-landing-link"/);
    assert.match(home, /href="\.\/quran-im-tesla-hoeren\/"/);
    assert.match(home, /data-i18n="app.teslaLanding"/);
    assert.match(home, /data-i18n-href="app.teslaLandingHref"/);
    assert.equal(home.includes("Umschrift"), false);
    assert.equal(/lateinische Umschrift|transliterat/i.test(home), false);
  });

  it("hält alle drei Landingpages CSP-konform, ohne Skript und ohne Umschrift-Behauptung", () => {
    for (const page of PAGES) {
      const html = read(page.file);
      assert.ok(html.includes(`<html lang="${page.lang}">`), page.file);
      assertShareTags(html, page);
      assertHreflang(html);
      assertLanguageSwitcher(html, page);
      assertNoInlineAssets(html, page.file);
      assert.ok(html.includes(`<h1>${page.heading}</h1>`), page.file);
      assert.ok(html.includes(page.cta), page.file);
      for (const needle of page.features) assert.ok(html.includes(needle), `${page.file} ${needle}`);
      assert.ok(html.includes(page.safety), page.file);
      assert.ok(html.includes(page.disclaimer), page.file);
      assert.ok(html.includes('href="../"'), page.file);
      assert.ok(html.includes('href="../impressum.html"'), page.file);
      assert.ok(html.includes('href="../datenschutz.html"'), page.file);
      assert.ok(html.includes('href="../quellen.html"'), page.file);
      assert.ok(html.includes('href="../css/app.css"'), page.file);
      assert.ok(html.includes('href="../css/landing.css"'), page.file);
      for (const pattern of page.forbidden) assert.equal(pattern.test(html), false, `${page.file} ${pattern}`);
      assert.equal(html.includes("Tesla-Logo") || html.includes("tesla.com"), false, page.file);
    }
    assert.equal(fs.existsSync(path.join(root, "css/landing.css")), true);
    const css = read("css/landing.css");
    assert.equal(/url\(\s*['"]?https?:/i.test(css), false);
  });

  it("nimmt die drei Landingpages in die Sitemap auf", () => {
    const sitemap = read("sitemap.xml");
    for (const page of PAGES) assert.ok(sitemap.includes(`<loc>${page.url}</loc>`), page.url);
  });

  it("lokalisiert den Tesla-Link in der Startseite", async () => {
    globalThis.document = { documentElement: {}, querySelectorAll: () => [] };
    const { setLang, t } = await import("../js/i18n.js");
    setLang("de");
    assert.equal(t("app.teslaLanding"), "Im Tesla");
    assert.equal(t("app.teslaLandingHref"), "./quran-im-tesla-hoeren/");
    setLang("en");
    assert.equal(t("app.teslaLanding"), "In Tesla");
    assert.equal(t("app.teslaLandingHref"), "./listen-to-quran-in-tesla/");
    setLang("tr");
    assert.equal(t("app.teslaLanding"), "Tesla'da");
    assert.equal(t("app.teslaLandingHref"), "./teslada-kuran-dinle/");
    const i18n = read("js/i18n.js");
    assert.ok(i18n.includes("[data-i18n-href]"));
  });
});
