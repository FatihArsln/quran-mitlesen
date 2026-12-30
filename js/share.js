/** Links zu einer Stelle: ?sure=36 oder ?sure=36&vers=5. */

import { SURAHS } from "./surahs.js";

/** Link auf diese Seite. Der Rest der aktuellen Adresse (alte Sure, Anhängsel aus Apps) bleibt weg. */
export function shareUrl(pageUrl, chapter, verse = 1) {
  const url = new URL("./", pageUrl);
  url.searchParams.set("sure", String(chapter));
  if (verse > 1) url.searchParams.set("vers", String(verse));
  return url.href;
}

/** Sure und Vers aus der Adresse; ohne gültige Sure null, ohne gültigen Vers ab Vers 1. */
export function parseShareQuery(search) {
  const params = new URLSearchParams(search);
  const chapter = Number(params.get("sure") ?? params.get("surah"));
  const surah = SURAHS.find((entry) => entry.id === chapter);
  if (!surah) return null;
  const verse = Number(params.get("vers"));
  const known = Number.isInteger(verse) && verse >= 1 && verse <= surah.verses;
  return { chapter, verse: known ? verse : 1 };
}

/** Öffnet WhatsApp mit fertigem Text; den Empfänger wählt man dort. */
export function whatsappUrl(text) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
