# 2D-Feldlabor – vier unabhängige Physikmodule

Allgemeines ebenes Feldwerkzeug im gemeinsamen Repository `FalkBornmann/Werkzeugdeck`. Einstieg nach dem gemeinsamen Build: `/tools/feldlabor/`.

## Verfügbar

- Unabhängige Module für Elektrostatik, stationäre Wärmeleitung, lineare Elastizität und stationäre laminare Luftströmung. Keine Kopplung.
- Mechanik: ebener Spannungs-/Dehnungszustand, E/ν, Volumenkräfte, Verschiebungen, Rollenlager, Flächenlasten und Druck; Von-Mises-Spannung, Lagerreaktionen, Kraft-/Momentenbilanz und ausdrücklich überhöhte Kontur.
- CFD: inkompressible Navier–Stokes-Gleichungen (Lehrbereich Re ≤ 100) und Stokes-Gleichungen (Re ≤ 1), bezogen auf maximale Geschwindigkeit und größte Modellabmessung. Quadratische Geschwindigkeit und linearer Druck; Einlassprofile, Haftwände, natürlicher Druckauslass, globaler Massen- und lokaler Divergenzindikator.
- Randbedingungen: Kanten durch einfache Klicks sammeln, auch über mehrere Konturen; Klick wiederholt = abwählen. Kantenliste mit Checkboxen und Auswahl glatter Konturketten. Benannte Gruppen speichern Kanten samt Konturstand und erkennen veraltete Zuordnungen. Gemischte Bedingungen werden ausdrücklich angezeigt; die gemeinsame Zuweisung ist ein rückgängig machbarer Schritt. Sichtbare Kürzel und Last-/Geschwindigkeitspfeile in Grafik und Export.
- Getrennte Arbeitsschritte Geometrie, Randbedingungen und Ergebnisse. Modellprüfung mit anklickbaren Meldungen und Kantenmarkierung für fehlende Referenzen, unvollständige Lagerungen, Eckkonflikte, Strömungsgrenzen und veraltete Netzregeln. Ungültige Konturvorschläge werden markiert, aber nicht als gültiges Modell übernommen.
- Rechtecke, polygonal angenäherte Kreise und freie Polygone; maßhaltige Eingabe und bearbeitbare Konturpunkte, Rasterfang, Zoom, Verschieben, Rückgängig/Wiederholen.
- Ein äußeres Gebiet, vollständig innenliegende Materialien und Ausschnitte. Konturen dürfen sich weder berühren noch schneiden. Verschachtelte Materialien sind möglich; Bereiche innerhalb eines Ausschnitts nicht.
- Eigene Randbedingungen je Modul: feste Werte, vorgegebene Zuflüsse/Randladungen; bei Wärme zusätzlich vorgegebener Wärmeübergang. Keine physikalische Kopplung.
- SVG-Konturimport mit Gruppen-Transformationen, Formen und einzelnen geschlossenen Pfaden; Kurven werden segmentweise abgetastet. Zusammengesetzte Unterpfade vorher zerlegen. Referenzmaßstab ausdrücklich festlegen.
- ASCII-DXF: geschlossene LWPOLYLINE ohne Bulge, geschlossene LINE-Ketten, CIRCLE. Keine Blöcke, Splines, Bögen, 3D-Daten oder alte POLYLINE-Entitäten. Importvorschau mit Maßen und ausdrücklicher Übernahme.
- Versionierte JSON-Projekte, Punktabfrage, Randreaktionen, Quellen-/Randbilanz, Solver-Residuum und Vergleich einer feineren Netzstufe.
- Lokale PNG-/SVG-Ausgabe des gewählten Darstellungszustands, CSV mit Knoten und elementweisen Feldern. Kein automatisches Offlinepaket.
- Eigener Lernweg „Feldsimulation“, Wärme- und Werkstofftheorieintegration und zutreffende Datenverarbeitungshinweise. FEM ist das Verfahren; CFD ist das Anwendungsgebiet Strömung und verwendet hier ebenfalls FEM.

## Rechenkern und Grenzen

