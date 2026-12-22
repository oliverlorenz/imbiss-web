import data from '../../game/data.json';
import { catalog, preferences } from '../context';
import type { CatalogGroup } from '../groups';

/** Vorauswahl, wenn die gewählte Gruppe wegfällt. */
export const FIRST_GROUP = 'cold';

/** Originalgruppen heißen je nach Sprache, eigene wie angelegt. */
export function groupName(group: CatalogGroup): string {
  const original = data.groups.find((d) => d.id === group.id);
  return group.name ?? original?.name[preferences.settings.language] ?? group.id;
}

export function groupLabel(id: string): string {
  const group = catalog.groups.find((g) => g.id === id);
  return group ? groupName(group) : id;
}
