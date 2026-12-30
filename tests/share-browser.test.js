import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { chromium } from "playwright-core";
import { startStaticServer } from "./support/static-server.js";

/*
 * Läuft ohne Netz: Quran.com-API und Vers-Audio werden im Browser ersetzt, ebenso das Teilen-Menü
 * des Geräts und die Zwischenablage. Autoplay bleibt gesperrt wie beim Besucher: Es spielt nur,
 * was wirklich angetippt wurde.
 */

const root = path.resolve(import.meta.dirname, "..");
const executablePath = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/chromium"].find((file) => file && fs.existsSync(file));
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const CAR = { viewport: { width: 1150, height: 700 } };

/** Stille WAV-Datei, lang genug, dass der Vers während der Prüfung nicht zu Ende geht. */
function silentWav(seconds = 20, rate = 8000) {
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

function fakeChapter(chapter, count = 7) {
  const verses = Array.from({ length: count }, (_, i) => ({
    verse_key: `${chapter}:${i + 1}`,
    verse_number: i + 1,
    words: [
      { char_type_name: "word", text_uthmani: "بِسْمِ" },
      { char_type_name: "word", text_uthmani: "ٱللَّهِ" },
    ],
    audio: { url: `Test/${chapter}_${i + 1}.mp3`, segments: [[0, 1, 0, 120], [1, 2, 120, 240]] },
    translations: [{ resource_id: 27, text: `Vers ${i + 1}` }],
  }));
  return { verses, pagination: { total_pages: 1 } };
}

/**
 * Teilen-Menü des Geräts: "ok" nimmt an, "abort" bricht ab, "blocked" verweigert, "none" gibt es nicht,
 * "slow" bleibt offen, bis window.finishShare() es schließt. Wie im echten Browser geht es nur direkt
 * nach einem Antippen und nur einmal gleichzeitig.
 */
function fakeDevice({ share, copy, seen }) {
  window.shared = [];
  window.copied = [];
  if (seen) localStorage.setItem("quran-mitlesen.intro", "1");
  const native = async (data) => {
    if (!navigator.userActivation.isActive) throw new DOMException("ohne Antippen", "NotAllowedError");
    if (share === "blocked") throw new DOMException("verweigert", "NotAllowedError");
    if (window.finishShare) throw new DOMException("läuft schon", "InvalidStateError");
    window.shared.push(data);
    if (share === "slow") await new Promise((done) => (window.finishShare = done));
    if (share === "abort") throw new DOMException("abgebrochen", "AbortError");
  };
  Object.defineProperty(navigator, "share", { value: share === "none" ? undefined : native });
  Object.defineProperty(navigator, "clipboard", {
    value: {
      writeText: async (text) => {
        if (!copy) throw new DOMException("verweigert", "NotAllowedError");
        window.copied.push(text);
      },
    },
  });
}

describe("Teilen und Links zu einer Stelle", () => {
  let site;
  let browser;
  const audio = silentWav();

  before(async () => {
    site = await startStaticServer(root);
    browser = await chromium.launch({ executablePath, args: ["--no-sandbox", "--mute-audio"] });
  });
  after(async () => {
    await browser?.close();
    await site?.close();
  });

  /** Seite mit eigenem, leerem Speicher öffnen. „query“ ist der Teil hinter der Adresse. */
  async function visit(t, query, { device = PHONE, share = "ok", copy = true, seen = true } = {}) {
    const context = await browser.newContext({ ...device, locale: "de-DE" });
    t.after(() => context.close());
    const played = [];
    const errors = [];
    await context.route("https://api.quran.com/**", (route) => {
      const chapter = Number(/by_chapter\/(\d+)/.exec(route.request().url())?.[1]);
      if (chapter === 2) return route.fulfill({ status: 500, body: "" }); // Sure 2 lädt in diesen Tests nie.
      return route.fulfill({ contentType: "application/json", body: JSON.stringify(fakeChapter(chapter)) });
    });
    await context.route("https://verses.quran.com/**", (route) => {
      played.push(new URL(route.request().url()).pathname);
      route.fulfill({ contentType: "audio/wav", body: audio });
    });
    await context.addInitScript(fakeDevice, { share, copy, seen });
    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    page.on("pageerror", (error) => errors.push(error.message));
    t.after(() => assert.deepEqual(errors, []));
    await page.goto(site.url + query);
    return { page, played };
  }

  const activeVerse = (page, number) =>
    page.waitForFunction((want) => document.querySelector("#quran-stage .ayah.active .ayah-no")?.textContent === want, String(number));
  const sharedUrls = (page) => page.evaluate(() => window.shared.map((entry) => entry.url));
  const menu = (page) => page.locator("#share-menu");

  it("öffnet beim ersten Besuch direkt den verlinkten Vers, ohne Einführung davor", { timeout: 60_000 }, async (t) => {
    const { page } = await visit(t, "?sure=36&vers=5", { seen: false });
    await activeVerse(page, 5);
    assert.equal(await page.locator("#intro").isHidden(), true);
  });

  it("spielt nach einem einzigen Tipp ab der verlinkten Stelle, vorher nicht", { timeout: 60_000 }, async (t) => {
    const { page, played } = await visit(t, "?sure=36&vers=5", { seen: false });
    await activeVerse(page, 5);
    assert.deepEqual(played, []);
    await page.locator("#quran-play").click();
    await page.waitForSelector('#quran-play[data-state="pause"]');
    assert.equal(played[0], "/Test/36_5.mp3");
  });

  it("zeigt die Einführung beim nächsten Besuch ohne Link weiterhin", { timeout: 60_000 }, async (t) => {
    const { page } = await visit(t, "?sure=36", { seen: false });
    await activeVerse(page, 1);
    await page.goto(site.url);
    await page.waitForSelector("#intro", { state: "visible" });
  });

  it("zählt geschlossene Einstellungen nicht als gesehene Einführung", { timeout: 60_000 }, async (t) => {
    const { page } = await visit(t, "?sure=36", { seen: false });
    await activeVerse(page, 1);
    await page.locator("#settings").click();
    await page.locator("#intro-next").click();
    assert.equal(await page.locator("#intro").isHidden(), true);
    await page.goto(site.url);
    await page.waitForSelector("#intro", { state: "visible" });
  });

  it("bietet Teilen erst an, wenn eine Sure offen ist", { timeout: 60_000 }, async (t) => {
    const { page } = await visit(t, "", { device: CAR });
    assert.equal(await page.locator("#share").isHidden(), true);
    await page.locator("#surah-36").click();
    await page.waitForSelector("#share", { state: "visible" });
  });

  it("gibt am Anfang der Sure den Link zur Sure sofort an das Teilen-Menü des Geräts", { timeout: 60_000 }, async (t) => {
    const { page } = await visit(t, "?sure=36");
    await activeVerse(page, 1);
    await page.locator("#share").click();
    await page.waitForFunction(() => window.shared.length === 1);
    const [data] = await page.evaluate(() => window.shared);
    assert.equal(data.url, `${site.url}?sure=36`);
    assert.match(data.text, /Yâsîn/);
    assert.equal(await menu(page).isHidden(), true);
  });

  it("fragt mitten in der Sure, ob die ganze Sure oder dieser Vers gemeint ist", { timeout: 60_000 }, async (t) => {
    const { page } = await visit(t, "?sure=36&vers=5");
    await activeVerse(page, 5);
    await page.locator("#share").click();
    assert.deepEqual(await menu(page).getByRole("button").allTextContents(), ["Ganze Sure", "Ab Vers 5"]);
    assert.deepEqual(await sharedUrls(page), []);

    await menu(page).getByRole("button", { name: "Ab Vers 5" }).click();
    await page.waitForFunction(() => window.shared.length === 1);
    assert.equal(await menu(page).isHidden(), true);

    await page.locator("#share").click();
    await menu(page).getByRole("button", { name: "Ganze Sure" }).click();
    await page.waitForFunction(() => window.shared.length === 2);
    assert.deepEqual(await sharedUrls(page), [`${site.url}?sure=36&vers=5`, `${site.url}?sure=36`]);
  });

  it("bleibt nach abgebrochenem Teilen still", { timeout: 60_000 }, async (t) => {
    const { page } = await visit(t, "?sure=36", { share: "abort" });
    await activeVerse(page, 1);
    await page.locator("#share").click();
    await page.waitForFunction(() => window.shared.length === 1);
    await page.waitForTimeout(200);
    assert.equal(await menu(page).isHidden(), true);
    assert.equal(await page.locator("#status").textContent(), "");
  });

  it("lässt nach einem Doppeltipp kein zweites Menü stehen", { timeout: 60_000 }, async (t) => {
    const { page } = await visit(t, "?sure=36", { share: "slow" });
    await activeVerse(page, 1);
    await page.locator("#share").dblclick();
    await page.waitForFunction(() => window.finishShare);
    await page.evaluate(() => window.finishShare());
    await page.waitForTimeout(200);
    assert.equal(await menu(page).isHidden(), true);
    assert.deepEqual(await sharedUrls(page), [`${site.url}?sure=36`]);
  });

  for (const share of ["none", "blocked"]) {
    it(`bietet WhatsApp und Kopieren an, wenn das Gerät kein Teilen-Menü zeigt (${share})`, { timeout: 60_000 }, async (t) => {
      const { page } = await visit(t, "?sure=36&vers=5", { device: CAR, share });
      await activeVerse(page, 5);
      await page.locator("#share").click();
      await menu(page).getByRole("button", { name: "Ab Vers 5" }).click();

      const link = `${site.url}?sure=36&vers=5`;
      const whatsapp = new URL(await menu(page).getByRole("link", { name: "WhatsApp" }).getAttribute("href"));
      assert.equal(whatsapp.origin, "https://wa.me");
      assert.match(whatsapp.searchParams.get("text"), /Yâsîn/);
      assert.ok(whatsapp.searchParams.get("text").endsWith(` ${link}`));

      await menu(page).getByRole("button", { name: "Link kopieren" }).click();
      await menu(page).getByRole("button", { name: "Link kopiert" }).waitFor();
      assert.deepEqual(await page.evaluate(() => window.copied), [link]);
    });
  }

  it("lässt den Link zum Markieren stehen, wenn Kopieren verweigert wird", { timeout: 60_000 }, async (t) => {
    const { page } = await visit(t, "?sure=36", { device: CAR, share: "none", copy: false });
    await activeVerse(page, 1);
    await page.locator("#share").click();
    await menu(page).getByRole("button", { name: "Link kopieren" }).click();
    await menu(page).getByRole("button", { name: "Kopieren nicht möglich" }).waitFor();
    assert.equal(await menu(page).getByText(`${site.url}?sure=36`, { exact: true }).isVisible(), true);
  });

  it("mischt nicht den alten Vers in den Link, wenn die nächste Sure nicht lädt", { timeout: 60_000 }, async (t) => {
    const { page } = await visit(t, "?sure=36&vers=5", { device: CAR });
    await activeVerse(page, 5);
    await page.locator("#surah-toggle").click();
    await page.locator("#surah-2").click();
    await page.waitForSelector("#status.is-error");
    await page.locator("#share").click();
    await page.waitForFunction(() => window.shared.length === 1);
    assert.deepEqual(await sharedUrls(page), [`${site.url}?sure=2`]);
  });

  it("bleibt samt Menü im Bild, wenn das Handy gedreht wird", { timeout: 60_000 }, async (t) => {
    const { page } = await visit(t, "?sure=36&vers=5");
    await activeVerse(page, 5);
    for (const [turn, viewport] of [["quer", { width: 844, height: 390 }], ["hochkant", { width: 390, height: 844 }]]) {
      await page.setViewportSize(viewport);
      await menu(page).waitFor({ state: "hidden" }); // Das Menü von vor dem Drehen läge jetzt woanders.
      await page.locator("#share").click();
      for (const target of [page.locator("#share"), menu(page)]) {
        const box = await target.boundingBox();
        assert.ok(box.x >= 0 && box.x + box.width <= viewport.width && box.y >= 0 && box.y + box.height <= viewport.height, turn);
      }
    }
  });
});
