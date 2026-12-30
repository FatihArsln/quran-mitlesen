import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const root = path.resolve(import.meta.dirname, "..");
const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src https://text.qurancar.com https://api.quran.com; media-src https://verses.quran.com https://mirrors.quranicaudio.com; base-uri 'self'; object-src 'none'; form-action 'none'";
const OG_IMAGE = "https://qurancar.de/og-qurancar.jpg";
const HREFLANG = [
  '<link rel="alternate" hreflang="de" href="https://qurancar.de/quran-im-auto-hoeren/" />',
  '<link rel="alternate" hreflang="en" href="https://qurancar.de/listen-to-quran-in-car/" />',
  '<link rel="alternate" hreflang="tr" href="https://qurancar.de/arabada-kuran-dinle/" />',
  '<link rel="alternate" hreflang="x-default" href="https://qurancar.de/quran-im-auto-hoeren/" />',
];

const PAGES = [
  {
    file: "quran-im-auto-hoeren/index.html",
    url: "https://qurancar.de/quran-im-auto-hoeren/",
    lang: "de",
    locale: "de_DE",
    title: "Quran im Auto hören und mitlesen · QuranCar",
    heading: "Quran im Auto hören und mitlesen",
    cta: 'class="landing-cta" href="../">Jetzt QuranCar öffnen</a>',
    safety: "Bitte nicht während der Fahrt bedienen (StVO). QuranCar ist nur im Stand bzw. für Beifahrer gedacht.",
    disclaimer:
      "QuranCar ist ein privates, unabhängiges Projekt und steht in keiner Verbindung zu Tesla, Inc., XPeng Inc. oder anderen genannten Autoherstellern. „Tesla“ und „Xpeng“ sind geschützte Marken der jeweiligen Rechteinhaber.",
    features: ["114 Suren", "12 Rezitatoren", "Wort-für-Wort-Markierung", "Bubenheim", "Elyas", "Elmalılı", "Originaltext"],
    currentLang: "Deutsch",
    switchHrefs: ['href="./"', 'href="../listen-to-quran-in-car/"', 'href="../arabada-kuran-dinle/"'],
    forbidden: [/umschrift/i, /transliterat/i, /latince okunuş/i],
  },
  {
    file: "listen-to-quran-in-car/index.html",
    url: "https://qurancar.de/listen-to-quran-in-car/",
    lang: "en",
    locale: "en_US",
    title: "Listen to and read along with the Quran in your car · QuranCar",
    heading: "Listen to and read along with the Quran in your car",
    cta: 'class="landing-cta" href="../">Open QuranCar now</a>',
    safety: "Please do not operate while driving. QuranCar is intended for use only while parked or by passengers.",
    disclaimer:
      "QuranCar is a private, independent project and is not affiliated with Tesla, Inc., XPeng Inc., or any other named car manufacturer. “Tesla” and “Xpeng” are trademarks of their respective owners.",
    features: ["114 surahs", "12 reciters", "Word-by-word highlighting", "Bubenheim", "Elyas", "Elmalılı", "original text"],
    currentLang: "English",
    switchHrefs: ['href="../quran-im-auto-hoeren/"', 'href="./"', 'href="../arabada-kuran-dinle/"'],
    forbidden: [/transliterat/i, /latin transcription/i],
  },
  {
    file: "arabada-kuran-dinle/index.html",
    url: "https://qurancar.de/arabada-kuran-dinle/",
    lang: "tr",
    locale: "tr_TR",
    title: "Arabada Kur'an dinle ve okuyarak takip et · QuranCar",
    heading: "Arabada Kur'an dinle ve okuyarak takip et",
    cta: `class="landing-cta" href="../">QuranCar'ı şimdi aç</a>`,
    safety: "Lütfen sürüş sırasında kullanmayın. QuranCar yalnızca park halindeyken veya yolcular için tasarlanmıştır.",
    disclaimer:
      "QuranCar özel, bağımsız bir projedir ve Tesla, Inc., XPeng Inc. veya adı geçen diğer otomobil üreticileriyle hiçbir bağlantısı yoktur. „Tesla“ ve „Xpeng“, ilgili hak sahiplerinin tescilli markalarıdır.",
    features: ["114 sure", "12 kâri", "kelime kelime takip", "Bubenheim", "Elyas", "Elmalılı", "orijinal"],
    currentLang: "Türkçe",
    switchHrefs: ['href="../quran-im-auto-hoeren/"', 'href="../listen-to-quran-in-car/"', 'href="./"'],
    forbidden: [/transliterat/i, /latince okunuş/i, /latin okunuş/i],
  },
];

