/** Von Spielbildschirmen und Einstellungsdialog gemeinsam genutzt: Einstellungen und Katalog. */
import { loadFactors } from '../factor/factor.storage';
import { loadGroups } from '../group/group.storage';
import { loadProducts } from '../product/product.storage';
import { LANGUAGES, type LanguageCode } from './i18n';
import { formatMoney, loadSettings } from './settings';

const groups = loadGroups();

/** Katalog für das nächste Spiel. */
export const catalog = { groups, products: loadProducts(groups), factors: loadFactors() };

export const preferences = { settings: loadSettings() };

export const t = (): (typeof LANGUAGES)[LanguageCode] => LANGUAGES[preferences.settings.language];
export const money = (hundredths: number): string => formatMoney(hundredths, preferences.settings);
export const coin = (): string => t().currencies[preferences.settings.currency].coin;
