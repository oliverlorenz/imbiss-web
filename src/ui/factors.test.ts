import { describe, expect, it } from 'vitest';
import { MAX_FACTORS, parseFactors, toFactor } from './factors';

const rain = {
  id: 'f1',
  name: ' Regen ',
  icon: '🌧️',
  probability: 30,
  effects: { cold: -40, hot: 10 },
};

describe('Einflussfaktoren', () => {
  it('werden bereinigt, leere Wirkungen fallen weg', () => {
    expect(
      toFactor({ ...rain, probability: '30', effects: { cold: '-40', hot: '10', smoke: '' } }),
    ).toEqual({ ...rain, name: 'Regen' });
  });

  it('werden bei unbrauchbaren Werten verworfen', () => {
    for (const bad of [
      { name: '' },
      { probability: 0 },
      { probability: 101 },
      { effects: { cold: -101 } },
      { effects: { cold: 'x' } },
    ]) {
      expect(toFactor({ ...rain, ...bad })).toBeUndefined();
    }
  });

  it('überstehen kaputten Speicher und halten die Obergrenze ein', () => {
    for (const raw of [null, 'x', '{}', '[null]']) expect(parseFactors(raw)).toEqual([]);
    expect(parseFactors(JSON.stringify(Array(30).fill(rain)))).toHaveLength(MAX_FACTORS);
  });
});
