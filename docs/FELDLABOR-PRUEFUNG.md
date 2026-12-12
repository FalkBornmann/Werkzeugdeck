# Feldlabor – Einheiten, Qualitätsnetz, Zeitströmung und eigene Leiter

Prüfstand: 12. Dezember 2026.

- 81 Modell-/Repositorytests im gemeinsamen Build bestanden (73 bisherige Feldlabor-/Repositorytests und acht Moody-Tests). Analytischer ebener Kanal bei Re 1000 und Re 2300: Geschwindigkeit, Druckabfall und Bilanz geprüft. Kein allgemeiner Nachweis für Umströmungen oder turbulente Strömungen bei diesen Zahlen.
- SI-invariante Einheiten, benannte Reynolds-Bezüge, getrennte stationäre/zeitabhängige Navier–Stokes-Rechnung ohne pauschale Re-Sperre. Stokes ist ausdrücklich eine Kriechströmungsnäherung.
- Zeitintegration: Anlauf, tatsächliche Zeitstempel, Massenbilanz und Erhaltung des entwickelten Kanals unter BE/BDF2 geprüft.
- Hindernisnetz: Standardfall 175 Knoten, 283 Dreiecke, kleinster Winkel 20,156°. Qualitätsreparatur auf mehreren Netzstufen geprüft; neue Qualitätsnetze unter 8° werden abgelehnt.
- Mehrere Elektroden/Erdung, Gesamtladungen und potentialfreie Leiter sowie getrennte Außenrandmodelle geprüft. Im Browser ein vollständiges Elektrodenpotential von 1000 auf 1200 V geändert und erfolgreich berechnet.
- Chromium-Browserregression scripts/check-feldlabor-extended.cjs bestanden. Sämtliche elf Tool-Einstiege einschließlich Moody interaktiv bei 1440 und 390 Pixeln: tatsächlich geladene CSS-Regeln, Fachfarbe, Icongröße und Seitenbreite geprüft.
- Einheitenwechsel und Re 2300 im Browser, mitlaufende Zeitsteuerung bei beiden Bildschirmbreiten, Tastatursteuerung, Wiedergabe/Anfang/Ende und Synchronisierung mit Grafik geprüft. Nach Änderungen sind alte Ergebnisse und Zeitsteuerung gesperrt.
- PNG (1440 × 900), echtes Vektor-SVG mit Einheiten/Zeitpunkt und Zeitreihen-CSV heruntergeladen und geprüft. WebM unabhängig in einem Videoelement abgespielt: 1280 × 720, etwa 4,91 s. Videoabbruch, wiederhergestellter Zeitpunkt, freigegebene Eingaben, simulierter Aufnahmefehler und Browser ohne MediaRecorder geprüft. Keine externen Laufzeitabrufe in dieser Regression.
- Die übliche lokale HTTP-Designprüfung scheitert an der Netzwerkisolierung des Testbrowsers. Die zusätzliche Regression beantwortet sämtliche Asset-Anfragen direkt aus dem vollständigen lokalen Build, ohne Netzwerk und ohne Änderung von Browser-Sicherheitsvorgaben. Der In-App-Browser bestätigt zusätzlich die Cloudflare-Vorschau.
- Geprüfte Vorschau: https://d89dab14.werkzeugdeck.pages.dev/tools/feldlabor/ . Abschließende Ergänzung der Fachtheorie erläutert Re ≈ 2300 als Rohr-Richtwert und korrigiert die Beschreibung der auswählbaren Bezugslänge.
- Kein Turbulenzmodell. Die Re-1000-Kavität und der kompakte Zylinderanlauf bei Re 100 bleiben Demonstrationen; es liegt kein vollständiger periodischer DFG-Kraftbenchmark vor.
- Veröffentlichung verwendet ausschließlich den geprüften vollständigen statischen Build im bestehenden Cloudflare-Pages-Free-Projekt werkzeugdeck. Keine Actions, bezahlten Dienste oder Offlinepakete.


## Veröffentlichung vom 12. Dezember 2026

- Anwendung und Modelltests: GitHub-Commit b171478cf431f26de031034369f66f0fdd5b4e96, aufbauend auf dem veröffentlichten Moody-Stand 70434ca64adbdd5c41bf6de483ac4a3d51837573.
- Cloudflare Pages Free, Produktionsdeployment 58c74ea5-5a1f-4745-a8d5-af015bd96139: Status deploy/success. Vollständiger geprüfter Build mit elf Werkzeugen und 264 Assets; vorhandene Weiterleitungen mitgeliefert.
- Öffentliche Adresse https://werkzeugdeck.pages.dev/tools/feldlabor/ nach Neuladen geprüft. Neue Einheiten-, Körper- und Zeitanalysefunktionen vorhanden.
- Live-Kanal bei Re 2300 erfolgreich gerechnet: mittlere Einlassgeschwindigkeit 1,725 m/s, Kanalhöhe 0,02 m, maximal 2,5875 m/s, Druckabfall 0,09315 Pa; relatives Impulsresiduum 8,63e-12 und relative Massenbilanzabweichung 3,847e-11 Prozent. Keine Browserfehler oder Warnungen.
- Keine universelle Re-Obergrenze oder Turbulenzumschaltung behauptet. Physikalische Gültigkeit und Auflösung bleiben geometrieabhängig.

