import { describe, expect, it } from 'vitest';
import { MAX_PRODUCTS, escapeHtml, parseProducts, toProduct } from './products';

const waffle = { name: ' Waffeln ', icon: '🧇', group: 'hot', basePrice: 90 };

describe('Eigene Produkte', () => {
  it('werden bereinigt und bekommen ein Ersatz-Icon', () => {
    expect(toProduct({ ...waffle, icon: '' })).toEqual({ ...waffle, name: 'Waffeln', icon: '🍽️' });
  });

  it('werden bei unbrauchbaren Angaben verworfen', () => {
    for (const bad of [{ name: '  ' }, { group: 'sweet' }, { basePrice: 0 }, { basePrice: 1.5 }]) {
      expect(toProduct({ ...waffle, ...bad })).toBeUndefined();
    }
  });

  it('überstehen kaputten Speicher und halten die Obergrenze ein', () => {
    for (const raw of [null, 'x', '{}', '[null]']) expect(parseProducts(raw)).toEqual([]);
    expect(parseProducts(JSON.stringify(Array(30).fill(waffle)))).toHaveLength(MAX_PRODUCTS);
  });

  it('können kein HTML einschleusen', () => {
    expect(escapeHtml('<img src=x onerror="a">')).not.toMatch(/[<>"]/);
  });
});
