import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { chromium } from "playwright-core";
import { startStaticServer } from "./support/static-server.js";

function commandOnPath(name) {
  try {
    const found = execFileSync("which", [name], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    return found || null;
  } catch {
    return null;
  }
}

function resolveChromePath() {
  const candidates = [
    process.env.CHROME_PATH,
    "/usr/bin/google-chrome",
    "/usr/local/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "chromium",
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (candidate.includes("/")) {
      if (fs.existsSync(candidate)) return candidate;
      continue;
    }
    const found = commandOnPath(candidate);
    if (found) return found;
  }
  throw new Error("Kein Chrome oder Chromium gefunden. CHROME_PATH setzen.");
}

const CHROME = resolveChromePath();
const ALLOWED_HOSTS = new Set([
  "api.quran.com",
  "verses.quran.com",
  "mirrors.quranicaudio.com",
]);

describe("Vollbild und Netz", () => {
  it("blendet die Steuerung aus und fragt nur Quran.com an", { timeout: 90_000 }, async () => {
    const site = await startStaticServer(path.resolve(import.meta.dirname, ".."));
    const browser = await chromium.launch({
      executablePath: CHROME,
      headless: true,
      args: ["--no-sandbox", "--disable-dev-shm-usage", "--autoplay-policy=no-user-gesture-required"],
    });
    const hosts = new Set();
    const cspNotes = [];
    try {
      const page = await browser.newPage({ viewport: { width: 1150, height: 700 }, locale: "de-DE" });
      await page.addInitScript(() => {
        window.__csp = [];
        localStorage.setItem("quran-mitlesen.intro", "1"); // Anleitung hat eigenen Test
        document.addEventListener("securitypolicyviolation", (event) => {
          window.__csp.push(`${event.violatedDirective} ${event.blockedURI}`);
        });
      });
      page.on("console", (message) => {
        if (/content security policy|refused to/i.test(message.text())) cspNotes.push(message.text());
      });
      const translationQueries = [];
      page.on("request", (request) => {
        const url = new URL(request.url());
        if (url.hostname === "127.0.0.1" || url.hostname === "localhost") return;
        hosts.add(url.hostname);
        if (url.hostname === "api.quran.com" && url.searchParams.has("translations")) {
          translationQueries.push(url.searchParams.get("translations"));
        }
      });
      await page.addInitScript(() => {
        localStorage.setItem("tesla-karaoke.translation", "tr");
        localStorage.setItem("tesla-karaoke.offset", "1.5");
      });
      await page.goto(site.url);
      assert.equal(await page.title(), "QuranCar");
      const icon = await page.request.get(new URL("favicon.ico", site.url).href);
      assert.equal(icon.status(), 200);
      assert.match(icon.headers()["content-type"] || "", /icon/);
      assert.equal(await page.locator("#translation-tr").count(), 0);
      assert.equal(await page.locator("#translation-de").getAttribute("aria-pressed"), "true");
      assert.equal(await page.locator("#offset-value").textContent(), "+1,5 s");
      const stored = await page.evaluate(() => ({
        translation: localStorage.getItem("quran-mitlesen.translation"),
        legacy: localStorage.getItem("tesla-karaoke.translation"),
        offset: localStorage.getItem("quran-mitlesen.offset"),
      }));
      assert.equal(stored.translation, "de");
      assert.equal(stored.legacy, null);
      assert.equal(stored.offset, "1.5");

      await page.evaluate(() => {
        document.documentElement.requestFullscreen = () => Promise.reject(new Error("unsupported"));
      });
      await page.click("#fullscreen");
      const focus = await page.evaluate(() => ({
        focus: document.body.classList.contains("is-focus"),
        topbar: getComputedStyle(document.querySelector(".topbar")).display,
        family: getComputedStyle(document.body).fontFamily,
      }));
      assert.equal(focus.focus, true);
      assert.equal(focus.topbar, "none");
      assert.equal(await page.locator(".site-footer").isHidden(), true);
      assert.match(focus.family, /Manrope/);

      await page.locator("#quran-stage").click({ position: { x: 40, y: 40 } });
      await page.waitForSelector("#focus-exit", { state: "visible" });
      assert.equal(await page.locator("#focus-exit").textContent(), "Vollbild beenden");
      await page.click("#focus-exit");
      await page.waitForFunction(() => !document.body.classList.contains("is-focus"));
      assert.equal(await page.locator(".site-footer").isVisible(), true);

      await page.click("#surah-1");
      await page.waitForSelector("#quran-stage .ayah", { timeout: 25000 });
      await page.click("#fullscreen");
      await page.locator("#quran-stage .ayah").nth(1).click();
      assert.equal(await page.locator("#focus-chrome").isHidden(), true);
      await page.waitForFunction(() => document.querySelector("#quran-stage .ayah.active .ayah-no")?.textContent === "2");
      await page.locator("#quran-stage .stage-pad").first().click();
      await page.waitForSelector("#focus-chrome", { state: "visible" });

      const fontRequests = await page.evaluate(() => performance.getEntriesByType("resource").map((entry) => entry.name));
      assert.ok(fontRequests.some((name) => name.includes(".woff2")));
      for (const name of fontRequests) {
        const url = new URL(name);
        if (url.hostname === "127.0.0.1" || url.hostname === "localhost") continue;
        assert.ok(ALLOWED_HOSTS.has(url.hostname), name);
      }
      for (const host of hosts) {
        assert.ok(ALLOWED_HOSTS.has(host), host);
      }
      assert.ok(hosts.has("api.quran.com"));
      assert.ok(hosts.has("verses.quran.com"));

      await page.click("#focus-exit");
      await page.waitForFunction(() => !document.body.classList.contains("is-focus"));
      await page.click("#translation-toggle");
      await page.click("#translation-de");
      const loaded = page.waitForResponse((response) => response.url().includes("api.quran.com") && response.ok());
      await page.selectOption("#reciter", "6");
      await loaded;
      await page.waitForSelector("#quran-stage .ayah");
      const mirror = page.waitForRequest((request) => request.url().includes("mirrors.quranicaudio.com"));
      await page.locator("#quran-stage .ayah").first().click();
      await mirror;
      assert.ok(hosts.has("mirrors.quranicaudio.com"));

      const beforeLegal = hosts.size;
      const csp = [];
      csp.push(...await page.evaluate(() => window.__csp || []));
      for (const pageName of ["datenschutz.html", "impressum.html", "quellen.html"]) {
        await page.goto(new URL(pageName, site.url).href);
        await page.waitForFunction(() => document.body.classList.contains("legal"));
        csp.push(...await page.evaluate(() => window.__csp || []));
      }
      assert.match(await page.locator("body").textContent(), /Quran data provided by Quran Foundation/);
      assert.equal(hosts.size, beforeLegal);
      assert.deepEqual(csp, []);
      assert.deepEqual(cspNotes, []);
      assert.ok(translationQueries.length > 0);
      for (const translations of translationQueries) {
        assert.equal(translations, "27");
      }
    } finally {
      await browser.close();
      await site.close();
    }
  });
});