Earcut 3.0.2 (lokal mitgeliefert, ISC; unveränderter Upstream-Code mit Herkunftskommentar) trianguliert zunächst validierte Konturen. T-Verbindungen werden beseitigt. Im neuen Standard steuern globale Basisgröße, Netzstufe und lokale Regeln die konforme Rot-Grün-Teilung. Regeln gelten für ausgewählte Kanten oder ganze Bereiche; eine Übergangsweite führt zur globalen Größe zurück. Lokale Diagonalwechsel und qualitätsgeprüfte innere Knotenglättung verbessern Winkel. Konturen und Materialgrenzen bleiben erhalten. Flächenbilanz und offene Innenkanten werden geprüft. Der Zielwinkel ist keine Garantie; scharfe Konturen können kleinere Winkel erzwingen. Unterschreitungen erscheinen orange in der Netzansicht. Jede Netzstufe halbiert die eingestellte Basisgröße. Alte Projekte behalten die bisherige gleichmäßige Verfeinerung.

Eigene skalare lineare FEM; sparse Matrix, Jacobi-vorkonditionierter konjugierter Gradient, relatives Residuum 1e-10, maximal 5000 Iterationen. Modellgrenzen: 20 Bereiche, 800 Konturpunkte, 32000 Dreiecke, 15000 Knoten; Dateien maximal 2 MB. Lokale Diagonalwechsel verbessern Netzwinkel innerhalb eines Materials, ohne die Kontur zu ändern; eine vollständige Qualitätsvernetzung ersetzen sie nicht. Ein Worker hält Berechnungen von der Oberfläche getrennt und kann beendet werden. Keine externen Laufzeitabrufe, Konten oder kostenpflichtigen Rechendienste.

Materialwerte sind isotrop und innerhalb eines Bereichs konstant. Elektrostatik berücksichtigt lineare Dielektrika und vorgegebene Raumladungen; keine elektrische Leitung oder zeitabhängige Aufladung. Wärmeleitung ist stationär, ohne Strahlung/Phasenwechsel; h wird vorgegeben. Eindeutige Referenzen und nicht widersprüchliche Randwerte sind erforderlich. Reaktionen an gemeinsamen Randknoten werden für einzelne Kanten anteilig verteilt.

Mechanik: standardmäßig quadratische P2-Sechsknoten-Dreiecke mit Siebenpunktquadratur, linear veränderlicher Spannung und konsistenter Randlastintegration; optional weiterhin P1 mit konstanter Verzerrung. Punktabfrage und verformte Kontur berücksichtigen den quadratischen Ansatz, CSV enthält alle Mittelknoten und sechs Elementknoten. Spannungen im CSV sind am Schwerpunkt ausgewertet, angezeigte Maxima abgetastet. Sparse-PCG, maximal 30.000 Verschiebungsfreiheitsgrade. Rangprüfung der drei Starrkörperbewegungen. Kleine Verformungen, keine Plastizität und kein Kontakt; −1 < ν < 0,49. Im ebenen Dehnungszustand geht σz = ν(σx + σy) in die Von-Mises-Spannung ein.

Strömung: Taylor-Hood-P2/P1, Siebenpunktquadratur, Grad-Div-Faktor 1, dimensionslose Skalierung, Picard/GMRES mit Blockvorkonditionierung: ILU(0) für den Geschwindigkeitsblock und ein angenähertes Druck-Schur-Komplement. CSR-Matrixprodukte werden wiederverwendet. Lineare Toleranz 1e-13 im vorkonditionierten System, zusätzliche unskalierte Residuumkontrolle. Höchstens 35 Picard-Schritte mit Unterrelaxation 0,7; maximal 1.800 GMRES-Schritte je Teilproblem. Höchstens 9.000 gekoppelte Freiheitsgrade. Keine Turbulenz, Kompressibilität, thermischer Auftrieb oder zeitabhängige Wirbelablösung. Ausschnitte sind undurchströmte Hindernisse; Innenmaterialien dort vor der Berechnung in Ausschnitte umstellen. Ein natürlicher Druckauslass setzt nicht unabhängig jeden Druckknoten auf einen festen Wert. Geschwindigkeit wird quadratisch abgefragt und mit allen Kantenmitten exportiert. Bei großer lokaler Divergenz trotz geschlossener Gesamtbilanz bleibt eine Netzstudie erforderlich.

