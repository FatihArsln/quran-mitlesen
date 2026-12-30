import { ITEMS, GROUPS, TEACHING_RECITER_ID, hasAudio, isAllowedDuaUrl, itemById } from "./namaz-data.js";
import { fetchSurahRecitation, fetchVerseRecitation } from "./quran-api.js";
import { findActiveWordRange, isAllowedAudioUrl } from "./quran-timing.js";
import { indexElmalili, loadElmaliliSurah } from "./elmalili.js";
import { STORE_PREFIX } from "./preferences.js";
import { SURAHS } from "./surahs.js";
import { applyScale, applyTheme } from "./intro.js";
import { keepAwake } from "./wakelock.js";
import { detectLang, getLang, langById, setLang, t } from "./i18n.js";

const $ = (id) => document.getElementById(id);
const REPEATS = [1, 3, 5, 10];
const HIDE_MODES = ["show", "arabic", "blur"];
const SPEEDS = [1, 0.75];
/** Texte im offenen Tab höchstens 1 Tag behalten (Developer Terms der Quran Foundation). */
const CACHE_MS = 86_400_000;
const NARROW = window.matchMedia("(max-width: 900px)");

const audio = new Audio();
audio.preload = "auto";

const state = {
  item: null,
  lines: [],
  index: 0,
  round: 1,
  repeat: 1,
  echo: false,
  hide: "show",
  speed: 1,
  playing: false,
  waiting: 0,
  generation: 0,
  /** Generation, für die nach dem Laden automatisch abgespielt werden soll; 0 = keine. */
  pendingAutoplay: 0,
  known: new Set(),
  cache: new Map(),
};

function read(name) {
  try {
    return localStorage.getItem(STORE_PREFIX + name);
  } catch {
    return null;
  }
}

