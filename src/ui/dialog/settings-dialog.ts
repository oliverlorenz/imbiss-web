/** Einstellungsdialog: Sprache, Währung und die Formulare des Katalogs. */
import { coin, preferences, t } from '../context';
import { queryOrFail } from '../dom';
import { LANGUAGES, type LanguageCode } from '../i18n';
import { CURRENCIES, type CurrencyCode, saveSettings } from '../settings';
import { currentFactorSelection, initFactorForm, renderFactors } from './factor-form';
import { currentGroupSelection, initGroupForm, renderGroups } from './group-form';
import { clearProductError, initProductForm, renderProducts } from './product-form';

const currencySelect = queryOrFail<HTMLSelectElement>('#currency');
const languageSelect = queryOrFail<HTMLSelectElement>('#language');
/** Wird nach jedem Wechsel von Sprache oder Währung aufgerufen. */
let changed = (): void => {};

/** Setzt Sprache und Währung in den festen Teilen der Seite. */
function applySettings(): void {
  const { settings } = preferences;
  const texts = t();
  const { coins } = texts.currencies[settings.currency];
  const fixed: Record<string, string> = {
    ...(Object.fromEntries(
      Object.entries(texts).filter(([, value]) => typeof value === 'string'),
    ) as Record<string, string>),
    helpIntro: texts.helpIntro(CURRENCIES[settings.currency]),
    helpPrices: texts.helpPrices(coins),
    priceStep: texts.priceStep(coin()),
    productPrice: texts.productPrice(coin()),
  };
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    el.textContent = fixed[el.dataset.i18n ?? ''] ?? '';
  });
  document.documentElement.lang = settings.language;
  currencySelect.replaceChildren(
    ...Object.entries(CURRENCIES).map(
      ([code, symbol]) =>
        new Option(`${texts.currencies[code as CurrencyCode].label} (${symbol})`, code),
    ),
  );
  currencySelect.value = settings.currency;
  languageSelect.value = settings.language;
  clearProductError();
  renderGroups(currentGroupSelection());
  renderFactors(currentFactorSelection());
  renderProducts();
}

function changeSettings(): void {
  preferences.settings = {
    currency: currencySelect.value as CurrencyCode,
    language: languageSelect.value as LanguageCode,
  };
  saveSettings(preferences.settings);
  applySettings();
  changed();
}

export function initSettingsDialog(onChange: () => void): void {
  changed = onChange;
  initGroupForm(() => {
    renderFactors();
    renderProducts();
  });
  initFactorForm();
  initProductForm();
  for (const [code, { name }] of Object.entries(LANGUAGES)) {
    languageSelect.add(new Option(name, code));
  }
  currencySelect.addEventListener('change', changeSettings);
  languageSelect.addEventListener('change', changeSettings);
  applySettings();
}
