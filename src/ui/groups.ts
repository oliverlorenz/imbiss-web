/** Warengruppen: angepasste Originalgruppen und eigene, gespeichert im Browser. */
import { DEFAULT_GROUPS, type GroupDef } from '../game/rules';

export const MAX_CUSTOM_GROUPS = 5;
const MAX_NAME = 20;

export interface CatalogGroup extends GroupDef {
  /** Nur eigene Gruppen; die Originalgruppen heißen je nach Sprache. */
  name?: string;
}

/** Erlaubter Bereich je Zahlenwert; `temperature` wird als Betrag mit Richtung geprüft. */
const LIMITS = {
  weekday: [0, 100],
  saturday: [0, 100],
  sunday: [0, 100],
  priceDivisor: [1, 1000],
  temperature: [-50, 50],
  bonusPercent: [0, 50],
} as const;

const KEY = 'imbiss.groups';

export const isBuiltin = (id: string): boolean => DEFAULT_GROUPS.some((g) => g.id === id);

/** Liefert die Gruppe nur, wenn alle Werte brauchbar sind. */
export function toGroup(input: unknown): CatalogGroup | undefined {
  const source = (input ?? {}) as Record<string, unknown>;
  const { id, name } = source;
  if (typeof id !== 'string' || !id) return undefined;
  const values = {} as Record<keyof typeof LIMITS, number>;
  for (const [key, [min, max]] of Object.entries(LIMITS)) {
    const raw = source[key];
    const value = Number(raw);
    if (raw === '' || raw === null || !Number.isInteger(value) || value < min || value > max) {
      return undefined;
    }
    values[key as keyof typeof LIMITS] = value;
  }
  if (isBuiltin(id)) return { id, ...values };
  if (typeof name !== 'string' || !name.trim()) return undefined;
  return { id, name: name.trim().slice(0, MAX_NAME), ...values };
}

/** Die drei Originalgruppen stehen immer vorne, unbrauchbare Einträge fallen weg. */
export function parseGroups(raw: string | null): CatalogGroup[] {
  let list: CatalogGroup[] = [];
  try {
    const parsed: unknown = JSON.parse(raw ?? '[]');
    if (Array.isArray(parsed)) list = parsed.flatMap((entry) => toGroup(entry) ?? []);
  } catch {
    // kein gültiges JSON
  }
  const builtin = DEFAULT_GROUPS.map((d) => list.find((g) => g.id === d.id) ?? { ...d });
  const custom = list.filter(
    (g, i) => !isBuiltin(g.id) && list.findIndex((o) => o.id === g.id) === i,
  );
  return [...builtin, ...custom.slice(0, MAX_CUSTOM_GROUPS)];
}

export function loadGroups(): CatalogGroup[] {
  try {
    return parseGroups(localStorage.getItem(KEY));
  } catch {
    return parseGroups(null); // Speicher gesperrt
  }
}

export function saveGroups(groups: CatalogGroup[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(groups));
  } catch {
    // Speicher gesperrt: gilt dann nur für diese Sitzung
  }
}
