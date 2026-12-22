/**
 * Spielregeln von IMBISS PC 5.4, übertragen aus der Pascal-Rekonstruktion:
 * https://github.com/oliverlorenz/imbiss-pc/blob/main/src/imbiss.pas
 * Eigenheiten des Originals sind absichtlich erhalten. Alle Beträge in Pfennigen.
 */

/** Liefert eine Zahl in [0, 1). */
export type Rng = () => number;

export const WARE_COUNT = 7;

export const CIGARETTES = 4;

export type Group = 'cold' | 'hot' | 'smoke';
export const GROUPS: readonly Group[] = ['cold', 'hot', 'smoke'];

/** Warengruppe der sieben Originalwaren. */
const ORIGINAL_GROUPS: readonly Group[] = ['cold', 'cold', 'cold', 'cold', 'smoke', 'hot', 'hot'];
/** Zuschlag je vorrätigem eigenem Produkt in Zehnteln der Gruppenkundschaft, gedeckelt. */
const MAX_BONUS_TENTHS = 3;

/** Selbst angelegtes Produkt; in allen Listen hinter den Originalwaren. */
export interface Product {
  group: Group;
  /** Üblicher Einkaufspreis, um den das Tagesangebot schwankt */
  basePrice: number;
}

export const START_MONEY = 1000;
export const MONEY_LIMIT = 1_000_000;
export const MAX_PRICE = 9999;
export const MAX_QUANTITY = 999;

export interface State {
  weeks: number;
  week: number; // ab 0
  day: number; // 0 = Montag
  money: number;
  temperature: number;
  /** Zusätzliche Produkte dieses Spiels */
  extras: Product[];
  stock: number[];
  price: number[];
  /** Angebot des Großhändlers für heute */
  offer: number[];
  bought: boolean;
}

export type Outcome = 'served' | 'last' | 'soldOut';

export interface Sale {
  ware: number;
  wanted: number;
  sold: number;
  outcome: Outcome;
}

export interface DayReport {
  temperature: number;
  moneyBefore: number;
  moneyAfter: number;
  customers: number;
  served: number;
  stockBefore: number[];
  price: number[];
  wanted: number[];
  sold: number[];
  sales: Sale[];
}

/** Ganzzahl in [a, b), wie `Zufall` im Original. */
export function between(rng: Rng, a: number, b: number): number {
  return Math.floor(rng() * (b - a)) + a;
}

const div = (a: number, b: number) => Math.trunc(a / b);
const at = (list: number[], i: number) => list[i] ?? 0;
const zeros = (length: number) => new Array<number>(length).fill(0);

export function wholesaleOffer(
  rng: Rng,
  temperature: number,
  day: number,
  extras: Product[] = [],
): number[] {
  const steps: [number, number, number][] = [
    [5, 20, 45], [10, 30, 50], [15, 40, 60], [20, 40, 70], [30, 50, 90], [35, 80, 100],
  ];
  let lo = 10;
  let hi = 40;
  for (const [above, l, h] of steps) {
    if (temperature > above) [lo, hi] = [l, h];
  }
  if (day === 4) {
    lo += 15;
    hi += 15;
  }
  const ice0 = between(rng, lo, hi);
  const ice1 = between(rng, lo, hi);
  const ice2 = between(rng, lo, hi);
  const cola = between(rng, lo, hi) + 10;
  const sausage = 150 - between(rng, lo, hi);
  const fries = 170 - between(rng, lo, hi);
  const cigarettes = between(rng, 4, 9) * 50;
  // Eigene Produkte folgen der Preisbewegung ihrer Gruppe
  const own = extras.map(({ group, basePrice }) => {
    const factor = {
      cold: () => between(rng, lo, hi) / 50,
      hot: () => (150 - between(rng, lo, hi)) / 100,
      smoke: () => between(rng, 4, 9) / 6,
    }[group]();
    return Math.max(1, Math.round(basePrice * factor));
  });
  return [ice0, ice1, ice2, cola, cigarettes, sausage, fries, ...own];
}

