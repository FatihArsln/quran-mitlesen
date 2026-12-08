import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { findActiveWordRange, isAllowedAudioUrl, resolveRecitationUrl, stripHtml } from "../js/quran-timing.js";

describe("Quran-Worttiming", () => {
  const mishary = [
    [0, 1, 60, 610],
    [1, 2, 620, 1310],
    [2, 3, 1320, 2450],
    [3, 4, 2460, 5970],
  ];

  it("hebt das Wort im Segment hervor", () => {
    assert.deepEqual(findActiveWordRange(mishary, 100), { from: 0, to: 1, segmentIndex: 0 });
    assert.deepEqual(findActiveWordRange(mishary, 620), { from: 1, to: 2, segmentIndex: 1 });
    assert.deepEqual(findActiveWordRange(mishary, 2000), { from: 2, to: 3, segmentIndex: 2 });
  });

  it("hält das letzte Wort in Lücken und nach dem Vers", () => {
    assert.equal(findActiveWordRange(mishary, 20), null);
    assert.deepEqual(findActiveWordRange(mishary, 610), { from: 0, to: 1, segmentIndex: 0 });
    assert.deepEqual(findActiveWordRange(mishary, 615), { from: 0, to: 1, segmentIndex: 0 });
    assert.deepEqual(findActiveWordRange(mishary, 9000), { from: 3, to: 4, segmentIndex: 3 });
  });

  it("fasst mehrere Wörter eines Segments zusammen und liest Zahlenstrings", () => {
    const sudais = [
      ["0", "1", "380", "730"],
      ["1", "4", "740", "3082"],
    ];
    assert.deepEqual(findActiveWordRange(sudais, 400), { from: 0, to: 1, segmentIndex: 0 });
    assert.deepEqual(findActiveWordRange(sudais, 1000), { from: 1, to: 4, segmentIndex: 1 });
    assert.deepEqual(findActiveWordRange([[2, 500, 900]], 600), { from: 2, to: 3, segmentIndex: 0 });
  });

  it("gibt null ohne Segmente zurück", () => {
    assert.equal(findActiveWordRange([], 10), null);
    assert.equal(findActiveWordRange(null, 10), null);
  });
});

describe("Rezitations-URL und Übersetzungstext", () => {
  it("baut absolute Audio-URLs", () => {
    assert.equal(
      resolveRecitationUrl("Alafasy/mp3/001001.mp3"),
      "https://verses.quran.com/Alafasy/mp3/001001.mp3",
    );
    assert.equal(
      resolveRecitationUrl("//mirrors.quranicaudio.com/everyayah/Husary_64kbps/001001.mp3"),
      "https://mirrors.quranicaudio.com/everyayah/Husary_64kbps/001001.mp3",
    );
    assert.equal(resolveRecitationUrl("https://example.com/a.mp3"), null);
    assert.equal(resolveRecitationUrl("http://verses.quran.com/a.mp3"), null);
    assert.equal(isAllowedAudioUrl("https://verses.quran.com/a.mp3"), true);
    assert.equal(isAllowedAudioUrl("https://mirrors.quranicaudio.com/a.mp3"), true);
    assert.equal(isAllowedAudioUrl("https://audio.qurancdn.com/a.mp3"), false);
  });

  it("entfernt Fußnoten-HTML", () => {
    assert.equal(stripHtml('Im Namen <sup foot_note="1">1</sup> Allahs'), "Im Namen 1 Allahs");
  });
});
