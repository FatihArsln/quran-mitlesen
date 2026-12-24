import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { chromium } from "playwright-core";
import { ITEMS, hasAudio, isAllowedDuaUrl } from "../js/namaz-data.js";
import { startStaticServer } from "./support/static-server.js";

const root = path.resolve(import.meta.dirname, "..");
const executablePath = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/chromium"].find((file) => file && fs.existsSync(file));

function wav(seconds, rate = 8000) {
  const samples = seconds * rate;
  const buffer = Buffer.alloc(44 + samples, 128);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + samples, 4);
  buffer.write("WAVEfmt ", 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(rate, 24);
  buffer.writeUInt32LE(rate, 28);
  buffer.writeUInt16LE(1, 32);
  buffer.writeUInt16LE(8, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(samples, 40);
  return buffer;
}

/** Mit Range-Antwort, sonst kann der Browser nicht zu einer Zeile springen. */
function sendAudio(route, body) {
  const match = /bytes=(\d+)-(\d*)/.exec(route.request().headers().range || "");
  const from = match ? Number(match[1]) : 0;
  const to = match?.[2] ? Number(match[2]) : body.length - 1;
  route.fulfill({
    status: match ? 206 : 200,
    headers: { "content-type": "audio/wav", "accept-ranges": "bytes", "content-range": `bytes ${from}-${to}/${body.length}` },
    body: body.subarray(from, to + 1),
  });
}

function fakeVerse(chapter, number) {
  return {
    verse_key: `${chapter}:${number}`,
    verse_number: number,
    words: ["قُلْ", "هُوَ"].map((text) => ({ char_type_name: "word", text_uthmani: text, transliteration: { text: "qul" } })),
    audio: { url: `Test/${chapter}_${number}.mp3`, segments: [[0, 1, 0, 400], [1, 2, 400, 900]] },
    translations: [{ resource_id: 27, text: `Vers ${number}` }],
  };
}

async function withNamazPage(options, run) {
  const { autoplayPolicy = "no-user-gesture-required", initScript, apiDelayMs = 0 } = options;
  const site = await startStaticServer(root);
  const args = ["--no-sandbox"];
  if (autoplayPolicy) args.push(`--autoplay-policy=${autoplayPolicy}`);
  const browser = await chromium.launch({ executablePath, args });
  const long = wav(66);
  const short = wav(1);
  const errors = [];
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: "de-DE" });
    await context.route("https://audio.opendua.org/**", (route) => sendAudio(route, long));
    await context.route(/verses\.quran\.com|quranicaudio/, (route) => sendAudio(route, short));
    await context.route("https://api.quran.com/**", async (route) => {
      if (apiDelayMs) await new Promise((resolve) => setTimeout(resolve, apiDelayMs));
      const url = route.request().url();
      const key = /by_key\/(\d+):(\d+)/.exec(url);
      const chapter = Number(/by_chapter\/(\d+)/.exec(url)?.[1]);
      const body = key
        ? { verse: fakeVerse(key[1], Number(key[2])) }
        : { verses: [1, 2, 3].map((n) => fakeVerse(chapter, n)), pagination: { total_pages: 1 } };
      route.fulfill({ contentType: "application/json", body: JSON.stringify(body) });
    });
    if (initScript) await context.addInitScript(initScript);
    await context.addInitScript(() => localStorage.setItem("quran-mitlesen.intro", "1"));
    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
    await run({ page, context, site, errors, long, short });
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    await site.close?.();
  }
}

const playing = (page) => page.waitForFunction(() => document.querySelector("#namaz-play")?.dataset.state === "pause", null, { timeout: 9000 });
const stopped = (page) => page.waitForFunction(() => document.querySelector("#namaz-play")?.dataset.state === "play", null, { timeout: 9000 });
const linesReady = (page, n) => page.waitForFunction((count) => document.querySelectorAll(".namaz-line").length === count, n, { timeout: 9000 });

describe("Namaz lernen: Daten", () => {
  it("hat eindeutige Einträge, vollständige Sprachen und geordnete Zeiten", () => {
    assert.equal(new Set(ITEMS.map((item) => item.id)).size, ITEMS.length);
    for (const item of ITEMS) {
      if (item.audio) assert.equal(isAllowedDuaUrl(item.audio), true, item.id);
      let last = 0;
      for (const line of item.lines || []) {
        for (const key of ["ar", "lat", "okunus", "de", "en", "tr"]) assert.ok(line[key], `${item.id} ${key}`);
        if (!item.audio) continue;
        assert.ok(line.from >= last && line.to > line.from, item.id);
        last = line.to;
      }
    }
    assert.deepEqual(ITEMS.filter((item) => !hasAudio(item)).map((item) => item.id), ["selam", "kunut-1", "kunut-2"]);
    assert.equal(isAllowedDuaUrl("https://example.org/OD-028.mp3"), false);
  });
});

