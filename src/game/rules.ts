/**
 * Spielregeln von IMBISS PC 5.4, übertragen aus der Pascal-Rekonstruktion:
 * https://github.com/oliverlorenz/imbiss-pc/blob/main/src/imbiss.pas
 * Eigenheiten des Originals sind absichtlich erhalten. Alle Beträge in Pfennigen.
 */

import data from './data.json';

/** Liefert eine Zahl in [0, 1). */
export type Rng = () => number;

/** Originalwaren. Die Reihenfolge ist fest, Preisformeln und Kundenlose hängen daran. */
export const WARES = data.wares;
export const WARE_COUNT = WARES.length;

const CIGARETTES = 4;

/** Warengruppe mit den Werten, die ihre Kundschaft bestimmen. */
export interface GroupDef {
  id: string;
  /** Grundkundschaft Montag bis Freitag, am Samstag und am Sonntag */
  weekday: number;
  saturday: number;
  sunday: number;
  /** Je so viele Pfennig höchster Verkaufspreis kommt ein Kunde weniger */
  priceDivisor: number;
  /** Je so viele °C ein Kunde mehr (positiv) oder weniger (negativ); 0: Wetter egal */
  temperature: number;
  /** Zuschlag in Prozent je zusätzlichem vorrätigem Produkt */
  bonusPercent: number;
}

/** Die drei Gruppen des Originals, Werte aus `data.json`. */
export const DEFAULT_GROUPS: readonly GroupDef[] = data.groups.map(
  ({ name: _, ...values }) => values,
);

/** Warengruppe der Originalwaren. */
const ORIGINAL_GROUPS: readonly string[] = WARES.map((w) => w.group);
/** Höchstens so viele Produkte erhöhen die Kundschaft einer Gruppe. */
const MAX_BONUS_PRODUCTS = 3;

/** Selbst angelegtes Produkt; in allen Listen hinter den Originalwaren. */
export interface Product {
  /** `id` der Warengruppe */
  group: string;
  /** Üblicher Einkaufspreis, um den das Tagesangebot schwankt */
  basePrice: number;
}

/** Zusätzlicher Einfluss, der an manchen Tagen auf die Kundschaft wirkt. */
export interface Factor {
  id: string;
  /** Wahrscheinlichkeit je Tag in Prozent */
  probability: number;
  /** Änderung der Kundschaft in Prozent je Warengruppe */
  effects: Record<string, number>;
}

const START_MONEY = 1000;
const MONEY_LIMIT = 1_000_000;
export const MAX_PRICE = 9999;
const MAX_QUANTITY = 999;

export interface State {
  weeks: number;
  week: number; // ab 0
  day: number; // 0 = Montag
  money: number;
  temperature: number;
  /** Zusätzliche Produkte dieses Spiels */
  extras: Product[];
  /** Warengruppen dieses Spiels, die drei Originalgruppen zuerst */
  groups: GroupDef[];
  factors: Factor[];
  /** `id` der Faktoren, die heute wirken */
  active: string[];
  stock: number[];
  price: number[];
  /** Angebot des Großhändlers für heute */
  offer: number[];
  bought: boolean;
}

type Outcome = 'served' | 'last' | 'soldOut';

export interface Sale {
  ware: number;
  wanted: number;
  sold: number;
  outcome: Outcome;
}

