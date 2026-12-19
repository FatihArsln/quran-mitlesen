/**
 * Erster Besuch: Auto wählen, Schriftgröße einstellen, kurze Anleitung.
 * Über „i“ (Erklärung) und das Zahnrad (Einstellungen) jederzeit wieder aufrufbar.
 */

export const CARS = [
  { id: "tesla-3y", label: "Tesla Model 3 / Model Y" },
  { id: "tesla-sx", label: "Tesla Model S / Model X" },
  { id: "xpeng", label: "Xpeng (z. B. G6, G9, X9)" },
  { id: "other", label: "Anderes Auto" },
  { id: "phone", label: "Handy oder Tablet" },
];

/** Schriftgrößen. Der Wert ist der Faktor für die ganze Seite. */
export const SCALES = [
  { id: "s", label: "Klein", factor: 0.9 },
  { id: "m", label: "Normal", factor: 1 },
  { id: "l", label: "Groß", factor: 1.15 },
  { id: "xl", label: "Sehr groß", factor: 1.3 },
];

export const THEMES = [
  { id: "dark", label: "Dunkel" },
  { id: "light", label: "Hell" },
];

/** Startgröße je Auto. Werte nach Test im echten Auto anpassen. */
const CAR_SCALE = {
  "tesla-3y": "m",
  "tesla-sx": "m",
  xpeng: "m",
  other: "m",
  phone: "m",
};

const STEPS = [
  {
    title: "Sure antippen",
    text: "Tippe in der Liste auf eine Sure. Sie startet sofort. Nach dem letzten Vers geht es automatisch mit der nächsten Sure weiter.",
  },
  {
    title: "Vers antippen und wiederholen",
    text: "Tippe auf einen Vers, um dorthin zu springen. Tippst du auf den Vers, der gerade läuft, pausiert er; nochmal tippen spielt weiter. Am aktuellen Vers steht rechts oben „5×“: Antippen wiederholt diesen Vers fünfmal.",
  },
  {
    title: "Vollbild",
    text: "Mit „Vollbild“ oben rechts wird der Text groß und die Knöpfe verschwinden. Das X oben links schließt das Vollbild wieder.",
  },
  {
    title: "Weiterhören",
    text: "Die Seite merkt sich, wo du aufgehört hast. Beim nächsten Mal steht oben „Weiterhören“, ein Tipp genügt. Oben findest du außerdem das i für diese Erklärung und das Zahnrad für Auto, Hell/Dunkel, Schriftgröße und Wortmarkierung.",
  },
  {
    title: "Übersetzung und Rezitator",
    text: "Unten tippst du auf „Übersetzung“ und wählst Aus, Deutsch oder Türkisch. Daneben wählst du den Rezitator. Bitte nicht während der Fahrt bedienen.",
  },
  {
    title: "Deine Ideen sind willkommen",
    text: "QuranCar wird mit eurer Hilfe besser. Fehlt dir etwas, ist etwas schwer zu lesen oder hast du einen Fehler gefunden? Schreib uns einfach, jede Rückmeldung hilft.",
    feedback: true,
  },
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
    "Hallo,",
    "",
    "mein Vorschlag / was mir aufgefallen ist:",
    "",
    "",
    "",
    "---",
    `Auto: ${car ? car.label : "nicht gewählt"}`,
    `Bildschirm: ${window.innerWidth} × ${window.innerHeight}`,
    "(Diese zwei Zeilen kannst du gern löschen.)",
  ];
  const subject = encodeURIComponent("Feedback zu QuranCar");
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
 *  - "first": erster Besuch – Willkommen, Auto, Schriftgröße/Farben, Anleitung
 *  - "info": Info-Knopf (i) – Willkommen und Anleitung
 *  - "settings": Zahnrad – Auto, Schriftgröße, Hell/Dunkel auf einer Seite
 * @param {{ read: (name: string) => string | null, write: (name: string, value: string) => void }} store
 */
