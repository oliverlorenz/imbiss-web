/** Stand des laufenden Spiels und das, was alle Spielbildschirme brauchen. */
import { type State } from '../../game/state';
import { WARE_COUNT, WARES, type CustomProduct } from '../../product/product';
import { type CatalogFactor } from '../../factor/factor';
import { escapeHtml } from '../html';
import { preferences, t } from '../context';
import { queryOrFail } from '../dom';

export const app = queryOrFail('#app');

interface Session {
  state: State | undefined;
  /** Bestellmengen je Ware */
  order: number[];
  /** Eigene Produkte und Faktoren, Stand beim Start des Spiels */
  products: CustomProduct[];
  factors: CatalogFactor[];
}

export const session: Session = { state: undefined, order: [], products: [], factors: [] };

let saleTimer: number | undefined;
let redraw = (): void => {};

/** Ersetzt den Bildschirm und beendet den laufenden Verkauf. */
export function show(html: string): void {
  window.clearInterval(saleTimer);
  redraw = () => {};
  app.innerHTML = html;
  window.scrollTo(0, 0);
}

export function setSaleTimer(tick: () => void, milliseconds: number): void {
  saleTimer = window.setInterval(tick, milliseconds);
}

/** Legt fest, wie der sichtbare Bildschirm neu gezeichnet wird. */
export function onRefresh(next: () => void): void {
  redraw = next;
}

export function refreshScreen(): void {
  redraw();
}

/** Nur auf Spielbildschirmen aufrufen. */
export function currentState(): State {
  if (!session.state) throw new Error('Es läuft kein Spiel');
  return session.state;
}

export function emptyOrder(): number[] {
  return new Array<number>(WARE_COUNT + session.products.length).fill(0);
}

/** Name und Icon einer Ware, HTML-sicher. */
export function ware(i: number): { name: string; icon: string } {
  const own = session.products[i - WARE_COUNT];
  if (own) return { name: escapeHtml(own.name), icon: escapeHtml(own.icon) };
  const original = WARES[i];
  if (!original) throw new Error(`Ware fehlt: ${i}`);
  return { name: original.name[preferences.settings.language], icon: original.icon };
}

/** Hinweis auf die Faktoren eines Tages. */
export function todayLine(active: string[]): string {
  const names = session.factors
    .filter((f) => active.includes(f.id))
    .map((f) => `${escapeHtml(f.icon)} ${escapeHtml(f.name)}`);
  return names.length ? `<p class="today">${t().today}: ${names.join(' · ')}</p>` : '';
}
