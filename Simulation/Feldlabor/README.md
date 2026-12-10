# 2D-Feldlabor – vier unabhängige Physikmodule

Allgemeines ebenes Feldwerkzeug im gemeinsamen Repository `FalkBornmann/Werkzeugdeck`. Einstieg nach dem gemeinsamen Build: `/tools/feldlabor/`.

## Verfügbar

- Unabhängige Module für Elektrostatik, stationäre Wärmeleitung, lineare Elastizität und stationäre laminare Luftströmung. Keine Kopplung.
- Mechanik: ebener Spannungs-/Dehnungszustand, E/ν, Volumenkräfte, Verschiebungen, Rollenlager, Flächenlasten und Druck; Von-Mises-Spannung, Lagerreaktionen, Kraft-/Momentenbilanz und ausdrücklich überhöhte Kontur.
- CFD: inkompressible Navier–Stokes-Gleichungen (Lehrbereich Re ≤ 100) und Stokes-Gleichungen (Re ≤ 1), bezogen auf maximale Geschwindigkeit und größte Modellabmessung. Quadratische Geschwindigkeit und linearer Druck; Einlassprofile, Haftwände, natürlicher Druckauslass, globaler Massen- und lokaler Divergenzindikator.
- Rechtecke, polygonal angenäherte Kreise und freie Polygone; maßhaltige Eingabe und bearbeitbare Konturpunkte, Rasterfang, Zoom, Verschieben, Rückgängig/Wiederholen.
- Ein äußeres Gebiet, vollständig innenliegende Materialien und Ausschnitte. Konturen dürfen sich weder berühren noch schneiden. Verschachtelte Materialien sind möglich; Bereiche innerhalb eines Ausschnitts nicht.
- Eigene Randbedingungen je Modul: feste Werte, vorgegebene Zuflüsse/Randladungen; bei Wärme zusätzlich vorgegebener Wärmeübergang. Keine physikalische Kopplung.
- SVG-Konturimport mit Gruppen-Transformationen, Formen und einzelnen geschlossenen Pfaden; Kurven werden segmentweise abgetastet. Zusammengesetzte Unterpfade vorher zerlegen. Referenzmaßstab ausdrücklich festlegen.
- ASCII-DXF: geschlossene LWPOLYLINE ohne Bulge, geschlossene LINE-Ketten, CIRCLE. Keine Blöcke, Splines, Bögen, 3D-Daten oder alte POLYLINE-Entitäten. Importvorschau mit Maßen und ausdrücklicher Übernahme.
- Versionierte JSON-Projekte, Punktabfrage, Randreaktionen, Quellen-/Randbilanz, Solver-Residuum und Vergleich einer feineren Netzstufe.
- Lokale PNG-/SVG-Ausgabe des gewählten Darstellungszustands, CSV mit Knoten und elementweisen Feldern. Kein automatisches Offlinepaket.
- Eigener Lernweg „Feldsimulation“, Wärme- und Werkstofftheorieintegration und zutreffende Datenverarbeitungshinweise. FEM ist das Verfahren; CFD ist das Anwendungsgebiet Strömung und verwendet hier ebenfalls FEM.

## Rechenkern und Grenzen

Earcut 3.0.2 (lokal mitgeliefert, ISC; unveränderter Upstream-Code mit Herkunftskommentar) trianguliert zunächst validierte Konturen. T-Verbindungen werden vor gleichmäßiger Viererteilung beseitigt. Die Vernetzung prüft Flächen und offene Innenkanten. Das ist keine adaptive Qualitätsvernetzung. Schmale Dreiecke behalten bei gleichmäßiger Verfeinerung ihre Winkel.

Eigene skalare lineare FEM; sparse Matrix, Jacobi-vorkonditionierter konjugierter Gradient, relatives Residuum 1e-10, maximal 5000 Iterationen. Modellgrenzen: 20 Bereiche, 800 Konturpunkte, 32000 Dreiecke, 15000 Knoten; Dateien maximal 2 MB. Lokale Diagonalwechsel verbessern Netzwinkel innerhalb eines Materials, ohne die Kontur zu ändern; eine vollständige Qualitätsvernetzung ersetzen sie nicht. Ein Worker hält Berechnungen von der Oberfläche getrennt und kann beendet werden. Keine externen Laufzeitabrufe, Konten oder kostenpflichtigen Rechendienste.

Materialwerte sind isotrop und innerhalb eines Bereichs konstant. Elektrostatik berücksichtigt lineare Dielektrika und vorgegebene Raumladungen; keine elektrische Leitung oder zeitabhängige Aufladung. Wärmeleitung ist stationär, ohne Strahlung/Phasenwechsel; h wird vorgegeben. Eindeutige Referenzen und nicht widersprüchliche Randwerte sind erforderlich. Reaktionen an gemeinsamen Randknoten werden für einzelne Kanten anteilig verteilt.

