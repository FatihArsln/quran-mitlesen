import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const root = path.resolve(import.meta.dirname, "..");

function read(name) {
  return fs.readFileSync(path.join(root, name), "utf8");
}

const DOC_HOSTS = new Set([
  "docs.github.com",
  "www.dataprivacyframework.gov",
  "quran.com",
  "www.ldi.nrw.de",
  "www.cloudflare.com",
  "www.netlify.com",
  "github.com",
  "bunny.net",
  "opendua.org",
  "creativecommons.org",
  "www.kuran-meali.com.tr",
  "archive.org",
  "qurancar.de",
]);

const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src https://text.qurancar.com https://api.quran.com; media-src https://verses.quran.com https://mirrors.quranicaudio.com; base-uri 'self'; object-src 'none'; form-action 'none'";

describe("Rechtstexte", () => {
  it("nennt die Angaben aus dem Impressum und erfindet keine Telefonnummer", () => {
    const text = read("impressum.html");
    for (const needle of [
      "§ 5 DDG und § 18 Abs. 1 MStV",
      "Fatih Arslan",
      "Flensburger Str. 6",
      "33605 Bielefeld",
      "info@klaryo.de",
      "Diese Seite ist ein privates, nicht kommerzielles Projekt ohne Werbung.",
      "QuranCar ist unabhängig und steht in keiner Verbindung zu den in der Auswahl genannten Autoherstellern, zum Beispiel Tesla und Xpeng. Die genannten Marken sind Eigentum ihrer jeweiligen Inhaber.",
      "Bitte nicht während der Fahrt bedienen. Die Seite ist nur im Stand bzw. für Beifahrer gedacht.",
      "Haftung für Inhalte",
      "Haftung für Links",
      "Arabischer Qurantext, die deutsche Übersetzung und Rezitationen stammen von der Quran Foundation (Quran.com).",
    ]) {
      assert.ok(text.includes(needle), needle);
    }
    assert.equal(text.includes("Gewinnerzielungsabsicht"), false);
    assert.equal(text.includes("Handelsregister"), false);
    assert.equal(text.includes("Umsatzsteuer"), false);
    assert.equal(text.includes("Rechtsverstöße geprüft"), false);
    assert.equal(text.includes("Übersetzungen"), false);
    assert.equal(/\b(tel|telefon|phone|fax)\b/i.test(text), false);
  });

  it("beschreibt nur die tatsächliche Verarbeitung", () => {
    const text = read("datenschutz.html");
    for (const needle of [
      "Fatih Arslan",
      "Flensburger Str. 6",
      "info@klaryo.de",
      "GitHub Pages",
      "GitHub, Inc.",
      "IP-Adresse",
      "EU-US Data Privacy Framework",
      "https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement",
      "api.quran.com",
      "verses.quran.com",
      "mirrors.quranicaudio.com",
      "Art. 6 Abs. 1 lit. f DSGVO",
      "https://quran.com/privacy",
      "quran-mitlesen.offset",
      "quran-mitlesen.reciter",
      "quran-mitlesen.translation",
      "quran-mitlesen.intro",
      "quran-mitlesen.car",
      "quran-mitlesen.scale",
      "nur diese elf Schlüssel",
      "quran-mitlesen.repeat",
      "quran-mitlesen.lang",
      "quran-mitlesen.theme",
      "elmalili",
      "Die türkische Übersetzung wird nicht bei Quran.com abgefragt.",
      "Beim Abspielen wird Ihre IP-Adresse an die Audioserver der Quran Foundation (USA) übermittelt.",
      "Netlify, Inc.",
      "https://www.netlify.com/privacy/",
      "text.qurancar.com",
      "Ein Angemessenheitsbeschluss oder geeignete Garantien für diese Übermittlung sind mir nicht bekannt.",
      "Die Übermittlung erfolgt nur, wenn Sie eine Sure laden oder abspielen.",
      "Einzelne Knoten können außerhalb der EU stehen, auch in den USA.",
      "setzt keine Cookies",
      "Auskunft",
      "Berichtigung",
      "Löschung",
      "Einschränkung",
      "Widerspruch",
      "LDI NRW",
      "https://www.ldi.nrw.de/",
      "https://www.dataprivacyframework.gov/participant/5666",
      "Cloudflare",
      "Bunny CDN",
      "nicht bekannt",
      "nach den Angaben des Anbieters",
      "nach den Angaben der Anbieter",
      "§ 25 Abs. 2 Nr. 2 TDDDG",
      "E-Mail",
      "Art. 6 Abs. 1 lit. c DSGVO",
    ]) {
      assert.ok(text.includes(needle), needle);
    }
    assert.equal(/youtube|lrclib|googleapis|gstatic|analytics|cookie-banner/i.test(text), false);
    assert.equal(text.includes("Art. 49"), false);
    assert.equal(text.includes("Diyanet"), false);
    assert.equal(text.includes("tesla-karaoke"), false);
    assert.ok(text.includes("elf Einträge (neun Einstellungen, die zuletzt gehörte Stelle und die als gekonnt gemerkten Gebetstexte)"));
    assert.equal(text.includes("neun Einträge") || text.includes("zehn Einträge"), false);
    const keys = [...text.matchAll(/<code>(quran-mitlesen\.[a-z]+)<\/code>/g)].map((match) => match[1]);
    assert.deepEqual(keys, [
      "quran-mitlesen.offset",
      "quran-mitlesen.reciter",
      "quran-mitlesen.translation",
      "quran-mitlesen.intro",
      "quran-mitlesen.car",
      "quran-mitlesen.scale",
      "quran-mitlesen.lang",
      "quran-mitlesen.theme",
      "quran-mitlesen.repeat",
      "quran-mitlesen.resume",
      "quran-mitlesen.namaz",
    ]);
    assert.equal(keys.length, 11);
    const readme = read("README.md");
    assert.ok(readme.includes("Im Browser gespeichert bleiben elf Werte"));
    assert.equal(readme.includes("der Versatz, der Rezitator, die Übersetzung und die zuletzt gespielte Stelle"), false);
  });

  it("nennt Übersetzungen, Rezitatoren und die OFL-Schriften", () => {
    const text = read("quellen.html");
    for (const needle of [
      "Quran data provided by Quran Foundation",
      "Frank Bubenheim",
      "Nadeem Elyas",
      "Anzeige über die API der Quran Foundation (Ressource 27).",
      "Türkçe: Elmalılı Muhammed Hamdi Yazır (1878–1942), Hak Dini Kur'an Dili, Erstausgabe Istanbul 1935–1938. Originaltext (nicht vereinfacht / sadeleştirilmemiş). Der Autor ist 1942 gestorben; das Werk ist gemeinfrei.",
      "elmaliliorj",
      "Stichproben und einzelne Stellen (u. a. 17:50–51, 2:48, 2:51, 22:65) wurden anhand des Scans auf",
      "https://archive.org/details/ElmaliliKuranTefsiri",
      "Arabischer Text, die deutsche Übersetzung, Wortzeiten",
      "https://www.kuran-meali.com.tr/",
      "König-Fahd-Komplex zum Druck vom Qur'an in Medina",
      "King Fahd Complex for the Printing of the Holy Qur'an",
      "Mishari Rashid al-Afasy",
      "Mahmud Khalil al-Husary",
      "quran-align",
      "Collin Fair",
      "Manrope",
      "Scheherazade New",
      "SIL Open Font License",
      "./fonts/OFL-Manrope.txt",
      "./fonts/OFL-ScheherazadeNew.txt",
      "api.quran.com",
      "verses.quran.com",
      "mirrors.quranicaudio.com",
      "og-qurancar.jpg",
      "Eigenentwicklung / selbst erstellte Vorschaugrafik für QuranCar",
      "ohne fremde Logos oder Stock-Material",
    ]) {
      assert.ok(text.includes(needle), needle);
    }
    assert.equal(text.includes("Diyanet"), false);
    assert.equal(text.includes("geprüft gegen den Scan"), false);
    assert.equal(text.includes("Übersetzungen"), false);
    assert.equal(text.includes("Ressource 77"), false);
    assert.equal(text.includes("/resources/translations/27/info"), false);
    assert.equal(fs.existsSync(path.join(root, "fonts/OFL-Manrope.txt")), true);
    assert.equal(fs.existsSync(path.join(root, "fonts/OFL-ScheherazadeNew.txt")), true);
  });

  it("verlinkt relativ und lädt kein fremdes Skript", () => {
    const index = read("index.html");
    assert.match(index, /href="\.\/impressum\.html"/);
    assert.match(index, /href="\.\/datenschutz\.html"/);
    assert.match(index, /href="\.\/quellen\.html"/);
    assert.match(index, /href="\.\/nutzungsbedingungen\.html"/);
    assert.match(index, /href="\.\/sure\/"/);
    assert.equal(fs.existsSync(path.join(root, "favicon.ico")), true);
    assert.equal(fs.existsSync(path.join(root, "og-qurancar.jpg")), true);
    const canonical = {
      "index.html": "https://qurancar.de/",
      "impressum.html": "https://qurancar.de/impressum.html",
      "datenschutz.html": "https://qurancar.de/datenschutz.html",
      "quellen.html": "https://qurancar.de/quellen.html",
      "nutzungsbedingungen.html": "https://qurancar.de/nutzungsbedingungen.html",
    };
    for (const name of ["index.html", "impressum.html", "datenschutz.html", "quellen.html", "nutzungsbedingungen.html"]) {
      const text = read(name);
      assert.match(text, /rel="icon" href="\.\/favicon\.ico"/);
      assert.match(text, /<meta name="referrer" content="no-referrer" \/>/);
      assert.match(text, /<meta name="description" content="[^"]+" \/>/);
      assert.ok(text.includes(`<link rel="canonical" href="${canonical[name]}" />`), name);
    }
    const robots = read("robots.txt");
    assert.match(robots, /^User-agent: \*$/m);
    assert.match(robots, /^Allow: \/$/m);
    assert.match(robots, /^Sitemap: https:\/\/qurancar\.de\/sitemap\.xml$/m);
    const sitemap = read("sitemap.xml");
    for (const href of Object.values(canonical)) assert.ok(sitemap.includes(`<loc>${href}</loc>`), href);
    assert.ok(sitemap.includes("<loc>https://qurancar.de/sure/</loc>"));
    for (const name of ["impressum.html", "datenschutz.html", "quellen.html", "nutzungsbedingungen.html", "index.html"]) {
      const text = read(name);
      assert.ok(text.includes(CSP), `${name} CSP`);
      assert.equal(text.includes("unsafe-inline"), false, name);
      assert.equal(/<script\b/i.test(text) && name !== "index.html", false, name);
      for (const match of text.matchAll(/(?:^|[\s])href="([^"]+)"/g)) {
        const href = match[1];
        if (href.startsWith("mailto:") || href.startsWith("./") || href.startsWith("#")) continue;
        const host = new URL(href).hostname;
        assert.ok(DOC_HOSTS.has(host), `${name} → ${host}`);
      }
    }
  });
});
