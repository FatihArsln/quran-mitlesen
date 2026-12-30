import { keepAwake } from "./wakelock.js";
import { findActiveWordRange, isAllowedAudioUrl } from "./quran-timing.js";
import { foldTurkish } from "./fold.js";
import { fetchSurahRecitation } from "./quran-api.js";
import { indexElmalili, loadElmaliliSurah } from "./elmalili.js";
import { STORE_PREFIX, migratePreferences, translationChoice } from "./preferences.js";
import { SURAHS } from "./surahs.js";
import { DEFAULT_RECITER_ID, RECITERS } from "./reciters.js";
import { setupIntro } from "./intro.js";
import { parseShareQuery, shareUrl, whatsappUrl } from "./share.js";
import { applyStaticTexts, detectLang, getLang, langById, setLang, t } from "./i18n.js";

const OFFSET_LIMIT = 15;
/** Wie oft „Wiederholen“ einen Vers spielt; im Zahnrad einstellbar, fest begrenzt. */
export const REPEAT_CHOICES = [2, 3, 4, 5, 6, 7, 8, 9, 10];
let REPEAT_TIMES = 5;

const $ = (id) => document.getElementById(id);

const state = {
  offset: 0,
  quran: {
    chapter: null,
    reciterId: DEFAULT_RECITER_ID,
    translation: "off",
    elmalili: null,
    verses: [],
    index: 0,
    generation: 0,
    audio: new Audio(),
    // Zweiter Player: lädt den nächsten Vers vor, damit zwischen den Versen keine Pause entsteht.
    spare: new Audio(),
    cache: new Map(),
    repeat: null,
  },
  resume: null,
};

function readStore(name) {
  try {
    return localStorage.getItem(STORE_PREFIX + name);
  } catch {
    return null;
  }
}

function writeStore(name, value) {
  try {
    localStorage.setItem(STORE_PREFIX + name, String(value));
  } catch {
    /* Privater Modus */
  }
}

/** Wiederholen-Symbol als SVG aus index.html: Das Zeichen ↻ fehlt in der Schrift des Tesla-Browsers. */
function repeatIcon() {
  const template = $("icon-repeat");
  return template ? template.content.firstElementChild.cloneNode(true) : document.createTextNode("");
}

function formatOffset(seconds) {
  const sign = seconds > 0 ? "+" : seconds < 0 ? "−" : "";
  const abs = Math.abs(seconds).toFixed(1).replace(".", ",");
  return `${sign}${abs} s`;
}

function setStatus(message, kind = "") {
  const el = $("status");
  el.textContent = message || "";
  el.className = `status${kind ? ` is-${kind}` : ""}${message ? "" : " is-empty"}`;
}

function setOffset(next) {
  const rounded = Math.round(next * 10) / 10;
  state.offset = Math.min(OFFSET_LIMIT, Math.max(-OFFSET_LIMIT, rounded));
  writeStore("offset", state.offset);
  $("offset-value").textContent = formatOffset(state.offset);
  $("quran-stage").dataset.activeIndex = "";
}

/** Abstand vom Anfang des Textfelds, unabhängig davon, wie das Element verschachtelt ist. */
function topInStage(stage, element) {
  return element.getBoundingClientRect().top - stage.getBoundingClientRect().top + stage.scrollTop;
}

function isTallerThanStage(stage, element) {
  return element.clientHeight > stage.clientHeight * 0.9;
}

function centerInStage(stage, element, behavior) {
  const top = isTallerThanStage(stage, element)
    ? topInStage(stage, element) - stage.clientHeight * 0.1
    : element.offsetTop - stage.clientHeight / 2 + element.clientHeight / 2;
  stage.scrollTo({ top: Math.max(0, top), behavior });
}

/** Lange Verse passen nicht auf den Bildschirm: mit dem gesprochenen Wort mitscrollen. */
function followWord(stage, element, word) {
  if (!word || !isTallerThanStage(stage, element)) return;
  const offset = topInStage(stage, word) - stage.scrollTop;
  if (offset > stage.clientHeight * 0.12 && offset + word.offsetHeight < stage.clientHeight * 0.75) return;
  stage.scrollTo({ top: Math.max(0, topInStage(stage, word) - stage.clientHeight * 0.25), behavior: "smooth" });
}

function surahById(id) {
  return SURAHS.find((surah) => surah.id === id) || null;
}

function surahVisible(surah, query) {
  if (!query) return true;
  if (String(surah.id) === query) return true;
  if (surah.arabic.includes(query)) return true;
  const folded = foldTurkish(query);
  return [surah.turkish, surah.german, surah.simple].some((value) => foldTurkish(value).includes(folded));
}

