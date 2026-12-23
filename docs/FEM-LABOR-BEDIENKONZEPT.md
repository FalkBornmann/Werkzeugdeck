# FEM-Labor 2D – Bedienkonzept

Ziel: Das bestehende FEM-Werkzeug einfacher und prüfbarer bedienen, ohne zusätzliche Physikmodule oder Änderungen des Projektformats. Die freigegebene Bedienvorschau bildet die Grundlage der Überarbeitung.

## Bedienablauf

1. Projekt öffnen, neues Modell anlegen oder ein nach Physik gruppiertes Beispiel laden. Die Beispielbeschreibung nennt Fragestellung und überprüfbare Referenzgröße.
2. Geometrie: persistente Zeichenfläche, Körperliste, formgerechte Werkzeuge und Maße. Position und Außenmaße einer gewählten Kontur numerisch bearbeiten; eine affine Skalierung kann einen Kreis elliptisch machen. Kantenindizes/zugewiesene Randwerte bleiben bei dieser Transformation erhalten. Gespeicherte Gruppen und lokale Netzregeln mit historischen Koordinaten danach prüfen. Polygone mit erstem Punkt, Enter oder Schließen abschließen. Berührende Innenkonturen sind weiterhin ausgeschlossen.
3. Randbedingungen: Kanten zunächst auswählen und anschließend physikbezogen zuweisen. Ein elektrischer Leiter ist ein Gesamtkörper; sein Potential bzw. seine Gesamtladung wird nicht kantenweise angewandt. Netzregeln können dagegen einzelne Leitersegmente betreffen. Noch offene Eingaben sperren Auswahl-, Rechen- und Arbeitsschrittwechsel; die Eingaben explizit übernehmen oder verwerfen. Ein neues Modell enthält ein 100 × 60 mm Rechengebiet mit Standardrandbedingungen, aber keine vorgeschriebenen Temperatur-/Potentialwerte oder mechanische Last/Lagerung.
4. Netz: lokale und globale Verfeinerung, modellabhängige Parameter und Netzprüfung. Keine Änderung des bisherigen Lösers oder der adaptiven Strategie. Geometrische Darstellung ohne veraltete Ergebnisfarben bei Modellbearbeitung.
5. Ergebnisse: Feldanzeige, Auswertung, Netzverlauf und ein gemeinsames Exportmenü. Die Zeitleiste bleibt in der gültigen Ergebnisansicht zugänglich; bei Bearbeitungen wird der alte Verlauf ungültig. Aus der Modellprüfung wird der passende Bearbeitungsschritt geöffnet.

## Neue und kuratierte Beispielmodelle

| Beispiel | Erwartung / Prüfung | Einschränkung |
| --- | --- | --- |
| Homogenes Feld, bestehend | 100 V über 100 mm: 1 kV/m | Idealisierte isolierte Randflächen |
| Neuer Plattenkondensator | Dünne 3 × 30 mm Leiter, R = 1 mm, Spalt 8 mm, 100/0 V. In Spaltmitte etwa 50 V und 12,5 kV/m. Konvergenz, Ladungsbilanz und Konturtreue geprüft. | Endliche Platten und isolierter Außenrand; keine exakte unendliche-Platten-Kapazität |
| Neue Wärmeleitungswand | k = 2 W/(m K), 100 mm, 100/20 °C: 60 °C in der Mitte und 1600 W/m² | Keine Strahlung/Kopplung |
| Wärmeübergang, bestehend | h = 25 W/(m² K), Umgebung 20 °C, Oberflächentemperatur 55,56 °C; 888,89 W/m² | Konstantes h |
| Neue Zugplatte mit Bohrung | Aluminium-ähnlich, 100 × 60 × 10 mm, Bohrung Ø10 mm, links eingespannt, rechts 1 MPa. 600 N Kraft und entsprechende Reaktion, Spannungsüberhöhung nahe Loch. Probe 1 mm außerhalb der theoretischen Bohrung mit zusätzlicher Netzstufe verglichen. | Endliche Platte, nicht die unendliche Kirsch-Lösung |
| Neuer Kanal – Re 100 | L = 100 mm, H = 20 mm, Tiefe 10 mm; mittlere Einlassgeschwindigkeit 0,075 m/s, Scheitelwert 0,1125 m/s, Volumenstrom 15 ml/s, theoretischer Druckverlust 0,00405 Pa | Voll entwickelte ebene Strömung; keine Einlaufstrecke |
| Neue Zylinderumströmung – Re 20 | Zylinder-Ø 6 mm, mittlere Einlassgeschwindigkeit 0,05 m/s; Ein-/Auslassbilanz, örtliche Netzverfeinerung | Kein validierter Kraftbenchmark; Netz- und Gebietsgrößenstudie |
| Langsame Kanalströmung, langsame Hindernisumströmung, Kavität und zeitabhängiger Zylinder, bestehend | Geschwindigkeitsprofil, Volumenstrom bzw. qualitative Strömungsstrukturen | Für Umströmung, Kavität und zeitabhängige Wirbel Netz- und Zeitstudie |

Bestehende IDs und Geometrien für die Regressionsreferenzen bleiben unverändert. Fünf neue Beispiele mit analytischen bzw. unabhängigen physikalischen Kontrollen. Die CFD-Ressourcengrenze wurde auf 18.000 gekoppelte Freiheitsgrade erhöht. Ab mehr als 9.000 weist die Modellprüfung auf höheren Speicherbedarf und längere Rechenzeiten hin. Das Limit ist keine Genauigkeits- oder Konvergenzzusage. Die übrigen Modulgrenzen bleiben erhalten.

