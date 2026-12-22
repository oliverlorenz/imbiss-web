import { describe, expect, it } from 'vitest';
import { LANGUAGES } from '../ui/i18n';
import { toGroup } from '../ui/groups';
import data from './data.json';

describe('Stammdaten', () => {
  it('haben Namen in jeder Sprache', () => {
    for (const { name } of [...data.wares, ...data.groups]) {
      for (const language of Object.keys(LANGUAGES)) {
        expect(name[language as keyof typeof name]).toBeTruthy();
      }
    }
  });

  it('halten die Reihenfolge des Originals ein', () => {
    expect(data.wares.map((w) => w.group)).toEqual([
      'cold',
      'cold',
      'cold',
      'cold',
      'smoke',
      'hot',
      'hot',
    ]);
    expect(data.groups.map((g) => g.id)).toEqual(['cold', 'hot', 'smoke']);
  });

  it('enthalten nur erlaubte Gruppenwerte', () => {
    for (const { name: _, ...group } of data.groups) expect(toGroup(group)).toEqual(group);
  });
});
