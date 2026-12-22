import { describe, expect, it } from 'vitest';
import {
  type Rng, type State, between, buy, isOver, newGame, sellDay, setPrice, verdict,
  wholesaleOffer,
} from './rules';

/** Reproduzierbarer Zufall (mulberry32). */
function seeded(seed: number): Rng {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const state = (over: Partial<State> = {}): State => ({
  ...newGame(2, seeded(1)),
  temperature: 20,
  offer: [50, 50, 50, 60, 200, 100, 120],
  ...over,
});

describe('Zufall', () => {
  it('schließt die obere Grenze aus', () => {
    expect(between(() => 0, 1, 3)).toBe(1);
    expect(between(() => 0.999999, 1, 3)).toBe(2);
  });
});

describe('Großhändler', () => {
  it('macht freitags Eis teurer und warme Speisen billiger', () => {
    const monday = wholesaleOffer(() => 0, 20, 0);
    const friday = wholesaleOffer(() => 0, 20, 4);
    expect(monday).toEqual([40, 40, 40, 50, 200, 110, 130]);
    expect(friday).toEqual([55, 55, 55, 65, 200, 95, 115]);
  });
});

describe('Einkauf', () => {
  it('zieht Geld ab und geht nur einmal am Tag', () => {
    const after = buy(state(), [5, 3, 0, 0, 0, 0, 0]);
    expect(after.money).toBe(600);
    expect(after.stock).toEqual([5, 3, 0, 0, 0, 0, 0]);
    expect(() => buy(after, [1, 0, 0, 0, 0, 0, 0])).toThrow();
  });

  it('verbietet Schulden und das Wochenende', () => {
    expect(() => buy(state(), [21, 0, 0, 0, 0, 0, 0])).toThrow(/Geld/);
    expect(() => buy(state({ day: 5 }), [1, 0, 0, 0, 0, 0, 0])).toThrow();
  });
});

describe('Preise', () => {
  it('lassen sich nur für vorrätige Waren ändern, 0 behält den alten', () => {
    const s = state({ stock: [1, 0, 0, 0, 0, 0, 0] });
    expect(setPrice(s, 1, 50).price[1]).toBe(0);
    expect(setPrice(setPrice(s, 0, 80), 0, 0).price[0]).toBe(80);
  });
});

describe('Verkaufstag', () => {
  const stocked = state({
    stock: [50, 50, 50, 50, 50, 50, 50],
    price: [80, 80, 80, 90, 300, 200, 200],
  });

  it('bilanziert Geld und Lager', () => {
    for (let seed = 0; seed < 200; seed++) {
      const { state: after, report } = sellDay(stocked, seeded(seed));
      const revenue = report.sold.reduce((sum, n, i) => sum + n * report.price[i]!, 0);
      expect(report.moneyAfter).toBe(stocked.money + revenue);
      expect(after.stock).toEqual(stocked.stock.map((n, i) => n - report.sold[i]!));
      expect(report.sales).toHaveLength(report.customers);
      expect(after.day).toBe(1);
    }
  });

  it('berechnet die Kundenzahl aus Temperatur und Höchstpreisen', () => {
    // kalt 20+5-9 = 16, warm 30-10-6 = 14, Zigaretten 10-3 = 7
    expect(sellDay(stocked, seeded(3)).report.customers).toBe(37);
  });

  it('kennt die Bratwurst-Anomalie: eine zu teure Ware vertreibt die ganze Gruppe', () => {
    const s = { ...stocked, price: [1, 1, 1, 9999, 300, 200, 200] };
    const { report } = sellDay(s, seeded(4));
    expect(report.sold.slice(0, 4)).toEqual([0, 0, 0, 0]);
  });

  it('hat ohne Ware keine Kunden', () => {
    expect(sellDay(state(), seeded(5)).report.customers).toBe(0);
  });

  it('verkauft höchstens den Vorrat', () => {
    const s = state({ stock: [1, 0, 0, 0, 0, 0, 0], price: [10, 0, 0, 0, 0, 0, 0] });
    const { state: after, report } = sellDay(s, seeded(6));
    expect(report.sold[0]).toBe(1);
    expect(after.stock[0]).toBe(0);
    expect(report.sales.slice(1).every((sale) => sale.outcome === 'soldOut')).toBe(true);
  });
});

describe('Eigene Produkte', () => {
  const extras = [{ group: 'cold', basePrice: 60 }, { group: 'smoke', basePrice: 200 }] as const;
  const own = (stock: number[], price: number[]): State => ({
    ...newGame(2, seeded(1), [...extras]), temperature: 20, stock, price,
  });
  const price = [80, 80, 80, 90, 300, 200, 200, 85, 250];

  it('erscheinen mit Angebot, Lager und Preis hinter den Originalen', () => {
    const s = newGame(2, seeded(1), [...extras]);
    expect([s.stock.length, s.price.length, s.offer.length]).toEqual([9, 9, 9]);
    expect(wholesaleOffer(() => 0, 20, 0, [...extras]).slice(7)).toEqual([48, 133]);
  });

  it('bringen nur mit Vorrat zusätzliche Kundschaft', () => {
    const without = sellDay(own([50, 50, 50, 50, 50, 50, 50, 0, 0], price), seeded(2)).report;
    const stocked = sellDay(own([50, 50, 50, 50, 50, 50, 50, 50, 0], price), seeded(2)).report;
    expect(stocked.customers - without.customers).toBe(2);
  });

  it('bringen höchstens 30 % mehr Kundschaft je Gruppe', () => {
    const customers = (n: number) => {
      const own = Array.from({ length: n }, () => ({ group: 'hot' as const, basePrice: 100 }));
      const s = newGame(2, seeded(1), own);
      const all = s.stock.map((_, i) => (i === 5 || i >= 7 ? 50 : 0));
      return sellDay({ ...s, temperature: 0, stock: all, price: all.map(() => 100) }, seeded(2))
        .report.customers;
    };
    expect([0, 1, 2, 3, 6].map(customers)).toEqual([25, 28, 31, 34, 34]);
  });

  it('werden verkauft und bilanziert', () => {
    const s = own([0, 0, 0, 0, 0, 0, 0, 500, 500], price);
    const { state: after, report } = sellDay(s, seeded(3));
    expect(report.sold[7]).toBeGreaterThan(0);
    expect(report.sold[8]).toBeGreaterThan(0);
    expect(after.money).toBe(s.money + report.sold[7]! * 85 + report.sold[8]! * 250);
    expect(after.offer).toHaveLength(9);
  });

  it('lassen sich einkaufen', () => {
    const s = newGame(2, seeded(1), [...extras]);
    expect(buy(s, [0, 0, 0, 0, 0, 0, 0, 2, 0]).stock[7]).toBe(2);
  });
});

describe('Spielende', () => {
  it('nach der letzten Woche oder mit voller Kasse', () => {
    expect(isOver(state({ week: 2, day: 0 }))).toBe(true);
    expect(isOver(state({ week: 1, day: 6 }))).toBe(false);
    expect(isOver(state({ money: 1_000_000 }))).toBe(true);
  });

  it('bewertet den Schnitt pro Woche', () => {
    expect(verdict(state({ money: 1000 }))).toMatchObject({ perWeek: 5 });
    expect(verdict(state({ money: 1000 })).rating).toBe('emigrate');
    expect(verdict(state({ money: 2000 })).rating).toBe('cans');
    expect(verdict(state({ money: 1_000_000 }))).toMatchObject({ rating: undefined, overflow: true });
  });
});