function renderSurahList() {
  const query = $("surah-filter").value.trim();
  const list = $("surah-list");
  list.replaceChildren();
  for (const surah of SURAHS) {
    if (!surahVisible(surah, query)) continue;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "surah";
    button.id = `surah-${surah.id}`;
    button.setAttribute("aria-pressed", state.quran.chapter === surah.id ? "true" : "false");
    const number = document.createElement("span");
    number.className = "surah-no";
    number.textContent = String(surah.id);
    const arabic = document.createElement("span");
    arabic.className = "surah-ar";
    arabic.lang = "ar";
    arabic.dir = "rtl";
    arabic.textContent = surah.arabic;
    const names = document.createElement("span");
    names.className = "surah-names";
    names.textContent = surahSubtitle(surah);
    button.append(number, arabic, names);
    button.addEventListener("click", () => {
      playSurah(surah.id);
    });
    list.append(button);
  }
}

/** Name der Sure je nach Sprache: DE türkisch + deutsch, TR türkisch, EN lateinisch. */
function surahName(surah) {
  return getLang() === "en" ? surah.simple : surah.turkish;
}

function surahSubtitle(surah) {
  const lang = getLang();
  if (lang === "en") return surah.simple;
  if (lang === "tr") return surah.turkish;
  return `${surah.turkish} · ${surah.german}`;
}

function renderChapterHeading(surah) {
  const heading = $("quran-heading");
  heading.replaceChildren();
  $("share").hidden = !surah;
  if (!surah) {
    heading.textContent = t("app.chooseSurah");
    return;
  }
  const arabic = document.createElement("span");
  arabic.lang = "ar";
  arabic.dir = "rtl";
  arabic.className = "heading-ar";
  arabic.textContent = surah.arabic;
  const latin = document.createElement("span");
  latin.textContent = `${surah.id} · ${surahSubtitle(surah)}`;
  heading.append(arabic, latin);
}

function fillReciters() {
  const select = $("reciter");
  select.replaceChildren();
  for (const reciter of RECITERS) {
    const option = document.createElement("option");
    option.value = String(reciter.id);
    option.textContent = reciter.name;
    select.append(option);
  }
  select.value = String(state.quran.reciterId);
}

const TRANSLATION_LABELS = { off: "app.trOff", de: "app.trDe", elmalili: "app.trTr" };

function updateTranslationButtons() {
  for (const value of ["off", "de", "elmalili"]) {
    const button = $(`translation-${value}`);
    const on = state.quran.translation === value;
    button.setAttribute("aria-pressed", on ? "true" : "false");
  }
  $("translation-toggle").textContent = t("app.translationButton", { name: t(TRANSLATION_LABELS[state.quran.translation] || "app.trOff") });
}

/** Kleines Menü (Übersetzung, Teilen) über oder unter seinem Knopf. */
function setMenuOpen(toggle, menu, open) {
  toggle.setAttribute("aria-expanded", open ? "true" : "false");
  menu.hidden = !open;
  if (!open) return;
  const rect = toggle.getBoundingClientRect();
  const width = menu.offsetWidth;
  const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
  menu.style.left = `${left}px`;
  if (rect.top > window.innerHeight / 2) {
    menu.style.top = "";
    menu.style.bottom = `${window.innerHeight - rect.top + 8}px`;
  } else {
    menu.style.bottom = "";
    menu.style.top = `${rect.bottom + 8}px`;
  }
  (menu.querySelector("[aria-pressed='true']") || menu.querySelector("a, button"))?.focus();
}

/** Daneben tippen oder Escape schließt das Menü. */
function bindMenu(toggle, menu) {
  document.addEventListener("pointerdown", (event) => {
    if (menu.hidden || menu.contains(event.target) || toggle.contains(event.target)) return;
    setMenuOpen(toggle, menu, false);
  });
  menu.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    setMenuOpen(toggle, menu, false);
    toggle.focus();
  });
}

function setTranslationMenuOpen(open) {
  setMenuOpen($("translation-toggle"), $("translation-menu"), open);
}

function setShareMenuOpen(open) {
  setMenuOpen($("share"), $("share-menu"), open);
}

function shareMenuButton(label, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}

function openShareMenu(title, items) {
  const heading = document.createElement("p");
  heading.className = "menu-title";
  heading.textContent = title;
  $("share-menu").replaceChildren(heading, ...items);
  setShareMenuOpen(true);
}

