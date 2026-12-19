import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { chromium } from "playwright-core";
import { startStaticServer } from "./support/static-server.js";

/*
 * Läuft ohne Netz: Quran.com-API und Vers-Audio werden im Browser ersetzt.
 * Geprüft werden Weiterhören, das X im Vollbild und „Vers 5× wiederholen“.
 */

function resolveChromePath() {
  const candidates = [
    process.env.CHROME_PATH,
    "/usr/bin/google-chrome",
    "/usr/local/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  for (const name of ["chromium", "google-chrome"]) {
    try {
      const found = execFileSync("which", [name], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
      if (found) return found;
    } catch {
      /* weiter */
    }
  }
  throw new Error("Kein Chrome oder Chromium gefunden. CHROME_PATH setzen.");
}

/** Kurze stille WAV-Datei (0,25 s), damit „ended“ schnell kommt. */
function silentWav(seconds = 0.25, rate = 8000) {
  const samples = Math.round(seconds * rate);
  const buffer = Buffer.alloc(44 + samples);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + samples, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(rate, 24);
  buffer.writeUInt32LE(rate, 28);
  buffer.writeUInt16LE(1, 32);
  buffer.writeUInt16LE(8, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(samples, 40);
  buffer.fill(128, 44);
  return buffer;
}

function fakeChapter(chapter, count) {
  const verses = [];
  for (let number = 1; number <= count; number += 1) {
    verses.push({
      verse_key: `${chapter}:${number}`,
      verse_number: number,
      words: [
        { char_type_name: "word", text_uthmani: "بِسْمِ" },
        { char_type_name: "word", text_uthmani: "ٱللَّهِ" },
      ],
      audio: { url: `Test/${chapter}_${number}.mp3`, segments: [[0, 1, 0, 120], [1, 2, 120, 240]] },
      translations: [{ resource_id: 27, text: `Vers ${number}` }],
    });
  }
  return { verses, pagination: { total_pages: 1 } };
}

describe("Weiterhören, Vollbild-X und Wiederholen", () => {
  it("merkt sich die Stelle, schließt Vollbild mit X und wiederholt einen Vers 5-mal", { timeout: 90_000 }, async () => {
    const site = await startStaticServer(path.resolve(import.meta.dirname, ".."));
    const browser = await chromium.launch({
      executablePath: resolveChromePath(),
      headless: true,
      args: ["--no-sandbox", "--disable-dev-shm-usage", "--autoplay-policy=no-user-gesture-required"],
    });
    const wav = silentWav();
    const audioRequests = [];
    try {
      const context = await browser.newContext({ viewport: { width: 1150, height: 700 }, locale: "de-DE" });
      await context.route("https://api.quran.com/**", (route) => {
        const match = /by_chapter\/(\d+)/.exec(route.request().url());
        const chapter = Number(match?.[1] || 1);
        route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(fakeChapter(chapter, 7)) });
      });
      await context.route("https://verses.quran.com/**", (route) => {
        audioRequests.push(route.request().url());
        route.fulfill({ status: 200, contentType: "audio/wav", body: wav });
      });

      await context.addInitScript(() => {
        localStorage.setItem("quran-mitlesen.intro", "1");
        window.__plays = 0;
        const original = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function play(...args) {
          window.__plays += 1;
          return original.apply(this, args);
        };
      });
      const page = await context.newPage();
      await page.goto(site.url);

      // Ohne gespeicherte Stelle kein Weiterhören-Knopf.
      assert.equal(await page.locator("#resume").isHidden(), true);

      // Vers 3 von Sure 36 antippen: die Stelle wird gespeichert.
      await page.click("#surah-36");
      await page.waitForSelector("#quran-stage .ayah");
      await page.locator("#quran-stage .ayah").nth(2).click();
      await page.waitForFunction(() => localStorage.getItem("quran-mitlesen.resume") !== null);
      await page.locator("#quran-play").click(); // Pause
      const saved = await page.evaluate(() => localStorage.getItem("quran-mitlesen.resume"));
      assert.match(saved, /^36:[3-7]$/);

      // Neu laden: Knopf zeigt die Stelle und springt dorthin.
      await page.evaluate(() => localStorage.setItem("quran-mitlesen.resume", "36:5"));
      await page.reload();
      await page.waitForSelector("#resume", { state: "visible" });
      assert.match(await page.locator("#resume").textContent(), /^Weiterhören · Yâsîn 5$/);
      await page.click("#resume");
      await page.waitForFunction(() => document.querySelector("#quran-stage .ayah.active .ayah-no")?.textContent === "5");
      assert.equal(await page.locator("#resume").isHidden(), true);
      assert.ok(audioRequests.some((url) => url.endsWith("36_5.mp3")));
      await page.locator("#quran-play").click(); // Pause

      // Kaputter Wert wird ignoriert.
      await page.evaluate(() => localStorage.setItem("quran-mitlesen.resume", "999:1"));
      await page.reload();
      assert.equal(await page.locator("#resume").isHidden(), true);

      // Vollbild: X oben links, immer sichtbar, schließt das Vollbild.
      await page.evaluate(() => {
        document.documentElement.requestFullscreen = () => Promise.reject(new Error("unsupported"));
      });
      assert.equal(await page.locator("#focus-close").isHidden(), true);
      await page.click("#fullscreen");
      await page.waitForSelector("#focus-close", { state: "visible" });
      const box = await page.locator("#focus-close").boundingBox();
      assert.ok(box.x < 40 && box.y < 40, `X sitzt nicht oben links: ${box.x}/${box.y}`);
      assert.ok(box.width >= 60 && box.height >= 60);
      await page.waitForTimeout(3400); // Leiste in der Mitte blendet aus, X bleibt
      assert.equal(await page.locator("#focus-close").isVisible(), true);
      await page.click("#focus-close");
      await page.waitForFunction(() => !document.body.classList.contains("is-focus"));
      assert.equal(await page.locator("#focus-close").isHidden(), true);
      assert.equal(await page.locator(".site-footer").isVisible(), true);

      // Vers antippen, dann „5×“: der Vers läuft fünfmal, danach geht es weiter.
      await page.click("#surah-1");
      await page.waitForSelector("#quran-stage .ayah");
      await page.locator("#quran-stage .ayah").nth(1).click();
      const pill = page.locator("#quran-stage .ayah.active .repeat-pill");
      await pill.waitFor({ state: "visible" });
      assert.equal(await page.locator("#quran-stage .repeat-pill:visible").count(), 1);
      assert.equal((await pill.textContent()).trim(), "5×");
      assert.equal(await pill.locator("svg").count(), 1);
      const before = audioRequests.length;
      await page.evaluate(() => { window.__plays = 0; });
      await pill.click();
      await page.waitForFunction(() => document.querySelector("#quran-stage .ayah.active .repeat-pill.is-on"));
      await page.waitForFunction(
        () => document.querySelector("#quran-stage .ayah.active .ayah-no")?.textContent === "3",
        null,
        { timeout: 20_000 },
      );
      const counted = await page.evaluate(() => window.__plays);
      // 4 Wiederholungen + Start von Vers 3 (der laufende Vers zählt als erster Durchgang).
      assert.equal(counted, 5, `Wiedergaben: ${counted}`);
      assert.equal(await page.locator("#quran-stage .repeat-pill.is-on").count(), 0);
      assert.ok(audioRequests.length >= before);

      // Anzahl im Zahnrad ändern: 3× statt 5×, gespeichert, Pill zeigt die neue Zahl.
      await page.click("#settings");
      await page.click("#settings-tab-repeat");
      assert.equal(await page.locator("#intro .intro-choice").count(), 9);
      await page.getByRole("button", { name: "3×", exact: true }).click();
      await page.click("#intro-next");
      assert.equal(await page.evaluate(() => localStorage.getItem("quran-mitlesen.repeat")), "3");
      assert.equal((await page.locator("#quran-stage .ayah.active .repeat-pill").textContent()).trim(), "3×");
      await page.click("#settings");
      await page.click("#settings-tab-repeat");
      await page.getByRole("button", { name: "5×", exact: true }).click();
      await page.click("#intro-next");

      // Wiederholen lässt sich wieder ausschalten.
      await page.locator("#quran-stage .ayah.active .repeat-pill").click();
      await page.waitForSelector("#quran-stage .ayah.active .repeat-pill.is-on");
      await page.locator("#quran-stage .ayah.active .repeat-pill").click();
      await page.waitForFunction(() => !document.querySelector("#quran-stage .repeat-pill.is-on"));
    } finally {
      await browser.close();
      await site.close();
    }
  });

  it("Surenliste füllt den Bildschirm, Antippen spielt sofort, danach nächste Sure", { timeout: 90_000 }, async () => {
    const site = await startStaticServer(path.resolve(import.meta.dirname, ".."));
    const browser = await chromium.launch({
      executablePath: resolveChromePath(),
      headless: true,
      args: ["--no-sandbox", "--disable-dev-shm-usage", "--autoplay-policy=no-user-gesture-required"],
    });
    const wav = silentWav(0.2);
    try {
      const context = await browser.newContext({ viewport: { width: 1150, height: 700 }, locale: "de-DE" });
      await context.addInitScript(() => localStorage.setItem("quran-mitlesen.intro", "1"));
      await context.route("https://api.quran.com/**", (route) => {
        const match = /by_chapter\/(\d+)/.exec(route.request().url());
        const chapter = Number(match?.[1] || 1);
        route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(fakeChapter(chapter, 2)) });
      });
      await context.route("https://verses.quran.com/**", (route) => {
        route.fulfill({ status: 200, contentType: "audio/wav", body: wav });
      });
      const page = await context.newPage();
      await page.goto(site.url);

      // Liste beim Start: füllt den Platz bis zur Leiste, kein schwarzer Rest.
      const rail = await page.locator("#surah-rail").boundingBox();
      const toolbar = await page.locator(".quran-toolbar").boundingBox();
      assert.ok(rail.height > 700 * 0.6, `Liste zu niedrig: ${rail.height}`);
      assert.ok(toolbar.y + toolbar.height > 700 - 80, `Leiste nicht unten: ${toolbar.y}`);
      assert.equal(await page.locator("#quran-stage").isVisible(), false);

      // Sure 113 antippen: spielt ohne weiteren Tipp.
      await page.click("#surah-113");
      await page.waitForFunction(() => document.querySelector("#quran-play")?.getAttribute("aria-label") === "Pause");
      assert.equal(await page.locator("#surah-rail").isVisible(), false);
      assert.equal(await page.locator("#quran-stage").isVisible(), true);

      // Nach dem letzten Vers geht es mit Sure 114 weiter.
      await page.waitForFunction(() => document.querySelector("#quran-heading")?.textContent.includes("114"), null, { timeout: 15_000 });
      await page.waitForFunction(() => document.querySelector("#quran-stage .ayah.active .ayah-no")?.textContent === "1");
      // Nach Sure 114 ist Schluss.
      await page.waitForFunction(() => {
        const active = document.querySelector("#quran-stage .ayah.active .ayah-no")?.textContent;
        return active === "2" && document.querySelector("#quran-play")?.getAttribute("aria-label") === "Abspielen";
      }, null, { timeout: 15_000 });
      assert.match(await page.locator("#quran-heading").textContent(), /114/);
      assert.equal(await page.evaluate(() => localStorage.getItem("quran-mitlesen.resume")), "114:2");
    } finally {
      await browser.close();
      await site.close();
    }
  });

  it("erster Besuch: Auto, Schriftgröße, Anleitung; Symbole ohne fehlende Schriftzeichen", { timeout: 60_000 }, async () => {
    const site = await startStaticServer(path.resolve(import.meta.dirname, ".."));
    const browser = await chromium.launch({ executablePath: resolveChromePath(), headless: true, args: ["--no-sandbox"] });
    try {
      const context = await browser.newContext({ viewport: { width: 1150, height: 700 }, locale: "de-DE" });
      await context.route("https://api.quran.com/**", (route) => route.abort());
      const page = await context.newPage();
      await page.goto(site.url);

      // Anleitung erscheint beim ersten Besuch, zuerst die Sprache (Browser ist de-DE, also Deutsch vorgewählt).
      await page.waitForSelector("#intro", { state: "visible" });
      assert.match(await page.locator("#intro-title").textContent(), /Sprache · Language · Dil/);
      assert.equal(await page.getByRole("button", { name: "Deutsch", exact: true }).getAttribute("aria-pressed"), "true");
      await page.getByRole("button", { name: "Deutsch", exact: true }).click();
      assert.match(await page.locator("#intro-title").textContent(), /Willkommen bei QuranCar/);
      assert.match(await page.locator("#intro .intro-safety").textContent(), /Bitte nicht während der Fahrt bedienen/);
      assert.match(await page.locator("#intro").textContent(), /unabhängiges Projekt/);
      await page.click("#intro-next");
      assert.match(await page.locator("#intro-title").textContent(), /Welches Auto/);
      const htmlSize = () => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
      const before = await htmlSize();
      await page.getByRole("button", { name: "Tesla Model 3 / Model Y" }).click();
      assert.match(await page.locator("#intro-title").textContent(), /Schriftgröße/);
      await page.getByRole("button", { name: "Sehr groß" }).click();
      assert.ok(Math.abs((await htmlSize()) - before * 1.3) < 0.5, "Schrift wird nicht größer");
      await page.getByRole("button", { name: "Hell", exact: true }).click();
      assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "light");
      for (let i = 0; i < 8; i += 1) {
        const label = (await page.locator("#intro-next").textContent()).trim();
        await page.click("#intro-next");
        if (label === "Los geht's") break;
      }
      await page.waitForSelector("#intro", { state: "hidden" });
      const stored = await page.evaluate(() => ({
        intro: localStorage.getItem("quran-mitlesen.intro"),
        car: localStorage.getItem("quran-mitlesen.car"),
        scale: localStorage.getItem("quran-mitlesen.scale"),
        theme: localStorage.getItem("quran-mitlesen.theme"),
      }));
      assert.deepEqual(stored, { intro: "1", car: "tesla-3y", scale: "xl", theme: "light" });

      // Übersetzung: ein Knopf öffnet das Menü, Auswahl schließt es.
      assert.equal(await page.locator("#translation-menu").isHidden(), true);
      await page.click("#translation-toggle");
      await page.waitForSelector("#translation-menu", { state: "visible" });
      await page.click("#translation-elmalili");
      await page.waitForSelector("#translation-menu", { state: "hidden" });
      assert.equal(await page.locator("#translation-toggle").textContent(), "Übersetzung: Türkçe");
      await page.click("#translation-toggle");
      await page.keyboard.press("Escape");
      await page.waitForSelector("#translation-menu", { state: "hidden" });

      // Zweiter Besuch: keine Anleitung, Größe bleibt; „Hilfe“ öffnet sie wieder, Escape schließt.
      await page.reload();
      assert.equal(await page.locator("#intro").isHidden(), true);
      assert.ok(Math.abs((await htmlSize()) - before * 1.3) < 0.5);
      assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "light");
      // i: Willkommen und Anleitung, ohne Auto-Auswahl.
      await page.click("#info");
      await page.waitForSelector("#intro", { state: "visible" });
      assert.match(await page.locator("#intro-title").textContent(), /Willkommen bei QuranCar/);
      assert.match(await page.locator("#intro .intro-safety").textContent(), /Bitte nicht während der Fahrt bedienen/);
      await page.click("#intro-next");
      assert.match(await page.locator("#intro-title").textContent(), /Sure antippen/);
      await page.keyboard.press("Escape");
      await page.waitForSelector("#intro", { state: "hidden" });

      // Zahnrad: Sprache, Auto, Darstellung, Schriftgröße, Wortmarkierung.
      await page.click("#settings");
      await page.waitForSelector("#intro", { state: "visible" });
      assert.match(await page.locator("#intro-title").textContent(), /Einstellungen/);
      assert.equal(await page.locator("#settings-tab-lang").getAttribute("aria-current"), "true");
      await page.click("#settings-tab-car");
      await page.getByRole("button", { name: "Xpeng (z. B. G6, G9, X9)" }).click();
      await page.click("#settings-tab-look");
      await page.getByRole("button", { name: "Dunkel", exact: true }).click();
      await page.click("#settings-tab-size");
      await page.getByRole("button", { name: "Normal", exact: true }).click();
      assert.equal(await page.locator("#settings-tab-size").getAttribute("aria-current"), "true");
      // Versatz liegt jetzt im Zahnrad unter „Wortmarkierung“, nicht mehr oben.
      assert.equal(await page.locator(".topbar #offset-plus").count(), 0);
      await page.click("#settings-tab-offset");
      await page.click("#intro #offset-plus");
      assert.equal(await page.locator("#intro #offset-value").textContent(), "+0,5 s");
      await page.click("#settings-tab-look");
      await page.click("#settings-tab-offset");
      await page.click("#intro #offset-minus");
      assert.equal(await page.locator("#intro #offset-value").textContent(), "0,0 s");
      assert.equal(await page.locator("#intro-next").textContent(), "Fertig");
      await page.click("#intro-next");
      await page.waitForSelector("#intro", { state: "hidden" });
      assert.deepEqual(await page.evaluate(() => [
        localStorage.getItem("quran-mitlesen.car"),
        localStorage.getItem("quran-mitlesen.theme"),
        localStorage.getItem("quran-mitlesen.scale"),
        document.documentElement.dataset.theme,
      ]), ["xpeng", "dark", "m", "dark"]);
      assert.equal(await page.locator("#help").count(), 0);

      // Sprache wechseln: Englisch, dann Türkisch, dann zurück auf Deutsch.
      await page.click("#settings");
      await page.getByRole("button", { name: "English", exact: true }).click();
      assert.equal(await page.locator("#intro-title").textContent(), "Settings");
      assert.equal(await page.locator("#settings-tab-car").textContent(), "Car");
      await page.click("#intro-next");
      assert.equal(await page.evaluate(() => document.documentElement.lang), "en");
      assert.match(await page.locator("#translation-toggle").textContent(), /^Translation: /);
      assert.equal(await page.locator("#surah-1 .surah-names").textContent(), "Al-Fatihah");
      assert.equal(await page.locator("#feedback-link").textContent(), "Ideas & feedback");
      const englishMail = decodeURIComponent(await page.locator("#feedback-link").getAttribute("href"));
      assert.match(englishMail, /^mailto:info@klaryo\.de\?subject=Feedback on QuranCar&body=/);
      assert.match(englishMail, /Hello,/);
      assert.match(englishMail, /Car: Xpeng \(e\.g\. G6, G9, X9\)/);
      assert.match(englishMail, /Screen: 1150 × 700/);
      assert.equal(englishMail.includes("Auto:"), false);
      await page.click("#settings");
      await page.getByRole("button", { name: "Türkçe", exact: true }).click();
      assert.equal(await page.locator("#intro-title").textContent(), "Ayarlar");
      const turkishMail = decodeURIComponent(await page.locator("#feedback-link").getAttribute("href"));
      assert.match(turkishMail, /^mailto:info@klaryo\.de\?subject=QuranCar hakkında geri bildirim&body=/);
      assert.match(turkishMail, /Merhaba,/);
      assert.match(turkishMail, /Araba: Xpeng \(ör\. G6, G9, X9\)/);
      assert.match(turkishMail, /Ekran: 1150 × 700/);
      await page.click("#intro-next");
      assert.match(await page.locator("#translation-toggle").textContent(), /^Meal: /);
      assert.equal(await page.locator("#surah-1 .surah-names").textContent(), "Fâtiha");
      await page.reload();
      assert.equal(await page.evaluate(() => document.documentElement.lang), "tr");
      assert.match(decodeURIComponent(await page.locator("#feedback-link").getAttribute("href")), /subject=QuranCar hakkında geri bildirim/);
      await page.click("#settings");
      await page.getByRole("button", { name: "Deutsch", exact: true }).click();
      await page.click("#intro-next");
      assert.equal(await page.locator("#surah-1 .surah-names").textContent(), "Fâtiha · Die Eröffnung");

      // Feedback: Link unten mit Adresse, Betreff und gewähltem Auto, in der Seitensprache.
      const href = await page.locator("#feedback-link").getAttribute("href");
      assert.match(href, /^mailto:info@klaryo\.de\?subject=Feedback%20zu%20QuranCar&body=/);
      const germanMail = decodeURIComponent(href);
      assert.match(germanMail, /Hallo,/);
      assert.match(germanMail, /Auto: Xpeng \(z\. B\. G6, G9, X9\)/);
      assert.match(germanMail, /Bildschirm: 1150 × 700/);
      await page.click("#info");
      assert.equal(await page.locator("#intro .intro-feedback").count(), 1);
      assert.match(decodeURIComponent(await page.locator("#intro .intro-feedback").getAttribute("href")), /subject=Feedback zu QuranCar/);
      await page.keyboard.press("Escape");

      // ✕ und ↻ sind SVG, keine Schriftzeichen (fehlen im Tesla-Browser).
      const text = await page.evaluate(() => document.body.innerText);
      assert.ok(!/[✕↻]/.test(text), "Zeichen ✕ oder ↻ im Text");
      assert.equal(await page.locator("#focus-close svg").count(), 1);
    } finally {
      await browser.close();
      await site.close();
    }
  });

  it("lädt den nächsten Vers vor, während der aktuelle noch läuft", { timeout: 60_000 }, async () => {
    const site = await startStaticServer(path.resolve(import.meta.dirname, ".."));
    const browser = await chromium.launch({
      executablePath: resolveChromePath(),
      headless: true,
      args: ["--no-sandbox", "--disable-dev-shm-usage", "--autoplay-policy=no-user-gesture-required"],
    });
    const wav = silentWav(3);
    const requests = [];
    try {
      const context = await browser.newContext({ viewport: { width: 1150, height: 700 }, locale: "de-DE" });
      await context.addInitScript(() => localStorage.setItem("quran-mitlesen.intro", "1"));
      await context.route("https://api.quran.com/**", (route) => {
        route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(fakeChapter(112, 3)) });
      });
      await context.route("https://verses.quran.com/**", (route) => {
        requests.push(route.request().url().split("/").pop());
        route.fulfill({ status: 200, contentType: "audio/wav", body: wav });
      });
      const page = await context.newPage();
      await page.goto(site.url);
      await page.click("#surah-112");
      // Vers 2 wird angefragt, während Vers 1 noch aktiv ist.
      await page.waitForFunction(() => document.querySelector("#quran-play")?.getAttribute("aria-label") === "Pause");
      // Abspielen/Pause ist ein Symbol, kein Wort.
      assert.equal((await page.locator("#quran-play").textContent()).trim(), "");
      assert.equal(await page.locator("#quran-play svg.icon-pause").isVisible(), true);
      assert.equal(await page.locator("#quran-play svg.icon-play").isVisible(), false);
      const start = Date.now();
      while (!requests.includes("112_2.mp3") && Date.now() - start < 5000) await page.waitForTimeout(50);
      assert.ok(requests.includes("112_2.mp3"), `nicht vorgeladen: ${requests.join(", ")}`);
      assert.equal(await page.locator("#quran-stage .ayah.active .ayah-no").textContent(), "1");
      // Danach läuft Vers 2 aus dem vorgeladenen Player, ohne zweite Anfrage.
      await page.waitForFunction(() => document.querySelector("#quran-stage .ayah.active .ayah-no")?.textContent === "2", null, { timeout: 10_000 });
      await page.waitForFunction(() => document.querySelector("#quran-play")?.getAttribute("aria-label") === "Pause");
      assert.equal(requests.filter((name) => name === "112_2.mp3").length, 1);
      // Laufenden Vers antippen pausiert, nochmal antippen spielt weiter.
      await page.locator("#quran-stage .ayah.active").click({ position: { x: 40, y: 40 } });
      await page.waitForFunction(() => document.querySelector("#quran-play")?.getAttribute("aria-label") === "Abspielen");
      assert.equal(await page.locator("#quran-stage .ayah.active .ayah-no").textContent(), "2");
      await page.locator("#quran-stage .ayah.active").click({ position: { x: 40, y: 40 } });
      await page.waitForFunction(() => document.querySelector("#quran-play")?.getAttribute("aria-label") === "Pause");
      assert.equal(await page.locator("#quran-stage .ayah.active .ayah-no").textContent(), "2");
      // Und Vers 3 ist schon wieder vorgeladen.
      const again = Date.now();
      while (!requests.includes("112_3.mp3") && Date.now() - again < 5000) await page.waitForTimeout(50);
      assert.ok(requests.includes("112_3.mp3"));
    } finally {
      await browser.close();
      await site.close();
    }
  });
});
