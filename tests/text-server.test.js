import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createHandler } from "../netlify/functions/text.mjs";

const ORIGIN = "https://qurancar.de";
const env = { QF_CLIENT_ID: "test-id", QF_CLIENT_SECRET: "test-secret" };

function verse(chapter, number) {
  return {
    verse_key: `${chapter}:${number}`,
    verse_number: number,
    words: [
      { char_type_name: "word", text_uthmani: "قُلْ", transliteration: { text: "qul" } },
      { char_type_name: "end", text_uthmani: "١" },
    ],
    audio: { url: `Test/${chapter}_${number}.mp3`, segments: [[0, 1, 0, 400]] },
    translations: [{ resource_id: 27, text: `Vers <sup>1</sup>${number}` }],
  };
}

/** Nachgebaute Quran Foundation: Token und Verse, 50 je Seite. */
function source({ total = 7, status = () => 200, change = (v) => v } = {}) {
  const calls = { token: [], api: [] };
  let tokens = 0;
  const fetchImpl = async (input, init = {}) => {
    const url = new URL(input);
    if (url.hostname === "oauth2.quran.foundation") {
      calls.token.push(init);
      tokens += 1;
      return Response.json({ access_token: `token-${tokens}`, expires_in: 3600 });
    }
    assert.equal(url.origin, "https://apis.quran.foundation");
    calls.api.push({ url, headers: init.headers });
    const code = status(calls.api.length, init.headers);
    if (code !== 200) return new Response("{}", { status: code });
    const key = /by_key\/(\d+):(\d+)/.exec(url.pathname);
    if (key) return Response.json({ verse: change(verse(key[1], Number(key[2]))) });
    const chapter = /by_chapter\/(\d+)/.exec(url.pathname)[1];
    const page = Number(url.searchParams.get("page"));
    const verses = [];
    for (let n = (page - 1) * 50 + 1; n <= Math.min(total, page * 50); n += 1) verses.push(change(verse(chapter, n)));
    return Response.json({ verses, pagination: { total_pages: Math.ceil(total / 50) } });
  };
  return { calls, fetchImpl };
}

const ask = (handler, path, init = {}) =>
  handler(new Request(`https://text.qurancar.com${path}`, { headers: { Origin: ORIGIN }, ...init }));