/** Der Vers, der gerade dran ist. 1, solange die gewählte Sure noch nicht geladen ist. */
function currentVerseNumber() {
  const verse = state.quran.verses[state.quran.index];
  return verse?.key.startsWith(`${state.quran.chapter}:`) ? verse.number : 1;
}

/** „Teilen“: am Anfang der Sure gleich der Link, sonst erst fragen, was gemeint ist. */
function openShare() {
  const surah = surahById(state.quran.chapter);
  const verse = currentVerseNumber();
  if (verse === 1) {
    shareLink(surah, 1);
    return;
  }
  openShareMenu(t("share.title", { name: surahName(surah) }), [
    shareMenuButton(t("share.surah"), () => shareLink(surah, 1)),
    shareMenuButton(t("share.fromVerse", { verse }), () => shareLink(surah, verse)),
  ]);
}

/** Teilen-Menü des Geräts öffnen. false, wenn es keines gibt oder es ablehnt; Abbrechen zählt als erledigt. */
async function shareWithDevice(data) {
  if (!navigator.share) return false;
  try {
    await navigator.share(data);
    return true;
  } catch (error) {
    return error?.name === "AbortError";
  }
}

async function shareLink(surah, verse) {
  const name = surahName(surah);
  const url = shareUrl(location.href, surah.id, verse);
  const text = t(verse > 1 ? "share.textVerse" : "share.text", { name, chapter: surah.id, verse });
  setShareMenuOpen(false);
  if (await shareWithDevice({ title: `${name} – QuranCar`, text, url })) {
    setShareMenuOpen(false); // Bei einem Doppeltipp lehnt das Gerät den zweiten ab und das Menü unten ginge auf.
    return;
  }
  const whatsapp = document.createElement("a");
  whatsapp.href = whatsappUrl(`${text} ${url}`);
  whatsapp.target = "_blank";
  whatsapp.rel = "noopener noreferrer";
  whatsapp.textContent = "WhatsApp";
  const copy = shareMenuButton(t("share.copy"), async () => {
    try {
      await navigator.clipboard.writeText(url);
      copy.textContent = t("share.copied");
    } catch {
      copy.textContent = t("share.copyFailed"); // Der Link steht zum Markieren darüber.
    }
  });
  copy.setAttribute("aria-live", "polite");
  openShareMenu(url, [whatsapp, copy]);
}

/** Abspielen/Pause als Symbol (international verständlich); Name für Screenreader bleibt. */
function setPlayButton(button, playing) {
  button.dataset.state = playing ? "pause" : "play";
  const label = playing ? t("app.pause") : t("app.play");
  if (button.getAttribute("aria-label") !== label) {
    button.setAttribute("aria-label", label);
    button.title = label;
  }
}

function updateQuranTransport() {
  const has = state.quran.verses.length > 0;
  $("quran-play").disabled = !has;
  $("quran-prev").disabled = !has || state.quran.index <= 0;
  $("quran-next").disabled = !has || state.quran.index >= state.quran.verses.length - 1;
  const playing = has && !state.quran.audio.paused && !state.quran.audio.ended;
  setPlayButton($("quran-play"), playing);
  keepAwake(playing);
  updateFocusPauseLabel();
}

const NARROW_LAYOUT = window.matchMedia("(max-width: 1280px)");
const PHONE_LAYOUT = window.matchMedia("(max-width: 700px)");

/** „Teilen“ steht dort, wo Platz ist: am Handy neben dem Surennamen, sonst oben in der Leiste. */
function placeShareButton() {
  if (PHONE_LAYOUT.matches) $("quran-heading").after($("share"));
  else $("info").before($("share"));
}

function setSurahListOpen(open) {
  $("surah-rail").classList.toggle("is-collapsed", !open);
  $("surah-rail").parentElement.classList.toggle("is-list-open", open);
  const button = $("surah-toggle");
  button.setAttribute("aria-expanded", open ? "true" : "false");
  button.setAttribute("aria-pressed", open ? "true" : "false");
  button.textContent = open ? t("app.close") : t("app.surahs");
}

