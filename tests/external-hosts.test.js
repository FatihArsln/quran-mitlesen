import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const root = path.resolve(import.meta.dirname, "..");
const SCAN = [
  "index.html",
  "namaz",
  "css",
  "js",
  "sure",
  "quran-im-auto-hoeren",
  "listen-to-quran-in-car",
  "arabada-kuran-dinle",
  "quran-im-tesla-hoeren",
  "listen-to-quran-in-tesla",
  "teslada-kuran-dinle",
];
const SCRIPTS = "scripts";
const ALLOWED = new Set([
  "api.quran.com",
  "verses.quran.com",
  "mirrors.quranicaudio.com",
  "qurancar.de",
  // Namaz lernen: Aufnahmen (CC BY 4.0) sowie Links zu Quelle und Lizenz.
  "audio.opendua.org",
  "opendua.org",
  "creativecommons.org",
  // Nur Kennung des JSON-LD-Vokabulars in index.html; wird nie abgerufen.
  "schema.org",
  // Teilen: reines Linkziel im Menü, wird erst geöffnet, wenn jemand „WhatsApp“ antippt.
  "wa.me",
]);
const SCRIPT_HOSTS = new Set([
  ...ALLOWED,
  "www.kuran-meali.com.tr",
  "archive.org",
  "www.sitemaps.org",
]);
const FORBIDDEN = ["youtube.com", "youtu.be", "ytimg.com", "lrclib.net", "googleapis.com", "gstatic.com"];

function filesIn(relative) {
  const full = path.join(root, relative);
  const stat = fs.statSync(full);
  if (stat.isFile()) return [full];
  const out = [];
  for (const entry of fs.readdirSync(full, { withFileTypes: true })) {
    if (entry.name === "node_modules") continue;
    const child = path.join(full, entry.name);
    if (entry.isDirectory()) out.push(...filesIn(path.relative(root, child)));
    else out.push(child);
  }
  return out;
}

function hostHits(relative, allowed) {
  const hits = [];
  if (!fs.existsSync(path.join(root, relative))) return hits;
  for (const file of filesIn(relative)) {
    const text = fs.readFileSync(file, "utf8");
    const lowered = text.toLowerCase();
    for (const needle of FORBIDDEN) {
      if (lowered.includes(needle)) hits.push(`${path.relative(root, file)} enthält ${needle}`);
    }
    for (const match of text.matchAll(/https?:\/\/([^/"'\s)]+)/g)) {
      const host = match[1].toLowerCase().replace(/[;,]+$/, "");
      if (!allowed.has(host)) hits.push(`${path.relative(root, file)} → ${host}`);
    }
  }
  return hits;
}

describe("Keine fremden Hosts", () => {
  it("lässt nur Quran.com und OpenDua zu", () => {
    const hits = SCAN.flatMap((relative) => hostHits(relative, ALLOWED));
    assert.deepEqual(hits, []);
  });

  it("erwähnt in den Abrufskripten nur die Textquelle", () => {
    assert.deepEqual(hostHits(SCRIPTS, SCRIPT_HOSTS), []);
  });
});
