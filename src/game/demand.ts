/** Wie viele Kunden je Warengruppe kommen. */
import { factorPercent } from '../factor/factor';
import { DEFAULT_GROUPS, type GroupDef } from '../group/group';
import { WARE_COUNT, WARES } from '../product/product';
import { type State, at } from './state';

/** Warengruppe der Originalwaren. */
const ORIGINAL_GROUPS: readonly string[] = WARES.map((w) => w.group);
/** Höchstens so viele Produkte erhöhen die Kundschaft einer Gruppe. */
const MAX_BONUS_PRODUCTS = 3;

const div = (a: number, b: number): number => Math.trunc(a / b);

export interface Demand {
  inStock: number[];
  cheapest: number;
  maxPrice: number;
  demand: number;
}

/** Alle Warennummern einer Gruppe: Originale und eigene Produkte. */
function members(state: State, group: string): number[] {
  return [...ORIGINAL_GROUPS, ...state.extras.map((e) => e.group)].flatMap((g, i) =>
    g === group ? [i] : [],
  );
}

export function groupDemand(state: State, group: string, demand: number): Demand {
  const wares = members(state, group);
  const inStock = wares.filter((i) => at(state.stock, i) !== 0);
  let cheapest = inStock[0] ?? 0;
  for (const i of inStock) {
    if (at(state.price, i) < at(state.price, cheapest)) cheapest = i;
  }
  // Höchstpreis über alle Waren der Gruppe, auch ausverkaufte
  const maxPrice = Math.max(...wares.map((i) => at(state.price, i)));
  return { inStock, cheapest, maxPrice, demand };
}

/** Anzahl der Kunden einer Gruppe für den heutigen Tag. */
export function demand(state: State, group: GroupDef): number {
  const wares = members(state, group.id);
  const stocked = wares.filter((i) => at(state.stock, i) > 0);
  if (!stocked.length) return 0;

  const base = state.day === 5 ? group.saturday : state.day === 6 ? group.sunday : group.weekday;
  // Eigene Produkte bringen Zulauf. Eigene Gruppen haben keine Originalwaren,
  // dort zählt erst das zweite Produkt.
  const own = stocked.filter((i) => i >= WARE_COUNT).length;
  const extra =
    own === stocked.length && !DEFAULT_GROUPS.some((g) => g.id === group.id) ? own - 1 : own;
  const bonus = div(base * Math.min(extra, MAX_BONUS_PRODUCTS) * group.bonusPercent, 100);

  const maxPrice = Math.max(...wares.map((i) => at(state.price, i)));
  const weather = group.temperature
    ? Math.sign(group.temperature) * div(state.temperature, Math.abs(group.temperature))
    : 0;
  const customers = Math.max(base + bonus - div(maxPrice, group.priceDivisor) + weather, 0);

  const percent = factorPercent(state.factors, state.active, group.id);
  return Math.max(customers + div(customers * percent, 100), 0);
}
