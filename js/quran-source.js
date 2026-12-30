import { TRANSLATION_BUBENHEIM } from "./reciters.js";
import { resolveRecitationUrl, stripHtml } from "./quran-timing.js";

/*
 * Liest Verse im Format der Quran Foundation (API v4).
 * Genutzt vom Zwischenserver (netlify/functions/text.mjs) und vom Rückfall in quran-api.js.
 */

function translationMap(list) {
  const out = { de: "" };
  for (const item of list || []) {
    const text = stripHtml(item.text || "");
    if (item.resource_id === TRANSLATION_BUBENHEIM) out.de = text;
  }
  return out;
}

function normalizeVerse(verse) {
  const words = (verse.words || [])
    .filter((word) => word.char_type_name === "word")
    .map((word) => ({ text: word.text_uthmani || word.text || "", translit: word.transliteration?.text || "" }));
  const audio = Array.isArray(verse.audio) ? verse.audio[0] || {} : verse.audio || {};
  return {
    key: verse.verse_key,
    number: verse.verse_number,
    words,
    audioUrl: resolveRecitationUrl(audio.url),
    segments: Array.isArray(audio.segments) ? audio.segments : [],
    translations: translationMap(verse.translations),
  };
}

export function httpError(status) {
  const error = new Error("quran-http");
  error.code = status === 429 ? "rate" : "http";
  error.status = status;
  return error;
}

function verseParams(reciterId) {
  return {
    words: "true",
    word_fields: "text_uthmani",
    translations: String(TRANSLATION_BUBENHEIM),
    audio: String(reciterId),
  };
}

/**
 * @param {(path: string) => Promise<Response>} request fragt einen Pfad unterhalb der API-Adresse ab
 */
async function readJson(request, path) {
  const response = await request(path);
  if (!response.ok) throw httpError(response.status);
  return response.json();
}

/** Alle Verse einer Sure, Seite für Seite. */
export async function readSurah(request, chapter, reciterId) {
  const verses = [];
  let page = 1;
  let totalPages = 1;
  while (page <= totalPages) {
    const params = new URLSearchParams({ ...verseParams(reciterId), per_page: "50", page: String(page) });
    const data = await readJson(request, `/verses/by_chapter/${chapter}?${params}`);
    totalPages = data.pagination?.total_pages || 1;
    for (const verse of data.verses || []) verses.push(normalizeVerse(verse));
    page += 1;
  }
  return verses;
}

/** Ein einzelner Vers, z. B. „14:41“. */
export async function readVerse(request, key, reciterId) {
  const data = await readJson(request, `/verses/by_key/${key}?${new URLSearchParams(verseParams(reciterId))}`);
  return normalizeVerse(data.verse);
}
