/**
 * Erster Besuch: Sprache, Willkommen, Auto, Schriftgröße/Farben, kurze Anleitung.
 * Über „i“ (Erklärung) und das Zahnrad (Einstellungen) jederzeit wieder aufrufbar.
 */

import { LANGS, getLang, setLang, t } from "./i18n.js";

/** Namen kommen aus i18n.js (car.<id>, scale.<id>, theme.<id>, stepN.*). */
export const CARS = [{ id: "tesla-3y" }, { id: "tesla-sx" }, { id: "xpeng" }, { id: "other" }, { id: "phone" }];

/** Schriftgrößen. Der Wert ist der Faktor für die ganze Seite. */
export const SCALES = [
  { id: "s", factor: 0.9 },
  { id: "m", factor: 1 },
  { id: "l", factor: 1.15 },
  { id: "xl", factor: 1.3 },
];

export const THEMES = [{ id: "dark" }, { id: "light" }];

/** Startgröße je Auto. Werte nach Test im echten Auto anpassen. */
const CAR_SCALE = {
  "tesla-3y": "m",
  "tesla-sx": "m",
  xpeng: "m",
  other: "m",
  phone: "m",
};

const STEPS = [
  { key: "step1" },
  { key: "step2" },
  { key: "step3" },
  { key: "step4" },
  { key: "step5" },
  { key: "step6", feedback: true },
];

export function themeById(id) {
  return THEMES.find((theme) => theme.id === id) || THEMES[0];
}

/** Hell oder dunkel auf die Seite anwenden. */
export function applyTheme(id) {
  const theme = themeById(id).id;
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme === "light" ? "#f6f1e7" : "#090a0e");
}

export const FEEDBACK_MAIL = "info@klaryo.de";

/** mailto-Link mit Betreff und Auto/Bildschirmgröße, damit Rückmeldungen nachvollziehbar sind. */
export function feedbackHref(carId) {
  const car = carById(carId);
  const lines = [
    t("mail.hello"),
    "",
    t("mail.prompt"),
    "",
    "",
    "",
    "---",
    t("mail.car", { car: car ? t(`car.${car.id}`) : t("mail.noCar") }),
    t("mail.screen", { w: window.innerWidth, h: window.innerHeight }),
    t("mail.delete"),
  ];
  const subject = encodeURIComponent(t("mail.subject"));
  const body = encodeURIComponent(lines.join("\n"));
  return `mailto:${FEEDBACK_MAIL}?subject=${subject}&body=${body}`;
}

export function scaleById(id) {
  return SCALES.find((scale) => scale.id === id) || SCALES[1];
}

export function carById(id) {
  return CARS.find((car) => car.id === id) || null;
}

export function defaultScaleForCar(id) {
  return CAR_SCALE[id] || "m";
}

/** Faktor auf die Seite anwenden (über rem und die Textgrößen). */
export function applyScale(id) {
  document.documentElement.style.setProperty("--text-scale", String(scaleById(id).factor));
}

/**
 * Drei Arten:
 *  - "first": erster Besuch – Willkommen, Auto, Schriftgröße/Farben, Anleitung.
 *    Mit greet: false bleibt sie zu und kommt beim nächsten Besuch.
 *  - "info": Info-Knopf (i) – Willkommen und Anleitung
 *  - "settings": Zahnrad – Auto, Schriftgröße, Hell/Dunkel auf einer Seite
 * @param {{ read: (name: string) => string | null, write: (name: string, value: string) => void }} store
 */
