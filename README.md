# 🌭 Imbiss Web

Die Imbissbuden-Simulation *IMBISS PC 5.4* (Thomas Bauer, 1991) als Browserspiel in
TypeScript: die alten Spielregeln und VGA-Bilder mit einer neuen Oberfläche für Maus
und Touch.

**[▶ Im Browser spielen](https://oliverlorenz.github.io/imbiss-web/)**

| Einkaufen | Verkaufen |
| :---: | :---: |
| ![Einkauf](docs/einkauf.png) | ![Verkaufstag](docs/verkauf.png) |

## Starten

Benötigt Node.js (getestet mit Version 24).

```sh
npm install
npm run dev     # Entwicklungsserver
npm test        # Tests
npm run lint    # ESLint, Prettier, Typen, knip, Markdown
npm run complexity # Cognitive Complexity je Funktion
npm run format  # Code mit Prettier formatieren
npm run build   # statische Seite in dist/
```

## Das Spiel

Du hast 10 DM und 2 bis 30 Wochen Zeit. Kaufe ein (nur werktags, einmal am Tag), lege
deine Preise in Pfennigen fest und öffne den Laden. Temperatur, Wochentag und Preise
bestimmen die Kundschaft. `F7` ist die Chef-Taste.

Unter „Einstellungen“ lassen sich Sprache (Deutsch, Englisch) und Währung wählen. Die
Währung ändert nur die Anzeige, ohne Wechselkurs. Ohne eigene Wahl richtet sich die
Sprache nach dem Browser.

**Warengruppen** lassen sich ebenfalls einstellen: Kundschaft je Wochentag, Preis- und
Wetterempfindlichkeit und der Zuschlag je zusätzlichem Produkt. Die drei Originalgruppen
können geändert und zurückgesetzt werden, bis zu fünf eigene kommen hinzu.

Außerdem gibt es eigene **Einflussfaktoren** (bis zu acht), etwa Regen oder Ferien: mit
Wahrscheinlichkeit pro Tag und prozentualer Wirkung je Warengruppe. Ob ein Faktor heute
wirkt, steht vor dem Einkauf auf dem Tagesbildschirm.

Dort lassen sich auch bis zu zehn **eigene Produkte** anlegen (Name, Symbol, Warengruppe,
üblicher Einkaufspreis). Sie gelten ab dem nächsten neuen Spiel und werden nur im eigenen
Browser gespeichert. Jedes vorrätige eigene Produkt bringt mehr Kundschaft in seiner
Gruppe (Vorgabe 10 %, gezählt werden höchstens drei). Mit den sieben Originalwaren spielt es sich
unverändert.

Die Stammdaten stehen in [`src/product/wares.json`](src/product/wares.json) (Waren) und
[`src/group/groups.json`](src/group/groups.json) (Warengruppen und ihre Werte).

## Verhältnis zum Original

Die Spielregeln samt Eigenheiten sind aus der Rekonstruktion in
[oliverlorenz/imbiss-pc](https://github.com/oliverlorenz/imbiss-pc) übertragen. Die
Tests prüfen gegen diesen Stand, nicht gegen die laufende `EXE`. Anders als im Original
kauft man alle Waren in einem Schritt ein. Ein Spielstand wird nicht gespeichert.

## Herkunft und Rechte

Spielidee, Regeln, Bilder und Texte der Chef-Taste stammen aus *IMBISS PC* von Thomas
Bauer. Die Originalanleitung erlaubt, das Programm zu kopieren und weiterzugeben, aber
keine Änderungen am Programmcode ohne Einverständnis des Autors. Diese
Neuimplementierung entstand ohne Mitwirkung des Autors, mit
[Claude Code](https://claude.com/claude-code).
