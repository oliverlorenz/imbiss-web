/** Warengruppen: die drei Originalgruppen und eigene. */
import originals from './groups.json';

/** Warengruppe mit den Werten, die ihre Kundschaft bestimmen. */
export interface GroupDef {
  id: string;
  /** Grundkundschaft Montag bis Freitag, am Samstag und am Sonntag */
  weekday: number;
  saturday: number;
  sunday: number;
  /** Je so viele Pfennig höchster Verkaufspreis kommt ein Kunde weniger */
  priceDivisor: number;
  /** Je so viele °C ein Kunde mehr (positiv) oder weniger (negativ); 0: Wetter egal */
  temperature: number;
  /** Zuschlag in Prozent je zusätzlichem vorrätigem Produkt */
  bonusPercent: number;
}

/** Die drei Gruppen des Originals, Werte aus `groups.json`. */
export const DEFAULT_GROUPS: readonly GroupDef[] = originals.map(
  ({ name: _, ...values }) => values,
);

/** Vorauswahl, wenn eine gewählte Gruppe wegfällt. */
export const FIRST_GROUP = 'cold';

/** Namen einer Originalgruppe je Sprache; eigene Gruppen haben keine. */
export function originalGroupNames(id: string): { de: string; en: string } | undefined {
  return originals.find((g) => g.id === id)?.name;
}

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

export function canAddGroup(groups: readonly CatalogGroup[]): boolean {
  return groups.length < DEFAULT_GROUPS.length + MAX_CUSTOM_GROUPS;
}

/** Setzt eine Originalgruppe auf ihre ursprünglichen Werte zurück. */
export function resetGroup(groups: readonly CatalogGroup[], id: string): CatalogGroup[] {
  const original = DEFAULT_GROUPS.find((g) => g.id === id);
  return groups.map((g) => (g.id === id && original ? { ...original } : g));
}
