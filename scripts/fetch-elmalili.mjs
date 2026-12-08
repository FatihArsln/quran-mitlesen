/**
 * Holt Elmalılıs Originalmehl (kuran-meali.com.tr, slug elmaliliorj)
 * und schreibt data/tr-elmalili/<sure>.json plus das gleichlautende Modul .js.
 *
 * Nur zur Entwicklungszeit, höchstens 120 Anfragen pro Minute.
 * Die Seite lädt die Module (script-src 'self'). JSON-Abruf fiele unter connect-src.
 *
 *   node scripts/fetch-elmalili.mjs
 *   node scripts/fetch-elmalili.mjs --from /pfad/zu/rohdaten
 *
 * --from liest bereits gespeicherte Antworten { verses: [{ n, text }] }.
 */

import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "data", "tr-elmalili");
const API = "https://www.kuran-meali.com.tr/api/v1/surahs";
const SLUG = "elmaliliorj";

/**
 * Scan archive.org (ElmaliliKuranTefsiri, 17 Isra, Meali Şerifi):
 * 17:50 und 17:51 stehen dort als ein Satz, ohne Nummer zwischen „demir“ und „isterse“.
 * kuran-meali.com.tr trennt nach „demir“ und modernisiert die zweite Hälfte
 * (Anführungszeichen, „herhangi“, „vakit“, „sâhibi“, „sallayacaklar“).
 * Standardzählung bleibt 50–51; der Meal ist ein Block.
 */
const ISRA_50_51 =
  'De ki: muhakkak, ister taş olun ister demir isterse gönlünüzde büyüyen her hangi bir halk, o halde bizi kim iade edebilir? Diyecekler, sizi, de: ilk defa yaratmış olan kudret sahibi, o vakıt sana başlarını sallıyacaklar da "ne vakıt o? " Diyecekler, de ki "yakın olması me\'mul"';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function collapseAyahs(verses) {
  const ayahs = [];
  for (const verse of verses) {
    const text = verse.text == null ? "" : String(verse.text);
    const previous = ayahs[ayahs.length - 1];
    if (previous && previous.text === text && text.trim() !== "") {
      previous.end = verse.n;
      continue;
    }
    ayahs.push({ n: verse.n, text });
  }
  for (const ayah of ayahs) {
    if (!ayah.end) continue;
    const marker = new RegExp(`^${ayah.n},${ayah.end}\\.\\s+`);
    ayah.text = ayah.text.replace(marker, "");
  }
  return ayahs;
}

export function applyScanCorrections(surah, ayahs) {
  if (surah !== 17) return ayahs;
  const next = [];
  for (const ayah of ayahs) {
    const end = ayah.end ?? ayah.n;
    if (ayah.n <= 51 && end >= 50) continue;
    next.push(ayah);
  }
  const block = { n: 50, text: ISRA_50_51, end: 51 };
  const index = next.findIndex((ayah) => ayah.n > 51);
  if (index === -1) next.push(block);
  else next.splice(index, 0, block);
  return next;
}

export function buildSurah(surah, verses) {
  return {
    surah,
    ayahs: applyScanCorrections(surah, collapseAyahs(verses)),
  };
}

function serialize(data) {
  const lines = data.ayahs.map((ayah) => `    ${JSON.stringify(ayah)}`);
  return `{\n  "surah": ${data.surah},\n  "ayahs": [\n${lines.join(",\n")}\n  ]\n}\n`;
}

async function fetchSurah(surah) {
  const verses = [];
  let page = 1;
  let last = 1;
  while (page <= last) {
    const url = `${API}/${surah}?translations=${SLUG}&per_page=300&page=${page}`;
    let response;
    for (let attempt = 0; attempt < 6; attempt += 1) {
      response = await fetch(url, {
        headers: { Accept: "application/json", "User-Agent": "quran-mitlesen-fetch/1.0" },
      });
      if (response.status !== 429) break;
      await sleep(2000 * (attempt + 1));
    }
    if (!response.ok) throw new Error(`HTTP ${response.status} Sure ${surah} Seite ${page}`);
    const body = await response.json();
    if (body.status !== "success") throw new Error(`status ${body.status} Sure ${surah}`);
    for (const verse of body.data.verses || []) {
      const item = (verse.translations || []).find((entry) => entry.slug === SLUG);
      verses.push({ n: verse.verse_number, text: item ? item.text : "" });
    }
    last = body.pagination?.last_page || 1;
    const remaining = Number(response.headers.get("x-ratelimit-remaining"));
    page += 1;
    if (Number.isFinite(remaining) && remaining < 8) await sleep(5000);
    else await sleep(550);
  }
  const byNumber = new Map();
  for (const verse of verses) byNumber.set(verse.n, verse);
  return [...byNumber.values()].sort((a, b) => a.n - b.n);
}

async function readRawDir(dir) {
  const names = (await readdir(dir)).filter((name) => name.endsWith(".json"));
  const out = [];
  for (const name of names) {
    const data = JSON.parse(await readFile(path.join(dir, name), "utf8"));
    const surah = data.number ?? data.surah;
    out.push({ surah, verses: data.verses });
  }
  out.sort((a, b) => a.surah - b.surah);
  return out;
}

async function main() {
  const fromFlag = process.argv.indexOf("--from");
  const rawDir = fromFlag === -1 ? null : process.argv[fromFlag + 1];
  await mkdir(OUT, { recursive: true });
  const sources = rawDir
    ? await readRawDir(rawDir)
    : await (async () => {
        const list = [];
        for (let surah = 1; surah <= 114; surah += 1) {
          const verses = await fetchSurah(surah);
          console.log(`Sure ${surah}: ${verses.length} Verse`);
          list.push({ surah, verses });
        }
        return list;
      })();
  if (sources.length !== 114) throw new Error(`114 Suren erwartet, ${sources.length} gelesen`);
  for (const source of sources) {
    const data = buildSurah(source.surah, source.verses);
    const json = serialize(data);
    await writeFile(path.join(OUT, `${source.surah}.json`), json);
    await writeFile(path.join(OUT, `${source.surah}.js`), `export default ${json.trimEnd()}\n`);
  }
  console.log(`geschrieben: ${OUT}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