function ayahButton(verse, index) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "ayah";
  button.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest(".repeat-pill")) {
      toggleRepeat(index);
      return;
    }
    tapAyah(index);
  });
  const arabic = document.createElement("span");
  arabic.className = "ayah-arabic";
  arabic.lang = "ar";
  arabic.dir = "rtl";
  verse.words.forEach((word, wordIndex) => {
    const span = document.createElement("span");
    span.className = "word";
    span.dataset.word = String(wordIndex);
    span.textContent = word.text;
    arabic.append(span);
  });
  const number = document.createElement("span");
  number.className = "ayah-no";
  number.textContent = String(verse.number);
  arabic.append(number);
  const pill = document.createElement("span");
  pill.className = "repeat-pill";
  pill.append(repeatIcon(), document.createElement("span"));
  pill.lastChild.className = "repeat-text";
  pill.lastChild.textContent = `${REPEAT_TIMES}×`;
  pill.title = t("app.repeatTitle", { n: REPEAT_TIMES });
  button.append(pill, arabic);
  return button;
}

function translationLine(lang, text) {
  const line = document.createElement("span");
  line.className = "ayah-tr";
  line.lang = lang;
  line.dir = "ltr";
  line.textContent = text;
  return line;
}

function renderAyahs() {
  const stage = $("quran-stage");
  stage.dataset.activeIndex = "";
  stage.replaceChildren();
  const padTop = document.createElement("div");
  padTop.className = "stage-pad";
  stage.append(padTop);
  const translation = state.quran.translation;
  const meal = state.quran.elmalili;
  const verses = state.quran.verses;
  let index = 0;
  while (index < verses.length) {
    const verse = verses[index];
    const info = translation === "elmalili" && meal ? meal.get(verse.number) : null;
    if (info && info.to > info.from && verse.number === info.from) {
      const block = document.createElement("div");
      block.className = "ayah-block";
      let cursor = index;
      while (cursor < verses.length && verses[cursor].number <= info.to) {
        block.append(ayahButton(verses[cursor], cursor));
        cursor += 1;
      }
      const line = document.createElement("p");
      line.className = "ayah-tr";
      line.lang = "tr";
      line.dir = "ltr";
      line.textContent = info.text || t("app.noTranslation");
      const first = index;
      line.addEventListener("click", () => playAyah(first));
      block.append(line);
      stage.append(block);
      index = cursor;
      continue;
    }
    const button = ayahButton(verse, index);
    if (translation === "de") {
      button.append(translationLine("de", verse.translations.de || "Keine Übersetzung vorhanden."));
    } else if (translation === "elmalili") {
      button.append(translationLine("tr", info?.text || "Keine Übersetzung vorhanden."));
    }
    stage.append(button);
    index += 1;
  }
  const padBottom = document.createElement("div");
  padBottom.className = "stage-pad";
  stage.append(padBottom);
  highlightQuran(true);
}

function highlightQuran(forceScroll = false) {
  const stage = $("quran-stage");
  const verses = state.quran.verses;
  if (!verses.length) return;
  const index = Math.min(state.quran.index, verses.length - 1);
  const verse = verses[index];
  const audio = state.quran.audio;
  const sameSource = audio.src && verse.audioUrl && audio.src === new URL(verse.audioUrl, location.href).href;
  let range = null;
  if (verse.segments?.length && sameSource) {
    const ms = audio.currentTime * 1000 + state.offset * 1000;
    range = findActiveWordRange(verse.segments, ms);
  }
  const cards = [...stage.querySelectorAll(".ayah")];
  let activeEl = null;
  cards.forEach((card, cardIndex) => {
    const on = cardIndex === index;
    card.classList.toggle("active", on);
    card.classList.toggle("near", Math.abs(cardIndex - index) === 1);
    card.setAttribute("aria-current", on ? "true" : "false");
    if (on) activeEl = card;
    const pill = card.querySelector(".repeat-pill");
    if (pill) {
      const repeating = on && state.quran.repeat?.index === cardIndex;
      pill.classList.toggle("is-on", repeating);
      const label = repeating ? `${state.quran.repeat.count}/${REPEAT_TIMES}` : `${REPEAT_TIMES}×`;
      const text = pill.querySelector(".repeat-text");
      if (text && text.textContent !== label) text.textContent = label;
    }
    card.querySelectorAll(".word").forEach((word, wordIndex) => {
      const current = on && range && wordIndex >= range.from && wordIndex < range.to;
      word.classList.toggle("is-current", Boolean(current));
    });
  });
  stage.querySelectorAll(".ayah-block").forEach((block) => {
    block.classList.toggle("has-active", Boolean(block.querySelector(".ayah.active")));
  });
  if (forceScroll || stage.dataset.activeIndex !== String(index)) {
    stage.dataset.activeIndex = String(index);
    if (activeEl) centerInStage(stage, activeEl, forceScroll ? "auto" : "smooth");
  }
  // Nur beim Wortwechsel, damit eigenes Scrollen nicht ständig überschrieben wird.
  const wordKey = range ? `${index}:${range.from}` : "";
  if (stage.dataset.word !== wordKey) {
    stage.dataset.word = wordKey;
    if (range && activeEl) followWord(stage, activeEl, activeEl.querySelectorAll(".word")[range.from]);
  }
}

