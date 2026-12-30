/**
 * Erzeugt die crawlbaren Suren-Seiten unter sure/ sowie sitemap.xml.
 *
 * Nur gemeinfreier Elmalılı-Text (data/tr-elmalili/) und Suren-Metadaten aus js/surahs.js.
 * Kein Quran-Foundation-Inhalt (kein arabischer Uthmani-Text, keine Bubenheim/Elyas-Übersetzung)
 * und kein Abruf von api.quran.com — das wäre nach den Developer Terms ein Build-Time-Bundle
 * bzw. Redistribution in einem öffentlichen Repository.
 *
 * Arabisch und Deutsch bleiben im interaktiven Mitlesen (Laufzeit über die API der Quran Foundation).
 *
 *   node scripts/build-surah-pages.mjs
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { SURAHS } from "../js/surahs.js";
import { indexElmalili } from "../js/elmalili.js";
import {
  OG_IMAGE_CANONICAL,
  SURAH_INDEX_CANONICAL,
  SURAH_INDEX_PATH,
  surahCanonicalUrl,
  surahPageFile,
  surahPagePath,
} from "../js/surah-pages.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://qurancar.de";
const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src https://text.qurancar.com https://api.quran.com; media-src https://verses.quran.com https://mirrors.quranicaudio.com; base-uri 'self'; object-src 'none'; form-action 'none'";

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/'/g, "&#39;");
}

async function loadElmaliliJson(chapter, root) {
  const raw = JSON.parse(await readFile(path.join(root, "data", "tr-elmalili", `${chapter}.json`), "utf8"));
  return indexElmalili(raw);
}

function socialMeta({ title, description, url, image = OG_IMAGE_CANONICAL }) {
  return [
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="QuranCar" />`,
    `<meta property="og:title" content="${escapeAttr(title)}" />`,
    `<meta property="og:description" content="${escapeAttr(description)}" />`,
    `<meta property="og:url" content="${escapeAttr(url)}" />`,
    `<meta property="og:image" content="${escapeAttr(image)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeAttr(title)}" />`,
    `<meta name="twitter:description" content="${escapeAttr(description)}" />`,
    `<meta name="twitter:image" content="${escapeAttr(image)}" />`,
  ].join("\n    ");
}

function pageShell({ lang = "de", title, description, canonical, stylesheet, bodyClass, body, icon }) {
  return `<!DOCTYPE html>
<html lang="${lang}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="color-scheme" content="dark" />
    <meta name="theme-color" content="#090a0e" />
    <meta name="referrer" content="no-referrer" />
    <meta name="description" content="${escapeAttr(description)}" />
    <link rel="canonical" href="${escapeAttr(canonical)}" />
    ${socialMeta({ title, description, url: canonical })}
    <meta
      http-equiv="Content-Security-Policy"
      content="${CSP}"
    />
    <title>${escapeHtml(title)}</title>
    <link rel="stylesheet" href="${stylesheet}" />
    <link rel="icon" href="${icon}" sizes="any" />
  </head>
  <body class="${bodyClass}">
${body}
  </body>
</html>
`;
}

/** Google zeigt Titel bis etwa 60 und Beschreibungen bis etwa 155 Zeichen. */
export const TITLE_MAX = 60;
export const DESCRIPTION_MAX = 155;

function firstThatFits(candidates, max) {
  return candidates.find((text) => [...text].length <= max) || candidates[candidates.length - 1];
}

function surahTitle(surah) {
  return firstThatFits([
    `Sure ${surah.simple} (${surah.turkish}) · Elmalılı & Mitlesen · QuranCar`,
    `Sure ${surah.simple} (${surah.turkish}) · Elmalılı · QuranCar`,
    `Sure ${surah.simple} (${surah.turkish}) · QuranCar`,
    `Sure ${surah.simple} · QuranCar`,
  ], TITLE_MAX);
}

function surahDescription(surah) {
  const name = `Sure ${surah.id} ${surah.simple} (${surah.turkish})`;
  return firstThatFits([
    `${name} auf Türkisch (Elmalılı, gemeinfrei), mit arabischem Text und deutscher Übersetzung zum Mitlesen – kostenlos auf QuranCar.`,
    `${name} auf Türkisch (Elmalılı), mit arabischem Text und deutscher Übersetzung zum Mitlesen – kostenlos auf QuranCar.`,
    `${name} auf Türkisch (Elmalılı), Arabisch und Deutsch zum Mitlesen – kostenlos auf QuranCar.`,
  ], DESCRIPTION_MAX);
}

