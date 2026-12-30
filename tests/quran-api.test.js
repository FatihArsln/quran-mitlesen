import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createQuranApi } from "../js/quran-api.js";

const TEXT = "text.qurancar.com";
const OLD = "api.quran.com";
const clean = (audioUrl = "https://verses.quran.com/a.mp3") => ({ key: "1:1", number: 1, words: [{ text: "neu", translit: "" }], audioUrl, segments: [], translations: { de: "neu" } });
const raw = { verse_key: "1:1", verse_number: 1, words: [{ char_type_name: "word", text_uthmani: "alt" }], audio: { url: "a.mp3" }, translations: [] };

function setup(reply) {
  const hosts = [];
  let time = 0;
  const fetchImpl = async (input, init) => {
    const url = new URL(input);
    hosts.push(url.hostname);
    const special = await reply?.(url, init);
    if (special) return special;
    if (url.hostname === TEXT) return Response.json(url.pathname.includes("/vers/") ? { verse: clean() } : { verses: [clean()] });
    return Response.json({ verse: raw, verses: [raw], pagination: { total_pages: 1 } });
  };
  const api = createQuranApi({ fetchImpl, now: () => time, timeoutMs: 20 });
  return { api, hosts, wait: (ms) => (time += ms) };
}

describe("Neuer Weg und Rückfall", () => {
  it("fragt nur den Zwischenserver, solange er antwortet", async () => {
    const { api, hosts } = setup();
    assert.equal((await api.fetchSurahRecitation(1, 7))[0].words[0].text, "neu");
    assert.equal((await api.fetchVerseRecitation("14:41", 12)).words[0].text, "neu");
    assert.deepEqual(hosts, [TEXT, TEXT]);
  });

  const failures = {
    Fehlerstatus: () => new Response("", { status: 503 }),
    Netzfehler: () => Promise.reject(new TypeError("Failed to fetch")),
    "falsches Format": () => Response.json({}),
    "kaputtes JSON": () => new Response("<html>"),
    Zeitlimit: (init) => new Promise((_, reject) => init.signal.addEventListener("abort", () => reject(init.signal.reason))),
  };
  for (const [name, fail] of Object.entries(failures)) {
    it(`lädt bei „${name}“ über die alte API und bleibt 10 Minuten dabei`, async () => {
      let broken = true;
      const { api, hosts, wait } = setup((url, init) => (url.hostname === TEXT && broken ? fail(init) : null));
      assert.equal((await api.fetchSurahRecitation(1, 7))[0].words[0].text, "alt");
      broken = false;
      wait(599_000);
      await api.fetchVerseRecitation("14:41", 12);
      assert.deepEqual(hosts, [TEXT, OLD, OLD]);
      wait(2_000);
      assert.equal((await api.fetchSurahRecitation(1, 7))[0].words[0].text, "neu");
    });
  }

  it("meldet erst einen Fehler, wenn beide ausfallen", async () => {
    const both = (status) => setup((url) => new Response("", { status: url.hostname === OLD ? status : 502 })).api;
    await assert.rejects(both(429).fetchSurahRecitation(1, 7), { code: "rate" });
    await assert.rejects(both(500).fetchVerseRecitation("14:41", 12), { code: "http" });
  });

  it("weicht nicht aus, wenn der Aufrufer selbst abbricht", async () => {
    const { api, hosts } = setup((url, init) => (init.signal.aborted ? Promise.reject(init.signal.reason) : null));
    await assert.rejects(api.fetchSurahRecitation(1, 7, { signal: AbortSignal.abort() }), { name: "AbortError" });
    assert.equal(hosts.includes(OLD), false);
  });

  it("verwirft Ton-Adressen fremder Server", async () => {
    const { api } = setup(() => Response.json({ verses: [clean("https://example.org/a.mp3")] }));
    assert.equal((await api.fetchSurahRecitation(1, 7))[0].audioUrl, null);
  });
});
