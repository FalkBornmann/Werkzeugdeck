# Moody interaktiv

Interaktives Moody-Diagramm und stationärer Rohrrechner. Öffentlicher Einstieg: `/tools/moody-interaktiv/`.

Enthält Diagrammerkundung über Re/ε/D, Colebrook–White, Darcy–Weisbach, Auslegung nach Druckverlust, Q, D und maximaler Länge, vier Vergleichsfälle, Parameterstudie, schematisches Druckprofil, Rauheitsspanne, CSV und validierte JSON-Projekte. Jede Grafik lässt sich lokal als PNG und echtes SVG exportieren. Keine zeitabhängige Simulation, daher keine Zeitleiste und kein Video.

SI-Rechenkern; μ-Eingabe in mPa·s, D und ε in mm, Q in m³/h, L/min oder L/s. Geschwindigkeit alternativ in m/s; bei Durchmesserauslegung ist Q die unabhängige Eingabe. Hydrostatik und Einzelverluste werden separat ausgewiesen. Re ≤ 2300: 64/Re; Re ≥ 4000: eingeklammerte Colebrook-Lösung. Dazwischen gewählte stetige Überblendung, ausdrücklich keine eindeutige Umschlagprognose. Der Darcy-Beiwert ist viermal der Fanning-Beiwert.

Grenzen: stationär, Newtonsch, einphasig, konstante Stoffwerte, voll gefülltes Kreisrohr und voll entwickelte Strömung; keine Kompressibilität, Kavitation oder Druckstöße. Durchmesser 0,1 mm–10 m, ε/D ≤ 0,05; Diagramm Re 100–10⁸. Stoff- und Rauheitsvorgaben sind konstante Richtwerte, keine Materialgarantie. Rauheitsspanne ist eine Parameterstudie bei festem Durchfluss.

Alle Rechnungen und Exporte laufen lokal, ohne KI-Aufruf oder externe Bibliotheken. Statisches Hosting auf Cloudflare Pages Free. Ausschließlich gemeinsames Repository `FalkBornmann/Werkzeugdeck`, Budget 0 USD, keine Actions, Codespaces, Packages, Git LFS, Workflows oder kostenpflichtigen Dienste. Kein automatisches Offlinepaket. Projektdateien maximal 200 kB.

Prüfen: `npm test`, `npm run build`, `node scripts/check-moody.cjs`, `node scripts/check-design.cjs`. Browserprüfungen nur Chromium oder In-App-Browser, niemals Microsoft Edge. Fachtheorie: `content/moodytheory.mjs`, eingebunden in `content/theory.mjs`. Quellen werden in der Anwendung eingeordnet.

Zusätzliche Schieberegler sind mit sämtlichen Zahlenfeldern synchronisiert. Die Reglerbereiche dienen der Bedienung; exakte Eingaben bleiben erhalten. Positive Größen mit großem Wertebereich verwenden logarithmische Skalen, Mengen und Rauheiten erreichen 0, Höhe und Druckvorgabe erlauben auch negative Werte. Einheitenwechsel und Auslegungssperren gelten für beide Eingabewege.
