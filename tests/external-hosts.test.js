import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const root = path.resolve(import.meta.dirname, "..");
const SCAN = ["index.html", "css", "js", "scripts"];
const ALLOWED = new Set([
  "api.quran.com",
  "verses.quran.com",
  "mirrors.quranicaudio.com",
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

describe("Keine fremden Hosts", () => {
  it("lässt in der Seite nur Quran.com zu", () => {
    const hits = [];
    for (const relative of SCAN) {
      if (!fs.existsSync(path.join(root, relative))) continue;
      for (const file of filesIn(relative)) {
        const text = fs.readFileSync(file, "utf8");
        const lowered = text.toLowerCase();
        for (const needle of FORBIDDEN) {
          if (lowered.includes(needle)) hits.push(`${path.relative(root, file)} enthält ${needle}`);
        }
        for (const match of text.matchAll(/https?:\/\/([^/"'\s)]+)/g)) {
          const host = match[1].toLowerCase().replace(/[;,]+$/, "");
          if (!ALLOWED.has(host)) hits.push(`${path.relative(root, file)} → ${host}`);
        }
      }
    }
    assert.deepEqual(hits, []);
  });
});
