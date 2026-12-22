/** Liefert eine Zahl in [0, 1). */
export type Rng = () => number;

/** Ganzzahl in [a, b), wie `Zufall` im Original. */
export function between(rng: Rng, a: number, b: number): number {
  return Math.floor(rng() * (b - a)) + a;
}
