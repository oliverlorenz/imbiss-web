import { describe, expect, it } from 'vitest';
import { formatMoney, parseSettings } from './settings';

describe('Einstellungen', () => {
  it('formatiert Beträge je nach Währung und Sprache ohne Umrechnung', () => {
    expect(formatMoney(1000, { currency: 'DM', language: 'de' })).toBe('10,00 DM');
    expect(formatMoney(123456, { currency: 'EUR', language: 'de' })).toBe('1.234,56 €');
    expect(formatMoney(123456, { currency: 'EUR', language: 'en' })).toBe('1,234.56 €');
  });

  it('fällt bei unbrauchbaren Werten auf die Vorgabe zurück', () => {
    for (const raw of [null, 'kaputt', 'null', '{"currency":"XYZ","language":"toString"}']) {
      expect(parseSettings(raw, 'de-DE')).toEqual({ currency: 'DM', language: 'de' });
    }
    expect(parseSettings('{"currency":"CHF"}', 'fr-FR')).toEqual({
      currency: 'CHF',
      language: 'en',
    });
    expect(parseSettings('{"language":"de"}', 'en-US')).toEqual({ currency: 'DM', language: 'de' });
  });
});
