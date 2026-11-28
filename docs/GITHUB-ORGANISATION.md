# Gemeinsames Repository und gelöschte Organisation

## Aktiver Aufbau seit 28. November 2026

Verbindliches Entwicklungsziel: [FalkBornmann/Werkzeugdeck](https://github.com/FalkBornmann/Werkzeugdeck). Die Konfiguration steht in project-repository.json. Alle Werkzeuge liegen als normale Themenordner in diesem Repository. Neue Tools bekommen keinen eigenen Git-Eigentümer, kein separates Repository, kein Submodul und keine eigene .git-Verwaltung. Die bisherige Organisationsvorgabe ist durch den ausdrücklichen Nutzerauftrag vom 28. November 2026 ersetzt.

AGENTS.md und templates/tool-AGENTS.md enthalten die Regeln; jedes neue Tool übernimmt sie in seine eigene AGENTS.md. Katalog und Build prüfen das gemeinsame Repository und sichere, eindeutige Quellordner. Die Veröffentlichung verwendet keine entfernten Tool-Klone oder getrennten Revisionspins mehr.

## Organisation am 28. November 2026 gelöscht

Nach dem geprüften Umzug hat der Nutzer die endgültige Löschung der Organisation Werkzeugdeck einschließlich ihrer zehn verbliebenen Repositories ausdrücklich bestätigt. Die Organisation, die neun alten Tool-Repositories und das Organisationsprofil-Repository .github wurden gelöscht. Ihre öffentlichen API-Adressen antworteten anschließend mit HTTP 404. Das gemeinsame Repository FalkBornmann/Werkzeugdeck blieb unter seiner ursprünglichen Repository-ID 1449233459 öffentlich erreichbar.

Die frühere Organisation darf nicht neu angelegt werden. Neue Anwendungen gehören ausschließlich als Themenordner in das gemeinsame persönliche Repository. Die alten Organisations- und Repository-Adressen können nicht mehr als dauerhafte Verweise verwendet werden. Der Nutzer hat diesen Verlust alter Links vor der Löschung ausdrücklich akzeptiert.

Vor der Löschung wurden die unabhängige statische Cloudflare-Veröffentlichung und die Übernahme aller neun ursprünglichen Tool-Hauptzweige geprüft. In den alten Repositories bestanden keine zusätzlichen Releases, Tags, offenen Vorgänge oder GitHub-Pages-Websites. Lokale geprüfte Git-Bundles und die bisherigen Git-Metadaten unter Archiv/Monorepo-2026-11-28/ bleiben erhalten. Die öffentlichen Werkzeugdeck-Adressen unter werkzeugdeck.pages.dev ändern sich nicht.

GitHub Actions bleibt im gemeinsamen persönlichen Repository deaktiviert. Es werden keine neue Organisation, Ersatz-Repositories oder kostenpflichtigen Dienste eingerichtet.

## Verbindliche Kostenregel: 0 USD Zusatzkosten

GitHub Free beibehalten. GitHub ist ausschließlich Quellcodeablage. Keine Actions-Workflows, Codespaces, Packages oder Git LFS verwenden. Tests, Browserprüfungen und Builds lokal ausführen; nur den geprüften statischen Build auf das bestehende Cloudflare Pages Free hochladen. Keine neuen kostenpflichtigen Dienste, Abonnements, Testangebote mit anschließender Zahlung, Zahlungsmethoden, Budgeterhöhungen, Speicherzukäufe oder KI-/API-Kontingente aktivieren. Bestehende 0-Dollar-Budgets und Nutzungssperren erhalten. Bei ausgeschöpften Freigrenzen stoppen oder die kostenlose Umsetzung anpassen.

Die GitHub-Budgets gelten nur für die jeweiligen Produkte und sind keine universelle Sperre für Abonnements oder externe Anbieter. Die letzte Abrechnungsprüfung am 22. November 2026 ergab 0,15 USD Bruttonutzung, vollständig rabattiert, 0 USD abrechenbar und eine fehlende Zahlungsmethode. Historische Bruttonutzung wird durch den Umzug nicht entfernt; deaktivierte Actions erzeugen keine neuen Workflow-Läufe.

Kostenlose Dienste haben technische Grenzen und ihre Anbieter können Bedingungen ändern. Deshalb vor neuen Funktionen und Veröffentlichungen deren kostenlose Nutzbarkeit prüfen; keine automatische kostenpflichtige Ausweichlösung.

## Nachvollziehbarkeit

Die ursprünglichen Tool-Historien sind als Merge-Eltern im gemeinsamen Repository erhalten. docs/monorepo-imports.json dokumentiert die zuvor veröffentlichten Tool-Revisionsstände. Zusätzliche geprüfte Git-Bundles liegen lokal im ignorierten Archiv/Monorepo-2026-11-28/. Unabhängige private Projekte bleiben unberührt. Die öffentlichen Werkzeugdeck-Adressen unter https://werkzeugdeck.pages.dev/tools/ bleiben gleich.
