# CLAUDE.md

Browser-Neuimplementierung von *IMBISS PC 5.4* in TypeScript (Vite, Vitest, ohne
Framework). Sprache in Code, Doku und Commits: Deutsch.

- Die Oberfläche ist modernisiert, die **Spielregeln bleiben wie im Original**, auch
  Eigenheiten wie die, dass eine zu teure Ware die ganze Warengruppe vertreibt.
- `src/game/rules.ts` ist reine Logik ohne DOM, Zufall wird als `Rng` übergeben.
  Maßstab ist `src/imbiss.pas` im Repo `oliverlorenz/imbiss-pc`. Regeländerungen nur
  mit Test.
- Sichtbare Texte stehen nur in `src/ui/i18n.ts`, für jede Sprache vollständig.
  `rules.ts` liefert Schlüssel statt Text.
- Einflussfaktoren würfeln nur, wenn welche angelegt sind.
- Eigene Produkte und Warengruppen sind eine **bewusste Abweichung** vom Original. Ohne
  sie und mit `DEFAULT_GROUPS` müssen die
  Regeln exakt dem Original entsprechen (auch die Reihenfolge der Zufallszahlen).
- Produktnamen und -symbole sind Nutzereingaben: vor `innerHTML` durch `escapeHtml`.
- Stammdaten (Originalwaren und -gruppen mit Namen, Symbolen, Werten) stehen in
  `src/game/data.json`. Die Reihenfolge der Waren ist fest, ein Test sichert die Daten ab.
- `src/ui/screens/` rendert die Spielbildschirme, `src/ui/dialog/` den Einstellungsdialog,
  `src/ui/context.ts` hält Einstellungen und Katalog, `main.ts` verdrahtet nur.
  `assets/` stammt aus der Original-EXE.
- Prüfen: `npm run lint`, `npm run test:coverage`, `npm run build`, Oberfläche auch in
  375 px Breite ansehen. `npm run format` formatiert mit Prettier.
- Cognitive Complexity höchstens 15 je Funktion (`npm run complexity` zeigt die Werte).
- Oberflächentests laufen in jsdom gegen die echte `index.html` (`src/ui/test-app.ts`).
- Keine `!`-Assertions: DOM-Elemente über `queryOrFail` (`src/ui/dom.ts`).
- TypeScript bleibt auf 6, bis `typescript-eslint` TypeScript 7 unterstützt.
