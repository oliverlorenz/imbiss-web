/** Selbst angelegte Einflussfaktoren wie Regen oder Ferien, gespeichert im Browser. */
import type { Factor } from '../game/rules';

export const MAX_FACTORS = 8;
export const MIN_EFFECT = -100;
export const MAX_EFFECT = 200;
const MAX_NAME = 20;

export interface CatalogFactor extends Factor {
  name: string;
  icon: string;
}

const KEY = 'imbiss.factors';
const isInt = (value: number, min: number, max: number) =>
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

export function loadFactors(): CatalogFactor[] {
  try {
    return parseFactors(localStorage.getItem(KEY));
  } catch {
    return []; // Speicher gesperrt
  }
}

export function saveFactors(factors: CatalogFactor[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(factors));
  } catch {
    // Speicher gesperrt: gilt dann nur für diese Sitzung
  }
}
