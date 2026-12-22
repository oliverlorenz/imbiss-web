import { readStored, writeStored } from '../shared/storage';
import { type CustomProduct, parseProducts } from './product';

const KEY = 'imbiss.products';

export function loadProducts(groups: readonly { id: string }[]): CustomProduct[] {
  return parseProducts(readStored(KEY), groups);
}

export const saveProducts = (products: CustomProduct[]): void => writeStored(KEY, products);
