import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { chromium } from "playwright-core";
import { startStaticServer } from "./support/static-server.js";

function commandOnPath(name) {
  try {
    return execFileSync("which", [name], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim() || null;
  } catch {
    return null;
  }
}

function resolveChromePath() {
  const candidates = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/chromium", "chromium"].filter(Boolean);
  for (const candidate of candidates) {
    if (candidate.includes("/")) {
      if (fs.existsSync(candidate)) return candidate;
      continue;
    }
    const found = commandOnPath(candidate);
    if (found) return found;
  }
  throw new Error("Kein Chrome oder Chromium gefunden.");
}

describe("Türkçe – Elmalılı", () => {
  it("lädt die Mehl von derselben Seite und zeigt zusammengefasste Verse als einen Block", { timeout: 90_000 }, async () => {
    const site = await startStaticServer(path.resolve(import.meta.dirname, ".."));
    const browser = await chromium.launch({
      executablePath: resolveChromePath(),
      headless: true,
      args: ["--no-sandbox", "--disable-dev-shm-usage"],
    });
    const hosts = new Set();
    try {
      const page = await browser.newPage({ viewport: { width: 1150, height: 700 }, locale: "de-DE" });
      await page.addInitScript(() => {
        window.__csp = [];
        localStorage.setItem("quran-mitlesen.intro", "1"); // Anleitung hat eigenen Test
        document.addEventListener("securitypolicyviolation", (event) => {
          window.__csp.push(`${event.violatedDirective} ${event.blockedURI}`);
        });
      });
      page.on("request", (request) => {
        const url = new URL(request.url());
        if (url.hostname === "127.0.0.1" || url.hostname === "localhost") return;
        hosts.add(url.hostname);
      });
      await page.goto(site.url);
      await page.click("#translation-toggle");
      const choice = page.locator("#translation-elmalili");
      assert.equal(await choice.textContent(), "Türkçe – Elmalılı (orijinal)");
      const fit = await choice.evaluate((el) => ({
        width: el.getBoundingClientRect().width,
        overflow: el.scrollWidth - el.clientWidth,
      }));
      assert.ok(fit.width > 160);
      assert.ok(fit.overflow <= 1);
      assert.equal(await page.locator("#translation-de").getAttribute("aria-pressed"), "false");

      await choice.click();
      assert.equal(await choice.getAttribute("aria-pressed"), "true");
      assert.equal(await page.evaluate(() => localStorage.getItem("quran-mitlesen.translation")), "elmalili");

      await page.click("#surah-103");
      await page.waitForSelector("#quran-stage .ayah", { timeout: 25000 });
      const asr = await page.locator("#quran-stage .ayah-tr").allTextContents();
      assert.deepEqual(asr, [
        "Kasem olsun ki Asra",
        "İnsan mutlak bir husranda",
        "Ancak o kimseler başka ki iyman edip salih ameller işlediler ve hep hakka vasıyyetleştiler ve sabra vasıyyetleştiler",
      ]);
      const mealRequest = await page.evaluate(() => performance.getEntriesByType("resource").map((entry) => entry.name));
      assert.ok(mealRequest.some((name) => name.includes("/data/tr-elmalili/103.js")));

      await page.click("#surah-toggle");
      await page.click("#surah-83");
      await page.waitForSelector("#quran-stage .ayah-block", { timeout: 25000 });
      const block = page.locator("#quran-stage .ayah-block");
      assert.equal(await block.locator(".ayah").count(), 2);
      assert.equal(await block.locator(".ayah-no").nth(0).textContent(), "4");
      assert.equal(await block.locator(".ayah-no").nth(1).textContent(), "5");
      assert.equal(await block.locator(".ayah-tr").count(), 1);
      assert.match(await block.locator(".ayah-tr").textContent(), /Zannetmez mi bunlarki/);

      await page.click("#fullscreen");
      const focus = await page.evaluate(() => ({
        focus: document.body.classList.contains("is-focus"),
        arabic: document.querySelector("#quran-stage .ayah-arabic")?.textContent || "",
        meal: document.querySelector("#quran-stage .ayah-tr")?.textContent || "",
        toolbar: getComputedStyle(document.querySelector(".quran-toolbar")).display,
      }));
      assert.equal(focus.focus, true);
      assert.equal(focus.toolbar, "none");
      assert.ok(focus.arabic.length > 0);
      assert.ok(focus.meal.length > 0);
      assert.deepEqual(await page.evaluate(() => window.__csp || []), []);
      for (const host of hosts) {
        assert.ok(["api.quran.com", "verses.quran.com", "mirrors.quranicaudio.com"].includes(host), host);
      }
    } finally {
      await browser.close();
      await site.close();
    }
  });
});