Mechanik: konstante Verzerrung im linearen Dreieck, Sparse-PCG, maximal 30.000 Verschiebungsfreiheitsgrade. Rangprüfung der drei Starrkörperbewegungen. Kleine Verformungen, keine Plastizität und kein Kontakt; −1 < ν < 0,49. Im ebenen Dehnungszustand geht σz = ν(σx + σy) in die Von-Mises-Spannung ein.

Strömung: Taylor-Hood-P2/P1, Siebenpunktquadratur, Grad-Div-Faktor 1, dimensionslose Skalierung, Picard/GMRES. Höchstens 35 Picard-Schritte mit Unterrelaxation 0,7; maximal 1.800 GMRES-Schritte je Teilproblem. Höchstens 4.500 gekoppelte Freiheitsgrade. Keine Turbulenz, Kompressibilität, thermischer Auftrieb oder zeitabhängige Wirbelablösung. Ausschnitte sind undurchströmte Hindernisse; Innenmaterialien dort vor der Berechnung in Ausschnitte umstellen. Ein natürlicher Druckauslass setzt nicht unabhängig jeden Druckknoten auf einen festen Wert. Geschwindigkeit wird quadratisch abgefragt und mit allen Kantenmitten exportiert. Bei großer lokaler Divergenz trotz geschlossener Gesamtbilanz bleibt eine Netzstudie erforderlich.

Projektformat Version 2 speichert alle vier Module; Version 1 wird beim Öffnen erweitert. Die Modelle sind ausschließlich stationär, daher gibt es keine Simulationszeitleiste und keinen Videoexport.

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

## Nächste Ausbauschritte

Prüfstand nach Veröffentlichung: 49 lokale Modell-/Repositorytests und der gemeinsame statische Build bestehen. Darunter sind Platten-/Kondensatorfälle, Wärmeübergang, Zug- und Schub-Patchtests, ebener Dehnungszustand mit σz, Kraft-/Momentenbilanzen, analytische Poiseuille-Strömung, Druckreferenzinvarianz, Hindernis-Haftbedingung, Modellgrenzen und Version-1-Migration. Die zusätzliche Browserprüfung wurde am veröffentlichten Vorschau-Build im In-App-Browser abgeschlossen: alle zehn Tool-Einstiege bei 1440 und 390 px auf tatsächlich geladene Styles, Fachfarbe, 22-px-Symbole und fehlenden horizontalen Überlauf geprüft; alle vier Physikmodule durchgerechnet. SVG mit Kurve und Gruppentransformation sowie ASCII-DXF importiert, gespeichertes Projekt wieder geöffnet, Grafik-/Datenexporte heruntergeladen und die erzeugten Dateien geprüft. PNG: 1440 × 900 px; SVG: echte Vektoren ohne Rastereinbettung. Mechanik und CFD wurden zusätzlich mobil bedient; der CFD-Netzvergleich wurde im Browser ausgeführt. Die lokale Playwright-Suite bleibt als wiederholbare Prüfung bestehen; ihr Start war in der Ausführungsumgebung wegen Loopback-/Browserbeschränkungen nicht möglich.

Live: https://werkzeugdeck.pages.dev/tools/feldlabor/ . Geprüfter Anwendungscode: Commit `ed394558ae4a1f1a64829582c12c38ae6148692c`. Cloudflare-Produktion: `7a444665-c7db-497f-afc9-2593ef608c11`, Vorschau: `b80f47d6-5cc4-4b79-a964-3b0b34a1970f`. Der vollständige statische Build mit 247 Dateien wurde in das bestehende Pages-Projekt `werkzeugdeck` hochgeladen. Die Live-Seite wurde nach Veröffentlichung mit Mechanik- und Kanalströmungsbeispiel erfolgreich geprüft. Kein GitHub Actions, kein neuer Dienst und keine kostenpflichtige Funktion aktiviert. Weitere Einzelheiten: [Prüfprotokoll](../../docs/FELDLABOR-PRUEFUNG.md).

1. Reale SVG-/DXF-Beispiele prüfen; Importmeldungen, Einheiten und Zeichnen anhand der tatsächlichen Arbeitsweise verbessern.
2. Materialbereiche mit gemeinsamen äußeren Kanten ermöglichen. Der aktuelle Innenbereich muss Abstand zur Außenkontur halten.
3. Qualitätsvernetzung und lokale Verfeinerung; danach Schnittprofile, Isolinien, manuelle Farbskala und Fallvergleich.
4. Weitere unabhängige Vergleichsfälle für Biegung, Kerben und Strömung; effizientere Vorkonditionierung für feinere CFD-Netze.
5. Komfortablere Konturbearbeitung und weitere reale SVG-/DXF-Beispiele. Keine Kopplung vorgesehen.

Für die Auswahl der nächsten Stufe helfen ein oder zwei typische Geometrien mit bekannten Randbedingungen und gewünschten Ergebnissen. Reale Materialdaten sind für die weitere Softwareentwicklung zunächst nicht erforderlich; enthaltene Werte sind ausdrücklich Lehrannahmen.