Die folgenden Abschnitte dokumentieren ausschließlich ältere Veröffentlichungen.

# 2D-Feldlabor: Prüfung und Veröffentlichung

## Erweiterung vom 11. Dezember 2026

- 63 Modell-/Repositorytests bestanden. Neue Referenzen: quadratisches Verschiebungsfeld unter konstanter Volumenkraft, schlanker Kragträger, lokale Netzverdichtung und nicht verschachtelter Netzvergleich.
- Kantensammlung, gemischte Bedingungen, gemeinsame Zuweisung, Gruppen mit Konturprüfung, sichtbare Symbole und Modellmeldungen automatisiert geprüft.
- P2-Kragträger: etwa 0,45 % Abweichung zur Balkenreferenz; P1 auf gleichem grobem Netz etwa 90 %.
- Blockvorkonditionierter bisheriger Hindernisfall: 872 GMRES-Iterationen statt vorher 8.651; weiterhin unskalierte Residuumkontrolle und Massenbilanzprüfung.
- Gemeinsamer statischer Build bestanden. Die lokale Playwright-Suite kann wegen EACCES auf Loopback nicht starten; Browserprüfung erfolgt an einer Cloudflare-Vorschau.
- Vorschauprüfung abgeschlossen: Kantensammlung per direktem Klick, Abwählen, benannte Gruppe speichern/wieder auswählen, gemischte Bedingungen, konturübergreifende Zuweisung und lokale Netzregel bedient. Nach lokaler Verfeinerung des Ausschnittbeispiels: 2.059 Dreiecke; verbleibende kleine Winkel werden angezeigt.
- Widersprüchliche Randwerte und ein ungültiger Konturvorschlag wurden im Browser markiert. Der ungültige Vorschlag ersetzt das gültige Modell nicht.
- P2-Zugplatte im Browser: 817 Verschiebungsknoten, 384 Elemente, 1 MPa Von-Mises-Spannung, -600 N Lagerreaktion in x. CFD-Kanal: 0,002 m/s, 72 GMRES-Iterationen. Netzvergleich 184 → 704 Dreiecke; maximale Druckänderung 4,528e-16 Pa, Vektoränderung 1,497e-14 m/s.
- 20 erneute Desktop-/Mobilprüfungen aller zehn Tool-Einstiege bei 1440 und 390 px bestanden: Styles tatsächlich geladen, richtige Fachfarbe, 22 × 22 px Icons, kein horizontaler Überlauf. Mobile Kantensammlung mit Checkboxen zusätzlich bedient.
- PNG, SVG und Mechanik-CSV heruntergeladen und lokal geprüft: gültiges PNG mit 1440 × 900 px; SVG mit Vektoren, BC-Symbolen und ohne Rastereinbettung; CSV mit vollständigen Sechsknoten-Elementen und Schwerpunktspannungen; keine NaN-/Infinity-Werte.
- Neuer Vorschau-Stand: `1b021b5e-b475-4c0a-b338-4054e8fd11a9`, Alias `feldlabor-auswahl.werkzeugdeck.pages.dev`.
- Neue Produktion: `fbc1af56-d35d-405e-902b-2c0808020aa6`. Identischer vollständiger statischer Build: 251 Dateien, 295.021.983 Bytes, größte Datei 15.127.688 Bytes. Beide Uploads vollständig und erfolgreich bestätigt. Keine kostenpflichtigen Funktionen, GitHub Actions oder neuen Dienste aktiviert.
- Live-Prüfung nach Veröffentlichung: neue Kantenauswahl vorhanden, P2-Mechanik und CFD-Kanal erfolgreich neu berechnet. Beim ersten Reload war noch der vorherige Browsercache sichtbar; die neue Version wurde mit Versionsparameter frisch geöffnet.
- Die folgenden Abschnitte dokumentieren ausschließlich die vorherige Veröffentlichung vom 10. Dezember 2026.

## Vorherige Veröffentlichung vom 10. Dezember 2026

Anwendung: https://werkzeugdeck.pages.dev/tools/feldlabor/

Anwendungscode: `ed394558ae4a1f1a64829582c12c38ae6148692c` im gemeinsamen Repository `FalkBornmann/Werkzeugdeck`.

## Lokale Prüfung

