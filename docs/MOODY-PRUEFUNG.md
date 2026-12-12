# Moody interaktiv – Abschlussprüfung

Eigenständiges Werkzeug im gemeinsamen Repository, Einstieg `/tools/moody-interaktiv/`.

## Prüfumfang am 12. Dezember 2026

- Acht Moody-Modelltests bestanden: Hagen–Poiseuille, Colebrook-Referenzen und Residuen, stetige Übergangsnäherung, inverse Auslegung, Nullfälle, ungültige Eingaben, getrennte Höhen-/Einzelverluste sowie endliche SVG-Vektoren und maskierte Beschriftungen.
- Gemeinsamer Arbeitsstand: 79 Modell-/Repositorytests bestanden. Der isolierte Moody-Veröffentlichungsstand mit dem zuvor veröffentlichten Feldlabor wurde separat gebaut; acht Moody-Tests und vollständiger statischer Build bestanden.
- Browserprüfung an `https://moody-review.werkzeugdeck.pages.dev/tools/moody-interaktiv/`, ohne Microsoft Edge. Die lokale Playwright-Suite konnte wegen blockierter Loopback-Verbindung beziehungsweise nicht startendem Chromium nicht ausgeführt werden und wird nicht als bestanden ausgewiesen.
- Anfangsfall: Wasser, D = 25 mm, L = 10 m, Q = 1 m³/h, ε = 0,045 mm. Anzeige Re ≈ 14.100, Darcy-λ ≈ 0,03131, Strömungsverlust ≈ 0,02 bar.
- Zwei Vergleichsfälle gespeichert; Volumenstrom-, Durchmesser- und Längenauslegung bedient. Einheit-/Geschwindigkeitswechsel erhalten den Volumenstrom innerhalb numerischer Rundung.
- Re = 3000 zeigt die Übergangsnäherung ausdrücklich an. Re = 0 im Erkundungsmodus sperrt Fall- und Grafikexport.
- Alle drei Grafiken als PNG und SVG heruntergeladen und lokal geprüft. PNG: Moody 1920 × 1140, Parameterstudie 1920 × 900, Druckprofil 1920 × 720. SVG: Pfade und Text, keine Rastereinbettung und keine NaN-/Infinity-Werte.
- Projekt gespeichert, Vergleich geleert und Projekt wieder geöffnet: beide Fälle wiederhergestellt und Berechnung erneuert.
- Mobilansicht 390 × 844: kein horizontaler Seitenüberlauf; Vergleichstabelle innerhalb ihrer Karte horizontal scrollbar. Dunkler Kopfbereich in der Fachfarbe rgb(36, 62, 80).

## Grenzen

Stationäres, inkompressibles, Newtonsches, einphasiges Modell im voll gefüllten Kreisrohr bei konstanten Stoffwerten und voll entwickelter Strömung. Übergang 2300–4000 ist eine gewählte Überblendung. Keine Kavitation, Kompressibilität, Druckstöße oder räumliche Strömungssimulation. Stoff- und Rauheitsvorgaben sind Richtwerte. Keine allgemeine Zertifizierung für praktische Anlagenauslegung.

Keine zeitabhängige Simulation, daher kein Videoexport. Keine kostenpflichtigen Dienste oder automatischen Offlinepakete; GitHub Actions bleibt deaktiviert.

## Veröffentlichung

- Anwendungscode im gemeinsamen Repository: `a5c24c7cb440afc90530e90b570383a8487c5771`.
- Produktion: `09067301-8a64-471a-b99f-610aee425a6b`, erfolgreich bestätigt; vollständiger statischer Stand mit 257 Dateien aus der geprüften Vorschau, vorhandene Inhaltsobjekte wiederverwendet.
- Live-Einstieg: https://werkzeugdeck.pages.dev/tools/moody-interaktiv/
- Live-Prüfung bei 1280 und 390 px: Anfangsfall erfolgreich berechnet; beide Stylesheets mit tatsächlich geladenen CSS-Regeln; Fachfarbe rgb(36, 62, 80); Icon 22 × 22 px; kein horizontaler Seitenüberlauf.
- Der zuvor veröffentlichte Feldlaborstand bleibt erhalten. Seine unveröffentlichten Erweiterungen sind nicht Bestandteil dieser Veröffentlichung.

## Nachbesserung: Achsen und Übergangsbereich
- Logarithmische Achsen zeigen Zehnerpotenzen mit hochgestellten Exponenten. Dekaden haben Vorrang; horizontale Beschriftungen halten mindestens 76 SVG-Einheiten Abstand. Unbeschriftete Zwischengitter bleiben sichtbar.
- Laminarer Zweig und Colebrook-Zweig werden zwischen Re 2300 und 4000 gestrichelt fortgesetzt. Die Überblendung ist gepunktet und als Rechenannahme benannt; das Band zeigt einen Zweigvergleich, keine garantierten Grenzen.
- Im Übergang werden beide λ-Werte und im Rohrmodus die beiden Strömungsverluste bei gleichem Durchfluss ausgewiesen. CSV ergänzt die zugehörigen Zweigwerte.
- Zehn Moody-Tests, insgesamt 83 Modell-/Repositorytests und vollständiger statischer Build bestanden. Neue Tests prüfen Colebrook-Residuum, Druckfolgen bei festem Durchfluss und Potenzbeschriftung mit Mindestabstand über alle Zoomstufen.
- Vorschau erfolgreich veröffentlicht: https://189d7aaa.werkzeugdeck.pages.dev/tools/moody-interaktiv/
- Abschließende visuelle Browserprüfung durch Verbindungsabbruch und anschließend nicht verfügbare Ausführungsumgebung blockiert. Diese Nachbesserung wurde daher noch nicht produktiv veröffentlicht.