function saveKnown() {
  try {
    localStorage.setItem(`${STORE_PREFIX}namaz`, [...state.known].join(","));
  } catch {
    /* Privater Modus */
  }
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function icon(name) {
  return $(`icon-${name}`).content.firstElementChild.cloneNode(true);
}

function names(item) {
  if (item.name) return { latin: item.name[getLang()], arabic: item.arabicName };
  const surah = SURAHS.find((entry) => entry.id === item.chapter);
  return { latin: getLang() === "en" ? surah.simple : surah.turkish, arabic: surah.arabic };
}

function setStatus(text, kind = "") {
  $("status").textContent = text || "";
  $("status").className = `status${kind ? ` is-${kind}` : ""}${text ? "" : " is-empty"}`;
}

/* ---------- Liste ---------- */

function renderList() {
  const list = $("namaz-list");
  const top = list.scrollTop;
  list.replaceChildren();
  for (const group of GROUPS) {
    const section = el("section", `namaz-group is-${group.id}`);
    const title = el("h2", "namaz-group-title", t(group.key));
    title.id = `group-${group.id}`;
    const ol = el("ol", "namaz-items");
    ol.setAttribute("aria-labelledby", title.id);
    for (const item of ITEMS.filter((entry) => entry.group === group.id)) {
      const name = names(item);
      const li = el("li");
      const button = el("button", "namaz-item");
      button.type = "button";
      button.dataset.item = item.id;
      if (state.item === item) button.setAttribute("aria-current", "true");
      const text = el("span", "namaz-item-text");
      text.append(el("span", "namaz-item-name", name.latin));
      if (group.id !== "surahs") text.append(el("span", "namaz-item-when", t(item.when)));
      const arabic = el("span", "namaz-item-ar", name.arabic);
      arabic.lang = "ar";
      arabic.dir = "rtl";
      const dot = el("span", "namaz-dot");
      if (state.known.has(item.id)) {
        dot.classList.add("is-known");
        dot.append(icon("check"));
        text.append(el("span", "sr", t("namaz.known")));
      }
      button.append(dot, text, arabic);
      button.addEventListener("click", () => openItem(item, { focus: true, autoplay: true }));
      li.append(button);
      ol.append(li);
    }
    section.append(title, ol);
    list.append(section);
  }
  list.scrollTop = top;
  list.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest" });
  $("namaz-progress").textContent = t("namaz.progress", { n: state.known.size, total: ITEMS.length });
}

function setListOpen(open) {
  document.body.classList.toggle("is-list-open", open);
  $("list-toggle").setAttribute("aria-expanded", open ? "true" : "false");
}

/* ---------- Text laden ---------- */

async function linesFor(item) {
  if (item.lines) {
    const latin = getLang() === "tr" ? "okunus" : "lat";
    return item.lines.map((line) => ({ ...line, url: item.audio || null, reading: line[latin], meaning: line[getLang()] }));
  }
  let cached = state.cache.get(item.id);
  if (!cached || Date.now() - cached.at > CACHE_MS) {
    const verses = item.verse
      ? [await fetchVerseRecitation(`${item.chapter}:${item.verse}`, TEACHING_RECITER_ID)]
      : await fetchSurahRecitation(item.chapter, TEACHING_RECITER_ID);
    cached = { verses, at: Date.now() };
    state.cache.set(item.id, cached);
  }
  let meal = null;
  if (getLang() === "tr") meal = await loadElmaliliSurah(item.chapter).then(indexElmalili).catch(() => null);
  return cached.verses.map((verse) => ({
    words: verse.words.map((word) => word.text),
    reading: verse.words.map((word) => word.translit).filter(Boolean).join(" "),
    meaning: getLang() === "de" ? verse.translations.de : getLang() === "tr" ? meal?.get(verse.number)?.text || "" : "",
    number: verse.number,
    url: verse.audioUrl,
    segments: verse.segments,
  }));
}

/**
 * Während des Tipps audio.play() anstoßen, damit Safari/Autobrowser später
 * (nach einem await) noch abspielen dürfen. Ohne Quelle oder bei Ablehnung
 * bleibt es beim manuellen Abspielknopf.
 */
function primeAudioForGesture(item) {
  if (item.audio && isAllowedDuaUrl(item.audio)) {
    if (audio.src !== item.audio) audio.src = item.audio;
  }
  if (!audio.src) return;
  const generation = state.generation;
  audio.muted = true;
  let primed;
  try {
    primed = audio.play();
  } catch {
    audio.muted = false;
    return;
  }
  if (!primed?.then) {
    audio.muted = false;
    return;
  }
  primed
    .then(() => {
      if (generation !== state.generation) {
        audio.muted = false;
        return;
      }
      if (state.playing) {
        audio.muted = false;
        return;
      }
      audio.pause();
      audio.muted = false;
      try {
        audio.currentTime = 0;
      } catch {
        /* noch nicht seekbar */
      }
    })
    .catch(() => {
      audio.muted = false;
    });
}

async function openItem(item, { focus = false, autoplay = false } = {}) {
  stop();
  state.item = item;
  state.index = 0;
  state.lines = [];
  const generation = ++state.generation;
  if (autoplay && hasAudio(item)) {
    state.pendingAutoplay = generation;
    primeAudioForGesture(item);
  }
  if (NARROW.matches) setListOpen(false);
  try {
    history.replaceState(null, "", `#${item.id}`);
  } catch {
    /* ohne Adresse geht es auch */
  }
  renderList();
  renderHead();
  $("namaz-lines").replaceChildren();
  updateControls();
  if (focus) $("namaz-title").focus({ preventScroll: true });
  if (item.chapter) setStatus(t("status.loading"), "busy");
  else setStatus("");
  try {
    const lines = await linesFor(item);
    if (generation !== state.generation) return;
    state.lines = lines;
    setStatus("");
    renderLines();
    updateControls();
    if (state.pendingAutoplay === generation) {
      state.pendingAutoplay = 0;
      const first = lines.findIndex(allowed);
      if (first >= 0) playLine(first, 1, { quiet: true });
    }
  } catch (error) {
    if (generation === state.generation) {
      state.pendingAutoplay = 0;
      setStatus(t(error?.code === "rate" ? "status.rate" : "status.loadError"), "error");
    }
  }
}

function renderHead() {
  const item = state.item;
  const name = names(item);
  $("namaz-title").textContent = name.latin;
  const when = [t(item.when)];
  if (item.times) when.push(t("namaz.times", { n: item.times }));
  $("namaz-when").textContent = when.join(" · ");
  $("no-audio").hidden = hasAudio(item);
  $("credit-dua").hidden = !item.audio;
  $("credit-quran").hidden = !item.chapter;
}

function renderLines() {
  const box = $("namaz-lines");
  box.replaceChildren();
  state.lines.forEach((line, index) => {
    const li = el("li");
    const button = el("button", "namaz-line");
    button.type = "button";
    const arabic = el("span", "namaz-ar");
    arabic.lang = "ar";
    arabic.dir = "rtl";
    if (line.words) {
      line.words.forEach((word, position) => {
        if (position) arabic.append(" ");
        arabic.append(el("span", "word", word));
      });
      arabic.append(" ", el("span", "ayah-no", String(line.number)));
    } else arabic.textContent = line.ar;
    button.append(arabic);
    if (line.reading) button.append(el("span", "namaz-reading", line.reading));
    if (line.meaning) button.append(el("span", "namaz-meaning", line.meaning));
    button.append(el("span", "namaz-round"));
    button.addEventListener("click", () => tapLine(index));
    li.append(button);
    box.append(li);
  });
  paint(true);
}

/* ---------- Abspielen ---------- */

function allowed(line) {
  return Boolean(line?.url) && (isAllowedDuaUrl(line.url) || isAllowedAudioUrl(line.url));
}

function stop() {
  clearTimeout(state.waiting);
  state.waiting = 0;
  state.playing = false;
  state.pendingAutoplay = 0;
  audio.pause();
}

function playLine(index, round = 1, { quiet = false } = {}) {
  const line = state.lines[index];
  if (!allowed(line)) return;
  clearTimeout(state.waiting);
  state.waiting = 0;
  state.index = index;
  state.round = round;
  state.playing = true;
  setStatus("");
  audio.muted = false;
  if (audio.src !== line.url) audio.src = line.url;
  const start = line.from || 0;
  // Schließt die Zeile direkt an, läuft die Aufnahme ohne Sprung weiter.
  const seamless = !audio.paused && line.to && Math.abs(audio.currentTime - start) < 0.6;
  if (!seamless) audio.currentTime = start;
  audio.playbackRate = state.speed;
  const generation = state.generation;
  audio.play().catch((error) => {
    if (error?.name === "AbortError" || generation !== state.generation) return;
    stop();
    if (!quiet) setStatus(t("status.blocked"), "error");
    updateControls();
  });
  paint(true);
  updateControls();
}

/** Zeile ist zu Ende: Pause zum Nachsprechen, Wiederholung, nächste Zeile oder Schluss. */
function lineEnded() {
  if (!state.playing || state.waiting) return;
  const line = state.lines[state.index];
  const again = state.round < state.repeat;
  const next = again ? state.index : state.index + 1;
  const round = again ? state.round + 1 : 1;
  const proceed = () => {
    state.waiting = 0;
    if (next < state.lines.length) playLine(next, round);
    else {
      stop();
      state.index = 0;
      state.round = 1;
      paint(false);
      updateControls();
    }
  };
  if (!state.echo) {
    proceed();
    return;
  }
  audio.pause();
  const seconds = line.to ? line.to - (line.from || 0) : audio.duration;
  const wait = Math.min(20, Math.max(2, (Number.isFinite(seconds) ? seconds : 4) / state.speed));
  state.waiting = setTimeout(proceed, wait * 1000);
  paint(false);
  updateControls();
}

function watch() {
  if (!state.playing || state.waiting) return;
  const line = state.lines[state.index];
  if (!line) return;
  if (line.to && audio.currentTime >= line.to) lineEnded();
  else if (line.segments?.length) paintWords(line);
}

function togglePlay() {
  if (state.playing) {
    clearTimeout(state.waiting);
    const waited = state.waiting;
    state.waiting = 0;
    state.playing = false;
    audio.pause();
    if (waited) audio.currentTime = state.lines[state.index].from || 0;
    paint(false);
    updateControls();
    return;
  }
  const line = state.lines[state.index];
  if (!line) return;
  const inside = audio.src === line.url && !audio.ended && audio.currentTime > (line.from || 0) && (!line.to || audio.currentTime < line.to);
  if (inside) {
    state.playing = true;
    audio.playbackRate = state.speed;
    audio.play().catch(() => {
      stop();
      updateControls();
    });
    paint(false);
    updateControls();
  } else playLine(state.index, 1);
}

function tapLine(index) {
  if (state.hide !== "show") {
    const line = $("namaz-lines").children[index]?.firstElementChild;
    if (line && !line.classList.contains("is-revealed")) {
      line.classList.add("is-revealed");
      if (!state.playing) return;
    }
  }
  if (!allowed(state.lines[index])) return;
  if (index === state.index && state.playing) togglePlay();
  else {
    audio.pause();
    playLine(index, 1);
  }
}

/* ---------- Anzeige ---------- */

function paintWords(line) {
  const button = $("namaz-lines").children[state.index]?.firstElementChild;
  const range = findActiveWordRange(line.segments, audio.currentTime * 1000);
  button?.querySelectorAll(".word").forEach((word, position) => {
    word.classList.toggle("is-current", Boolean(range && position >= range.from && position < range.to));
  });
}

function paint(scroll) {
  const box = $("namaz-lines");
  box.dataset.hide = state.hide;
  [...box.children].forEach((li, index) => {
    const button = li.firstElementChild;
    const active = state.playing && index === state.index;
    button.classList.toggle("is-active", active);
    button.classList.toggle("is-waiting", active && Boolean(state.waiting));
    if (active) button.setAttribute("aria-current", "true");
    else button.removeAttribute("aria-current");
    const label = active && state.waiting ? t("namaz.yourTurn") : active && state.repeat > 1 ? `${state.round}/${state.repeat}` : "";
    button.querySelector(".namaz-round").textContent = label;
    if (!active) button.querySelectorAll(".word.is-current").forEach((word) => word.classList.remove("is-current"));
    if (active && scroll) li.scrollIntoView({ block: "center", behavior: "smooth" });
  });
}

function toggleButton(id, on, text) {
  $(id).setAttribute("aria-pressed", on ? "true" : "false");
  $(id).textContent = text;
}

function updateControls() {
  const item = state.item;
  const position = ITEMS.indexOf(item);
  const ready = state.lines.some(allowed);
  const play = $("namaz-play");
  play.disabled = !ready;
  play.dataset.state = state.playing ? "pause" : "play";
  keepAwake(state.playing);
  play.setAttribute("aria-label", t(state.playing ? "app.pause" : "app.play"));
  $("namaz-prev").disabled = position <= 0;
  $("namaz-next").disabled = position >= ITEMS.length - 1;
  toggleButton("opt-repeat", state.repeat > 1, t("namaz.repeat", { n: state.repeat }));
  toggleButton("opt-echo", state.echo, t("namaz.echo"));
  toggleButton("opt-speed", state.speed !== 1, t(state.speed === 1 ? "namaz.speedNormal" : "namaz.speedSlow"));
  toggleButton("opt-hide", state.hide !== "show", t(`namaz.hide.${state.hide}`));
  for (const id of ["opt-repeat", "opt-echo", "opt-speed"]) $(id).disabled = !hasAudio(item);
  const known = state.known.has(item.id);
  toggleButton("namaz-known", known, t(known ? "namaz.known" : "namaz.markKnown"));
}

const cycle = (list, value) => list[(list.indexOf(value) + 1) % list.length];

function bind() {
  $("namaz-play").addEventListener("click", togglePlay);
  $("namaz-prev").addEventListener("click", () => openItem(ITEMS[ITEMS.indexOf(state.item) - 1]));
  $("namaz-next").addEventListener("click", () => openItem(ITEMS[ITEMS.indexOf(state.item) + 1]));
  $("list-toggle").addEventListener("click", () => {
    const open = !document.body.classList.contains("is-list-open");
    setListOpen(open);
    if (open) document.querySelector(".namaz-item[aria-current]")?.focus();
  });
  $("opt-repeat").addEventListener("click", () => {
    state.repeat = cycle(REPEATS, state.repeat);
    paint(false);
    updateControls();
  });
  $("opt-echo").addEventListener("click", () => {
    state.echo = !state.echo;
    updateControls();
  });
  $("opt-speed").addEventListener("click", () => {
    state.speed = cycle(SPEEDS, state.speed);
    audio.playbackRate = state.speed;
    updateControls();
  });
  $("opt-hide").addEventListener("click", () => {
    state.hide = cycle(HIDE_MODES, state.hide);
    document.querySelectorAll(".namaz-line.is-revealed").forEach((line) => line.classList.remove("is-revealed"));
    paint(false);
    updateControls();
  });
  $("namaz-known").addEventListener("click", () => {
    const { id } = state.item;
    if (state.known.has(id)) state.known.delete(id);
    else state.known.add(id);
    saveKnown();
    renderList();
    updateControls();
  });
  audio.addEventListener("ended", lineEnded);
  audio.addEventListener("error", () => {
    if (!state.playing) return;
    stop();
    setStatus(t("status.audioError"), "error");
    paint(false);
    updateControls();
  });
  window.addEventListener("hashchange", () => {
    const item = itemById(location.hash.slice(1));
    if (item && item !== state.item) openItem(item);
  });
  window.addEventListener("pagehide", stop);
}

function init() {
  const lang = read("lang");
  setLang(langById(lang) ? lang : detectLang());
  document.title = `${t("namaz.title")} · QuranCar`;
  applyScale(read("scale"));
  applyTheme(read("theme"));
  state.known = new Set((read("namaz") || "").split(",").filter(itemById));
  bind();
  const linked = itemById(location.hash.slice(1));
  openItem(linked || ITEMS[0]);
  if (NARROW.matches && !linked) setListOpen(true);
  setInterval(watch, 40);
}

init();
