# FEM-Labor 2D – Bedienvorschau

Ziel: Das bestehende FEM-Werkzeug einfacher und prüfbarer bedienen, ohne zusätzliche Physikmodule oder Änderungen des Projektformats. Der veröffentlichte Hauptstand bleibt bis zur Freigabe unverändert.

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
| Laminare Kanalströmung, bestehend | Geschwindigkeitsprofil und Volumenstrom | Für reale Umströmung, Kavität und zeitabhängige Wirbel zusätzlich Netz- und Zeitstudie |

Bestehende IDs und Geometrien für die Regressionsreferenzen bleiben unverändert. Drei neue Beispiele mit analytischen bzw. unabhängigen physikalischen Kontrollen; alle übrigen Modulgrenzen gelten weiterhin.

## Abnahme vor Hauptveröffentlichung

- Benutzerfeedback zum tatsächlichen Arbeitsablauf der Vorschau, besonders zur Kanten-/Körperauswahl und Geometrietransformation.
- Modell-/Referenztests im gemeinsamen Build. Browserprüfung des Workflows (`scripts/check-fem-labor-workflow.cjs`), der bisherigen adaptiven/thermischen Funktionen, des erweiterten CFD-/Exportablaufs sowie Designprüfung bei Desktop- und Mobilbreite.
- Keine Änderung der anderen Werkzeuge, keine neuen Dienste oder Repositories. Vorschau im bestehenden kostenlosen Cloudflare-Pages-Projekt; erst nach Freigabe in den Hauptstand übernehmen.
