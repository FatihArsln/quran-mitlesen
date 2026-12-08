# Quran Mitlesen

Statische Seite für den Browser im Tesla (großes Querformat, Touch, Chromium). Eine Sure wird mitgelesen: der aktuelle Vers steht in der Mitte, das aktuelle Wort wird markiert.

**Adresse:** https://fatiharsln.github.io/quran-mitlesen/

Kein Server, kein Build. HTML, CSS und ES-Module, relative Pfade. Schriften liegen im Repository (SIL Open Font License, `fonts/OFL-Manrope.txt` und `fonts/OFL-ScheherazadeNew.txt`). Die Seite spricht nur mit Quran.com: Texte und Wortzeiten über `api.quran.com`, Audio je nach Rezitator über `verses.quran.com` oder `mirrors.quranicaudio.com`. Audiodateien von anderen Hosts werden nicht abgespielt. Eine Content-Security-Policy steht als Meta-Tag in jeder HTML-Seite.

## Im Tesla

1. Die Adresse im Tesla-Browser öffnen und als Lesezeichen speichern.
2. Eine Sure suchen oder in der Liste antippen, den Rezitator wählen und **Abspielen** tippen.
3. Die Rezitation kommt aus der Seite und hängt nicht am Parkmodus. Trotzdem aufmerksam fahren.

**Versatz** (±0,5 s, bleibt im Browser gespeichert) verschiebt die Wortmarkierung. Ein positiver Versatz hebt das Wort früher hervor, wenn die Segmente hinter dem Ton liegen.

**Vollbild** ist eine Ansicht in der Seite, weil der Tesla-Browser die Fullscreen-API oft nicht unterstützt. Es blendet alles außer Text und Übersetzung aus. Zusätzlich wird Vollbild im Browser angefragt, wenn das geht. Antippen auf die freie Fläche (nicht auf einen Vers) zeigt kurz **Vollbild beenden** und **Pause**; die Leiste verschwindet nach etwa drei Sekunden. Einen Vers antippen springt dorthin. Auf dem schmaleren Tesla-Bild (etwa 1150 Pixel) liegen die Bedienelemente in einer Zeile, die Surenliste klappt nach der Auswahl zu.

## Mitlesen

Alle 114 Suren mit arabischem, türkischem und deutschem Namen. Rezitator wählen. Audio und Wortzeiten kommen von der Quran.com API v4 (Versdateien mit Segmenten). Arabisch in Scheherazade New, von rechts nach links. Übersetzung: **Aus**, **Deutsch** (Bubenheim & Elyas) oder **Türkçe – Elmalılı (orijinal)**. Die türkische Mehl liegt im Repository (`data/tr-elmalili/`) und wird von derselben Seite geladen.

Unten, und im Vollbild ausgeblendet: [Impressum](impressum.html), [Datenschutz](datenschutz.html), [Quellen](quellen.html). Im Browser gespeichert bleiben der Versatz, der Rezitator und die Übersetzung.

## Entwicklung

```bash
npm install
npm test
```

`npm test` prüft Worttiming, türkische Surensuche und kopflos, dass Vollbild die Steuerung ausblendet und die Seite keine fremden Hosts anfragt.

GitHub Pages wird bei einem Push auf `main` aus dem Repository-Wurzelverzeichnis veröffentlicht (`.nojekyll`, `configure-pages` mit `enablement: true`, `upload-pages-artifact`, `deploy-pages`). Repository: https://github.com/FatihArsln/quran-mitlesen
