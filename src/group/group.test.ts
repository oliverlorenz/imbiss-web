import { describe, expect, it } from 'vitest';
import { DEFAULT_GROUPS, MAX_CUSTOM_GROUPS, parseGroups, toGroup } from './group';

const sweets = {
  id: 'g1',
  name: ' Süßes ',
  weekday: 15,
  saturday: 20,
  sunday: 25,
  priceDivisor: 15,
  temperature: 0,
  bonusPercent: 10,
};

describe('Originalgruppen', () => {
  it('stehen in fester Reihenfolge und enthalten nur erlaubte Werte', () => {
    expect(DEFAULT_GROUPS.map((g) => g.id)).toEqual(['cold', 'hot', 'smoke']);
    for (const group of DEFAULT_GROUPS) expect(toGroup(group)).toEqual(group);
  });
});

describe('Warengruppen', () => {
  it('werden bereinigt', () => {
    expect(toGroup({ ...sweets, weekday: '15' })).toEqual({ ...sweets, name: 'Süßes' });
  });

  it('werden bei unbrauchbaren Werten verworfen', () => {
    for (const bad of [
      { name: ' ' },
      { weekday: '' },
      { sunday: 101 },
      { priceDivisor: 0 },
      { temperature: 1.5 },
    ]) {
      expect(toGroup({ ...sweets, ...bad })).toBeUndefined();
    }
  });

  it('enthalten immer zuerst die Originalgruppen', () => {
    for (const raw of [null, 'x', '{}', '[null]']) expect(parseGroups(raw)).toEqual(DEFAULT_GROUPS);
    const changed = { ...DEFAULT_GROUPS[1]!, weekday: 5 };
    const list = parseGroups(JSON.stringify([sweets, changed, sweets]));
    expect(list.map((g) => g.id)).toEqual(['cold', 'hot', 'smoke', 'g1']);
    expect(list[1]!.weekday).toBe(5);
  });

  it('halten die Obergrenze ein', () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ ...sweets, id: `g${i}` }));
    expect(parseGroups(JSON.stringify(many))).toHaveLength(3 + MAX_CUSTOM_GROUPS);
  });
});
