# Feldlabor: freie Vernetzung und elektrische Linien

Stand: 12. Dezember 2026. Nur Änderungen am 2D-Feldlabor und seiner Theorie.

## Verhalten

- Qualitätsmodus: konturtreue Delaunay-Verfeinerung mit Off-Center-/Umkreispunkten, geschützten Rand- und Materialkanten, örtlichen Größenfeldern und qualitätsgeprüfter Glättung. Innenpunkte sind nicht an ein Hintergrundraster gebunden. Die gleichmäßige ältere Viererteilung bleibt ausdrücklich wählbar.
- Elektrostatik: unabhängig schaltbare Feldlinien mit Richtungspfeilen und Äquipotentiallinien. Potentialwerte folgen φ = φ₀ + n·Δφ; Abstand und Versatz sind frei eingebbar, 0 als Abstand wählt automatisch. V/kV und Längeneinheiten erhalten die SI-Werte.
- Feldlinien folgen dem innerhalb jedes P1-Dreiecks konstanten E-Feld, über Materialgrenzen ohne künstliche Glättung. Sie enden an unvernetzten Leitern oder Gebietsgrenzen sowie bei numerisch uneindeutigem Fortgang. Der geometrische Startabstand ist keine elektrische Flussgewichtung. Bei reinen Volumenladungen ohne emittierenden Rand werden innere Startpunkte verwendet.
- Linienzustand wird in Projektdateien gespeichert; PNG/SVG verwenden dieselbe SVG-Zeichenroutine. Zu kleine Abstände werden begrenzt und mit einer Meldung erklärt: maximal 120 Potentialwerte beziehungsweise 180 vom Rand gestartete Feldlinien.

## Durchgeführte Prüfungen

- 88 lokale Modell-/Repositorytests bestanden, anschließend im isolierten Veröffentlichungsstand nochmals bestanden; vollständiger statischer Build bestanden.
- Neue Tests prüfen rotierte Geometrien und erhaltene Konturen, freie Innenknoten, exakte Äquipotentialwerte im analytischen Plattenfeld, senkrechte und absteigende Feldlinien, Ende an Elektroden, Ausschluss von Leiterinneren, Grenzen für zu kleine Abstände, Projekt-Roundtrip und echte SVG-Pfade.
- Bestehende Referenzen für Ringkondensator, Poisson-Problem, Materialgrenzen, Wärmeleitung, Mechanik und Strömung bestehen weiterhin.
- Elektrodenbeispiel, Netzstufe 5: 8.313 Knoten, 16.147 Dreiecke, kleinster Winkel etwa 27,803°. Reine Netzerzeugung lokal etwa 1 Sekunde; keine allgemeine Leistungszusage für andere Rechner oder Geometrien.
- Nach dem Verbindungsabbruch wurden die zehn geänderten Browserdateien anhand ihrer MD5-Inhaltskennungen mit dem tatsächlich hochgeladenen Vorschau-Build abgeglichen. Der GitHub-Quellstand enthält diese identischen Dateien.

## Veröffentlichung und offene Prüfung

Vorschau: https://468e8b94.werkzeugdeck.pages.dev/tools/feldlabor/
Cloudflare-Deployment: `468e8b94-ef07-4f3a-99e0-e992a5ef7c23`, Status erfolgreich, statisch ohne Functions.

Die Arbeitsumgebung verlor beim Öffnen der Browserprüfung die Verbindung. Desktop-/Mobilprüfung, tatsächlich geladene Styles, Icon-Größen und PNG-/SVG-Downloads dieser Erweiterung konnten deshalb noch nicht abschließend im Browser geprüft werden. Keine dieser Prüfungen wird als bestanden ausgewiesen. Die Produktion wurde nicht umgestellt.

Zum Abschluss: Vorschau in einem erlaubten Browser prüfen, Elektrodenbeispiel berechnen, beide Linienarten und Δφ/φ₀ bedienen, V/kV und Längeneinheiten wechseln, Netzstufe 5 prüfen, Projekt speichern/öffnen und PNG/SVG herunterladen. Anschließend den identischen geprüften statischen Build auf dem bestehenden Pages-Free-Projekt veröffentlichen.

Keine kostenpflichtigen Dienste, Actions, Workflows oder automatischen Offlinepakete hinzugefügt. Scharfe ideale Elektrodenecken können Feldsingularitäten besitzen; Netzstudien bleiben erforderlich.

## Abschlussprüfung am 13. Dezember 2026

Die Verbindung ist wieder verfügbar. Browserprüfung der Vorschau bestanden: Elektrodenbeispiel berechnet; bei Δφ = 100 V neun Potentialwerte, mit φ₀ = 50 V zehn Werte von 50 bis 950 V. Wechsel zu kV erhält Δφ = 0,1 kV und den physikalischen Zustand. SVG enthält 66 Feldlinien, zehn Potentiallinien und kV-Beschriftungen, keine Rastereinbettung oder nichtendliche Werte. PNG heruntergeladen, gültige Signatur und 1440 × 900 px; Projektdatei enthält die SI-Linieneinstellungen. Alle elf Tool-Einstiege bei 1280 und 390 px auf tatsächlich geladene Styles, Fachfarben, 22 × 22 px Piktogramme und fehlenden horizontalen Überlauf geprüft.

Der aktuelle Hauptzweig wurde unter Erhalt der zwischenzeitlichen Änderungen an einem anderen Werkzeug integriert; vollständiger statischer Build und alle 90 Modell-/Repositorytests bestanden. Die genannten offenen Prüfungen sind damit abgeschlossen, ausgenommen ein erneutes Öffnen der heruntergeladenen Projektdatei im Browser (Projekt-Roundtrip ist per Modelltest geprüft).

## Bestätigte Produktion

Am 13. Dezember 2026 veröffentlicht: Quellstand `852830e269a66f613e947081cbd86f407cba028b`, Cloudflare-Deployment `001c2b13-dff7-4853-99eb-953538d24183`, erfolgreich und ohne Functions, 267 statische Dateien. Der zwischenzeitlich veröffentlichte andere Werkzeugstand bleibt erhalten.

Live-Prüfung an https://werkzeugdeck.pages.dev/tools/feldlabor/: Elektrodenbeispiel auf Netzstufe 5 berechnet, 8.271 Knoten und 16.062 Dreiecke, kleinster Winkel 30°, relatives Solver-Residuum 9,53·10⁻¹¹. Δφ = 100 V zeigt neun Äquipotentialwerte; Feldlinien und Netz sichtbar, keine Linienwarnung, gemeinsame Styles tatsächlich geladen.
