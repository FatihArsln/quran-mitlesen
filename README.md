# QuranCar

Statische Seite für den Browser im Auto (großes Querformat, Touch, Chromium). Eine Sure wird mitgelesen: der aktuelle Vers steht in der Mitte, das aktuelle Wort wird markiert.

**Adresse:** https://qurancar.de/

Kein Build. HTML, CSS und ES-Module, relative Pfade. Schriften liegen im Repository (SIL Open Font License, `fonts/OFL-Manrope.txt` und `fonts/OFL-ScheherazadeNew.txt`). Die Seite spricht nur mit dem eigenen Zwischenserver, Quran.com und, auf „Namaz lernen“, mit `audio.opendua.org` (Aufnahmen CC BY 4.0, siehe `quellen.html`): Texte und Wortzeiten über `text.qurancar.com` (Rückfall: `api.quran.com`), Audio je nach Rezitator über `verses.quran.com` oder `mirrors.quranicaudio.com`. Audiodateien von anderen Hosts werden nicht abgespielt. Eine Content-Security-Policy steht als Meta-Tag in jeder HTML-Seite.

## Im Auto

1. Die Adresse https://qurancar.de/ im Autobrowser öffnen und als Lesezeichen speichern. Die Seite ist nur im Stand bzw. für Beifahrer gedacht.
2. Eine Sure suchen oder in der Liste antippen, den Rezitator wählen und **Abspielen** tippen.
3. Die Rezitation kommt aus der Seite und hängt nicht am Parkmodus. Trotzdem aufmerksam fahren.

**Versatz** (Zahnrad → Wortmarkierung, ±0,5 s, bleibt im Browser gespeichert) verschiebt die Wortmarkierung. Ein positiver Versatz hebt das Wort früher hervor, wenn die Segmente hinter dem Ton liegen.

**Vollbild** ist eine Ansicht in der Seite, weil der Tesla-Browser die Fullscreen-API oft nicht unterstützt. Es blendet alles außer Text und Übersetzung aus. Zusätzlich wird Vollbild im Browser angefragt, wenn das geht. Antippen auf die freie Fläche (nicht auf einen Vers) zeigt kurz **Vollbild beenden** und **Pause**; die Leiste verschwindet nach etwa drei Sekunden. Einen Vers antippen springt dorthin; den laufenden Vers antippen pausiert, nochmal antippen spielt weiter. Oben links steht im Vollbild immer ein **✕**, das das Vollbild schließt. Auf dem schmaleren Autobild (etwa 1150 Pixel) liegen die Bedienelemente in einer Zeile, die Surenliste klappt nach der Auswahl zu.

## Erster Besuch

Beim ersten Öffnen erscheint eine kurze Einführung: zuerst die Sprache der Seite (Deutsch, English, Türkçe; vorgewählt nach Browser-Sprache), dann was QuranCar ist, Auswahl des Autos, Schriftgröße (Klein bis Sehr groß) und Hell/Dunkel, danach fünf Schritte zur Bedienung. Oben öffnet das **i** die Erklärung (Willkommen und Anleitung), das **Zahnrad** die Einstellungen (Sprache, Auto, Darstellung Hell/Dunkel, Schriftgröße, Wortmarkierung/Versatz). Alle Texte stehen in `js/i18n.js`; Impressum, Datenschutz und Quellen bleiben auf Deutsch. Die Übersetzung wählt man über den Knopf **Übersetzung** (kleines Menü). Die Symbole ✕ und ↻ sind SVG-Grafiken, weil diese Zeichen in der Schrift des Tesla-Browsers fehlen und dort nur als Rechteck erscheinen.

## Feedback

Unten steht **Ideen & Feedback**, außerdem ein Knopf in der Info (i) und auf der letzten Seite der Anleitung. Alle öffnen eine E-Mail an info@klaryo.de. Betreff und Text folgen der gewählten Seitensprache (Deutsch, English, Türkçe); im Text stehen das gewählte Auto und die Bildschirmgröße (lassen sich vor dem Senden löschen). Kein Formular, kein Server.

## Weiterhören und Wiederholen

Eine Sure antippen lädt sie und spielt sofort ab. Nach dem letzten Vers geht es automatisch mit der nächsten Sure weiter (nach Sure 114 ist Schluss). Auf dem schmalen Autobildschirm füllt die offene Surenliste den ganzen Bildschirm; die Leiste mit Rezitator und Abspielen bleibt darunter.

Die Seite merkt sich die zuletzt gespielte Stelle (Sure und Vers) im Browser. Beim nächsten Öffnen steht oben **Weiterhören · Sure Vers**; ein Tipp lädt die Sure und spielt ab dieser Stelle.