const REDIRECTS = [
  {
    file: "quran-im-tesla-hoeren/index.html",
    target: "https://qurancar.de/quran-im-auto-hoeren/",
  },
  {
    file: "listen-to-quran-in-tesla/index.html",
    target: "https://qurancar.de/listen-to-quran-in-car/",
  },
  {
    file: "teslada-kuran-dinle/index.html",
    target: "https://qurancar.de/arabada-kuran-dinle/",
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

function assertNoBrandInSeoSurface(html, name) {
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1] || "";
  const ogTitle = html.match(/property="og:title" content="([^"]*)"/)?.[1] || "";
  const twitterTitle = html.match(/name="twitter:title" content="([^"]*)"/)?.[1] || "";
  const h1 = html.match(/<h1>([^<]*)<\/h1>/)?.[1] || "";
  for (const value of [title, ogTitle, twitterTitle, h1]) {
    assert.equal(/tesla|xpeng/i.test(value), false, `${name}: ${value}`);
  }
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
    assert.match(home, /id="car-landing-link"/);
    assert.match(home, /href="\.\/quran-im-auto-hoeren\/"/);
    assert.match(home, /data-i18n="app.carLanding"/);
    assert.match(home, /data-i18n-href="app.carLandingHref"/);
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
      assertNoBrandInSeoSurface(html, page.file);
      assert.ok(html.includes(`<h1>${page.heading}</h1>`), page.file);
      assert.ok(html.includes(page.cta), page.file);
      for (const needle of page.features) assert.ok(html.includes(needle), `${page.file} ${needle}`);
      assert.ok(html.includes(page.safety), page.file);
      assert.ok(html.includes(page.disclaimer), page.file);
      assert.ok(html.includes('href="../"'), page.file);
      assert.ok(html.includes('href="../impressum.html"'), page.file);
      assert.ok(html.includes('href="../datenschutz.html"'), page.file);
      assert.ok(html.includes('href="../quellen.html"'), page.file);
      assert.ok(html.includes('href="../nutzungsbedingungen.html"'), page.file);
      assert.ok(html.includes('href="../css/app.css"'), page.file);
      assert.ok(html.includes('href="../css/landing.css"'), page.file);
      for (const pattern of page.forbidden) assert.equal(pattern.test(html), false, `${page.file} ${pattern}`);
      assert.equal(html.includes("Tesla-Logo") || html.includes("tesla.com"), false, page.file);
    }
    assert.equal(fs.existsSync(path.join(root, "css/landing.css")), true);
    const css = read("css/landing.css");
    assert.equal(/url\(\s*['"]?https?:/i.test(css), false);
  });

  it("nimmt die drei Landingpages in die Sitemap auf und lässt die alten Tesla-URLs weg", () => {
    const sitemap = read("sitemap.xml");
    for (const page of PAGES) assert.ok(sitemap.includes(`<loc>${page.url}</loc>`), page.url);
    for (const redirect of REDIRECTS) {
      assert.equal(sitemap.includes(redirect.file.replace("/index.html", "/")), false, redirect.file);
    }
    assert.equal(sitemap.includes("quran-im-tesla-hoeren"), false);
    assert.equal(sitemap.includes("listen-to-quran-in-tesla"), false);
    assert.equal(sitemap.includes("teslada-kuran-dinle"), false);
  });

  it("leitet die alten Tesla-Pfade per Refresh und Canonical um", () => {
    for (const redirect of REDIRECTS) {
      const html = read(redirect.file);
      assert.ok(html.includes(CSP), redirect.file);
      assert.match(html, /<meta name="referrer" content="no-referrer" \/>/);
      assert.match(html, /<meta name="robots" content="noindex, follow" \/>/);
      assert.ok(html.includes(`<meta http-equiv="refresh" content="0; url=${redirect.target}" />`), redirect.file);
      assert.ok(html.includes(`<link rel="canonical" href="${redirect.target}" />`), redirect.file);
      assert.ok(html.includes(`href="${redirect.target}"`), redirect.file);
      assert.equal(/<script\b/i.test(html), false, redirect.file);
      assert.equal(html.includes("unsafe-inline"), false, redirect.file);
    }
  });

  it("lokalisiert den Auto-Link in der Startseite", async () => {
    globalThis.document = { documentElement: {}, querySelectorAll: () => [] };
    const { setLang, t } = await import("../js/i18n.js");
    setLang("de");
    assert.equal(t("app.carLanding"), "Im Auto");
    assert.equal(t("app.carLandingHref"), "./quran-im-auto-hoeren/");
    setLang("en");
    assert.equal(t("app.carLanding"), "In car");
    assert.equal(t("app.carLandingHref"), "./listen-to-quran-in-car/");
    setLang("tr");
    assert.equal(t("app.carLanding"), "Arabada");
    assert.equal(t("app.carLandingHref"), "./arabada-kuran-dinle/");
    const i18n = read("js/i18n.js");
    assert.ok(i18n.includes("[data-i18n-href]"));
  });
});
