import { TRANSLATION_BUBENHEIM } from "./reciters.js";
import { resolveRecitationUrl, stripHtml } from "./quran-timing.js";

const API = "https://api.quran.com/api/v4";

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

/**
 * Alle Verse einer Sure inklusive Wörter, deutscher Übersetzung und Vers-Audio.
 * @param {number} chapter
 * @param {number} reciterId
 * @param {{signal?: AbortSignal, fetchImpl?: typeof fetch}} [options]
 */
export async function fetchSurahRecitation(chapter, reciterId, options = {}) {
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const verses = [];
  let page = 1;
  let totalPages = 1;
  while (page <= totalPages) {
    const params = new URLSearchParams({
      words: "true",
      word_fields: "text_uthmani",
      translations: String(TRANSLATION_BUBENHEIM),
      audio: String(reciterId),
      per_page: "50",
      page: String(page),
    });
    const response = await fetchImpl(`${API}/verses/by_chapter/${chapter}?${params}`, {
      signal: options.signal,
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      const error = new Error("quran-http");
      error.code = response.status === 429 ? "rate" : "http";
      throw error;
    }
    const data = await response.json();
    totalPages = data.pagination?.total_pages || 1;
    for (const verse of data.verses || []) verses.push(normalizeVerse(verse));
    page += 1;
  }
  return verses;
}

/** Ein einzelner Vers, z. B. „14:41“ (Rabbenağfirlî). */
export async function fetchVerseRecitation(key, reciterId, options = {}) {
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const params = new URLSearchParams({
    words: "true",
    word_fields: "text_uthmani",
    translations: String(TRANSLATION_BUBENHEIM),
    audio: String(reciterId),
  });
  const response = await fetchImpl(`${API}/verses/by_key/${key}?${params}`, { headers: { Accept: "application/json" } });
  if (!response.ok) {
    const error = new Error("quran-http");
    error.code = response.status === 429 ? "rate" : "http";
    throw error;
  }
  return normalizeVerse((await response.json()).verse);
}