Projektformat Version 3 speichert alle vier Module, Elementordnung, Netzparameter, lokale Regeln und Kantengruppen. Version 1 und 2 werden beim Öffnen erweitert und behalten ihre ursprüngliche gleichmäßige Vernetzung und P1-Mechanik. Der Netzvergleich unterstützt auch nicht verschachtelte Netze durch Auswertung der feineren Lösung an den gröberen Knoten. Die Modelle sind ausschließlich stationär, daher gibt es keine Simulationszeitleiste und keinen Videoexport.

## Lokal prüfen und öffnen

Im Repository-Wurzelverzeichnis:

```powershell
node --test tests/*.test.mjs
node scripts/build.mjs
node scripts/serve-feldlabor.cjs
```

Dann `http://127.0.0.1:8898/tools/feldlabor/` öffnen. ES-Module und Worker benötigen HTTP; die HTML-Datei nicht direkt über `file://` öffnen. Der Server lauscht ausschließlich auf 127.0.0.1 und verändert keine Dateien.

Browserprüfungen verwenden einen eigenständigen Chromium-Testbrowser, niemals Microsoft Edge:

```powershell
node scripts/check-feldlabor.cjs
node scripts/check-design.cjs
```

`WERKZEUGDECK_PLAYWRIGHT` kann auf ein vorhandenes Playwright-Paket zeigen, `EIS_BROWSER` auf den Chromium-Testbrowser. Keine Installation oder Aktivierung von Actions, Codespaces, Packages, Git LFS oder kostenpflichtigen Diensten. Builds und Tests lokal; Veröffentlichung nur als geprüfter statischer Build auf Cloudflare Pages Free. Siehe zentrale AGENTS.md und docs/GITHUB-ORGANISATION.md.

## Prüfstand der Erweiterung vom 11. Dezember 2026

63 Modell- und Repositorytests bestanden; gemeinsamer statischer Build bestanden. Die neuen Tests prüfen Kantensammlung über mehrere Konturen, gemischte Bedingungen, atomare Zuweisung, Gruppenrundlauf und veraltete Referenzen, globale/lokale Netzgrößen, Konformität, Modellmeldungen, quadratische Mechanik und Blockvorkonditionierung. Ein quadratisches Verschiebungsfeld unter konstanter Volumenkraft wird auf zwei P2-Elementen exakt reproduziert. Im schlanken Kragträgerfall beträgt die Abweichung zur Balkenreferenz etwa 0,45 %, gegenüber etwa 90 % mit P1 auf demselben groben Netz. Das ist eine Referenzprüfung dieses Falls, keine allgemeine Genauigkeitsgarantie.

Der bisherige Hindernisfall mit gleichmäßiger Vernetzung benötigt etwa 872 statt zuvor 8.651 GMRES-Iterationen. Die globale Massenbilanz schließt weiterhin; lokale Divergenz und Netzabhängigkeit bleiben gesondert zu prüfen. Einzelheiten und der jeweilige Veröffentlichungsstand stehen im [Prüfprotokoll](../../docs/FELDLABOR-PRUEFUNG.md).

## Weitere Ausbauschritte

1. Reale SVG-/DXF-Beispiele und komfortablere Punktbearbeitung prüfen.
2. Materialbereiche mit gemeinsamen äußeren Kanten ermöglichen.
3. Schnittprofile, Isolinien, manuelle Farbskala und Fallvergleich.
4. Weitere unabhängige Referenzen für Kerben und Strömung. Keine Kopplung vorgesehen.

Veröffentlicht und live geprüft: https://werkzeugdeck.pages.dev/tools/feldlabor/ . Produktion `fbc1af56-d35d-405e-902b-2c0808020aa6`, geprüfte Vorschau `1b021b5e-b475-4c0a-b338-4054e8fd11a9`. 20 Desktop-/Mobilprüfungen aller Tool-Einstiege und die neuen Bedienwege bestanden; PNG/SVG/P2-CSV heruntergeladen und geprüft. Die lokale Playwright-Suite ist vorbereitet, konnte in dieser Umgebung wegen blockiertem Loopback nicht ausgeführt werden.