async function loadChapter({ keepIndex = false, startVerse = 0 } = {}) {
  const chapter = state.quran.chapter;
  if (!chapter) return;
  const generation = ++state.quran.generation;
  const reciterId = state.quran.reciterId;
  const key = `${chapter}:${reciterId}`;
  setStatus(t("status.loading"), "busy");
  state.quran.audio.pause();
  state.quran.spare.pause();
  try {
    let verses = state.quran.cache.get(key);
    if (!verses) {
      verses = await fetchSurahRecitation(chapter, reciterId);
      state.quran.cache.set(key, verses);
    }
    let meal = null;
    let mealFailed = false;
    if (state.quran.translation === "elmalili") {
      try {
        meal = indexElmalili(await loadElmaliliSurah(chapter));
      } catch {
        mealFailed = true;
      }
    }
    if (generation !== state.quran.generation) return;
    state.quran.verses = verses;
    state.quran.elmalili = meal;
    state.quran.repeat = null;
    if (startVerse) {
      const found = verses.findIndex((verse) => verse.number === startVerse);
      state.quran.index = found >= 0 ? found : 0;
    } else if (!keepIndex) state.quran.index = 0;
    else state.quran.index = Math.min(state.quran.index, Math.max(0, verses.length - 1));
    renderAyahs();
    updateQuranTransport();
    const withSegments = verses.some((verse) => verse.segments?.length);
    if (!verses.length) setStatus(t("status.noVerses"), "error");
    else if (mealFailed) setStatus(t("status.mealFailed"), "error");
    else if (!withSegments) setStatus(t("status.noTiming"), "note");
    else setStatus("");
    return true;
  } catch (error) {
    if (generation !== state.quran.generation) return;
    const message = error?.code === "rate"
      ? t("status.rate")
      : t("status.loadError");
    setStatus(message, "error");
  }
  return false;
}

async function selectSurah(id, { startVerse = 0 } = {}) {
  state.quran.chapter = id;
  renderSurahList();
  renderChapterHeading(surahById(id));
  if (NARROW_LAYOUT.matches) setSurahListOpen(false);
  return loadChapter({ startVerse });
}

/** Sure laden und sofort ab dem ersten Vers abspielen. */
async function playSurah(id) {
  const loaded = await selectSurah(id);
  if (loaded && state.quran.chapter === id) playAyah(state.quran.index);
}

/** Nach dem letzten Vers automatisch mit der nächsten Sure weitermachen. */
function playNextSurah() {
  const next = (state.quran.chapter || 0) + 1;
  if (!surahById(next)) {
    updateQuranTransport();
    return;
  }
  playSurah(next);
}

/** Gespeicherte Stelle „Sure:Vers“ lesen. */
function parseResume(stored) {
  const match = /^(\d{1,3}):(\d{1,3})$/.exec(stored || "");
  if (!match) return null;
  const chapter = Number(match[1]);
  const verse = Number(match[2]);
  const surah = surahById(chapter);
  if (!surah || verse < 1) return null;
  return { chapter, verse, surah };
}

function rememberPosition(verse) {
  if (!state.quran.chapter || !verse) return;
  writeStore("resume", `${state.quran.chapter}:${verse.number}`);
}

function showResume() {
  const button = $("resume");
  const resume = state.resume;
  if (!resume) {
    button.hidden = true;
    return;
  }
  button.textContent = t("app.resume", { name: surahName(resume.surah), verse: resume.verse });
  button.title = t("app.resumeTitle", { chapter: resume.chapter, verse: resume.verse });
  button.hidden = false;
}

async function resumePlayback() {
  const resume = state.resume;
  if (!resume) return;
  state.resume = null;
  showResume();
  const loaded = await selectSurah(resume.chapter, { startVerse: resume.verse });
  if (loaded && state.quran.chapter === resume.chapter) playAyah(state.quran.index);
}

function toggleRepeat(index) {
  if (state.quran.repeat?.index === index) {
    state.quran.repeat = null;
    highlightQuran(false);
    return;
  }
  const audio = state.quran.audio;
  const verse = state.quran.verses[index];
  const playingThis = index === state.quran.index && playbackIsRunning()
    && verse && audio.src === new URL(verse.audioUrl, location.href).href;
  if (!playingThis) playAyah(index);
  if (state.quran.index !== index) return;
  state.quran.repeat = { index, count: 1 };
  highlightQuran(false);
}

