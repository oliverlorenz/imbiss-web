import { describe, expect, it } from 'vitest';
import { LANGUAGES } from './i18n';

/** Alle Texte mit ihrem Pfad; Funktionen mit Platzhaltern aufgerufen. */
function entries(value: unknown, path = ''): [string, string][] {
  if (typeof value === 'function') {
    const call = value as (...args: string[]) => string;
    return [[path, call('§1', '§2')]];
  }
  if (typeof value === 'string') return [[path, value]];
  return Object.entries(value as object).flatMap(([key, child]) =>
    entries(child, `${path}.${key}`),
  );
}

const german = entries(LANGUAGES.de);

describe.each(Object.entries(LANGUAGES))('Texte %s', (_code, texts) => {
  it('hat dieselben Einträge wie Deutsch, keiner davon leer', () => {
    const own = entries(texts);
    expect(own.map(([path]) => path)).toEqual(german.map(([path]) => path));
    expect(own.filter(([, value]) => value.trim() === '')).toEqual([]);
  });

  it('setzt in jedem Text dieselben Platzhalter ein wie Deutsch', () => {
    const placeholders = (list: [string, string][]): string[] =>
      list.map(([path, value]) => `${path} ${(value.match(/§\d/g) ?? []).sort().join()}`);
    expect(placeholders(entries(texts))).toEqual(placeholders(german));
  });
});
