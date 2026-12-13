# 2D-Feldlabor

Vier unabhängige ebene Physikmodule im gemeinsamen Repository FalkBornmann/Werkzeugdeck. Öffentlicher Einstieg: /tools/feldlabor/.

## Aktueller Stand

- Elektrostatik: mehrere eigene Elektroden, geerdete Körper und Dielektrika in einem größeren Rechengebiet. Potentialfreie Leiter mit vorgegebener Gesamtladung; das gemeinsame Potential wird berechnet. Isolierender Außenrand, geerdete Umhüllung oder ausdrücklich angenäherter Robin-Fernfeldrand.
- Stationäre Wärmeleitung mit Materialgebieten, Quellen, Randwerten, Flüssen und vorgegebenem Wärmeübergang.
- Mechanik: lineare Elastizität, ebene Spannung/Dehnung, quadratische P2- oder ältere P1-Elemente, Lager, Verschiebungen, Druck und Flächenlasten; Von-Mises-Spannung, überhöhte Kontur und Reaktionen.
- Strömung: inkompressible Navier–Stokes-Gleichungen, stationär oder zeitabhängig; Taylor–Hood P2/P1, Grad-Div und residualbasierte SUPG-Stabilisierung. Keine feste Reynolds-Obergrenze in Navier–Stokes. Die ausdrücklich gewählte Stokes-Näherung bleibt auf Kriechströmung begrenzt.
- Reynolds-Bezug mit sichtbarer Länge und mittlerer oder maximaler Einlassgeschwindigkeit. Körperabmessung, Kanalhöhe oder eigene Länge. Die interne numerische Skalierung bleibt davon getrennt.
- Umschaltbare Längen-, Geschwindigkeits-, Druck-, Viskositäts-, Zeit- und Potentialeinheiten. Projektwerte bleiben intern SI. Eingaben und Zeichnungsachsen rechnen sich beim Wechsel um.
- BE/BDF2-Zeitintegration, automatische Schrittverkleinerung nach lokalem Transportmaß und Konvergenz, gespeicherte tatsächliche Zeitpunkte, feste gemeinsame Zeitsteuerung und lokaler Videoexport. Bis 4.000 interne Schritte und ungefähr 60 gespeicherte Zustände.
- Kanten mit einzelnen Klicks sammeln, auch über mehrere Konturen; benannte Gruppen und gemeinsame Zuweisung. SVG-/ASCII-DXF-Konturimport, maßechte Grundformen, freie Polygone, Konturpunkte, Zoom, Rückgängig/Wiederholen.
- Freie konturtreue Delaunay-Vernetzung mit globaler/lokaler Größe, Off-Center-/Umkreispunkten, Randsegmentteilung und qualitätsgeprüfter Glättung ohne Hintergrundraster. Zielwinkel standardmäßig 20°; neue Qualitätsnetze unter 8° werden nach Reparaturversuchen zurückgewiesen.
- PNG und echtes Vektor-SVG bilden den gewählten Zustand ab. Ergebnis- und Zeitreihen-CSV separat. Video entsteht lokal als tatsächlich unterstütztes WebM/MP4, ohne Kamera oder Mikrofon.

- Elektrostatik: getrennt schaltbare Feldlinien mit Richtungspfeilen und Äquipotentiallinien mit frei wählbarem Δφ und φ₀. Einheitenwechsel und Projektdateien erhalten die SI-Werte; PNG/SVG übernehmen dieselbe Ansicht. Linien folgen dem gelösten P1-Feld, ohne Glättung über Materialgrenzen; Startabstände sind keine Flussgewichtung.

## Grenzen

Re ≈ 2300 ist ein Orientierungswert für runde Rohrströmung, keine universelle Umschaltgrenze beliebiger 2D-Geometrien. Es gibt kein Turbulenzmodell. Eine konvergierte Rechnung und geschlossene Gesamtbilanz bestätigen keine räumliche oder zeitliche Auflösung. Netz, Zeit, örtliche Divergenz und Lage künstlicher Ränder unabhängig prüfen.

Analytische Kanalprofile sind bei Re 1000 und 2300 geprüft; dies zertifiziert keine Hindernisumströmung bei diesen Werten. Die Kavität bei Re 1000 ist eine numerische Demonstration. Das Zylinderbeispiel bei Re 100 ist ein kompakter Anlauf, kein validierter periodischer DFG-Kraftbenchmark.

Konstante isotrope Stoffwerte, keine Kopplung der Module, keine Kompressibilität, Plastizität, Kontakt-, Korona- oder Durchschlagsberechnung. Konturen dürfen sich nicht berühren oder schneiden. Leiter sind nicht vernetzte Innenkörper. Die Robin-Fernfeldoption ist nur eine Näherung für abklingende Felder; netto geladene ebene Systeme erfordern besondere Randprüfung.

Ressourcen: 20 Bereiche, 800 Konturpunkte, 32.000 Dreiecke; skalare Module 15.000 Knoten, Mechanik 30.000 und CFD 9.000 gekoppelte Freiheitsgrade. Dateien höchstens 2 MB. Projektformat 4 liest Versionen 1–3; alte Projekte behalten gleichmäßige Vernetzung und P1-Mechanik.

## Prüfung und Veröffentlichung

81 Modell-/Repositorytests im gemeinsamen Build einschließlich Moody interaktiv. Browserregression: scripts/check-feldlabor-extended.cjs prüft den vollständigen Build in eigenständigem Chromium mit lokal beantworteten Asset-Anfragen ohne Netzwerk. Sie umfasst alle Tool-Einstiege auf Desktop/Mobilgeräten, Einheiten, Re 2300, Körpereditor, Qualitätsnetz, Zeitsteuerung, Bild-/Datenexporte und Video einschließlich unabhängiger Wiedergabe, Abbruch und Fehlerfällen.

Prüfprotokoll: docs/FELDLABOR-PRUEFUNG.md. Tests und Builds lokal; vollständiger statischer Build auf dem bestehenden Cloudflare Pages Free. Kein kostenpflichtiger Rechendienst, keine GitHub Actions und kein automatisches Offlinepaket. Fachtheorie und Quellen stehen im Werkzeug sowie unter /bereiche/feldsimulation/theorie/.

Die Erweiterung mit freiem Netz und elektrischen Linien ist in einer Cloudflare-Vorschau bereitgestellt. 88 lokale Modell-/Repositorytests und der vollständige statische Build sind bestanden; Browser-, Mobil- und Downloadprüfung dieser Erweiterung stehen nach Verbindungsabbruch noch aus. Einzelheiten: docs/FELDLABOR-NETZ-FELDLINIEN.md.

Abschluss am 13. Dezember 2026: Browser-, Mobil- und Grafikdownloadprüfungen erfolgreich; integrierter vollständiger Build und 90 Modell-/Repositorytests bestanden. Aktueller Prüfstand: docs/FELDLABOR-NETZ-FELDLINIEN.md.
