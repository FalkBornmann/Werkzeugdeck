# Kaffee & Milch

Zwei identische Tassen mit frei wählbarem Zugabezeitpunkt. Das interaktive Wärmemodell vergleicht die Temperaturen beim ersten Schluck und den Zeitpunkt, zu dem die fertige Mischung die Wunschtemperatur erreicht.

[Simulation im Werkzeugdeck](https://werkzeugdeck.pages.dev/tools/kaffee-und-milch/) · [Grundlagen und Theorie](https://werkzeugdeck.pages.dev/bereiche/waermeuebertragung/theorie/)

Statische Browseranwendung ohne externe Abhängigkeiten. Den Ordner über einen lokalen HTTP-Server bereitstellen und index.html öffnen. Modelltests mit `node --test model.test.js` ausführen. Gefäßprofile und Stoffwerte sind illustrative Annahmen. Herleitung, Quellen und Grenzen stehen in der Anwendung.

Privates Projekt in Entwicklung.

Weihnachtsversuche bieten Glühwein mit Rum, Kakao mit Milch und alkoholfreien Früchtepunsch mit Orangensaft. Amaretto lässt sich als alternative Zugabe wählen. Die geschätzten Wärmekapazitäten beschreiben ausschließlich den Temperaturverlauf. Alkoholgehalt, Mischungswärme und bevorzugte Alkoholverdunstung werden nicht berechnet.

Die Weihnachtsansicht und Wintergetränke sind jedes Jahr vom 1. Dezember bis einschließlich 6. Januar verfügbar. Maßgeblich ist das Gerätedatum in der Zeitzone Europe/Berlin. Die Seite prüft die Saison beim Öffnen, zu jeder vollen Minute und bei Rückkehr zum Tab. Am Saisonende springt eine noch gewählte Winterkombination auf den Kaffee-Startversuch zurück. Während eines Videoexports bleibt der Aufnahmezustand erhalten, anschließend wird der Saisonwechsel übernommen.