function renderAyahs(surah, elmalili) {
  const items = [];
  for (let n = 1; n <= surah.verses; n += 1) {
    const tr = elmalili.get(n);
    const trText = tr?.text || "";
    const trRange = tr && tr.from !== tr.to ? ` (${tr.from}–${tr.to})` : "";
    items.push(`      <li class="ayah" id="vers-${n}">
        <p class="ayah-meta"><span class="ayah-num">${n}</span></p>
        <p class="ayah-tr" lang="tr"><span class="ayah-label">Türkçe${escapeHtml(trRange)}</span> ${escapeHtml(trText)}</p>
      </li>`);
  }
  return items.join("\n");
}

function pager(surah) {
  const prev = SURAHS.find((entry) => entry.id === surah.id - 1);
  const next = SURAHS.find((entry) => entry.id === surah.id + 1);
  const parts = [];
  if (prev) {
    parts.push(`<a href="./${surahPageFile(prev)}">‹ Sure ${prev.id} ${escapeHtml(prev.simple)}</a>`);
  } else {
    parts.push(`<span></span>`);
  }
  parts.push(`<a href="./index.html">Alle Suren</a>`);
  if (next) {
    parts.push(`<a href="./${surahPageFile(next)}">Sure ${next.id} ${escapeHtml(next.simple)} ›</a>`);
  } else {
    parts.push(`<span></span>`);
  }
  return `<nav class="surah-pager" aria-label="Suren">${parts.join("\n        ")}</nav>`;
}

function renderSurahPage(surah, elmalili) {
  const title = surahTitle(surah);
  const description = surahDescription(surah);
  const canonical = surahCanonicalUrl(surah);
  const readerHref = `../index.html?sure=${surah.id}`;
  const body = `    <article class="legal-doc surah-doc">
      <nav class="legal-links" aria-label="Navigation">
        <a href="../index.html">Zum Mitlesen</a>
        <a href="./index.html">Alle Suren</a>
        <a href="../quellen.html">Quellen</a>
        <a href="../impressum.html">Impressum</a>
        <a href="../datenschutz.html">Datenschutz</a>
        <a href="../nutzungsbedingungen.html">Nutzung</a>
      </nav>
      <header class="surah-header">
        <p class="surah-kicker">Sure ${surah.id}</p>
        <h1>Sure ${escapeHtml(surah.simple)} <span class="surah-ar-title" dir="rtl" lang="ar">${escapeHtml(surah.arabic)}</span></h1>
        <p class="surah-sub">${escapeHtml(surah.turkish)} · ${escapeHtml(surah.german)} · ${surah.verses} Verse</p>
        <p class="surah-lead">Hier steht die gemeinfreie türkische Übersetzung. Arabischen Text und deutsche Übersetzung öffnen Sie im Mitlesen.</p>
        <p class="surah-actions"><a class="surah-reader-link" href="${readerHref}">In QuranCar mitlesen (Arabisch &amp; Deutsch)</a></p>
      </header>
      ${pager(surah)}
      <ol class="ayah-list">
${renderAyahs(surah, elmalili)}
      </ol>
      ${pager(surah)}
      <section class="surah-sources" aria-labelledby="quellen-heading">
        <h2 id="quellen-heading">Quellen</h2>
        <ul>
          <li>
            Türkçe auf dieser Seite: Elmalılı Muhammed Hamdi Yazır (1878–1942), Hak Dini Kur'an Dili,
            Erstausgabe Istanbul 1935–1938. Originaltext (nicht vereinfacht / sadeleştirilmemiş). Gemeinfrei.
            Details und Korrekturhinweise unter <a href="../quellen.html">Quellen</a>.
          </li>
          <li>
            Arabischer Text und deutsche Übersetzung (Frank Bubenheim und Nadeem Elyas) werden nicht in diesem
            Repository gespeichert. Sie erscheinen nur im interaktiven Mitlesen über die API der
            Quran Foundation (Laufzeitabruf). Quran data provided by Quran Foundation.
          </li>
        </ul>
      </section>
    </article>`;

  return pageShell({
    title,
    description,
    canonical,
    stylesheet: "../css/app.css",
    icon: "../favicon.ico",
    bodyClass: "legal surah-page",
    body,
  });
}

