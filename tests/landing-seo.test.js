import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const root = path.resolve(import.meta.dirname, "..");
const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src https://api.quran.com; media-src https://verses.quran.com https://mirrors.quranicaudio.com; base-uri 'self'; object-src 'none'; form-action 'none'";
const LANDING = "quran-im-tesla-hoeren/index.html";
const LANDING_URL = "https://qurancar.de/quran-im-tesla-hoeren/";
const OG_IMAGE = "https://qurancar.de/og-qurancar.jpg";
const SAFETY = "Bitte nicht während der Fahrt bedienen. QuranCar ist nur im Stand bzw. für Beifahrer gedacht.";
const DISCLAIMER =
  "QuranCar ist ein privates, unabhängiges Projekt und steht in keiner Verbindung zu Tesla, Inc. oder anderen genannten Autoherstellern. „Tesla“ ist eine geschützte Marke der jeweiligen Rechteinhaber.";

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

function assertShareTags(html, { url, title }) {
  assert.ok(html.includes(CSP), "CSP");
  assert.match(html, /<meta name="referrer" content="no-referrer" \/>/);
  assert.ok(html.includes(`<link rel="canonical" href="${url}" />`));
  assert.match(html, /<meta name="description" content="[^"]+" \/>/);
  assert.ok(html.includes('<meta property="og:type" content="website" />'));
  assert.ok(html.includes('<meta property="og:site_name" content="QuranCar" />'));
  assert.ok(html.includes('<meta property="og:locale" content="de_DE" />'));
  assert.ok(html.includes(`<meta property="og:title" content="${title}" />`));
  assert.ok(html.includes(`<meta property="og:url" content="${url}" />`));
  assert.ok(html.includes(`<meta property="og:image" content="${OG_IMAGE}" />`));
  assert.ok(html.includes('<meta property="og:image:width" content="1200" />'));
  assert.ok(html.includes('<meta property="og:image:height" content="630" />'));
  assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image" />'));
  assert.ok(html.includes(`<meta name="twitter:title" content="${title}" />`));
  assert.ok(html.includes(`<meta name="twitter:image" content="${OG_IMAGE}" />`));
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
    });
    assert.match(home, /href="\.\/quran-im-tesla-hoeren\/"/);
    assert.equal(home.includes("Umschrift"), false);
    assert.equal(/lateinische Umschrift|transliterat/i.test(home), false);
  });

  it("hält die Landingpage CSP-konform, ohne Skript und ohne Umschrift-Behauptung", () => {
    const html = read(LANDING);
    assertShareTags(html, {
      url: LANDING_URL,
      title: "Quran im Tesla hören und mitlesen · QuranCar",
    });
    assertNoInlineAssets(html, LANDING);
    assert.match(html, /<h1>Quran im Tesla hören und mitlesen<\/h1>/);
    assert.ok(html.includes('class="landing-cta" href="../">Jetzt QuranCar öffnen</a>'));
    assert.ok(html.includes("114 Suren"));
    assert.ok(html.includes("12 Rezitatoren"));
    assert.ok(html.includes("Wort-für-Wort-Markierung"));
    assert.ok(html.includes("Bubenheim"));
    assert.ok(html.includes("Elyas"));
    assert.ok(html.includes("Elmalılı"));
    assert.ok(html.includes("Originaltext"));
    assert.ok(html.includes("ohne Werbung"));
    assert.ok(html.includes("ohne Konto"));
    assert.ok(html.includes("ohne App"));
    assert.ok(html.includes(SAFETY));
    assert.ok(html.includes(DISCLAIMER));
    assert.ok(html.includes('href="../impressum.html"'));
    assert.ok(html.includes('href="../datenschutz.html"'));
    assert.ok(html.includes('href="../quellen.html"'));
    assert.ok(html.includes('href="../css/app.css"'));
    assert.ok(html.includes('href="../css/landing.css"'));
    assert.equal(html.includes("Umschrift"), false);
    assert.equal(/lateinische Umschrift|transliterat/i.test(html), false);
    assert.equal(html.includes("Tesla-Logo") || html.includes("tesla.com"), false);
    assert.equal(fs.existsSync(path.join(root, "css/landing.css")), true);
    const css = read("css/landing.css");
    assert.equal(/url\(\s*['"]?https?:/i.test(css), false);
  });

  it("nimmt die Landingpage in die Sitemap auf", () => {
    const sitemap = read("sitemap.xml");
    assert.ok(sitemap.includes(`<loc>${LANDING_URL}</loc>`));
  });
});
