# Umstieg auf die Content APIs der Quran Foundation

Freigegeben am 30.12.2026: Zwischenserver bei Netlify (kostenlos, eigenes Team).

## Warum
`api.quran.com` ist seit 01.12.2026 veraltet. Der Nachfolger braucht Zugangsdaten, die nicht in den Browser dürfen. Fällt die alte API weg, zeigt die Seite sonst keinen Text und spielt keinen Ton.

## Ziele und Grenzen
- Suren und „Namaz lernen“ laden über den neuen Weg, bei Ausfall über die alte API.
- Kein Tracking, keine Cookies, keine Texte im Repository, keine Geheimnisse im Repository.
- `js/app.js` bleibt unverändert.
- Keine offene API für andere: nur zwei Routen, nur für qurancar.de und qurancar.com.

## Geprüfte Wege
- **Netlify Function (gewählt):** 0 €, DNS bleibt bei IONOS. Leeres Kontingent pausiert das ganze Team, deshalb ein eigenes Team.
- Bunny Edge Script: EU-Firma, aber ab 1 $/Monat.
- Cloudflare Worker: DNS-Umzug nötig, Abruflimit vermutlich mit Fremden geteilt.

## Aufbau
- `js/quran-source.js`: liest das Format der Quran Foundation. Genutzt vom Server und vom Rückfall.
- `netlify/functions/text.mjs`: `/v1/sure/<Sure>/<Rezitator>` und `/v1/vers/<Sure>/<Vers>/<Rezitator>`. Holt das Token, bündelt alle Seiten, kürzt und liefert nur vollständige Suren.
- `js/quran-api.js`: neuer Weg zuerst (6 s), sonst alte API, danach 10 Minuten direkt die alte API.
- `scripts/check-text-server.mjs`: täglicher Test per GitHub Action, weil der Rückfall einen Ausfall verdeckt.

## Zwischenspeicher (erlaubt: höchstens 7 Tage)
- Server: 1 Tag frisch, danach bis zu 4 weitere Tage, während im Hintergrund erneuert wird. Fehler werden nie gespeichert.
- Browser: höchstens 1 Tag. „Namaz lernen“ behält Texte im offenen Tab höchstens 1 Tag.
- Zusammen höchstens 7 Tage. Offen: `js/app.js` behält Verse, solange der Tab offen ist.
