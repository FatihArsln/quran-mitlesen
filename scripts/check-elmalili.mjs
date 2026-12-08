/**
 * Prüft data/tr-elmalili: 6236 Verse, keine leeren, keine Dubletten,
 * Blöcke lückenlos. Ausgabe der zusammengefassten Bereiche.
 *
 *   node scripts/check-elmalili.mjs
 */

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SURAHS } from "../js/surahs.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export async function checkElmalili(root = ROOT) {
  const dir = path.join(root, "data", "tr-elmalili");
  const names = (await readdir(dir)).filter((name) => /^\d+\.json$/.test(name));
  const problems = [];
  const blocks = [];
  const shorts = [];
  let total = 0;

  if (names.length !== 114) problems.push(`114 Dateien erwartet, ${names.length} gefunden`);

  const byId = new Map(SURAHS.map((surah) => [surah.id, surah.verses]));
  const ordered = [...names].sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
  for (const name of ordered) {
    const data = JSON.parse(await readFile(path.join(dir, name), "utf8"));
    const surah = data.surah;
    const expected = byId.get(surah);
    if (expected == null) problems.push(`${name}: unbekannte Sure ${surah}`);
    const seen = new Set();
    let cursor = 1;
    let previous = null;
    for (const ayah of data.ayahs || []) {
      const from = ayah.n;
      const to = ayah.end ?? ayah.n;
      const text = ayah.text == null ? "" : String(ayah.text);
      if (from !== cursor) problems.push(`${surah}: Lücke oder Sprung bei ${from}, erwartet ${cursor}`);
      if (to < from) problems.push(`${surah}: Bereich ${from}-${to} ist rückwärts`);
      if (text.trim() === "") problems.push(`${surah}:${from} leer`);
      if (/^\d{1,3},\d{1,3}\.\s/.test(text)) problems.push(`${surah}:${from} enthält noch einen Bereichspräfix`);
      if (previous && previous === text) problems.push(`${surah}:${from} wiederholt den vorherigen Text`);
      if (text.includes("(*)")) problems.push(`${surah}:${from} enthält die Fußnotenspur (*)`);
      if (text.trim().length > 0 && text.trim().length < 12) shorts.push(`${surah}:${from} ${JSON.stringify(text)}`);
      for (let n = from; n <= to; n += 1) {
        if (seen.has(n)) problems.push(`${surah}:${n} doppelt abgedeckt`);
        seen.add(n);
      }
      if (to > from) blocks.push({ surah, from, to, chars: text.length });
      total += to - from + 1;
      cursor = to + 1;
      previous = text;
    }
    if (expected != null && cursor - 1 !== expected) {
      problems.push(`${surah}: ${cursor - 1} Verse, Standard ist ${expected}`);
    }
  }

  const standard = SURAHS.reduce((sum, surah) => sum + surah.verses, 0);
  if (total !== 6236) problems.push(`Summe ${total}, erwartet 6236`);
  if (standard !== 6236) problems.push(`Surenliste summiert ${standard}, erwartet 6236`);

  return { problems, blocks, shorts, total, files: names.length };
}

async function main() {
  const report = await checkElmalili();
  console.log(`Verse: ${report.total}`);
  console.log(`Dateien: ${report.files}`);
  console.log(`Blöcke: ${report.blocks.length}`);
  for (const block of report.blocks) {
    console.log(`  ${block.surah}:${block.from}-${block.to} (${block.chars} Zeichen)`);
  }
  console.log(`Kurze Verse: ${report.shorts.length}`);
  for (const line of report.shorts) console.log(`  ${line}`);
  if (report.problems.length) {
    console.error(`Probleme: ${report.problems.length}`);
    for (const problem of report.problems) console.error(`  ${problem}`);
    process.exit(1);
  }
  console.log("Prüfung in Ordnung.");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
