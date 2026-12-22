import { readStored, writeStored } from '../shared/storage';
import { type CatalogGroup, parseGroups } from './group';

const KEY = 'imbiss.groups';

export const loadGroups = (): CatalogGroup[] => parseGroups(readStored(KEY));

export const saveGroups = (groups: CatalogGroup[]): void => writeStored(KEY, groups);
