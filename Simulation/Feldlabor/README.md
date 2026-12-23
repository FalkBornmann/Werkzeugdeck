# FEM-Labor 2D

Vier unabhängige ebene Physikmodule im gemeinsamen Repository FalkBornmann/Werkzeugdeck. Öffentlicher Einstieg: /tools/feldlabor/.

## Aktueller Stand

- Bedienung über vier Arbeitsschritte: Geometrie, Randbedingungen, Netz und Ergebnisse. Die Zeichenfläche und Körperauswahl bleiben beim Modellieren sichtbar. Numerische Konturposition und Abmessungen, Mehrfachauswahl sowie benannte Kantengruppen; elektrische Leiterwerte werden am gesamten Leiter gesetzt. Offene Eingaben und unvollständige Polygone müssen übernommen bzw. abgeschlossen oder verworfen werden, bevor ein anderes Modell geladen werden kann.
- Beispiele sind nach physikalischer Fragestellung gruppiert. Neue Referenzmodelle: abgerundeter Plattenkondensator, eindimensionale Wärmeleitungswand, Zugplatte mit Bohrung, ebener Kanal (Re 100) und Zylinderumströmung (Re 20). Die Beschreibungen nennen überprüfbare Referenzgrößen und Grenzen.
- Elektrostatik: mehrere eigene Elektroden, geerdete Körper und Dielektrika in einem größeren Rechengebiet. Potentialfreie Leiter mit vorgegebener Gesamtladung; das gemeinsame Potential wird berechnet. Isolierender Außenrand, geerdete Umhüllung oder ausdrücklich angenäherter Robin-Fernfeldrand.
- Stationäre Wärmeleitung mit Materialgebieten, Quellen, Randwerten, Flüssen und vorgegebenem Wärmeübergang. Berechnungshilfe: mittlerer Wärmeübergang einer frei von Luft umgebenen senkrechten Platte in ruhender trockener Luft nach Churchill–Chu; Stoffwerte bei Filmtemperatur, h ausdrücklich als konstante Randbedingung übernehmen. Keine automatische thermische Kopplung.
- Mechanik: lineare Elastizität, ebene Spannung/Dehnung, quadratische P2- oder ältere P1-Elemente, Lager, Verschiebungen, Druck und Flächenlasten; Von-Mises-Spannung, überhöhte Kontur und Reaktionen.
- Strömung: inkompressible Navier–Stokes-Gleichungen, stationär oder zeitabhängig; Taylor–Hood P2/P1, Grad-Div und residualbasierte SUPG-Stabilisierung. Keine feste Reynolds-Obergrenze in Navier–Stokes. Die ausdrücklich gewählte Stokes-Näherung bleibt auf Kriechströmung begrenzt.
- Reynolds-Bezug mit sichtbarer Länge und mittlerer oder maximaler Einlassgeschwindigkeit. Körperabmessung, Kanalhöhe oder eigene Länge. Die interne numerische Skalierung bleibt davon getrennt.
- Umschaltbare Längen-, Geschwindigkeits-, Druck-, Viskositäts-, Zeit- und Potentialeinheiten. Projektwerte bleiben intern SI. Eingaben und Zeichnungsachsen rechnen sich beim Wechsel um.
- BE/BDF2-Zeitintegration, automatische Schrittverkleinerung nach lokalem Transportmaß und Konvergenz, gespeicherte tatsächliche Zeitpunkte, feste gemeinsame Zeitsteuerung und lokaler Videoexport. Bis 4.000 interne Schritte und ungefähr 60 gespeicherte Zustände.
- Kanten mit einzelnen Klicks sammeln, auch über mehrere Konturen; benannte Gruppen und gemeinsame Zuweisung. SVG-/ASCII-DXF-Konturimport, maßechte Grundformen, freie Polygone, abgerundete Rechtecke mit Radius, Konturpunkte, Zoom, Rückgängig/Wiederholen.
- Freie konturtreue Delaunay-Vernetzung mit globaler/lokaler Größe, Off-Center-/Umkreispunkten, Randsegmentteilung und qualitätsgeprüfter Glättung ohne Hintergrundraster. Zielwinkel standardmäßig 20°; neue Qualitätsnetze unter 8° werden nach Reparaturversuchen zurückgewiesen.
- Geometrieabhängige Vernetzung und für Elektrostatik zusätzlich adaptive Verfeinerung anhand eines flussgewichteten Residuenindikators. Durchläufe und Abbruchgrund sind auswertbar; kein zertifizierter punktweiser Fehler. Frühere Netzverfahren bleiben verfügbar.
- Elektrostatik: getrennt schaltbare Feldlinien mit Richtungspfeilen und Äquipotentiallinien mit frei wählbarem Δφ und φ₀. Einheitenwechsel und Projektdateien erhalten die SI-Werte; PNG/SVG übernehmen dieselbe Ansicht. Linien folgen dem gelösten P1-Feld, ohne Glättung über Materialgrenzen; Startabstände sind keine Flussgewichtung.
- PNG und echtes Vektor-SVG bilden den gewählten Zustand ab. Ergebnis- und Zeitreihen-CSV separat. Video entsteht lokal als tatsächlich unterstütztes WebM/MP4, ohne Kamera oder Mikrofon.