export function newGame(weeks: number, rng: Rng, extras: Product[] = []): State {
  if (!Number.isInteger(weeks) || weeks < 2 || weeks > 30) {
    throw new RangeError('Wochen: 2 bis 30');
  }
  const temperature = between(rng, -9, 40);
  return {
    weeks,
    week: 0,
    day: 0,
    money: START_MONEY,
    temperature,
    extras: extras.map(({ group, basePrice }) => ({ group, basePrice })),
    stock: zeros(WARE_COUNT + extras.length),
    price: zeros(WARE_COUNT + extras.length),
    offer: wholesaleOffer(rng, temperature, 0, extras),
    bought: false,
  };
}

export const isWeekend = (state: State) => state.day > 4;
export const canBuy = (state: State) => !state.bought && !isWeekend(state);

export function orderCost(state: State, quantities: number[]): number {
  return quantities.reduce((sum, n, i) => sum + n * at(state.offer, i), 0);
}

/** Einkauf ist einmal pro Werktag möglich. */
export function buy(state: State, quantities: number[]): State {
  if (!canBuy(state)) throw new Error('Heute ist kein Einkauf möglich');
  const valid = quantities.length === state.stock.length && quantities.every(
    (n, i) => Number.isInteger(n) && n >= 0 && n <= MAX_QUANTITY && at(state.stock, i) + n < 1000,
  );
  if (!valid) throw new RangeError('Ungültige Menge');
  const cost = orderCost(state, quantities);
  if (cost > state.money) throw new RangeError('Nicht genug Geld');
  return {
    ...state,
    money: state.money - cost,
    stock: state.stock.map((s, i) => s + at(quantities, i)),
    bought: true,
  };
}

/** Preise lassen sich nur für vorrätige Waren ändern; 0 lässt den alten stehen. */
export function setPrice(state: State, ware: number, price: number): State {
  if (!at(state.stock, ware) || price === 0) return state;
  if (!Number.isInteger(price) || price < 0 || price > MAX_PRICE) {
    throw new RangeError('Preis: 1 bis 9999');
  }
  return { ...state, price: state.price.map((p, i) => (i === ware ? price : p)) };
}

interface Demand {
  inStock: number[];
  cheapest: number;
  maxPrice: number;
  demand: number;
}

/** Alle Warennummern einer Gruppe: Originale und eigene Produkte. */
function members(state: State, group: Group): number[] {
  return [...ORIGINAL_GROUPS, ...state.extras.map((e) => e.group)]
    .flatMap((g, i) => (g === group ? [i] : []));
}

