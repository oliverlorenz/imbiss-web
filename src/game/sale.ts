/** Der Verkaufstag. */
import { rollFactors } from '../factor/factor';
import { DEFAULT_GROUPS } from '../group/group';
import { type Rng, between } from '../shared/random';
import { type Demand, demand, groupDemand } from './demand';
import { wholesaleOffer } from './offer';
import { type State, at, zeros } from './state';

/** Warennummer der Zigaretten, zugleich ihr Los. */
const CIGARETTES = 4;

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
