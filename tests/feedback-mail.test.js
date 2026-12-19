import assert from "node:assert/strict";
import { describe, it } from "node:test";

describe("Feedback-Mail", () => {
  it("folgt der Seitensprache und nennt Auto und Bildschirm lokalisiert", async () => {
    globalThis.document = { documentElement: {}, querySelectorAll: () => [] };
    globalThis.window = { innerWidth: 1150, innerHeight: 700 };
    const { setLang } = await import("../js/i18n.js");
    const { feedbackHref } = await import("../js/intro.js");

    const expected = {
      de: {
        subject: "Feedback zu QuranCar",
        hello: "Hallo,",
        car: "Auto: Xpeng (z. B. G6, G9, X9)",
        screen: "Bildschirm: 1150 × 700",
      },
      en: {
        subject: "Feedback on QuranCar",
        hello: "Hello,",
        car: "Car: Xpeng (e.g. G6, G9, X9)",
        screen: "Screen: 1150 × 700",
      },
      tr: {
        subject: "QuranCar hakkında geri bildirim",
        hello: "Merhaba,",
        car: "Araba: Xpeng (ör. G6, G9, X9)",
        screen: "Ekran: 1150 × 700",
      },
    };

    for (const [lang, want] of Object.entries(expected)) {
      setLang(lang);
      const href = decodeURIComponent(feedbackHref("xpeng"));
      assert.match(href, new RegExp(`^mailto:info@klaryo\\.de\\?subject=${want.subject.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}&body=`));
      assert.ok(href.includes(want.hello), `${lang} Anrede`);
      assert.ok(href.includes(want.car), `${lang} Auto`);
      assert.ok(href.includes(want.screen), `${lang} Bildschirm`);
    }

    setLang("en");
    const none = decodeURIComponent(feedbackHref(null));
    assert.ok(none.includes("Car: not chosen"));
    assert.equal(none.includes("Auto:"), false);
  });
});
