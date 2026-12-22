import { describe, expect, it } from 'vitest';
import groups from '../group/groups.json';
import wares from '../product/wares.json';
import { LANGUAGES } from './i18n';

describe('Stammdaten', () => {
  it('haben Namen in jeder Sprache', () => {
    for (const { name } of [...wares, ...groups]) {
      for (const language of Object.keys(LANGUAGES)) {
        expect(name[language as keyof typeof name]).toBeTruthy();
      }
    }
  });
});