Am aktuellen Vers steht rechts oben **↻ 5×**. Antippen wiederholt diesen Vers fünfmal (Anzahl 2–10 im Zahnrad unter „Wiederholen“) (Anzeige zählt mit, z. B. „↻ 2/5“), danach geht es mit dem nächsten Vers weiter. Nochmal antippen oder einen anderen Vers wählen beendet das Wiederholen.

## Mitlesen

Alle 114 Suren mit arabischem, türkischem und deutschem Namen. Rezitator wählen. Audio und Wortzeiten kommen von der API der Quran Foundation v4 (Versdateien mit Segmenten). Arabisch in Scheherazade New, von rechts nach links. Übersetzung: **Aus**, **Deutsch** (Bubenheim & Elyas) oder **Türkçe – Elmalılı (orijinal)**. Der türkische Meal liegt im Repository (`data/tr-elmalili/`) und wird von derselben Seite geladen.

Zusätzlich gibt es unter [Suren](sure/) eine crawlbare Seite je Sure mit Namen und der gemeinfreien türkischen Übersetzung (Elmalılı) im HTML. Arabischer Text und deutsche Übersetzung stehen absichtlich nicht in diesen Dateien und nicht im Repository (Quran Foundation Developer Terms: kein Build-Time-Bundle / keine Redistribution in öffentlichen Repos); sie erscheinen nur im Mitlesen über die API der Quran Foundation. Von den Suren-Seiten führt `?sure=<Nummer>` zurück in den Mitlese-Modus.

Unten, und im Vollbild ausgeblendet: [Suren](sure/), [Im Auto](quran-im-auto-hoeren/), [Impressum](impressum.html), [Datenschutz](datenschutz.html), [Quellen](quellen.html), [Nutzung](nutzungsbedingungen.html). Der Auto-Link folgt der Oberflächensprache und führt auf [Quran im Auto hören](quran-im-auto-hoeren/), [Listen to the Quran in a car](listen-to-quran-in-car/) oder [Arabada Kur'an dinle](arabada-kuran-dinle/). Im Browser gespeichert bleiben elf Werte: Versatz, Rezitator, Übersetzung, Anleitung, Auto, Schriftgröße, Sprache, Darstellung, Wiederholungszahl, die zuletzt gespielte Stelle und die gekonnten Gebetstexte.

## Entwicklung

```bash
npm install
npm test
```

Die Suren-Seiten unter `sure/` liegen fertig im Repository (nur Elmalılı + Suren-Namen). Neu erzeugen:

```bash
npm run build:surah-pages
```

`npm test` prüft Worttiming, türkische Surensuche, die Suren-Seiten und kopflos, dass Vollbild die Steuerung ausblendet und die Seite keine fremden Hosts anfragt. `tests/resume-repeat-browser.test.js` prüft Weiterhören, das ✕ im Vollbild und „5× wiederholen“ ohne Netz (API und Audio werden im Test ersetzt).

GitHub Pages wird bei einem Push auf `main` aus dem Repository-Wurzelverzeichnis veröffentlicht (`.nojekyll`, `configure-pages` mit `enablement: true`, `upload-pages-artifact`, `deploy-pages`). Repository: https://github.com/FatihArsln/quran-mitlesen

## Zwischenserver für die Texte

Die Content APIs der Quran Foundation brauchen Zugangsdaten, die nicht in den Browser dürfen. Deshalb holt eine Netlify Function (`netlify/functions/text.mjs`, Einstellungen in `netlify.toml`) die Texte. Fällt sie aus, lädt `js/quran-api.js` wie früher direkt von `api.quran.com`.

Einrichtung, einmalig:

1. In der [Developer Console](https://dev-console.quran.foundation/projects/new) eine „Backend/server app“ anlegen (Production).
2. Bei Netlify ein **eigenes Team** anlegen: Ist das kostenlose Kontingent leer, pausieren alle Projekte des Teams. Dort dieses Repository als Projekt importieren.
3. Im Netlify-Projekt die Umgebungsvariablen `QF_CLIENT_ID` und `QF_CLIENT_SECRET` eintragen, nur für Production. Danach neu veröffentlichen. Die Werte gehören nie ins Repository.
4. In Netlify die Domain `text.qurancar.com` hinzufügen und bei IONOS den angezeigten CNAME setzen.
5. Prüfen: `node scripts/check-text-server.mjs`

GitHub führt denselben Test täglich aus (`.github/workflows/text-server.yml`), weil der Rückfall einen Ausfall sonst verdeckt.

## Tests

`npm test`. Die Browser-Tests nutzen ein installiertes Chrome oder Chromium; ein anderer Ort lässt sich mit `CHROME_PATH` angeben.