## Abnahme und Veröffentlichung

- Freigabe der Bedienvorschau; zusätzliche Regression gegen versehentlichen Wechsel bei offener Polygonkontur.
- Modell-/Referenztests im gemeinsamen Build. Browserprüfung des Workflows (`scripts/check-fem-labor-workflow.cjs`), der bisherigen adaptiven/thermischen Funktionen, des erweiterten CFD-/Exportablaufs sowie Designprüfung bei Desktop- und Mobilbreite.
- Keine Änderung der anderen Werkzeuge, keine neuen Dienste oder Repositories. Veröffentlichung im bestehenden kostenlosen Cloudflare-Pages-Projekt.

## Prüfung der erhöhten CFD-Grenze

- Referenzkanal mit 17.046 gekoppelten Freiheitsgraden (1.938 Knoten des Drucknetzes, 3.679 Dreiecke, kleinster Winkel ca. 32°), stationäres Stokes-Modell, Re = 0,5: 19,8 s beim lokalen Testlauf, relative Massenbilanzabweichung 2,05·10⁻¹¹, maximaler Geschwindigkeitsfehler an neun Proben 4,4·10⁻¹³ m/s. Ressourcenwarnung ohne Sperre.
- Derselbe Kanal mit Navier–Stokes und Re = 100: 29,45 s im separaten lokalen Testlauf, relative Massenbilanzabweichung 7,40·10⁻¹², maximaler Geschwindigkeitsfehler 2,42·10⁻¹¹ m/s. Prozessspeicher (RSS) nach dem Lauf ca. 1,05 GB; insbesondere auf Mobilgeräten ist eine geringere Netzstufe sinnvoll.
- Modell mit 23.807 Freiheitsgraden: Modellprüfung und Solver lehnen konsistent ab.
- Insgesamt 119 Modell- und Repositorytests bestanden. Die numerische Referenz ist kein allgemeingültiger Leistungs- oder Genauigkeitsnachweis für große, nichtlineare oder zeitabhängige Modelle.

## Ergänzende Abnahme: Netzdiagnose, Netzstudie, Messungen und Projektwiederherstellung

- Netzdiagnose zeigt den kleinsten Winkel (unter 8°, unter Ziel, Ziel erreicht) oder die längste Kante jedes Dreiecks, tatsächliche Freiheitsgrade und Größenstatistik je Materialbereich. Die Anzeige ersetzt keine Fehlerabschätzung; die Ressourcengrenze misst Unbekannte vor Randwertelimination.
- Stationäre Netzstudie mit zwei oder drei Zielgrößen auf unveränderter Geometrie und Randbedingungen. Bestehende lösungsadaptive Elektrostatik wird dafür nur geometrisch verfeinert. Geometrisch neu aufgebaute Netze sind nicht zwingend geschachtelt; wenn Mittel- oder Maximalgröße nicht monoton fallen, wird das kenntlich gemacht. Das Instrument setzt die erhaltene Lösung nicht automatisch als neues Projekt ein. Zeitabhängige Netzstudien benötigen eine separate Zeitschrittuntersuchung.
- Re-100-Kanal: 86 → 163 → 456 Dreiecke, 485 → 844 → 2.255 Freiheitsgrade, Druckspanne 0,00405 Pa auf allen Stufen. Plattenkondensator, Faktor 0,7: 1.690 → 1.861 Dreiecke, maximale Kantenlänge 10,63 → 7,91 mm, Kapazitätsänderung 0,0111 %. Die mittlere längste Kante kann wegen der Verteilung lokaler kleiner Elemente steigen; die Flächenbezugsgröße sinkt von 2,151 auf 2,050 mm. Diese Vergleiche sind keine allgemeine Genauigkeitszusage.
- Messpunkte und geradlinige Profile bleiben in Projekt und lokaler Sicherung erhalten. Analytische Tests für alle vier Physikmodule; Lücken an Ausschnitten und außerhalb des Rechengebiets werden nicht überbrückt. CSV, echtes Vektor-SVG und PNG geprüft; Einheitenwechsel und Zeitpunkt folgen dem Modell.
- Große Rechenfälle: im eigenständigen Chromium-Rechenworker bei Re = 100 **17.493 gekoppelte Freiheitsgrade**, 3.770 Dreiecke, 1.991 Druckknoten, 33,2 s. Die Vorschau hält oberhalb von 9.000 mit Ressourcenhinweis an und erlaubt ausdrückliches Fortsetzen. Ein Netz über 18.000 Freiheitsgraden wird vor der Lösung gesperrt.
- Modellbaum und lokale Wiederherstellung: Auswahl, Entwurfsschutz, explizite Wiederherstellung/Verwerfen nach Reload, erhaltene Messgeometrien und keine alten Ergebnisfelder geprüft. Pro Browser ausschließlich lokale Sicherung validierter Projektdaten (höchstens 2 MB); JSON-Projektdatei weiterhin empfohlen.
- **136 Modell- und Repositorytests bestanden.** Chromium-Prüfungen `check-fem-labor-quality.cjs`, `check-fem-labor-measurements.cjs`, `check-fem-labor-tree-recovery.cjs`, `check-fem-labor-workflow.cjs`, `check-fem-labor-adaptive.cjs`, `check-feldlabor-extended.cjs` und Designprüfung mit 1440/390 px erfolgreich. Prüfung umfasst Ressourcenabbruch, Video-Wiedergabe und Exportabbruch. Keine neuen Dienste, keine Änderungen an Moody interaktiv.