describe("Namaz lernen: Seite", () => {
  it("spielt Zeile für Zeile, wiederholt, verdeckt und merkt Gekonntes", { timeout: 90_000 }, async () => {
    await withNamazPage({}, async ({ page, context, site, errors }) => {
      // Von der Startseite erreichbar.
      await page.goto(site.url);
      await page.locator(".topbar-link").click();
      await page.waitForURL("**/namaz/");
      assert.equal(await page.locator("#namaz-title").textContent(), "Subhanaka");
      assert.equal(await page.locator(".namaz-line").count(), 3);
      // Kein Autoplay beim Öffnen der Seite / erstem Eintrag.
      assert.equal(await page.locator("#namaz-play").getAttribute("data-state"), "play");

      // Zeile antippen startet genau dort und läuft in die nächste Zeile weiter.
      const active = (n) => page.waitForFunction((i) => document.querySelectorAll(".namaz-line")[i]?.classList.contains("is-active"), n, { timeout: 9000 });
      await page.locator(".namaz-line").nth(1).click();
      await active(1);
      await active(2);

      // Liste antippen startet sofort; für Wiederholen/Echo erst pausieren, Optionen setzen, neu starten.
      await page.locator('[data-item="secde"]').click();
      await playing(page);
      await page.locator("#namaz-play").click();
      await stopped(page);
      await page.locator("#opt-repeat").click();
      await page.locator("#opt-echo").click();
      await page.locator("#namaz-play").click();
      await page.waitForFunction(() => document.querySelector(".namaz-round")?.textContent === "1/3");
      await page.waitForFunction(() => document.querySelector(".namaz-round")?.textContent === "Jetzt du", null, { timeout: 9000 });
      await page.waitForFunction(() => document.querySelector(".namaz-round")?.textContent === "2/3", null, { timeout: 9000 });
      await page.locator("#namaz-play").click();
      assert.equal(await page.locator("#namaz-play").getAttribute("data-state"), "play");
      await page.locator("#opt-echo").click();

      // Verdecken, dann einzeln aufdecken.
      await page.locator("#opt-hide").click();
      assert.equal(await page.locator(".namaz-reading").first().isVisible(), false);
      await page.locator(".namaz-line").first().click();
      assert.equal(await page.locator(".namaz-reading").first().isVisible(), true);

      // Gekonnt bleibt nach dem Neuladen.
      await page.locator("#namaz-known").click();
      await page.reload();
      assert.equal(await page.locator("#namaz-title").textContent(), "Im Sujud");
      assert.equal(await page.locator("#namaz-known").getAttribute("aria-pressed"), "true");
      assert.equal(await page.evaluate(() => localStorage.getItem("quran-mitlesen.namaz")), "secde");
      assert.equal(await page.locator("#namaz-play").getAttribute("data-state"), "play");

      // Kurze Sure: Listen-Tipp spielt durch bis zum Ende.
      await page.locator('[data-item="sure-112"]').click();
      await linesReady(page, 3);
      await playing(page);
      await active(2);
      await stopped(page);

      await page.locator('[data-item="rabbenagfirli"]').click();
      await linesReady(page, 1);
      await playing(page);

      // Ohne freie Aufnahme: ehrlicher Hinweis, kein Abspielknopf, kein Autoplay.
      await page.locator('[data-item="kunut-1"]').click();
      assert.equal(await page.locator("#no-audio").isVisible(), true);
      assert.equal(await page.locator("#namaz-play").isDisabled(), true);
      assert.equal(await page.locator("#namaz-play").getAttribute("data-state"), "play");
      assert.deepEqual(errors, []);

      if (process.env.SHOTS) {
        const shot = async (name, width, height, hash, prefs = {}, act) => {
          const view = await context.newPage();
          await view.setViewportSize({ width, height });
          await view.goto(site.url);
          await view.evaluate((values) => Object.entries(values).forEach(([k, v]) => localStorage.setItem(`quran-mitlesen.${k}`, v)), { lang: "de", theme: "dark", scale: "m", namaz: "subhaneke,ruku,secde", ...prefs });
          await view.goto(`${site.url}${hash}`);
          await view.waitForTimeout(500);
          if (act) await act(view);
          await view.waitForTimeout(700);
          await view.screenshot({ path: path.join(process.env.SHOTS, `${name}.png`) });
          await view.close();
        };
        const play = (n) => (view) => view.locator(".namaz-line").nth(n).click();
        await shot("tesla", 1180, 760, "namaz/#salli", {}, play(1));
        await shot("tesla-hell-tr", 1180, 760, "namaz/#tahiyyat", { lang: "tr", theme: "light" }, play(2));
        await shot("gross", 1600, 900, "namaz/#subhaneke", { scale: "xl" }, play(0));
        await shot("handy", 390, 844, "namaz/#subhaneke", {}, play(0));
        await shot("handy-liste", 390, 844, "namaz/");
        await shot("kunut", 1180, 760, "namaz/#kunut-1");
        await shot("start", 1180, 760, "");
        await shot("start-handy", 390, 844, "");
      }
    });
  });

  it("startet beim Listen-Tipp, nicht bei Hash, Vor/Zurück oder nach Abbruch", { timeout: 90_000 }, async () => {
    await withNamazPage({ apiDelayMs: 400 }, async ({ page, site }) => {
      await page.goto(`${site.url}namaz/#ruku`);
      await linesReady(page, 1);
      assert.equal(await page.locator("#namaz-title").textContent(), "Im Rukuʿ");
      assert.equal(await page.locator("#namaz-play").getAttribute("data-state"), "play");

      await page.locator('[data-item="salli"]').click();
      await linesReady(page, 5);
      await playing(page);
      assert.equal(await page.locator("#namaz-title").textContent(), "Allahumma salli");

      // Vor/Zurück öffnet nur.
      await page.locator("#namaz-next").click();
      await linesReady(page, 5);
      assert.equal(await page.locator("#namaz-play").getAttribute("data-state"), "play");
      await page.locator("#namaz-prev").click();
      await linesReady(page, 5);
      assert.equal(await page.locator("#namaz-play").getAttribute("data-state"), "play");

      // Hash-Wechsel öffnet nur.
      await page.evaluate(() => {
        location.hash = "secde";
      });
      await page.waitForFunction(() => document.querySelector("#namaz-title")?.textContent === "Im Sujud");
      await linesReady(page, 1);
      assert.equal(await page.locator("#namaz-play").getAttribute("data-state"), "play");

      // Schnell wechseln: nur der letzte Eintrag spielt.
      await page.locator('[data-item="sure-112"]').click();
      await page.locator('[data-item="sure-113"]').click();
      await linesReady(page, 3);
      assert.equal(await page.locator("#namaz-title").textContent(), "Felak");
      await playing(page);
      assert.equal(await page.locator("#namaz-title").textContent(), "Felak");
      await page.waitForTimeout(500);
      assert.equal(await page.locator("#namaz-title").textContent(), "Felak");
      assert.equal(await page.locator("#namaz-play").getAttribute("data-state"), "pause");

      // Während des Ladens abbrechen: später kein Start.
      await page.locator("#namaz-play").click();
      await stopped(page);
      await page.locator('[data-item="sure-114"]').click();
      await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
      await linesReady(page, 3);
      await page.waitForTimeout(600);
      assert.equal(await page.locator("#namaz-play").getAttribute("data-state"), "play");
      assert.equal(await page.locator("#status").textContent(), "");
    });
  });

  it("verschluckt blockiertes Autoplay still, meldet blockiertes manuelles Play", { timeout: 60_000 }, async () => {
    await withNamazPage(
      {
        initScript: () => {
          const original = HTMLMediaElement.prototype.play;
          HTMLMediaElement.prototype.play = function play(...args) {
            if (window.__allowMediaPlay) return original.apply(this, args);
            return Promise.reject(new DOMException("Not allowed", "NotAllowedError"));
          };
        },
      },
      async ({ page, site }) => {
        await page.goto(`${site.url}namaz/`);
        await linesReady(page, 3);

        await page.locator('[data-item="ruku"]').click();
        await linesReady(page, 1);
        await page.waitForTimeout(300);
        assert.equal(await page.locator("#namaz-play").getAttribute("data-state"), "play");
        assert.equal(await page.locator("#status").textContent(), "");
        assert.equal(await page.locator("#namaz-play").isDisabled(), false);

        // Manuelles Play bei weiterhin blockiertem play(): bestehende Meldung.
        await page.locator("#namaz-play").click();
        await page.waitForFunction(() => document.querySelector("#status")?.textContent?.includes("blockiert"), null, { timeout: 9000 });
        assert.equal(await page.locator("#namaz-play").getAttribute("data-state"), "play");

        // Danach freigeben: Play funktioniert wieder.
        await page.evaluate(() => {
          window.__allowMediaPlay = true;
        });
        await page.locator("#namaz-play").click();
        await playing(page);
        assert.equal(await page.locator("#status").textContent(), "");
      },
    );
  });
});
