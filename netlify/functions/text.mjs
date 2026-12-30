import { httpError, readSurah, readVerse } from "../../js/quran-source.js";
import { RECITERS } from "../../js/reciters.js";
import { SURAHS } from "../../js/surahs.js";

/*
 * Zwischenserver von QuranCar vor den Content APIs der Quran Foundation.
 * Die Zugangsdaten stehen nur in den Netlify-Umgebungsvariablen QF_CLIENT_ID und QF_CLIENT_SECRET.
 * Bewusst keine Protokolle: Welche Sure jemand lädt, geht niemanden etwas an.
 */

const TOKEN_URL = "https://oauth2.quran.foundation/oauth2/token";
const API = "https://apis.quran.foundation/content/api/v4";
const SCOPE = "content.quran.read content.translations.read content.audio.read";
const ORIGINS = new Set(["https://qurancar.de", "https://qurancar.com"]);

const DAY = 86_400;
/**
 * Developer Terms: höchstens 7 Tage. Hier 1 Tag frisch + 4 Tage Nachlauf beim Server,
 * 1 Tag im Browser und 1 Tag im offenen Tab.
 */
const CACHE = {
  "Netlify-CDN-Cache-Control": `public, durable, max-age=${DAY}, stale-while-revalidate=${4 * DAY}`,
  "Cache-Control": `public, max-age=${DAY}`,
};
const NO_CACHE = { "Netlify-CDN-Cache-Control": "no-store", "Cache-Control": "no-store" };

const PAUSE_MS = 120_000;
const UPSTREAM_TIMEOUT_MS = 8_000;
const TOKEN_MARGIN_MS = 30_000;

function createSource({ fetchImpl, env, now }) {
  let token = null;
  let pending = null;
  let pausedUntil = 0;

  async function requestToken() {
    if (!env.QF_CLIENT_ID || !env.QF_CLIENT_SECRET) throw new Error("Zugangsdaten fehlen");
    const response = await fetchImpl(TOKEN_URL, {
      method: "POST",
      headers: {
        Authorization: `Basic ${btoa(`${env.QF_CLIENT_ID}:${env.QF_CLIENT_SECRET}`)}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ grant_type: "client_credentials", scope: SCOPE }).toString(),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    if (!response.ok) throw httpError(response.status);
    const data = await response.json();
    token = { value: data.access_token, until: now() + data.expires_in * 1000 - TOKEN_MARGIN_MS };
    return token.value;
  }

  function currentToken() {
    if (token && now() < token.until) return token.value;
    pending ??= requestToken().finally(() => (pending = null));
    return pending;
  }

  async function send(path, value) {
    if (now() < pausedUntil) throw httpError(429);
    const response = await fetchImpl(`${API}${path}`, {
      headers: { Accept: "application/json", "x-auth-token": value, "x-client-id": env.QF_CLIENT_ID },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    if (response.status === 429) {
      const seconds = Number(response.headers.get("retry-after"));
      pausedUntil = now() + (seconds > 0 ? seconds * 1000 : PAUSE_MS);
    }
    return response;
  }

  return async function request(path) {
    const value = await currentToken();
    const response = await send(path, value);
    if (response.status !== 401) return response;
    if (token?.value === value) token = null;
    return send(path, await currentToken());
  };
}

/** Nur die Kombinationen, die QuranCar selbst anbietet. */
function parseRoute(url) {
  const match = /^\/v1\/(?:sure\/([1-9]\d*)|vers\/([1-9]\d*)\/([1-9]\d*))\/([1-9]\d*)$/.exec(url.pathname);
  if (!match || url.search) return null;
  const surah = SURAHS.find(({ id }) => id === Number(match[1] || match[2]));
  const reciter = RECITERS.find(({ id }) => id === Number(match[4]));
  const verse = match[3] ? Number(match[3]) : null;
  if (!surah || !reciter || verse > surah.verses) return null;
  return { surah, reciter, verse };
}

/** Fehlt eine Berechtigung, kommen Übersetzung oder Ton leer an. Das darf nicht gespeichert werden. */
function isComplete(verses, numbers) {
  return (
    verses.length === numbers.length &&
    verses.every((verse, index) => verse.number === numbers[index] && verse.words.length > 0) &&
    verses.some((verse) => verse.translations.de) &&
    verses.some((verse) => verse.audioUrl)
  );
}

export function createHandler({ fetchImpl = fetch, env = process.env, now = Date.now } = {}) {
  const request = createSource({ fetchImpl, env, now });

  return async function handler(req) {
    const origin = req.headers.get("origin");
    const allowed = ORIGINS.has(origin);
    const reply = (status, body, cache = NO_CACHE) =>
      Response.json(body, {
        status,
        headers: {
          ...cache,
          "Netlify-Vary": "header=Origin",
          Vary: "Origin",
          "X-Content-Type-Options": "nosniff",
          ...(allowed && { "Access-Control-Allow-Origin": origin }),
        },
      });

    if (!allowed) return reply(403, { error: "origin" });
    if (req.method !== "GET") return reply(405, { error: "method" });
    const route = parseRoute(new URL(req.url));
    if (!route) return reply(404, { error: "route" });

    const { surah, reciter, verse } = route;
    try {
      if (verse) {
        const result = await readVerse(request, `${surah.id}:${verse}`, reciter.id);
        if (!isComplete([result], [verse])) throw new Error("unvollständig");
        return reply(200, { verse: result }, CACHE);
      }
      const verses = await readSurah(request, surah.id, reciter.id);
      if (!isComplete(verses, Array.from({ length: surah.verses }, (_, index) => index + 1))) throw new Error("unvollständig");
      return reply(200, { verses }, CACHE);
    } catch (error) {
      return error.code === "rate" ? reply(503, { error: "rate" }) : reply(502, { error: "source" });
    }
  };
}

export default createHandler();

export const config = { path: "/v1/*" };
