/**
 * Türkische Originalmehl, eine Sure je Abruf.
 * Die JSON-Dateien sind die Textfassung. Geladen wird das gleichlautende Modul,
 * weil ein JSON-Abruf unter connect-src fiele und die Richtlinie nur Quran.com nennt.
 */

const cache = new Map();

export async function loadElmaliliSurah(surah, importImpl = (specifier) => import(specifier)) {
  const id = Number(surah);
  if (!cache.has(id)) {
    const pending = importImpl(`../data/tr-elmalili/${id}.js`).then((mod) => mod.default);
    cache.set(id, pending);
    pending.catch(() => cache.delete(id));
  }
  return cache.get(id);
}

/** Versnummer → { text, from, to } für eine geladene Sure. */
export function indexElmalili(data) {
  const byVerse = new Map();
  for (const ayah of data?.ayahs || []) {
    const from = ayah.n;
    const to = ayah.end ?? ayah.n;
    for (let n = from; n <= to; n += 1) {
      byVerse.set(n, { text: ayah.text, from, to });
    }
  }
  return byVerse;
}
