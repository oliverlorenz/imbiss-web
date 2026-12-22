/** Einflussfaktoren wie Regen oder Ferien. */
import type { Rng } from '../shared/random';

/** Zusätzlicher Einfluss, der an manchen Tagen auf die Kundschaft wirkt. */
export interface Factor {
  id: string;
  /** Wahrscheinlichkeit je Tag in Prozent */
  probability: number;
  /** Änderung der Kundschaft in Prozent je Warengruppe */
  effects: Record<string, number>;
}

export const MAX_FACTORS = 8;
const MIN_EFFECT = -100;
const MAX_EFFECT = 200;
const MAX_NAME = 20;

export interface CatalogFactor extends Factor {
  name: string;
  icon: string;
}

const isInt = (value: number, min: number, max: number): boolean =>
  Number.isInteger(value) && value >= min && value <= max;

/** Liefert den Faktor nur, wenn alle Werte brauchbar sind. Leere Wirkung heißt 0. */
export function toFactor(input: unknown): CatalogFactor | undefined {
  const { id, name, icon, probability, effects } = (input ?? {}) as Record<string, unknown>;
  if (typeof id !== 'string' || !id || typeof name !== 'string' || !name.trim()) return undefined;
  if (probability === '' || !isInt(Number(probability), 1, 100)) return undefined;
  const clean: Record<string, number> = {};
  for (const [group, raw] of Object.entries((effects ?? {}) as Record<string, unknown>)) {
    const value = Number(raw);
    if (!isInt(value, MIN_EFFECT, MAX_EFFECT)) return undefined;
    if (value) clean[group] = value;
  }
  const symbol = typeof icon === 'string' ? [...icon.trim()].slice(0, 4).join('') : '';
  return {
    id,
    name: name.trim().slice(0, MAX_NAME),
    icon: symbol || '✨',
    probability: Number(probability),
    effects: clean,
  };
}

export function parseFactors(raw: string | null): CatalogFactor[] {
  try {
    const list: unknown = JSON.parse(raw ?? '[]');
    if (!Array.isArray(list)) return [];
    return list.flatMap((entry) => toFactor(entry) ?? []).slice(0, MAX_FACTORS);
  } catch {
    return [];
  }
}

export function canAddFactor(factors: readonly Factor[]): boolean {
  return factors.length < MAX_FACTORS;
}

/** Ohne Faktoren wird nicht gewürfelt, damit die Zufallsfolge des Originals bleibt. */
export function rollFactors(rng: Rng, factors: readonly Factor[]): string[] {
  return factors.filter((f) => rng() * 100 < f.probability).map((f) => f.id);
}

/** Aktive Faktoren wirken zusammen: Änderung der Kundschaft einer Gruppe in Prozent. */
export function factorPercent(
  factors: readonly Factor[],
  active: readonly string[],
  group: string,
): number {
  return factors
    .filter((f) => active.includes(f.id))
    .reduce((sum, f) => sum + (f.effects[group] ?? 0), 0);
}
