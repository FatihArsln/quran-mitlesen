/**
 * Erster Besuch: Auto wählen, Schriftgröße einstellen, kurze Anleitung.
 * Über „Hilfe“ jederzeit wieder aufrufbar.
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
    text: "Tippe auf einen Vers, um dorthin zu springen. Am aktuellen Vers steht rechts oben „5×“: Antippen wiederholt diesen Vers fünfmal.",
  },
  {
    title: "Vollbild",
    text: "Mit „Vollbild“ oben rechts wird der Text groß und die Knöpfe verschwinden. Das X oben links schließt das Vollbild wieder.",
  },
  {
    title: "Weiterhören",
    text: "Die Seite merkt sich, wo du aufgehört hast. Beim nächsten Mal steht oben „Weiterhören“, ein Tipp genügt.",
  },
  {
    title: "Übersetzung und Rezitator",
    text: "Unten tippst du auf „Übersetzung“ und wählst Aus, Deutsch oder Türkisch. Daneben wählst du den Rezitator. Bitte nicht während der Fahrt bedienen.",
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
 * @param {{ read: (name: string) => string | null, write: (name: string, value: string) => void }} store
 */
export function setupIntro(store) {
  const dialog = document.getElementById("intro");
  const body = document.getElementById("intro-body");
  const back = document.getElementById("intro-back");
  const next = document.getElementById("intro-next");
  const skip = document.getElementById("intro-skip");
  const count = document.getElementById("intro-count");
  let page = 0;
  let lastFocus = null;
  let car = carById(store.read("car"))?.id || null;
  let scale = scaleById(store.read("scale")).id;
  let theme = themeById(store.read("theme")).id;
  // Seiten: 0 = Willkommen, 1 = Auto, 2 = Schriftgröße und Hell/Dunkel, danach die Anleitung.
  const PAGE_CAR = 1;
  const PAGE_LOOK = 2;
  const FIRST_STEP = 3;
  const total = FIRST_STEP + STEPS.length;

  applyScale(scale);
  applyTheme(theme);

  function choiceButton(label, pressed, onPick) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "intro-choice";
    button.textContent = label;
    button.setAttribute("aria-pressed", pressed ? "true" : "false");
    button.addEventListener("click", onPick);
    return button;
  }

  function heading(text) {
    const h = document.createElement("h2");
    h.id = "intro-title";
    h.textContent = text;
    return h;
  }

  function paragraph(text) {
    const p = document.createElement("p");
    p.textContent = text;
    return p;
  }

  function render() {
    body.replaceChildren();
    if (page === 0) {
      body.append(
        heading("Willkommen bei QuranCar"),
        paragraph("QuranCar spielt dir den Quran im Auto vor, und du liest groß auf dem Bildschirm mit: Vers für Vers, Wort für Wort markiert, auf Wunsch mit deutscher oder türkischer Übersetzung."),
        paragraph("Die Seite ist kostenlos, ohne Werbung und ohne Anmeldung. Sie ist für den Browser im Auto gemacht, zum Beispiel im Tesla, und funktioniert auch auf Handy oder Tablet."),
        paragraph("In den nächsten Schritten wählst du dein Auto und die Schriftgröße, dann zeigen wir dir kurz, wie alles funktioniert."),
      );
    } else if (page === PAGE_CAR) {
      body.append(heading("Welches Auto fährst du?"), paragraph("Damit die Seite auf deinem Bildschirm gut lesbar ist."));
      const list = document.createElement("div");
      list.className = "intro-choices";
      for (const option of CARS) {
        list.append(choiceButton(option.label, car === option.id, () => {
          car = option.id;
          store.write("car", car);
          if (!store.read("scale")) {
            scale = defaultScaleForCar(car);
            applyScale(scale);
          }
          page = PAGE_LOOK;
          render();
        }));
      }
      body.append(list);
    } else if (page === PAGE_LOOK) {
      body.append(
        heading("Schriftgröße und Farben"),
        paragraph("Wähle die Größe, die du im Auto gut lesen kannst, und ob die Seite dunkel oder hell sein soll. Die Seite ändert sich sofort mit."),
      );
      const list = document.createElement("div");
      list.className = "intro-choices intro-scales";
      for (const option of SCALES) {
        list.append(choiceButton(option.label, scale === option.id, () => {
          scale = option.id;
          store.write("scale", scale);
          applyScale(scale);
          render();
        }));
      }
      const themes = document.createElement("div");
      themes.className = "intro-choices intro-scales";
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
      body.append(list, themes, sample);
    } else {
      const step = STEPS[page - FIRST_STEP];
      body.append(heading(step.title), paragraph(step.text));
    }
    count.textContent = `${page + 1} / ${total}`;
    back.hidden = page === 0;
    next.hidden = page === PAGE_CAR;
    next.textContent = page === 0 ? "Los" : "Weiter";
    if (page === total - 1) next.textContent = "Los geht's";
    skip.hidden = page === total - 1;
    const focusTarget = body.querySelector("[aria-pressed='true']") || body.querySelector("button") || next;
    if (!next.hidden && page !== PAGE_LOOK) next.focus();
    else focusTarget?.focus();
  }

  function open(startPage = 0) {
    lastFocus = document.activeElement;
    page = startPage;
    dialog.hidden = false;
    document.body.classList.add("has-intro");
    render();
  }

  function close() {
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
    if (page >= total - 1) close();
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
    const focusable = [...dialog.querySelectorAll("button:not([hidden])")].filter((el) => !el.closest("[hidden]"));
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  document.getElementById("help").addEventListener("click", () => open(0));

  if (store.read("intro") !== "1") open(0);
  return { open, close };
}