function playAyah(index) {
  const verse = state.quran.verses[index];
  if (!verse) return;
  if (!isAllowedAudioUrl(verse.audioUrl)) {
    setStatus(t("status.badAudio"), "error");
    return;
  }
  if (state.quran.repeat && state.quran.repeat.index !== index) state.quran.repeat = null;
  state.quran.index = index;
  rememberPosition(verse);
  if (state.resume) {
    state.resume = null;
    showResume();
  }
  const absolute = new URL(verse.audioUrl, location.href).href;
  if (state.quran.audio.src !== absolute && state.quran.spare.src === absolute) {
    // Vorgeladenen Vers übernehmen statt neu zu laden.
    const previous = state.quran.audio;
    previous.pause();
    state.quran.audio = state.quran.spare;
    state.quran.spare = previous;
    state.quran.audio.currentTime = 0;
  }
  const audio = state.quran.audio;
  if (audio.src !== absolute) {
    audio.src = verse.audioUrl;
    audio.currentTime = 0;
  } else if (audio.ended) {
    audio.currentTime = 0;
  }
  highlightQuran(true);
  const played = audio.play();
  if (played?.catch) {
    played.catch(() => {
      setStatus(t("status.blocked"), "error");
    });
  }
  updateQuranTransport();
  preloadNextAyah();
}

/** Nächsten Vers im zweiten Player schon laden (nur Streamen von der Quelle, nichts wird gespeichert). */
function preloadNextAyah() {
  const next = state.quran.verses[state.quran.index + 1];
  if (!next || !isAllowedAudioUrl(next.audioUrl)) return;
  const spare = state.quran.spare;
  const absolute = new URL(next.audioUrl, location.href).href;
  if (spare.src === absolute) return;
  spare.pause();
  spare.src = next.audioUrl;
  spare.load();
}

function toggleQuranPlay() {
  if (!state.quran.verses.length) return;
  const audio = state.quran.audio;
  if (!audio.paused && !audio.ended) {
    audio.pause();
    updateQuranTransport();
    return;
  }
  playAyah(state.quran.index || 0);
}

function stepAyah(delta) {
  const next = state.quran.index + delta;
  if (next < 0 || next >= state.quran.verses.length) return;
  playAyah(next);
}

function tickQuran() {
  if (!state.quran.verses.length) return;
  highlightQuran(false);
  updateQuranTransport();
}

let focusChromeTimer = 0;

function recenterActive() {
  const stage = $("quran-stage");
  if (stage) stage.dataset.activeIndex = "";
  if (state.quran.verses.length) highlightQuran(true);
}

/** Vers antippen: anderer Vers springt dorthin; der laufende Vers pausiert, nochmal tippen spielt weiter. */
function tapAyah(index) {
  const verse = state.quran.verses[index];
  const audio = state.quran.audio;
  const isCurrent = verse && index === state.quran.index
    && audio.src === new URL(verse.audioUrl, location.href).href;
  if (isCurrent && playbackIsRunning()) {
    audio.pause();
    updateQuranTransport();
    return;
  }
  if (isCurrent && audio.paused && !audio.ended && audio.currentTime > 0) {
    const played = audio.play();
    played?.catch?.(() => {
      setStatus(t("status.blocked"), "error");
    });
    updateQuranTransport();
    return;
  }
  playAyah(index);
}

function playbackIsRunning() {
  const audio = state.quran.audio;
  return Boolean(audio?.src) && !audio.paused && !audio.ended;
}

function updateFocusPauseLabel() {
  const button = $("focus-pause");
  if (!button) return;
  setPlayButton(button, playbackIsRunning());
}

function hideFocusChrome() {
  clearTimeout(focusChromeTimer);
  focusChromeTimer = 0;
  $("focus-chrome").hidden = true;
}

function showFocusChrome() {
  if (!document.body.classList.contains("is-focus")) return;
  const bar = $("focus-chrome");
  bar.hidden = false;
  updateFocusPauseLabel();
  clearTimeout(focusChromeTimer);
  focusChromeTimer = setTimeout(() => {
    bar.hidden = true;
    focusChromeTimer = 0;
  }, 3000);
}

