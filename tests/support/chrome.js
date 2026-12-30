import { execFileSync } from "node:child_process";
import fs from "node:fs";

const CANDIDATES = [
  "/usr/bin/google-chrome",
  "/usr/local/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
];

function findChrome() {
  const file = [process.env.CHROME_PATH, ...CANDIDATES].find((candidate) => candidate && fs.existsSync(candidate));
  if (file) return file;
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

/** Beim Import gesucht: Fehlt Chrome, scheitert der Test sofort, statt am offenen Testserver zu hängen. */
export const CHROME = findChrome();
