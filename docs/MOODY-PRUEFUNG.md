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

## Nachbesserung: Potenzachsen und Übergangsbereich (12. Dezember 2026)

- Zehnerpotenzen mit hochgestellten Exponenten; Dekadenbeschriftung bevorzugt, Zwischengitter erhalten. Horizontale Beschriftungen halten mindestens 76 SVG-Einheiten Abstand. Rauheitswerte am rechten Rand werden mit 18 SVG-Einheiten Mindestabstand und Zuordnungslinien angeordnet.
- Re 2300–4000: laminare Fortsetzung und turbulente Colebrook-Extrapolation separat gestrichelt; Überblendung gepunktet und als Rechenannahme bezeichnet. Das Band bei gewählter Rauheit ist ein Zweigvergleich, keine Sicherheitsgrenze oder Umschlagprognose.
- Bei Übergangsbetriebspunkten Vergleich beider λ-Werte und beim Rohrmodell beider Strömungsverluste bei identischem Durchfluss, zusätzlich in CSV. Theorie und Primärquelle zu laminar-turbulenter Intermittenz ergänzt.
- 83 Modell-/Repositorytests bestanden; nach der abschließenden Abstandskorrektur die zehn Moody-Tests und den vollständigen Build erneut erfolgreich geprüft.
- Browserprüfung in der Vorschau: Re 10⁸, Re 3000, drei Zoomstufen, Übergang im Rohrmodell, Desktop und 390 px Mobilbreite. Keine überlappenden Achsen-/Rauheitsbeschriftungen; kein horizontaler Seitenüberlauf; CSS geladen, korrekte Fachfarbe und 22-px-Aufgabenpiktogramm.
- PNG und SVG des gezoomten Übergangsfalls heruntergeladen und lokal geprüft. PNG 1920 × 1140 px; SVG mit hochgestellten Exponenten, Vektorflächen und separaten Zweigen, ohne Rastereinbettung und nicht endliche Zahlen.
- Geprüfte Vorschau: https://b59183cb.werkzeugdeck.pages.dev/tools/moody-interaktiv/

## Bestätigter Live-Stand der Nachbesserung

- Anwendungscode: `1525f75f8224e0b43d62f854c1ff23f82e679879`; Cloudflare-Produktion `54fa60c3-e500-4a8f-a82d-efb772e579d9`, Status erfolgreich, statisch ohne Functions.
- Abschließende Live-Prüfung am 12. Dezember 2026: Re = 10⁸ und Re = 3000 sowie Zoom bedient. Potenzbeschriftungen und getrennte Übergangszweige vorhanden; bei Re = 3000 und ε/D = 0,001: λ_laminar = 0,02133, λ_Colebrook = 0,04441, Überblendung λ = 0,02985 ausdrücklich als Rechenannahme.
- Desktop und 390 × 844 px Mobilansicht geprüft: kein horizontaler Seitenüberlauf; beide Stylesheets mit geladenen Regeln; Fachfarbe rgb(36, 62, 80); Aufgabenpiktogramm 22 × 22 px. Prüfung im In-App-Browser, ohne Microsoft Edge.
- Zehn Moody-Modelltests abschließend erneut bestanden. Frühere Export- und Buildprüfungen siehe oben.

## Synchronisierte Schieberegler (13. Dezember 2026)

- Zwölf Zahlen-/Reglerpaare: Dichte, Viskosität, Durchmesser, Länge, Durchfluss/Geschwindigkeit, absolute Rauheit, Einzelverluste, Höhe, Druckvorgabe, Rauheitsspanne, Re und relative Rauheit. Zahlenfelder behalten ihre volle Eingabepräzision.
- Logarithmische Skalen für große Wertebereiche; mengenartige Größen erreichen 0. Höhe und Druckvorgabe verwenden eine vorzeichenbehaftete logarithmische Skala um 0. Sichtbare Bereiche und physikalische Wertbeschreibungen für Hilfstechnologien.
- Volumeneinheiten wechseln bei unverändertem physikalischem Durchfluss und unveränderter Reglerposition. Stoff-/Materialvorgaben, Ergebnisse inverser Auslegung und Zurücksetzen synchronisieren beide Eingabewege. Gesuchte Größen sind auch am Regler gesperrt; ungültige Zahlenfelder sperren ihren Regler.
- Vollständiger statischer Build und 85 Modell-/Repositorytests bestanden, darunter Null-/Vorzeichenfälle und physikalisch invariante Volumeneinheiten.
- Browserprüfung der Vorschau: alle zwölf Regler vorhanden; Tastaturänderungen aktualisieren Werte und Berechnung; exakte Eingabe 25,123456789 mm unverändert; Einheit m³/h → L/min erhält Reglerposition; Volumenstrom-, Durchmesser- und Längenauslegung sperren den passenden Regler; Q = 0, negative Höhe, leeres Zahlenfeld, Glycerinvorgabe sowie Re-/Rauheitsendpunkte geprüft.
- Mobil 390 × 844: kein horizontaler Seitenüberlauf, 44 px Reglerhöhe, geladene CSS-Regeln, richtige Fachfarbe, 22-px-Aufgabenpiktogramm. Keine Browserfehler beobachtet. Vorschau: https://dc66f0c5.werkzeugdeck.pages.dev/tools/moody-interaktiv/