describe("Zwischenserver", () => {
  it("liefert eine Sure gekürzt und mit begrenzter Speicherdauer", async () => {
    const { calls, fetchImpl } = source();
    const response = await ask(createHandler({ fetchImpl, env }), "/v1/sure/1/7");
    assert.equal(response.status, 200);
    const { verses } = await response.json();
    assert.equal(verses.length, 7);
    assert.deepEqual(verses[0], {
      key: "1:1",
      number: 1,
      words: [{ text: "قُلْ", translit: "qul" }],
      audioUrl: "https://verses.quran.com/Test/1_1.mp3",
      segments: [[0, 1, 0, 400]],
      translations: { de: "Vers 11" },
    });
    assert.equal(response.headers.get("access-control-allow-origin"), ORIGIN);
    assert.equal(response.headers.get("netlify-vary"), "header=Origin");
    const seconds = (header, name) => Number(new RegExp(`${name}=(\\d+)`).exec(response.headers.get(header))[1]);
    const total =
      seconds("netlify-cdn-cache-control", "max-age") +
      seconds("netlify-cdn-cache-control", "stale-while-revalidate") +
      seconds("cache-control", "max-age");
    assert.ok(total + 86400 <= 7 * 86400, "mit einem Tag im offenen Tab höchstens eine Woche");
    assert.equal(calls.api[0].headers["x-auth-token"], "token-1");
    assert.equal(calls.api[0].headers["x-client-id"], "test-id");
    const scope = new URLSearchParams(calls.token[0].body).get("scope");
    assert.equal(scope, "content.quran.read content.translations.read content.audio.read");
  });

  it("bündelt lange Suren in richtiger Reihenfolge", async () => {
    const { calls, fetchImpl } = source({ total: 286 });
    const { verses } = await (await ask(createHandler({ fetchImpl, env }), "/v1/sure/2/7")).json();
    assert.deepEqual(verses.map((v) => v.number), Array.from({ length: 286 }, (_, i) => i + 1));
    assert.equal(calls.api.length, 6);
  });

  it("liefert einen einzelnen Vers", async () => {
    const { fetchImpl } = source();
    const body = await (await ask(createHandler({ fetchImpl, env }), "/v1/vers/14/41/12")).json();
    assert.equal(body.verse.key, "14:41");
  });

  it("holt nur ein Token, auch bei gleichzeitigen Anfragen, und erneuert es rechtzeitig", async () => {
    let time = 0;
    const { calls, fetchImpl } = source();
    const handler = createHandler({ fetchImpl, env, now: () => time });
    await Promise.all([ask(handler, "/v1/sure/1/7"), ask(handler, "/v1/sure/1/6")]);
    assert.equal(calls.token.length, 1);
    time = 3580_000;
    await ask(handler, "/v1/sure/1/7");
    assert.equal(calls.token.length, 2);
  });

  it("erneuert ein abgelehntes Token genau einmal", async () => {
    const once = source({ status: (n) => (n === 1 ? 401 : 200) });
    assert.equal((await ask(createHandler({ fetchImpl: once.fetchImpl, env }), "/v1/sure/1/7")).status, 200);
    assert.equal(once.calls.token.length, 2);
    const always = source({ status: () => 401 });
    assert.equal((await ask(createHandler({ fetchImpl: always.fetchImpl, env }), "/v1/sure/1/7")).status, 502);
    assert.equal(always.calls.api.length, 2);
  });

  it("wartet nach dem Abruflimit zwei Minuten", async () => {
    let time = 0;
    const { calls, fetchImpl } = source({ status: (n) => (n === 1 ? 429 : 200) });
    const handler = createHandler({ fetchImpl, env, now: () => time });
    assert.equal((await ask(handler, "/v1/sure/1/7")).status, 503);
    time = 119_000;
    assert.equal((await ask(handler, "/v1/sure/1/7")).status, 503);
    assert.equal(calls.api.length, 1);
    time = 121_000;
    assert.equal((await ask(handler, "/v1/sure/1/7")).status, 200);
  });

  it("speichert keine Fehler und keine unvollständigen Suren", async () => {
    const cases = [
      source({ status: () => 500 }),
      source({ total: 6 }),
      source({ change: (v) => ({ ...v, translations: [] }) }),
      source({ change: (v) => ({ ...v, audio: null }) }),
    ];
    for (const { fetchImpl } of cases) {
      const response = await ask(createHandler({ fetchImpl, env }), "/v1/sure/1/7");
      assert.equal(response.status, 502);
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.equal(response.headers.get("netlify-cdn-cache-control"), "no-store");
    }
  });

  it("antwortet nur der eigenen Seite und nur auf die zwei Routen", async () => {
    const { calls, fetchImpl } = source();
    const handler = createHandler({ fetchImpl, env });
    for (const headers of [{}, { Origin: "https://example.org" }]) {
      const response = await ask(handler, "/v1/sure/1/7", { headers });
      assert.equal(response.status, 403);
      assert.equal(response.headers.get("access-control-allow-origin"), null);
    }
    assert.equal((await ask(handler, "/v1/sure/1/7", { headers: { Origin: "https://qurancar.com" } })).status, 200);
    const before = calls.api.length;
    for (const path of ["/", "/v1/sure/0/7", "/v1/sure/115/7", "/v1/sure/01/7", "/v1/sure/1/13", "/v1/sure/1/7?x=1", "/v1/vers/14/53/12", "/v1/tafsir/1/7"]) {
      assert.equal((await ask(handler, path)).status, 404, path);
    }
    assert.equal((await ask(handler, "/v1/sure/1/7", { method: "POST", headers: { Origin: ORIGIN } })).status, 405);
    assert.equal(calls.api.length, before);
  });

  it("meldet fehlende Zugangsdaten, ohne die Quelle zu fragen", async () => {
    const { calls, fetchImpl } = source();
    assert.equal((await ask(createHandler({ fetchImpl, env: {} }), "/v1/sure/1/7")).status, 502);
    assert.equal(calls.token.length, 0);
  });
});
