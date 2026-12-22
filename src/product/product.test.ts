import { describe, expect, it } from 'vitest';
import { MAX_PRODUCTS, WARES, parseProducts, toProduct } from './product';

const waffle = { name: ' Waffeln ', icon: '🧇', group: 'hot', basePrice: 90 };

describe('Originalwaren', () => {
  it('halten die Reihenfolge des Originals ein', () => {
    expect(WARES.map((w) => w.group)).toEqual([
      'cold',
      'cold',
      'cold',
      'cold',
      'smoke',
      'hot',
      'hot',
    ]);
  });
});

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
});
