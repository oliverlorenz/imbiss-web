/**
 * Spielregeln von IMBISS PC 5.4, übertragen aus der Pascal-Rekonstruktion:
 * https://github.com/oliverlorenz/imbiss-pc/blob/main/src/imbiss.pas
 * Eigenheiten des Originals sind absichtlich erhalten. Alle Beträge in Pfennigen.
 */

/** Liefert eine Zahl in [0, 1). */
export type Rng = () => number;

export const WARES = [
  'Schokoeis', 'Vanilleeis', 'Erdbeereis', 'Cola', 'Zigaretten', 'Bratwurst', 'Pommes',
] as const;
export const WEEKDAYS = [
  'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag',
] as const;

export const CIGARETTES = 4;
const COLD = [0, 1, 2, 3];
const HOT = [5, 6];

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

export function wholesaleOffer(rng: Rng, temperature: number, day: number): number[] {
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
  return [ice0, ice1, ice2, cola, cigarettes, sausage, fries];
}

export function newGame(weeks: number, rng: Rng): State {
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
    stock: WARES.map(() => 0),
    price: WARES.map(() => 0),
    offer: wholesaleOffer(rng, temperature, 0),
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
  const valid = quantities.length === WARES.length && quantities.every(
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

interface Group {
  inStock: number[];
  cheapest: number;
  maxPrice: number;
  demand: number;
}

function group(state: State, wares: number[], demand: number): Group {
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
function demand(state: State) {
  let cold = 20;
  let hot = 30;
  let smoke = 10;
  if (state.day === 5) [hot, cold, smoke] = [40, 25, 12];
  if (state.day === 6) [hot, cold, smoke] = [40, 30, 15];

  const maxOf = (wares: number[]) => Math.max(...wares.map((i) => at(state.price, i)));
  const has = (wares: number[]) => wares.some((i) => at(state.stock, i) > 0);

  cold += div(state.temperature, 4) - div(maxOf(COLD), 10);
  hot -= div(maxOf(HOT), 20) + div(state.temperature, 3);
  smoke -= div(at(state.price, CIGARETTES), 100);
  return {
    cold: has(COLD) ? Math.max(cold, 0) : 0,
    hot: has(HOT) ? Math.max(hot, 0) : 0,
    smoke: has([CIGARETTES]) ? Math.max(smoke, 0) : 0,
  };
}

function choose(state: State, g: Group, haggle: number, rng: Rng): number {
  // Nur wenn die Preise sich unterscheiden, greifen die meisten zum Billigsten
  const threshold = at(state.price, g.cheapest) === g.maxPrice ? 0 : 8;
  if (haggle <= threshold) return g.cheapest;
  const pick = g.inStock[between(rng, 1, g.inStock.length + 1) - 1] ?? g.cheapest;
  return at(state.price, pick) > 100 * g.demand ? g.cheapest : pick;
}

/** Simuliert den Verkaufstag und rückt auf den nächsten Tag vor. */
export function sellDay(state: State, rng: Rng): { state: State; report: DayReport } {
  const want = demand(state);
  const cold = group(state, COLD, want.cold);
  const hot = group(state, HOT, want.hot);
  let smoke = want.smoke;
  const customers = cold.demand + hot.demand + smoke;

  const stock = [...state.stock];
  const wanted = WARES.map(() => 0);
  const sold = WARES.map(() => 0);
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
    } else if (kind === CIGARETTES && smoke > 0) {
      smoke--;
      ware = CIGARETTES;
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
  const offer = wholesaleOffer(rng, temperature, day);
  return { ...state, day, week, temperature, offer, bought: false };
}

export function isOver(state: State): boolean {
  return (state.week === state.weeks && state.day === 0) || state.money >= MONEY_LIMIT;
}

export function verdict(state: State): { perWeek: number; text: string } {
  const perWeek = state.money / state.weeks / 100;
  const ratings: [number, string][] = [
    [10, 'Da hilft nur eins: Auswandern nach Australien! (gutes Exil für Imbissbuden!)'],
    [50, 'Wenn Sie sich in den nächsten Wochen nicht nur aus Dosen ernähren wollen, so sollten Sie sich etwas mehr anstrengen.'],
    [100, 'Ich hoffe, Sie haben keine Heiratspläne, denn Frauen sind ein teurer Luxus.'],
    [500, 'Sie haben gut verdient, aber in diesen schweren Zeiten werden Sie sich kaum lange über Wasser halten können.'],
    [750, 'Das war eine gute Leistung!!! Machen Sie ruhig so weiter und Sie können sich bald eine neue Mikrowelle leisten.'],
    [900, 'Das war sehr gut!!! Sie können getrost die Rente beantragen und sich auf Hawaii zur Ruhe setzen.'],
    [5000, 'SPITZE! SUPER! PRIMA! PERFEKT! Der neue Porsche wird nächste Woche geliefert.'],
  ];
  let text = ratings.find(([below]) => perWeek < below)?.[1] ?? '';
  if (state.money >= MONEY_LIMIT) {
    text = `${text} Ich muss das Spiel abbrechen, da die Kasse total überfüllt ist und sich Ihre Moneten bereits auf dem Fußboden stapeln.`.trim();
  }
  return { perWeek, text };
}
