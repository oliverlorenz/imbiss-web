// @vitest-environment jsdom
import { loadFactors, saveFactors } from '../factor/factor.storage';
import { loadGroups, saveGroups } from '../group/group.storage';
import { loadProducts, saveProducts } from '../product/product.storage';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadSettings, saveSettings } from './settings';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

function blockStorage(): void {
  const blocked = (): never => {
    throw new Error('SecurityError');
  };
  vi.spyOn(localStorage, 'getItem').mockImplementation(blocked);
  vi.spyOn(localStorage, 'setItem').mockImplementation(blocked);
}

describe('gesperrter Speicher', () => {
  it('liefert beim Laden die Vorgaben', () => {
    blockStorage();
    expect(loadFactors()).toEqual([]);
    expect(loadProducts(loadGroups())).toEqual([]);
    expect(loadGroups()).toHaveLength(3);
    expect(loadSettings().currency).toBe('DM');
  });

  it('wirft beim Speichern nicht', () => {
    blockStorage();
    expect(() => {
      saveFactors([]);
      saveGroups([]);
      saveProducts([]);
      saveSettings({ currency: 'EUR', language: 'de' });
    }).not.toThrow();
  });
});
