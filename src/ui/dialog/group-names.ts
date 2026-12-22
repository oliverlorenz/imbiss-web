import { type CatalogGroup, originalGroupNames } from '../../group/group';
import { catalog, preferences } from '../context';

/** Originalgruppen heißen je nach Sprache, eigene wie angelegt. */
export function groupName(group: CatalogGroup): string {
  return group.name ?? originalGroupNames(group.id)?.[preferences.settings.language] ?? group.id;
}

export function groupLabel(id: string): string {
  const group = catalog.groups.find((g) => g.id === id);
  return group ? groupName(group) : id;
}
