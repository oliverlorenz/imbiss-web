/** Selbst angelegte Produkte, gespeichert im Browser. */
import { DEFAULT_GROUPS, MAX_PRICE, type Product } from '../game/rules';

export const MAX_PRODUCTS = 10;
export const MAX_NAME = 20;

export interface CustomProduct extends Product {
  name: string;
  icon: string;
}

const KEY = 'imbiss.products';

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

export function loadProducts(groups: readonly { id: string }[]): CustomProduct[] {
  try {
    return parseProducts(localStorage.getItem(KEY), groups);
  } catch {
    return []; // Speicher gesperrt
  }
}

export function saveProducts(products: CustomProduct[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(products));
  } catch {
    // Speicher gesperrt: gilt dann nur für diese Sitzung
  }
}

/** Für Text, der in HTML eingesetzt wird. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