## Grenzen

Re ≈ 2300 ist ein Orientierungswert für runde Rohrströmung, keine universelle Umschaltgrenze beliebiger 2D-Geometrien. Es gibt kein Turbulenzmodell. Eine konvergierte Rechnung und geschlossene Gesamtbilanz bestätigen keine räumliche oder zeitliche Auflösung. Netz, Zeit, örtliche Divergenz und Lage künstlicher Ränder unabhängig prüfen.

Analytische Kanalprofile sind bei Re 1000 und 2300 geprüft; dies zertifiziert keine Hindernisumströmung bei diesen Werten. Die Kavität bei Re 1000 ist eine numerische Demonstration. Das Zylinderbeispiel bei Re 100 ist ein kompakter Anlauf, kein validierter periodischer DFG-Kraftbenchmark.

Konstante isotrope Stoffwerte, keine Kopplung der Module, keine Kompressibilität, Plastizität, Kontakt-, Korona- oder Durchschlagsberechnung. Konturen dürfen sich nicht berühren oder schneiden. Leiter sind nicht vernetzte Innenkörper. Die Robin-Fernfeldoption ist nur eine Näherung für abklingende Felder; netto geladene ebene Systeme erfordern besondere Randprüfung.

Ressourcen: 20 Bereiche, 800 Konturpunkte, 32.000 Dreiecke; skalare Module 15.000 Knoten, Mechanik 30.000 und CFD 18.000 gekoppelte Freiheitsgrade. Oberhalb von 9.000 gekoppelten CFD-Freiheitsgraden warnen Modellprüfung und Dokumentation vor höherem Zeit- und Speicherbedarf. Die Ressourcengrenze garantiert keine Konvergenz. Dateien höchstens 2 MB. Projektformat 4 liest Versionen 1–3; alte Projekte behalten gleichmäßige Vernetzung und P1-Mechanik.

## Prüfung und Veröffentlichung

119 Modell-/Repositorytests im gemeinsamen Build, einschließlich der fünf neuen Referenzbeispiele und eines stationären Stokes-Kanals mit 17.046 gekoppelten Freiheitsgraden. Browserprüfung: scripts/check-fem-labor-workflow.cjs (Bedienablauf, Zeichenentwürfe, neue CFD-Beispiele, Desktop/Mobil); scripts/check-fem-labor-adaptive.cjs (adaptives Netz, Indikator, PNG/SVG/CSV, Wärmeübergang, Desktop/Mobil). Browserregression: scripts/check-feldlabor-extended.cjs prüft den vollständigen Build in eigenständigem Chromium mit lokal beantworteten Asset-Anfragen ohne Netzwerk. Sie umfasst alle Tool-Einstiege auf Desktop/Mobilgeräten, Einheiten, Re 2300, Körpereditor, Qualitätsnetz, Zeitsteuerung, Bild-/Datenexporte und Video einschließlich unabhängiger Wiedergabe, Abbruch und Fehlerfällen.

Prüfprotokoll: docs/FELDLABOR-PRUEFUNG.md. Tests und Builds lokal; vollständiger statischer Build auf dem bestehenden Cloudflare Pages Free. Kein kostenpflichtiger Rechendienst, keine GitHub Actions und kein automatisches Offlinepaket. Fachtheorie und Quellen stehen im Werkzeug sowie unter /bereiche/feldsimulation/theorie/.