function enterFocus() {
  document.body.classList.add("is-focus");
  hideFocusChrome();
  updateFullscreenButton();
  recenterActive();
  const root = document.documentElement;
  if (!document.fullscreenElement && typeof root.requestFullscreen === "function") {
    const pending = root.requestFullscreen();
    pending?.catch?.(() => {
      /* Tesla-Browser: die CSS-Ansicht bleibt auch ohne Fullscreen-API. */
    });
  }
}

function exitFocus() {
  document.body.classList.remove("is-focus");
  hideFocusChrome();
  updateFullscreenButton();
  recenterActive();
  if (document.fullscreenElement && typeof document.exitFullscreen === "function") {
    const pending = document.exitFullscreen();
    pending?.catch?.(() => {});
  }
}

function toggleFullscreen() {
  if (document.body.classList.contains("is-focus")) exitFocus();
  else enterFocus();
}

function updateFullscreenButton() {
  const on = document.body.classList.contains("is-focus");
  $("fullscreen").textContent = on ? t("app.fullscreenExit") : t("app.fullscreen");
  $("fullscreen").setAttribute("aria-pressed", on ? "true" : "false");
}

function toggleFocusPlayback() {
  toggleQuranPlay();
  updateFocusPauseLabel();
  showFocusChrome();
}

function onFocusPointer(event) {
  if (!document.body.classList.contains("is-focus")) return;
  const target = event.target;
  if (!(target instanceof Element)) return;
  if (target.closest("#focus-chrome") || target.closest("#focus-close")) return;
  if (target.closest(".ayah")) return;
  showFocusChrome();
}

async function chooseTranslation(value) {
  const chapter = state.quran.chapter;
  state.quran.translation = value;
  writeStore("translation", value);
  updateTranslationButtons();
  if (value === "elmalili" && chapter) {
    try {
      const meal = indexElmalili(await loadElmaliliSurah(chapter));
      if (state.quran.translation !== "elmalili" || state.quran.chapter !== chapter) return;
      state.quran.elmalili = meal;
    } catch {
      if (state.quran.translation === "elmalili") {
        setStatus(t("status.mealFailed"), "error");
      }
      return;
    }
  }
  if (state.quran.verses.length) renderAyahs();
}

function bind() {
  $("offset-minus").addEventListener("click", () => setOffset(state.offset - 0.5));
  $("offset-plus").addEventListener("click", () => setOffset(state.offset + 0.5));
  $("fullscreen").addEventListener("click", toggleFullscreen);
  $("focus-exit").addEventListener("click", exitFocus);
  $("focus-close").addEventListener("click", exitFocus);
  $("resume").addEventListener("click", resumePlayback);
  $("focus-pause").addEventListener("click", toggleFocusPlayback);
  document.addEventListener("pointerdown", onFocusPointer);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && document.body.classList.contains("is-focus")) exitFocus();
  });
  document.addEventListener("fullscreenchange", updateFullscreenButton);

  $("surah-toggle").addEventListener("click", () => {
    const open = $("surah-rail").classList.contains("is-collapsed");
    setSurahListOpen(open);
    if (open) $("surah-filter").focus();
  });
  $("surah-filter").addEventListener("input", () => {
    if ($("surah-filter").value.trim()) setSurahListOpen(true);
    renderSurahList();
  });
  // Handy gedreht: aktiven Vers neu in die Mitte holen.
  window.matchMedia("(orientation: portrait)").addEventListener("change", () => {
    $("quran-stage").dataset.activeIndex = "";
  });
  NARROW_LAYOUT.addEventListener("change", (event) => {
    if (event.matches && state.quran.chapter) setSurahListOpen(false);
    if (!event.matches) setSurahListOpen(true);
  });
  $("reciter").addEventListener("change", () => {
    const id = Number($("reciter").value);
    state.quran.reciterId = id;
    writeStore("reciter", id);
    if (state.quran.chapter) loadChapter({ keepIndex: true });
  });
  for (const value of ["off", "de", "elmalili"]) {
    $(`translation-${value}`).addEventListener("click", () => {
      setTranslationMenuOpen(false);
      $("translation-toggle").focus();
      chooseTranslation(value);
    });
  }
  $("translation-toggle").addEventListener("click", () => {
    setTranslationMenuOpen($("translation-menu").hidden);
  });
  bindMenu($("translation-toggle"), $("translation-menu"));
  $("share").addEventListener("click", () => {
    if ($("share-menu").hidden) openShare();
    else setShareMenuOpen(false);
  });
  bindMenu($("share"), $("share-menu"));
  PHONE_LAYOUT.addEventListener("change", () => {
    setShareMenuOpen(false);
    placeShareButton();
  });
  $("quran-play").addEventListener("click", toggleQuranPlay);
  $("quran-prev").addEventListener("click", () => stepAyah(-1));
  $("quran-next").addEventListener("click", () => stepAyah(1));

  for (const player of [state.quran.audio, state.quran.spare]) bindPlayer(player);
}