export function setupIntro(store, { onLangChange = () => {}, repeat = null, greet = true } = {}) {
  const dialog = document.getElementById("intro");
  const body = document.getElementById("intro-body");
  const back = document.getElementById("intro-back");
  const next = document.getElementById("intro-next");
  const skip = document.getElementById("intro-skip");
  const count = document.getElementById("intro-count");
  let pages = [];
  let page = 0;
  let mode = "first";
  let lastFocus = null;
  let car = carById(store.read("car"))?.id || null;
  let scale = scaleById(store.read("scale")).id;
  let theme = themeById(store.read("theme")).id;
  let settingsTab = "lang";
  const SETTINGS_TABS = [
    { id: "lang", key: "settings.lang" },
    { id: "car", key: "settings.car" },
    { id: "look", key: "settings.look" },
    { id: "size", key: "settings.size" },
    { id: "offset", key: "settings.offset" },
    ...(repeat ? [{ id: "repeat", key: "settings.repeat" }] : []),
  ];
  const offsetControl = document.getElementById("offset-control");
  const offsetHome = document.getElementById("offset-home");

  applyScale(scale);
  applyTheme(theme);
  updateFeedbackLink();
  window.addEventListener("resize", updateFeedbackLink);

  function choiceButton(label, pressed, onPick) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "intro-choice";
    button.textContent = label;
    button.setAttribute("aria-pressed", pressed ? "true" : "false");
    button.addEventListener("click", onPick);
    return button;
  }

  function heading(text, level = "h2") {
    const h = document.createElement(level);
    if (level === "h2") h.id = "intro-title";
    h.textContent = text;
    return h;
  }

  function paragraph(text) {
    const p = document.createElement("p");
    p.textContent = text;
    return p;
  }

  function feedbackButton() {
    const link = document.createElement("a");
    link.className = "intro-feedback";
    link.href = feedbackHref(car);
    link.textContent = t("intro.feedbackButton", { mail: FEEDBACK_MAIL });
    return link;
  }

  function updateFeedbackLink() {
    const footer = document.getElementById("feedback-link");
    if (footer) footer.href = feedbackHref(car);
  }

  function langChoices(onPicked) {
    const list = group("intro-choices intro-scales");
    for (const option of LANGS) {
      const button = choiceButton(option.label, getLang() === option.id, () => {
        store.write("lang", option.id);
        setLang(option.id);
        updateFeedbackLink();
        onLangChange();
        onPicked();
      });
      button.lang = option.id;
      list.append(button);
    }
    return list;
  }

  function group(className = "intro-choices") {
    const div = document.createElement("div");
    div.className = className;
    return div;
  }

  function carChoices(onPicked) {
    const list = group();
    for (const option of CARS) {
      list.append(choiceButton(t(`car.${option.id}`), car === option.id, () => {
        car = option.id;
        store.write("car", car);
        updateFeedbackLink();
        if (!store.read("scale")) {
          scale = defaultScaleForCar(car);
          applyScale(scale);
        }
        onPicked();
      }));
    }
    return list;
  }

  function lookChoices() {
    const sizes = group("intro-choices intro-scales");
    for (const option of SCALES) {
      sizes.append(choiceButton(t(`scale.${option.id}`), scale === option.id, () => {
        scale = option.id;
        store.write("scale", scale);
        applyScale(scale);
        render();
      }));
    }
    const themes = group("intro-choices intro-scales");
    for (const option of THEMES) {
      themes.append(choiceButton(t(`theme.${option.id}`), theme === option.id, () => {
        theme = option.id;
        store.write("theme", theme);
        applyTheme(theme);
        render();
      }));
    }
    const sample = document.createElement("p");
    sample.className = "intro-sample";
    sample.lang = "ar";
    sample.dir = "rtl";
    sample.textContent = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ";
    return { sizes, themes, sample };
  }

  const PAGE = {
    lang: () => {
      body.append(heading(t("intro.langTitle")));
      body.append(langChoices(() => {
        page += 1;
        render();
      }));
    },
    welcome: () => {
      const safety = paragraph(t("intro.safety"));
      safety.className = "intro-safety";
      body.append(
        heading(t("intro.welcomeTitle")),
        safety,
        paragraph(t("intro.welcome1")),
        paragraph(t("intro.welcome2")),
        paragraph(t("intro.independent")),
        paragraph(mode === "first" ? t("intro.welcomeFirst") : t("intro.welcomeInfo")),
      );
      if (mode === "info") {
        body.append(paragraph(t("intro.welcomeFeedback")), feedbackButton());
      }
    },
    car: () => {
      body.append(heading(t("intro.carTitle")), paragraph(t("intro.carText")));
      body.append(carChoices(() => {
        page += 1;
        render();
      }));
    },
    look: () => {
      body.append(heading(t("intro.lookTitle")), paragraph(t("intro.lookText")));
      const { sizes, themes, sample } = lookChoices();
      body.append(sizes, themes, sample);
    },
    settings: () => {
      body.append(heading(t("settings.title")));
      const layout = group("settings-layout");
      const nav = document.createElement("nav");
      nav.className = "settings-nav";
      nav.setAttribute("aria-label", t("settings.nav"));
      for (const tab of SETTINGS_TABS) {
        const button = document.createElement("button");
        button.type = "button";
        button.id = `settings-tab-${tab.id}`;
        button.textContent = t(tab.key);
        if (settingsTab === tab.id) button.setAttribute("aria-current", "true");
        button.addEventListener("click", () => {
          settingsTab = tab.id;
          render();
          document.getElementById(`settings-tab-${tab.id}`)?.focus();
        });
        nav.append(button);
      }
      const panel = document.createElement("section");
      panel.className = "settings-panel";
      const { sizes, themes, sample } = lookChoices();
      if (settingsTab === "lang") {
        panel.append(heading(t("settings.lang"), "h3"), paragraph(t("settings.langText")), langChoices(render));
      } else if (settingsTab === "car") {
        panel.append(heading(t("settings.car"), "h3"), paragraph(t("intro.carText")), carChoices(render));
      } else if (settingsTab === "look") {
        panel.append(heading(t("settings.look"), "h3"), paragraph(t("settings.lookText")), themes);
      } else if (settingsTab === "repeat" && repeat) {
        const list = group("intro-choices intro-scales");
        for (const n of repeat.choices) {
          list.append(choiceButton(`${n}×`, repeat.get() === n, () => {
            repeat.set(n);
            render();
          }));
        }
        panel.append(heading(t("settings.repeat"), "h3"), paragraph(t("settings.repeatText")), list);
      } else if (settingsTab === "offset") {
        panel.append(heading(t("settings.offset"), "h3"), paragraph(t("settings.offsetText1")), paragraph(t("settings.offsetText2")));
        if (offsetControl) panel.append(offsetControl);
      } else {
        panel.append(heading(t("settings.size"), "h3"), paragraph(t("settings.sizeText")), sizes, sample);
      }
      layout.append(nav, panel);
      body.append(layout);
    },
  };

  function pagesFor(kind) {
    const steps = STEPS.map((step) => () => {
      body.append(heading(t(`${step.key}.title`)), paragraph(t(`${step.key}.text`)));
      if (step.feedback) body.append(feedbackButton());
    });
    if (kind === "settings") return [PAGE.settings];
    if (kind === "info") return [PAGE.welcome, ...steps];
    return [PAGE.lang, PAGE.welcome, PAGE.car, PAGE.look, ...steps];
  }

  function render() {
    // Versatz-Knöpfe vor dem Neuzeichnen zurücklegen, damit sie erhalten bleiben.
    if (offsetControl && offsetHome && offsetControl.parentElement !== offsetHome) offsetHome.append(offsetControl);
    body.replaceChildren();
    pages[page]();
    const total = pages.length;
    const last = page === total - 1;
    const isCarPage = pages[page] === PAGE.car || pages[page] === PAGE.lang;
    count.textContent = total > 1 ? `${page + 1} / ${total}` : "";
    back.hidden = page === 0;
    next.hidden = isCarPage;
    skip.textContent = t("intro.skip");
    back.textContent = t("intro.back");
    if (mode === "settings") next.textContent = t("intro.finish");
    else if (pages[page] === PAGE.welcome) next.textContent = t("intro.start");
    else next.textContent = last ? t("intro.done") : t("intro.next");
    skip.hidden = last;
    const choice = body.querySelector("[aria-pressed='true']") || body.querySelector("button");
    if (mode === "settings") (body.querySelector("[aria-current='true']") || next).focus();
    else if (isCarPage || pages[page] === PAGE.look) (choice || next).focus();
    else next.focus();
  }

  function open(kind) {
    lastFocus = document.activeElement;
    mode = kind;
    pages = pagesFor(kind);
    page = 0;
    settingsTab = "lang";
    dialog.dataset.mode = kind;
    dialog.hidden = false;
    document.body.classList.add("has-intro");
    render();
  }

  function close() {
    if (offsetControl && offsetHome && offsetControl.parentElement !== offsetHome) offsetHome.append(offsetControl);
    dialog.hidden = true;
    document.body.classList.remove("has-intro");
    // Wer über einen Link kommt, kann zuerst die Einstellungen öffnen; die Einführung steht dann noch aus.
    if (mode !== "settings") store.write("intro", "1");
    if (!store.read("scale")) store.write("scale", scale);
    if (!store.read("theme")) store.write("theme", theme);
    if (lastFocus instanceof HTMLElement) lastFocus.focus();
  }

  back.addEventListener("click", () => {
    page = Math.max(0, page - 1);
    render();
  });
  next.addEventListener("click", () => {
    if (page >= pages.length - 1) close();
    else {
      page += 1;
      render();
    }
  });
  skip.addEventListener("click", close);
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== "Tab") return;
    // Fokus im Dialog halten.
    const focusable = [...dialog.querySelectorAll("button")].filter((el) => !el.closest("[hidden]") && !el.hidden);
    if (!focusable.length) return;
    const first = focusable[0];
    const lastEl = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      lastEl.focus();
    } else if (!event.shiftKey && document.activeElement === lastEl) {
      event.preventDefault();
      first.focus();
    }
  });
  document.getElementById("info").addEventListener("click", () => open("info"));
  document.getElementById("settings").addEventListener("click", () => open("settings"));

  if (greet && store.read("intro") !== "1") open("first");
  return { open, close };
}