export function setupIntro(store) {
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
  let settingsTab = "car";
  const SETTINGS_TABS = [
    { id: "car", label: "Auto" },
    { id: "look", label: "Darstellung" },
    { id: "size", label: "Schriftgröße" },
    { id: "offset", label: "Wortmarkierung" },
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
    link.textContent = `Idee schicken an ${FEEDBACK_MAIL}`;
    return link;
  }

  function updateFeedbackLink() {
    const footer = document.getElementById("feedback-link");
    if (footer) footer.href = feedbackHref(car);
  }

  function group(className = "intro-choices") {
    const div = document.createElement("div");
    div.className = className;
    return div;
  }

  function carChoices(onPicked) {
    const list = group();
    for (const option of CARS) {
      list.append(choiceButton(option.label, car === option.id, () => {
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
      sizes.append(choiceButton(option.label, scale === option.id, () => {
        scale = option.id;
        store.write("scale", scale);
        applyScale(scale);
        render();
      }));
    }
    const themes = group("intro-choices intro-scales");
    for (const option of THEMES) {
      themes.append(choiceButton(option.label, theme === option.id, () => {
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
    welcome: () => {
      const safety = paragraph("Bitte nicht während der Fahrt bedienen. Nur im Stand bzw. für Beifahrer.");
      safety.className = "intro-safety";
      body.append(
        heading("Willkommen bei QuranCar"),
        safety,
        paragraph("QuranCar spielt dir den Quran im Auto vor, und du liest groß auf dem Bildschirm mit: Vers für Vers, Wort für Wort markiert, auf Wunsch mit deutscher oder türkischer Übersetzung."),
        paragraph("Die Seite ist kostenlos, ohne Werbung und ohne Anmeldung. Sie ist für den Browser im Auto gemacht, zum Beispiel im Tesla, und funktioniert auch auf Handy oder Tablet."),
        paragraph("QuranCar ist ein unabhängiges Projekt und steht in keiner Verbindung zu den genannten Autoherstellern. Die Marken gehören ihren jeweiligen Inhabern."),
        paragraph(mode === "first"
          ? "In den nächsten Schritten wählst du dein Auto und die Schriftgröße, dann zeigen wir dir kurz, wie alles funktioniert."
          : "Auf den nächsten Seiten siehst du kurz, wie alles funktioniert. Auto, Hell/Dunkel, Schriftgröße und Wortmarkierung änderst du über das Zahnrad oben."),
      );
      if (mode === "info") {
        body.append(paragraph("Du hast eine Idee oder etwas klappt nicht? Schreib uns, wir freuen uns über jede Rückmeldung."), feedbackButton());
      }
    },
    car: () => {
      body.append(heading("Welches Auto fährst du?"), paragraph("Damit die Seite auf deinem Bildschirm gut lesbar ist."));
      body.append(carChoices(() => {
        page += 1;
        render();
      }));
    },
    look: () => {
      body.append(
        heading("Schriftgröße und Farben"),
        paragraph("Wähle die Größe, die du im Auto gut lesen kannst, und ob die Seite dunkel oder hell sein soll. Die Seite ändert sich sofort mit."),
      );
      const { sizes, themes, sample } = lookChoices();
      body.append(sizes, themes, sample);
    },
    settings: () => {
      body.append(heading("Einstellungen"));
      const layout = group("settings-layout");
      const nav = document.createElement("nav");
      nav.className = "settings-nav";
      nav.setAttribute("aria-label", "Kategorien");
      for (const tab of SETTINGS_TABS) {
        const button = document.createElement("button");
        button.type = "button";
        button.id = `settings-tab-${tab.id}`;
        button.textContent = tab.label;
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
      if (settingsTab === "car") {
        panel.append(heading("Auto", "h3"), paragraph("Damit die Seite auf deinem Bildschirm gut lesbar ist."), carChoices(render));
      } else if (settingsTab === "look") {
        panel.append(heading("Darstellung", "h3"), paragraph("Dunkel ist nachts angenehmer, hell bei Sonne besser lesbar."), themes);
      } else if (settingsTab === "offset") {
        panel.append(
          heading("Wortmarkierung", "h3"),
          paragraph("Während der Rezitation leuchtet das Wort auf, das gerade gesprochen wird. Läuft die Markierung der Stimme hinterher, tippe auf +0,5 s (früher). Läuft sie voraus, auf −0,5 s (später)."),
          paragraph("Normal ist 0,0 s. Nötig ist das meist nur, wenn der Ton über Bluetooth etwas verzögert ankommt."),
        );
        if (offsetControl) panel.append(offsetControl);
      } else {
        panel.append(heading("Schriftgröße", "h3"), paragraph("Die Seite ändert sich sofort mit."), sizes, sample);
      }
      layout.append(nav, panel);
      body.append(layout);
    },
  };

  function pagesFor(kind) {
    const steps = STEPS.map((step) => () => {
      body.append(heading(step.title), paragraph(step.text));
      if (step.feedback) body.append(feedbackButton());
    });
    if (kind === "settings") return [PAGE.settings];
    if (kind === "info") return [PAGE.welcome, ...steps];
    return [PAGE.welcome, PAGE.car, PAGE.look, ...steps];
  }

  function render() {
    // Versatz-Knöpfe vor dem Neuzeichnen zurücklegen, damit sie erhalten bleiben.
    if (offsetControl && offsetHome && offsetControl.parentElement !== offsetHome) offsetHome.append(offsetControl);
    body.replaceChildren();
    pages[page]();
    const total = pages.length;
    const last = page === total - 1;
    const isCarPage = pages[page] === PAGE.car;
    count.textContent = total > 1 ? `${page + 1} / ${total}` : "";
    back.hidden = page === 0;
    next.hidden = isCarPage;
    if (mode === "settings") next.textContent = "Fertig";
    else if (page === 0) next.textContent = "Los";
    else next.textContent = last ? "Los geht's" : "Weiter";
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
    settingsTab = "car";
    dialog.dataset.mode = kind;
    dialog.hidden = false;
    document.body.classList.add("has-intro");
    render();
  }

  function close() {
    if (offsetControl && offsetHome && offsetControl.parentElement !== offsetHome) offsetHome.append(offsetControl);
    dialog.hidden = true;
    document.body.classList.remove("has-intro");
    store.write("intro", "1");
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

  if (store.read("intro") !== "1") open("first");
  return { open, close };
}
