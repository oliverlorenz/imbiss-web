/** Waren: die Originalwaren und selbst angelegte Produkte. */
import { DEFAULT_GROUPS } from '../group/group';
import wares from './wares.json';

/** Originalwaren. Die Reihenfolge ist fest, Preisformeln und Kundenlose hängen daran. */
export const WARES = wares;
export const WARE_COUNT = WARES.length;

/** Höchster Preis in Pfennigen, für Einkauf und Verkauf. */
export const MAX_PRICE = 9999;

/** Selbst angelegtes Produkt; in allen Listen hinter den Originalwaren. */
export interface Product {
  /** `id` der Warengruppe */
  group: string;
  /** Üblicher Einkaufspreis, um den das Tagesangebot schwankt */
  basePrice: number;
}

export const MAX_PRODUCTS = 10;
const MAX_NAME = 20;

export interface CustomProduct extends Product {
  name: string;
  icon: string;
}

/** Bereinigt eine Eingabe; liefert nichts, wenn sie unbrauchbar ist. */
export function toProduct(
  input: unknown,
  groups: readonly { id: string }[] = DEFAULT_GROUPS,
): CustomProduct | undefined {
  const { name, icon, group, basePrice } = (input ?? {}) as Record<string, unknown>;
  if (typeof name !== 'string' || !name.trim()) return undefined;
  if (!groups.some((g) => g.id === group)) return undefined;
  const price = Number(basePrice);
  if (!Number.isInteger(price) || price < 1 || price > MAX_PRICE) return undefined;
  const symbol = typeof icon === 'string' ? [...icon.trim()].slice(0, 4).join('') : '';
  return {
    name: name.trim().slice(0, MAX_NAME),
    icon: symbol || '🍽️',
    group: group as string,
    basePrice: price,
  };
}

export function parseProducts(
  raw: string | null,
  groups: readonly { id: string }[] = DEFAULT_GROUPS,
): CustomProduct[] {
  try {
    const list: unknown = JSON.parse(raw ?? '[]');
    if (!Array.isArray(list)) return [];
    return list.flatMap((entry) => toProduct(entry, groups) ?? []).slice(0, MAX_PRODUCTS);
  } catch {
    return [];
  }
}

export function canAddProduct(products: readonly Product[]): boolean {
  return products.length < MAX_PRODUCTS;
}

/** Gruppen mit eigenen Produkten dürfen nicht gelöscht werden. */
export function usesGroup(products: readonly Product[], group: string): boolean {
  return products.some((p) => p.group === group);
}