export interface DayReport {
  active: string[];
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

const div = (a: number, b: number): number => Math.trunc(a / b);
const at = (list: number[], i: number): number => list[i] ?? 0;
const zeros = (length: number): number[] => new Array<number>(length).fill(0);

export function wholesaleOffer(
  rng: Rng,
  temperature: number,
  day: number,
  extras: Product[] = [],
  groups: readonly GroupDef[] = DEFAULT_GROUPS,
): number[] {
  const steps: [number, number, number][] = [
    [5, 20, 45],
    [10, 30, 50],
    [15, 40, 60],
    [20, 40, 70],
    [30, 50, 90],
    [35, 80, 100],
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
  // Eigene Produkte folgen der Preisbewegung, die zum Wetterverhalten ihrer Gruppe passt
  const own = extras.map(({ group, basePrice }) => {
    const warmth = Math.sign(groups.find((g) => g.id === group)?.temperature ?? 0);
    const factor =
      warmth > 0
        ? between(rng, lo, hi) / 50
        : warmth < 0
          ? (150 - between(rng, lo, hi)) / 100
          : between(rng, 4, 9) / 6;
    return Math.max(1, Math.round(basePrice * factor));
  });
  return [ice0, ice1, ice2, cola, cigarettes, sausage, fries, ...own];
}

/** Ohne Faktoren wird nicht gewürfelt, damit die Zufallsfolge des Originals bleibt. */
function rollFactors(rng: Rng, factors: readonly Factor[]): string[] {
  return factors.filter((f) => rng() * 100 < f.probability).map((f) => f.id);
}

export function newGame(
  weeks: number,
  rng: Rng,
  extras: Product[] = [],
  groups: readonly GroupDef[] = DEFAULT_GROUPS,
  factors: readonly Factor[] = [],
): State {
  if (!Number.isInteger(weeks) || weeks < 2 || weeks > 30) {
    throw new RangeError('Wochen: 2 bis 30');
  }
  const temperature = between(rng, -9, 40);
  const offer = wholesaleOffer(rng, temperature, 0, extras, groups);
  return {
    weeks,
    week: 0,
    day: 0,
    money: START_MONEY,
    temperature,
    extras: extras.map(({ group, basePrice }) => ({ group, basePrice })),
    groups: groups.map((g) => ({ ...g })),
    stock: zeros(WARE_COUNT + extras.length),
    price: zeros(WARE_COUNT + extras.length),
    offer,
    factors: factors.map(({ id, probability, effects }) => ({
      id,
      probability,
      effects: { ...effects },
    })),
    active: rollFactors(rng, factors),
    bought: false,
  };
}

export const isWeekend = (state: State): boolean => state.day > 4;
export const canBuy = (state: State): boolean => !state.bought && !isWeekend(state);

export function orderCost(state: State, quantities: number[]): number {
  return quantities.reduce((sum, n, i) => sum + n * at(state.offer, i), 0);
}

/** Einkauf ist einmal pro Werktag möglich. */
export function buy(state: State, quantities: number[]): State {
  if (!canBuy(state)) throw new Error('Heute ist kein Einkauf möglich');
  const valid =
    quantities.length === state.stock.length &&
    quantities.every(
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
function members(state: State, group: string): number[] {
  return [...ORIGINAL_GROUPS, ...state.extras.map((e) => e.group)].flatMap((g, i) =>
    g === group ? [i] : [],
  );
}

function groupDemand(state: State, group: string, demand: number): Demand {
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
function demand(state: State, group: GroupDef): number {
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

  // Aktive Faktoren wirken zusammen auf das Ergebnis
  const percent = state.factors
    .filter((f) => state.active.includes(f.id))
    .reduce((sum, f) => sum + (f.effects[group.id] ?? 0), 0);
  return Math.max(customers + div(customers * percent, 100), 0);
}

function choose(state: State, g: Demand, haggle: number, rng: Rng): number {
  // Nur wenn die Preise sich unterscheiden, greifen die meisten zum Billigsten
  const threshold = at(state.price, g.cheapest) === g.maxPrice ? 0 : 8;
  if (haggle <= threshold) return g.cheapest;
  const pick = g.inStock[between(rng, 1, g.inStock.length + 1) - 1] ?? g.cheapest;
  return at(state.price, pick) > 100 * g.demand ? g.cheapest : pick;
}

interface Customers {
  cold: Demand;
  hot: Demand;
  smoke: Demand;
  /** Eigene Gruppen */
  custom: Demand[];
}

/** Das Los entscheidet, aus welcher Gruppe der nächste Kunde kommt. */
function drawGroup({ cold, hot, smoke, custom }: Customers, kind: number): Demand | undefined {
  if (kind < CIGARETTES) return cold;
  if (kind === CIGARETTES) return smoke;
  return kind <= 6 ? hot : custom[kind - 7];
}

/** Ware des nächsten Kunden; `undefined`, wenn aus der gelosten Gruppe keiner mehr kommt. */
function nextWare(
  state: State,
  customers: Customers,
  kind: number,
  haggle: number,
  rng: Rng,
): number | undefined {
  const group = drawGroup(customers, kind);
  if (!group || group.demand <= 0) return undefined;
  group.demand--;
  // Außer bei Eis, Cola und Essen wird ohne Auswahl nicht gewürfelt, wie im Original
  const chooses = group === customers.cold || group === customers.hot || group.inStock.length > 1;
  return chooses ? choose(state, group, haggle, rng) : group.cheapest;
}

/** Bei zu wenig Vorrat bekommt der Kunde nur ein Stück, bei leerem Lager keins. */
function serve(ware: number, wanted: number, left: number): Sale {
  if (left === 0) return { ware, wanted, sold: 0, outcome: 'soldOut' };
  if (wanted > left) return { ware, wanted, sold: 1, outcome: 'last' };
  return { ware, wanted, sold: wanted, outcome: 'served' };
}

/** Simuliert den Verkaufstag und rückt auf den nächsten Tag vor. */
export function sellDay(state: State, rng: Rng): { state: State; report: DayReport } {
  const groups = state.groups.map((g) => ({
    id: g.id,
    ...groupDemand(state, g.id, demand(state, g)),
  }));
  const byId = (id: string): (typeof groups)[number] => {
    const group = groups.find((g) => g.id === id);
    if (!group) throw new Error(`Warengruppe fehlt: ${id}`);
    return group;
  };
  const queue: Customers = {
    cold: byId('cold'),
    hot: byId('hot'),
    smoke: byId('smoke'),
    custom: groups.filter((g) => !DEFAULT_GROUPS.some((d) => d.id === g.id)),
  };
  const customers = groups.reduce((sum, g) => sum + g.demand, 0);

  const stock = [...state.stock];
  const wanted = zeros(stock.length);
  const sold = zeros(stock.length);
  const sales: Sale[] = [];
  let money = state.money;

  while (sales.length < customers) {
    const haggle = between(rng, 1, 10);
    const amount = between(rng, 1, 3);
    // Jede eigene Gruppe bekommt ein weiteres Los neben den sieben des Originals
    const kind = between(rng, 1, 8 + queue.custom.length) - 1;
    const ware = nextWare(state, queue, kind, haggle, rng);
    if (ware === undefined) continue;

    const sale = serve(ware, amount, at(stock, ware));
    wanted[ware] = at(wanted, ware) + sale.wanted;
    sold[ware] = at(sold, ware) + sale.sold;
    stock[ware] = at(stock, ware) - sale.sold;
    money += at(state.price, ware) * sale.sold;
    sales.push(sale);
  }

  const report: DayReport = {
    temperature: state.temperature,
    active: state.active,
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
  const offer = wholesaleOffer(rng, temperature, day, state.extras, state.groups);
  const active = rollFactors(rng, state.factors);
  return { ...state, day, week, temperature, offer, active, bought: false };
}

export function isOver(state: State): boolean {
  return (state.week === state.weeks && state.day === 0) || state.money >= MONEY_LIMIT;
}

export type Rating = 'emigrate' | 'cans' | 'single' | 'afloat' | 'microwave' | 'hawaii' | 'porsche';

/** Bewertung am Ende. Ab 5000 pro Woche gibt das Original keinen Spruch mehr aus. */
export function verdict(state: State): { perWeek: number; rating?: Rating; overflow: boolean } {
  const perWeek = state.money / state.weeks / 100;
  const ratings: [number, Rating][] = [
    [10, 'emigrate'],
    [50, 'cans'],
    [100, 'single'],
    [500, 'afloat'],
    [750, 'microwave'],
    [900, 'hawaii'],
    [5000, 'porsche'],
  ];
  const rating = ratings.find(([below]) => perWeek < below)?.[1];
  return { perWeek, rating, overflow: state.money >= MONEY_LIMIT };
}
