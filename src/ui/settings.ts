/**
 * Einstellungen, im Browser gespeichert. Die Währung ändert nur die Anzeige:
 * gerechnet wird weiter in Hundertsteln, ohne Wechselkurs.
 */
import { readStored, writeStored } from '../shared/storage';
import { LANGUAGES, type LanguageCode } from './i18n';

export const CURRENCIES = { DM: 'DM', EUR: '€', CHF: 'CHF', USD: '$', GBP: '£' } as const;

export type CurrencyCode = keyof typeof CURRENCIES;

export interface Settings {
  currency: CurrencyCode;
  language: LanguageCode;
}

const KEY = 'imbiss.settings';

/** Deutsch bei deutschem Browser, sonst Englisch. */
function defaultLanguage(browser: string): LanguageCode {
  return browser.toLowerCase().startsWith('de') ? 'de' : 'en';
}

/** Unbekannte oder kaputte Werte fallen einzeln auf die Vorgabe zurück. */
export function parseSettings(raw: string | null, browser = 'de'): Settings {
  const settings: Settings = { currency: 'DM', language: defaultLanguage(browser) };
  try {
    const stored = JSON.parse(raw ?? '{}') as Partial<Settings> | null;
    if (stored?.currency && Object.hasOwn(CURRENCIES, stored.currency)) {
      settings.currency = stored.currency;
    }
    if (stored?.language && Object.hasOwn(LANGUAGES, stored.language)) {
      settings.language = stored.language;
    }
  } catch {
    // kein gültiges JSON
  }
  return settings;
}

export function loadSettings(): Settings {
  return parseSettings(readStored(KEY), navigator.language);
}

export const saveSettings = (settings: Settings): void => writeStored(KEY, settings);

export function formatMoney(hundredths: number, { currency, language }: Settings): string {
  const amount = (hundredths / 100).toLocaleString(LANGUAGES[language].locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${amount} ${CURRENCIES[currency]}`;
}