function renderIndexPage() {
  const title = "Alle Suren · QuranCar";
  const description =
    "Übersicht aller 114 Suren: Namen und gemeinfreie türkische Übersetzung (Elmalılı). Arabischer Text und deutsche Übersetzung im interaktiven Mitlesen.";
  const links = SURAHS.map((surah) => {
    const href = `./${surahPageFile(surah)}`;
    return `        <li><a href="${href}"><span class="surah-index-no">${surah.id}</span> <span class="surah-index-ar" dir="rtl" lang="ar">${escapeHtml(surah.arabic)}</span> <span class="surah-index-names">${escapeHtml(surah.simple)} · ${escapeHtml(surah.turkish)} · ${escapeHtml(surah.german)}</span></a></li>`;
  }).join("\n");

  const body = `    <article class="legal-doc surah-doc">
      <nav class="legal-links" aria-label="Navigation">
        <a href="../index.html">Zum Mitlesen</a>
        <a href="./index.html" aria-current="page">Alle Suren</a>
        <a href="../quellen.html">Quellen</a>
        <a href="../impressum.html">Impressum</a>
        <a href="../datenschutz.html">Datenschutz</a>
        <a href="../nutzungsbedingungen.html">Nutzung</a>
      </nav>
      <h1>Alle Suren</h1>
      <p>
        Jede Sure hat eine eigene Seite mit Namen und der türkischen Übersetzung von Elmalılı (gemeinfrei).
        Arabischer Text und deutsche Übersetzung stehen im <a href="../index.html">Mitlesen</a>
        (Laufzeit über die API der Quran Foundation).
      </p>
      <ol class="surah-index-list">
${links}
      </ol>
    </article>`;

  return pageShell({
    title,
    description,
    canonical: SURAH_INDEX_CANONICAL,
    stylesheet: "../css/app.css",
    icon: "../favicon.ico",
    bodyClass: "legal surah-page",
    body,
  });
}

function renderSitemap(urls) {
  const rows = urls.map((loc) => `  <url><loc>${loc}</loc></url>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${rows}
</urlset>
`;
}

export async function buildSurahPages({ root = ROOT } = {}) {
  const outDir = path.join(root, "sure");
  await mkdir(outDir, { recursive: true });

  for (const surah of SURAHS) {
    const elmalili = await loadElmaliliJson(surah.id, root);
    for (let n = 1; n <= surah.verses; n += 1) {
      if (!elmalili.has(n)) throw new Error(`Sure ${surah.id}:${n} ohne Elmalılı-Text`);
      if (!String(elmalili.get(n).text || "").trim()) {
        throw new Error(`Sure ${surah.id}:${n} mit leerem Elmalılı-Text`);
      }
    }
    const html = renderSurahPage(surah, elmalili);
    await writeFile(path.join(outDir, surahPageFile(surah)), html, "utf8");
  }

  await writeFile(path.join(outDir, "index.html"), renderIndexPage(), "utf8");

  const urls = [
    `${SITE}/`,
    `${SITE}/impressum.html`,
    `${SITE}/datenschutz.html`,
    `${SITE}/quellen.html`,
    `${SITE}/nutzungsbedingungen.html`,
    // Landingpages (von Hand gepflegt), damit sie beim Neuerzeugen nicht verloren gehen.
    `${SITE}/namaz/`,
    `${SITE}/quran-im-auto-hoeren/`,
    `${SITE}/listen-to-quran-in-car/`,
    `${SITE}/arabada-kuran-dinle/`,
    SURAH_INDEX_CANONICAL,
    ...SURAHS.map((surah) => surahCanonicalUrl(surah)),
  ];
  await writeFile(path.join(root, "sitemap.xml"), renderSitemap(urls), "utf8");

  return {
    pages: SURAHS.length,
    index: SURAH_INDEX_PATH,
    sample: surahPagePath(SURAHS[35]),
  };
}

const isMain = process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (isMain) {
  buildSurahPages()
    .then((result) => {
      console.log(`Geschrieben: ${result.pages} Suren + ${result.index}`);
      console.log(`Beispiel: ${SITE}/${result.sample}`);
    })
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    });
}
