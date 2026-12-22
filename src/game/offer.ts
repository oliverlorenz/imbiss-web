/** Tagesangebot des Großhändlers. */
import { DEFAULT_GROUPS, type GroupDef } from '../group/group';
import type { Product } from '../product/product';
import { type Rng, between } from '../shared/random';

export function wholesaleOffer(
  rng: Rng,
  temperature: number,
  day: number,
  extras: Product[] = [],
  groups: readonly GroupDef[] = DEFAULT_GROUPS,
): number[] {
  const steps: [number, number, number][] = [
    [5, 20, 45],
    [10, 30, 50],
    [15, 40, 60],
    [20, 40, 70],
    [30, 50, 90],
    [35, 80, 100],
  ];
  let lo = 10;
  let hi = 40;
  for (const [above, l, h] of steps) {
    if (temperature > above) [lo, hi] = [l, h];
  }
  if (day === 4) {
    lo += 15;
    hi += 15;
  }
  const ice0 = between(rng, lo, hi);
  const ice1 = between(rng, lo, hi);
  const ice2 = between(rng, lo, hi);
  const cola = between(rng, lo, hi) + 10;
  const sausage = 150 - between(rng, lo, hi);
  const fries = 170 - between(rng, lo, hi);
  const cigarettes = between(rng, 4, 9) * 50;
  // Eigene Produkte folgen der Preisbewegung, die zum Wetterverhalten ihrer Gruppe passt
  const own = extras.map(({ group, basePrice }) => {
    const warmth = Math.sign(groups.find((g) => g.id === group)?.temperature ?? 0);
    const factor =
      warmth > 0
        ? between(rng, lo, hi) / 50
        : warmth < 0
          ? (150 - between(rng, lo, hi)) / 100
          : between(rng, 4, 9) / 6;
    return Math.max(1, Math.round(basePrice * factor));
  });
  return [ice0, ice1, ice2, cola, cigarettes, sausage, fries, ...own];
}