- 49 Modell- und Repositorytests bestanden; gemeinsamer statischer Build bestanden.
- Referenzen für Elektrostatik und Wärme: ebene Platte, Ringkondensator, Wärmeübergang, vorgegebene Flüsse, Volumenquellen, Bilanzen und Netzkonvergenz.
- Mechanik: Zug- und Schub-Patchtests, ebener Spannungs-/Dehnungszustand einschließlich σz, Kraft-/Momentenbilanzen, Starrkörperprüfung und Materialgrenzen.
- CFD: exaktes Poiseuille-Profil und linearer Druckverlust, Druckreferenzinvarianz, Stokes-Grenzfall, stagnierendes Fluid, Hindernis-Haftbedingung, globale Massenbilanz und Modellgrenzen.
- Projektmigration von Version 1 und Vektor-/Grafikexporte geprüft.

## Browserprüfung des Vorschau-Builds

Durchgeführt im In-App-Browser, ohne Microsoft Edge. Die lokale Playwright-Suite konnte wegen blockiertem Loopback-Zugriff beziehungsweise Browserstart nicht laufen. Stattdessen wurden die folgenden Prüfungen an der tatsächlichen Cloudflare-Vorschau ausgeführt; die vorbereitete lokale Suite wird dadurch nicht als erfolgreich ausgeführt ausgewiesen.

| Prüfung | Beobachtung |
| --- | --- |
| Alle zehn Tool-Einstiege, Desktop 1440 px und Mobil 390 px | 20 Prüfungen bestanden: gemeinsame CSS-Datei tatsächlich geladen, korrekte Fachfarbe, Symbolgröße jeweils 22 × 22 px, `fill: none`, kein horizontaler Überlauf |
| Elektrostatik-Platte | 0 bis 100 V; erwartete Randladungen und Bilanz |
| Wärmeübergang | 55,556 bis 100 °C; Wärmezufuhr und Abgabe jeweils 0,53333 W |
| Zugplatte | Von-Mises-Spannung 1 MPa, Lagerreaktion −600 N in x |
| Kanalströmung | Maximalgeschwindigkeit 0,002 m/s, Re = 13,333, Druckverlust 7,2·10⁻⁵ Pa |
| CFD-Netzvergleich | 32 → 128 Dreiecke; Druckänderung 3,765·10⁻¹⁴ Pa und Vektoränderung 4,582·10⁻¹² m/s an gemeinsamen Knoten |
| Mobile Bedienung | Mechanik und CFD bei 390 px neu berechnet; kein horizontaler Überlauf; Grafik und Punktabfrage kontrolliert |
| SVG-Import | Rechteck und einzelner geschlossener Kurvenpfad mit Gruppentransformation; 2 Konturen, 100 × 60 mm; importierte Geometrie vernetzt und berechnet |
| ASCII-DXF | Geschlossene LWPOLYLINE erkannt; 1 Kontur, 100 × 60 mm |
| Projektrundlauf | Gespeichertes Version-2-Projekt nach zwischenzeitlichem Modellwechsel wieder geöffnet und neu berechnet; vier unabhängige Randbedingungssätze erhalten |
| SVG-Download | Datei heruntergeladen; echte Polygone und Text, keine Rastereinbettung, korrekte Geschwindigkeitseinheit |
| PNG-Download | Gültige PNG-Signatur, 1440 × 900 px |
| CSV-Download | Druck und vollständige P2-Geschwindigkeitsdaten einschließlich Kantenmitten vorhanden |
| Browserkonsole | Keine Fehler bei den abschließenden Feldlabor-Prüfungen |

## Cloudflare Pages

- Bestehendes Projekt: `werkzeugdeck`, weiterhin ohne Git-Verbindung.
- Vorschau: `b80f47d6-5cc4-4b79-a964-3b0b34a1970f`, Alias `feldlabor-pruefung.werkzeugdeck.pages.dev`.
- Produktion: `7a444665-c7db-497f-afc9-2593ef608c11`.
- Vollständiger geprüfter statischer Build: 247 Dateien, 294.980.241 Bytes insgesamt; größte Datei 15.127.688 Bytes. Damit unter 20.000 Dateien und 25 MiB pro Datei.
- Vorschau vor Produktionsupload geprüft. Anschließend identischen Build hochgeladen; Cloudflare meldete jeweils 247/247 Dateien und erfolgreiche Veröffentlichung.
- Öffentliche Produktionsadresse nach Veröffentlichung geöffnet; Mechanik und CFD dort erneut erfolgreich durchgerechnet.
- Keine Actions, Workflows, kostenpflichtigen Funktionen, neuen Dienste oder Zahlungsänderungen aktiviert. Keine Tool-Offlinepakete oder neuen Einträge im Downloadkatalog erzeugt.

## Aussagegrenzen

Die Prüfung bestätigt die genannten Referenzfälle und beobachteten Bedienwege, keine allgemeine Zertifizierung beliebiger Geometrien. Mechanik bleibt linear elastisch bei kleinen Verformungen. CFD bleibt stationär, inkompressibel und laminar im angegebenen Reynolds-Bereich; lokale Divergenz und Netzabhängigkeit sind weiterhin zu prüfen. Konturen dürfen sich in dieser Version weder schneiden noch berühren.
