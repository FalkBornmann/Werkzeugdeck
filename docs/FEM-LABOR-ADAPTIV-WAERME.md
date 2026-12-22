# FEM-Labor 2D: geometrische und adaptive Vernetzung, Wärmeübergang

Stand: 22.12.2026. Bestehende Adresse und Projekt-ID `feldlabor` bleiben erhalten. Keine Änderung der anderen Werkzeuge.

## Vernetzung

Die geometrische Größenfunktion verfeinert an inneren Konturen, Ecken und engen Spalten; die anschließende konforme Delaunay-Vernetzung bleibt frei von einem Hintergrundraster. Die Elektrostatik kann weitere Schritte anhand eines flussgewichteten Residuenindikators berechnen. Die Darstellung des Indikators ist pro Schritt normiert, nicht als lokaler Prozentfehler interpretierbar. Der normbezogene Stoppwert, die Mindestzielgröße, Schrittzahl und Elementobergrenze sind änderbar. Scharfe ideale Elektrodenkanten können singuläre Feldstärken besitzen. Ein Eckenradius wird deshalb als polygonale Rundung unterstützt (sechs Segmente je Viertelkreis).

Browser-Referenzfall: abgerundeter Kondensator, Radius 2 mm, Standardnetzstufe 2, Zielindikator 12 %. Die drei tatsächlich berechneten Durchläufe im Browser:

| Schritt | Elemente | Kleinster Winkel | Mittlere Nah-/Ferngröße | Indikator | Kapazität |
| --- | ---: | ---: | --- | ---: | ---: |
| 1 | 1447 | 25,92° | 1,325 / 6,940 mm | 26,40 % | 0,12191 pF |
| 2 | 4230 | 26,30° | 0,816 / 3,070 mm | 14,97 % | 0,12146 pF |
| 3 | 13570 | 27,34° | 0,444 / 1,869 mm | 8,62 % | 0,12132 pF |

Diese Werte gelten nur für das Beispiel und sind keine Garantie für andere Geometrien. Die geometrische Verfeinerung ist in allen Modulen verfügbar, die lösungsbasierte Verfeinerung nur in der Elektrostatik.

## Wärmeübergang und Referenzfälle

Die Hilfe verwendet die mittlere Churchill–Chu-Korrelation für eine frei exponierte senkrechte isotherme Platte in ruhender trockener Luft (101325 Pa). Bezugsgröße ist die physikalische vertikale Höhe, Stoffwerte bei Filmtemperatur; unterstützte Grenzen 250–400 K und 0,1 ≤ Ra ≤ 10¹². Bei 60 °C gegen 20 °C und L=0,5 m ergibt sich ca. 5,0 W/(m² K); die große relative Temperaturdifferenz löst einen Näherungshinweis aus. Der Wert wird nach Bestätigung in die Randwertfelder übertragen, nicht heimlich in das Modell. Die bestehende Robin-Randbedingung nutzt ihn konstant. Keine Kopplung mit CFD oder automatische h-Iteration, keine Strahlung.

Die analytische planare Wandreferenz prüft Wärmewiderstände, Schicht- und Oberflächentemperaturen: 10 mm bei k=0,5 W/(m K), 40 mm bei k=0,1 W/(m K), h links/rechts 10/5 W/(m² K), 80/20 °C ergeben R=0,72 m² K/W, q=83,333 W/m² und eine Grenzflächentemperatur von 70 °C. Der 1D-Plattenfall mit berechnetem h stimmt mit der realen FEM-Robin-Lösung im Test überein. Eine radial angeordnete zweischichtige Wand wurde separat als FEM-Fall gegen die analytische logarithmische Lösung geprüft: Wärmestrom ca. 2,921 W gegenüber 2,901 W (0,72 % Abweichung), Grenzflächentemperatur ca. 36,067 °C bei analytisch 36 °C. Angrenzende planare Materialkonturen bleiben eine explizite Geometriegrenze; die analytische planare Referenz ist momentan ein Test, kein eigenständiges Eingabewerkzeug.

## Prüfung

- `node --test tests/*.test.mjs`: 111 bestanden, 0 fehlgeschlagen.
- `node scripts/build.mjs`: 11 Tools, 6 Fachgebiete.
- `node scripts/check-design.cjs`: alle Tool-Einstiege und Downloadseite bei 1440 und 390 px, geladene gemeinsame CSS, Fachfarbe, Icon-Abmessungen, Fallback bestanden.
- `node scripts/check-fem-labor-adaptive.cjs`: abgerundeter Kondensator, Netzverlauf mit Schrittwahl, relativer Indikator, PNG/SVG/CSV, h-Hilfe inklusive Übernahme und anschließender FEM-Rechnung, responsive Breite bei 1440 und 390 px bestanden. Eigenständiges Chromium, kein Edge.
- `node scripts/check-feldlabor-extended.cjs`: Re 2300, Einheiten, Elektrodeneditor, Mindestwinkel des Hindernisnetzes, Zeitleiste auf Desktop und Mobilgeräten, PNG/SVG/CSV, WebM-Wiedergabe, Aufnahmeabbruch und fehlende Aufnahmeunterstützung bestanden. Die Prüfung erwartet nun das fachliche Mindestwinkelkriterium (8°) statt eines exakt festgeschriebenen Winkels des früheren Netzes und berücksichtigt die zusätzlichen Endmeldungen der Adaptivität.

Die Fachtheorie enthält Herleitung, Modellgrenzen und Primärquellen. Die Hinweise im Werkzeug gelten auch nach Erreichen des Verfeinerungsziels.
