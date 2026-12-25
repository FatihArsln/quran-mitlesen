/** Hilfen für die statischen Suren-Seiten (URL-Slug und Dateiname). */

import { SURAHS } from "./surahs.js";

/** Quran.com-Simple-Name → URL-Slug ohne Diakritik. */
export function surahSlug(simple) {
  return String(simple || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[''`´]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Dateiname relativ zu sure/, z. B. 36-ya-sin.html */
export function surahPageFile(surah) {
  const id = Number(surah?.id ?? surah);
  const meta = typeof surah === "object" && surah ? surah : SURAHS.find((entry) => entry.id === id);
  if (!meta) throw new Error(`unknown-surah:${id}`);
  return `${meta.id}-${surahSlug(meta.simple)}.html`;
}

export function surahPagePath(surah) {
  return `sure/${surahPageFile(surah)}`;
}

export function surahCanonicalUrl(surah) {
  return `https://qurancar.com/${surahPagePath(surah)}`;
}

export const SURAH_INDEX_PATH = "sure/index.html";
export const SURAH_INDEX_CANONICAL = "https://qurancar.com/sure/";
export const OG_IMAGE_PATH = "og-qurancar.jpg";
export const OG_IMAGE_CANONICAL = "https://qurancar.com/og-qurancar.jpg";