/** Ereignisse beider Player; zählt nur, was vom gerade aktiven Player kommt. */
function bindPlayer(player) {
  player.preload = "auto";
  const active = () => player === state.quran.audio;
  player.addEventListener("ended", () => {
    if (!active()) return;
    const repeat = state.quran.repeat;
    if (repeat && repeat.index === state.quran.index && repeat.count < REPEAT_TIMES) {
      repeat.count += 1;
      const audio = state.quran.audio;
      audio.currentTime = 0;
      const played = audio.play();
      played?.catch?.(() => {
        setStatus(t("status.blocked"), "error");
      });
      highlightQuran(false);
      return;
    }
    state.quran.repeat = null;
    const next = state.quran.index + 1;
    if (next < state.quran.verses.length) playAyah(next);
    else playNextSurah();
  });
  player.addEventListener("error", () => {
    if (!active() || !player.src) return;
    setStatus(t("status.audioError"), "error");
    updateQuranTransport();
  });
  player.addEventListener("play", () => {
    if (active()) updateQuranTransport();
  });
  player.addEventListener("pause", () => {
    if (active()) updateQuranTransport();
  });
}

function repeatChoice(stored) {
  const value = Number(stored);
  return REPEAT_CHOICES.includes(value) ? value : 5;
}

/** Neue Wiederholungszahl übernehmen; laufende Wiederholung endet spätestens bei der neuen Zahl. */
function setRepeatTimes(value) {
  REPEAT_TIMES = repeatChoice(value);
  writeStore("repeat", String(REPEAT_TIMES));
  if (state.quran.repeat && state.quran.repeat.count > REPEAT_TIMES) state.quran.repeat.count = REPEAT_TIMES;
  refreshTexts();
  highlightQuran(false);
}

/** Nach Sprachwechsel alle dynamischen Texte neu setzen. */
function refreshTexts() {
  applyStaticTexts();
  renderSurahList();
  renderChapterHeading(state.quran.chapter ? surahById(state.quran.chapter) : null);
  updateTranslationButtons();
  setSurahListOpen(!$("surah-rail").classList.contains("is-collapsed"));
  updateFullscreenButton();
  updateQuranTransport();
  updateFocusPauseLabel();
  showResume();
  document.querySelectorAll(".repeat-pill").forEach((pill) => {
    pill.title = t("app.repeatTitle", { n: REPEAT_TIMES });
    const text = pill.querySelector(".repeat-text");
    if (text && !pill.classList.contains("is-on")) text.textContent = `${REPEAT_TIMES}×`;
  });
}

function init() {
  migratePreferences(localStorage);
  setLang(langById(readStore("lang")) ? readStore("lang") : detectLang());
  const storedOffset = Number(readStore("offset"));
  state.offset = Number.isFinite(storedOffset) ? Math.min(OFFSET_LIMIT, Math.max(-OFFSET_LIMIT, storedOffset)) : 0;
  $("offset-value").textContent = formatOffset(state.offset);

  const storedReciter = Number(readStore("reciter"));
  state.quran.reciterId = RECITERS.some((reciter) => reciter.id === storedReciter)
    ? storedReciter
    : DEFAULT_RECITER_ID;
  state.quran.translation = translationChoice(readStore("translation"));
  state.resume = parseResume(readStore("resume"));
  REPEAT_TIMES = repeatChoice(readStore("repeat"));

  placeShareButton();
  fillReciters();
  renderSurahList();
  setSurahListOpen(true);
  renderChapterHeading(null);
  updateTranslationButtons();
  updateQuranTransport();
  showResume();
  bind();
  const linked = parseShareQuery(location.search);
  setupIntro({ read: readStore, write: writeStore }, {
    onLangChange: refreshTexts,
    repeat: { choices: REPEAT_CHOICES, get: () => REPEAT_TIMES, set: setRepeatTimes },
    greet: !linked,
  });
  updateFullscreenButton();

  if (linked) {
    // Geteilter Link oder Suren-Seite: Stelle laden, nicht automatisch abspielen.
    selectSurah(linked.chapter, { startVerse: linked.verse });
  }

  setInterval(tickQuran, 100);
}

init();
