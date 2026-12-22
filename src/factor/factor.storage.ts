import { readStored, writeStored } from '../shared/storage';
import { type CatalogFactor, parseFactors } from './factor';

const KEY = 'imbiss.factors';

export const loadFactors = (): CatalogFactor[] => parseFactors(readStored(KEY));

export const saveFactors = (factors: CatalogFactor[]): void => writeStored(KEY, factors);
