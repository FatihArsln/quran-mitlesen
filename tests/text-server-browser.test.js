import assert from "node:assert/strict";
import path from "node:path";
import { describe, it } from "node:test";
import { chromium } from "playwright-core";
import { createHandler } from "../netlify/functions/text.mjs";
import { CHROME } from "./support/chrome.js";
import { startStaticServer } from "./support/static-server.js";

/* Seite und echte Serverfunktion zusammen, nur die Quran Foundation ist nachgebaut. */

const verse = (chapter, number) => ({
  verse_key: `${chapter}:${number}`,
  verse_number: number,
  words: [{ char_type_name: "word", text_uthmani: "قُلْ", transliteration: { text: "qul" } }],
  audio: { url: `Test/${chapter}_${number}.mp3`, segments: [[0, 1, 0, 400]] },
  translations: [{ resource_id: 27, text: `Vers ${number}` }],
});

const upstream = async (input) => {
  const url = new URL(input);
  if (url.pathname === "/oauth2/token") return Response.json({ access_token: "test", expires_in: 3600 });
  const key = /by_key\/(\d+):(\d+)/.exec(url.pathname);
  if (key) return Response.json({ verse: verse(key[1], Number(key[2])) });
  const chapter = Number(/by_chapter\/(\d+)/.exec(url.pathname)[1]);
  const count = { 112: 4 }[chapter];
  return Response.json({ verses: Array.from({ length: count }, (_, i) => verse(chapter, i + 1)), pagination: { total_pages: 1 } });
};

describe("Neuer Weg im Browser", () => {
  it("lädt Suren und „Namaz lernen“ nur über den Zwischenserver", { timeout: 90_000 }, async () => {
    const site = await startStaticServer(path.resolve(import.meta.dirname, ".."));
    const browser = await chromium.launch({ executablePath: CHROME, args: ["--no-sandbox"] });
    try {
      const context = await browser.newContext({ viewport: { width: 1150, height: 700 }, locale: "de-DE" });
      const handler = createHandler({ fetchImpl: upstream, env: { QF_CLIENT_ID: "test", QF_CLIENT_SECRET: "test" } });
      const served = [];
      const legacy = [];
      await context.route("https://text.qurancar.com/**", async (route) => {
        const response = await handler(new Request(route.request().url(), { headers: { Origin: "https://qurancar.de" } }));
        served.push(new URL(route.request().url()).pathname);
        await route.fulfill({
          status: response.status,
          contentType: "application/json",
          headers: { "access-control-allow-origin": "*" }, // die Testseite läuft auf 127.0.0.1
          body: await response.text(),
        });
      });
      await context.route("https://api.quran.com/**", (route) => {
        legacy.push(route.request().url());
        return route.abort();
      });
      await context.route(/verses\.quran\.com|quranicaudio|opendua/, (route) => route.abort());
      await context.addInitScript(() => localStorage.setItem("quran-mitlesen.intro", "1"));

      const page = await context.newPage();
      await page.goto(`${site.url}?sure=112`);
      await page.waitForFunction(() => document.querySelectorAll("#quran-stage .ayah").length === 4);

      await page.goto(`${site.url}namaz/#rabbenagfirli`);
      await page.waitForFunction(() => document.querySelectorAll(".namaz-line").length === 1);

      assert.ok(served.some((path) => path.startsWith("/v1/sure/112/")));
      assert.ok(served.includes("/v1/vers/14/41/12"));
      assert.deepEqual(legacy, []);
    } finally {
      await browser.close();
      await site.close();
    }
  });
});
