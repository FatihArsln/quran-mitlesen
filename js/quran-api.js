import { httpError, readSurah, readVerse } from "./quran-source.js";
import { isAllowedAudioUrl } from "./quran-timing.js";

/** Eigener Zwischenserver (netlify/functions/text.mjs) vor den Content APIs der Quran Foundation. */
const TEXT_SERVER = "https://text.qurancar.com/v1";
/** Alte, offene API. Dient als Rückfall, solange sie läuft. */
const LEGACY_API = "https://api.quran.com/api/v4";

const TIMEOUT_MS = 6_000;
const LEGACY_FOR_MS = 10 * 60_000;

const withSafeAudio = (verse) => ({ ...verse, audioUrl: isAllowedAudioUrl(verse.audioUrl) ? verse.audioUrl : null });
const isVerse = (verse) => Boolean(verse?.key && verse.words?.length && verse.translations);

/** Getrennt erzeugbar, damit Tests Netz und Uhr ersetzen können. */
export function createQuranApi({ fetchImpl = (...args) => globalThis.fetch(...args), now = Date.now, timeoutMs = TIMEOUT_MS } = {}) {
  let legacyUntil = 0;

  async function fromTextServer(path, signal) {
    const controller = new AbortController();
    const abort = () => controller.abort(signal.reason);
    if (signal?.aborted) abort();
    signal?.addEventListener("abort", abort);
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(`${TEXT_SERVER}${path}`, { signal: controller.signal });
      if (!response.ok) throw httpError(response.status);
      return await response.json();
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
    }
  }

  async function load(path, pick, legacy, signal) {
    if (now() >= legacyUntil) {
      try {
        return pick(await fromTextServer(path, signal));
      } catch (error) {
        if (signal?.aborted) throw error;
        legacyUntil = now() + LEGACY_FOR_MS;
      }
    }
    return legacy((apiPath) => fetchImpl(`${LEGACY_API}${apiPath}`, { signal, headers: { Accept: "application/json" } }));
  }

  return {
    /**
     * Alle Verse einer Sure inklusive Wörter, deutscher Übersetzung und Vers-Audio.
     * @param {number} chapter
     * @param {number} reciterId
     * @param {{signal?: AbortSignal}} [options]
     */
    fetchSurahRecitation(chapter, reciterId, { signal } = {}) {
      const pick = ({ verses }) => {
        if (!Array.isArray(verses) || !verses.length || !verses.every(isVerse)) throw httpError(502);
        return verses.map(withSafeAudio);
      };
      return load(`/sure/${chapter}/${reciterId}`, pick, (request) => readSurah(request, chapter, reciterId), signal);
    },

    /** Ein einzelner Vers, z. B. „14:41“ (Rabbenağfirlî). */
    fetchVerseRecitation(key, reciterId, { signal } = {}) {
      const pick = ({ verse }) => {
        if (!isVerse(verse)) throw httpError(502);
        return withSafeAudio(verse);
      };
      return load(`/vers/${key.replace(":", "/")}/${reciterId}`, pick, (request) => readVerse(request, key, reciterId), signal);
    },
  };
}

export const { fetchSurahRecitation, fetchVerseRecitation } = createQuranApi();