function groupDemand(state: State, group: Group, demand: number): Demand {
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

/** Anzahl der Kunden je Gruppe für den heutigen Tag. */
function demand(state: State): Record<Group, number> {
  const base = { cold: 20, hot: 30, smoke: 10 };
  if (state.day === 5) Object.assign(base, { hot: 40, cold: 25, smoke: 12 });
  if (state.day === 6) Object.assign(base, { hot: 40, cold: 30, smoke: 15 });

  const maxOf = (group: Group) => Math.max(...members(state, group).map((i) => at(state.price, i)));
  const penalty = {
    cold: () => div(maxOf('cold'), 10) - div(state.temperature, 4),
    hot: () => div(maxOf('hot'), 20) + div(state.temperature, 3),
    smoke: () => div(maxOf('smoke'), 100),
  };

  const result = { cold: 0, hot: 0, smoke: 0 };
  for (const group of GROUPS) {
    const stocked = members(state, group).filter((i) => at(state.stock, i) > 0);
    if (!stocked.length) continue;
    // Jedes vorrätige eigene Produkt bringt 10 % mehr Kundschaft, höchstens 30 %
    const extra = stocked.filter((i) => i >= WARE_COUNT).length;
    const customers = base[group] + div(base[group] * Math.min(extra, MAX_BONUS_TENTHS), 10);
    result[group] = Math.max(customers - penalty[group](), 0);
  }
  return result;
}

function choose(state: State, g: Demand, haggle: number, rng: Rng): number {
  // Nur wenn die Preise sich unterscheiden, greifen die meisten zum Billigsten
  const threshold = at(state.price, g.cheapest) === g.maxPrice ? 0 : 8;
  if (haggle <= threshold) return g.cheapest;
  const pick = g.inStock[between(rng, 1, g.inStock.length + 1) - 1] ?? g.cheapest;
  return at(state.price, pick) > 100 * g.demand ? g.cheapest : pick;
}

/** Simuliert den Verkaufstag und rückt auf den nächsten Tag vor. */
export function sellDay(state: State, rng: Rng): { state: State; report: DayReport } {
  const want = demand(state);
  const cold = groupDemand(state, 'cold', want.cold);
  const hot = groupDemand(state, 'hot', want.hot);
  const smoke = groupDemand(state, 'smoke', want.smoke);
  const customers = cold.demand + hot.demand + smoke.demand;

  const stock = [...state.stock];
  const wanted = zeros(stock.length);
  const sold = zeros(stock.length);
  const sales: Sale[] = [];
  let money = state.money;

  while (sales.length < customers) {
    const haggle = between(rng, 1, 10);
    const amount = between(rng, 1, 3);
    const kind = between(rng, 1, 8) - 1;
    let ware: number | undefined;

    if (kind <= 3 && cold.demand > 0) {
      cold.demand--;
      ware = choose(state, cold, haggle, rng);
    } else if (kind === CIGARETTES && smoke.demand > 0) {
      smoke.demand--;
      // Ohne Auswahl wird nicht gewürfelt, wie im Original
      ware = smoke.inStock.length > 1 ? choose(state, smoke, haggle, rng) : smoke.cheapest;
    } else if (kind >= 5 && hot.demand > 0) {
      hot.demand--;
      ware = choose(state, hot, haggle, rng);
    }
    if (ware === undefined) continue;

    const left = at(stock, ware);
    let count = amount;
    let outcome: Outcome = 'served';
    if (left === 0) {
      count = 0;
      outcome = 'soldOut';
    } else if (amount > left) {
      count = 1;
      outcome = 'last';
    }
    wanted[ware] = at(wanted, ware) + amount;
    sold[ware] = at(sold, ware) + count;
    stock[ware] = left - count;
    money += at(state.price, ware) * count;
    sales.push({ ware, wanted: amount, sold: count, outcome });
  }

  const report: DayReport = {
    temperature: state.temperature,
    moneyBefore: state.money,
    moneyAfter: money,
    customers,
    served: sales.filter((s) => s.sold > 0).length,
    stockBefore: state.stock,
    price: state.price,
    wanted,
    sold,
    sales,
  };
  return { state: nextDay({ ...state, stock, money }, rng), report };
}

function nextDay(state: State, rng: Rng): State {
  const day = (state.day + 1) % 7;
  const week = day === 0 ? state.week + 1 : state.week;
  const temperature = between(rng, -9, 40);
  const offer = wholesaleOffer(rng, temperature, day, state.extras);
  return { ...state, day, week, temperature, offer, bought: false };
}

export function isOver(state: State): boolean {
  return (state.week === state.weeks && state.day === 0) || state.money >= MONEY_LIMIT;
}

export type Rating =
  | 'emigrate' | 'cans' | 'single' | 'afloat' | 'microwave' | 'hawaii' | 'porsche';

/** Bewertung am Ende. Ab 5000 pro Woche gibt das Original keinen Spruch mehr aus. */
export function verdict(state: State): { perWeek: number; rating?: Rating; overflow: boolean } {
  const perWeek = state.money / state.weeks / 100;
  const ratings: [number, Rating][] = [
    [10, 'emigrate'], [50, 'cans'], [100, 'single'], [500, 'afloat'],
    [750, 'microwave'], [900, 'hawaii'], [5000, 'porsche'],
  ];
  const rating = ratings.find(([below]) => perWeek < below)?.[1];
  return { perWeek, rating, overflow: state.money >= MONEY_LIMIT };
}
