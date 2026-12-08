import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { foldTurkish } from "../js/fold.js";

describe("Türkische Schreibweise", () => {
  it("faltet Şuarâ und Suara auf dieselbe Form", () => {
    assert.equal(foldTurkish("Şuarâ"), "suara");
    assert.equal(foldTurkish("Suara"), "suara");
    assert.equal(foldTurkish("ŞUARÂ"), foldTurkish("suara"));
    assert.equal(foldTurkish("Mülk"), foldTurkish("mulk"));
  });

  it("setzt İ, I und ı gleich", () => {
    assert.equal(foldTurkish("İstanbul"), foldTurkish("Istanbul"));
    assert.equal(foldTurkish("Istanbul"), foldTurkish("istanbul"));
    assert.equal(foldTurkish("Işık"), foldTurkish("ışık"));
    assert.equal(foldTurkish("Işık"), foldTurkish("İşık"));
    assert.equal(foldTurkish("DIYAR"), foldTurkish("Diyar"));
  });
});
