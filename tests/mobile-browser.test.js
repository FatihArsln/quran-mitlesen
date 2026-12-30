import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { chromium } from "playwright-core";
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

/** Vers 1 ist so lang wie die langen Verse in al-Baqara; jedes Wort dauert 40 ms. */
function fakeVerse(chapter, number) {
  const count = number === 1 ? 120 : 6;
  return {
    verse_key: `${chapter}:${number}`,
    verse_number: number,
    words: Array.from({ length: count }, () => ({ char_type_name: "word", text_uthmani: "ٱلْقَيُّومُ" })),
    audio: { url: `Test/${chapter}_${number}.mp3`, segments: Array.from({ length: count }, (_, i) => [i, i + 1, i * 40, (i + 1) * 40]) },
    translations: [{ resource_id: 27, text: `Vers ${number}` }],
  };
}

const outside = () =>
  [...document.querySelectorAll("button, a, select, input")]
    .filter((node) => node.checkVisibility({ visibilityProperty: true }) && !node.closest(".surah-list, .stage, .namaz-list, .namaz-scroll"))
    .filter((node) => {
      const box = node.getBoundingClientRect();
      return box.left < 0 || box.right > innerWidth || box.top < 0 || box.bottom > innerHeight;
    })
    .map((node) => node.id || node.textContent.trim());

describe("Handy", () => {
  for (const [name, width, height] of [["hochkant", 390, 844], ["klein", 360, 640], ["quer", 844, 390]]) {
    it(`${name}: alles Wichtige ist sichtbar und lange Verse laufen mit`, { timeout: 90_000 }, async () => {
      const site = await startStaticServer(root);
      const browser = await chromium.launch({ executablePath, args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
      const errors = [];
      try {
        const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, locale: "de-DE" });
        await context.route(/verses\.quran\.com|quranicaudio|opendua/, (route) => route.fulfill({ status: 200, headers: { "content-type": "audio/wav" }, body: wav(6) }));
        await context.route("https://api.quran.com/**", (route) => {
          const chapter = Number(/by_chapter\/(\d+)/.exec(route.request().url())?.[1]);
          route.fulfill({ contentType: "application/json", body: JSON.stringify({ verses: [1, 2, 3].map((n) => fakeVerse(chapter, n)), pagination: { total_pages: 1 } }) });
        });
        const page = await context.newPage();
        page.on("pageerror", (error) => errors.push(error.message));
        await page.goto(site.url);
        await page.evaluate(() => localStorage.setItem("quran-mitlesen.intro", "1"));

        for (const lang of ["de", "tr", "en"]) {
          await page.evaluate((value) => {
            localStorage.setItem("quran-mitlesen.lang", value);
            localStorage.removeItem("quran-mitlesen.resume");
          }, lang);
          await page.goto(site.url);
          await page.waitForSelector(".surah");
          assert.deepEqual(await page.evaluate(outside), [], `Liste ${lang}`);

          await page.locator(".surah").first().click();
          await page.waitForSelector(".ayah.active");
          assert.deepEqual(await page.evaluate(outside), [], `Mitlesen ${lang}`);
          for (const id of ["#quran-play", "#quran-next", "#reciter", "#translation-toggle", "#surah-toggle", "#share"]) assert.equal(await page.locator(id).isVisible(), true, `${id} ${lang}`);
          assert.equal(await page.locator('.site-footer a[href="./impressum.html"]').isVisible(), true);
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

          // Mit „Weiterhören“ in der Leiste darf nichts über den Rand ragen.
          await page.goto(site.url);
          await page.waitForSelector("#resume:not([hidden])");
          assert.deepEqual(await page.evaluate(outside), [], `Weiterhören ${lang}`);
        }

        // Langer Vers: das gesprochene Wort bleibt im Bild.
        await page.locator(".surah").first().click();
        await page.waitForSelector(".ayah.active");
        await page.waitForFunction(() => [...document.querySelectorAll(".ayah.active .word")].findIndex((word) => word.classList.contains("is-current")) > 80, null, { timeout: 15_000 });
        await page.waitForTimeout(500);
        const visible = await page.evaluate(() => {
          const stage = document.querySelector("#quran-stage").getBoundingClientRect();
          const word = document.querySelector(".ayah.active .word.is-current")?.getBoundingClientRect();
          return !word || (word.top >= stage.top - 2 && word.bottom <= stage.bottom + 2);
        });
        assert.equal(visible, true);

        await page.goto(`${site.url}namaz/#tahiyyat`);
        await page.waitForSelector(".namaz-line");
        assert.deepEqual(await page.evaluate(outside), [], "Namaz");
        assert.deepEqual(errors, []);
      } finally {
        await browser.close();
        await site.close?.();
      }
    });
  }
});
