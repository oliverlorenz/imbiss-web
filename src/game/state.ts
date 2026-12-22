/**
 * Spielstand von IMBISS PC 5.4. Die Regeln in `game/` sind aus der Pascal-Rekonstruktion übertragen:
 * https://github.com/oliverlorenz/imbiss-pc/blob/main/src/imbiss.pas
 * Eigenheiten des Originals sind absichtlich erhalten. Alle Beträge in Pfennigen.
 */
import { type Factor, rollFactors } from '../factor/factor';
import { DEFAULT_GROUPS, type GroupDef } from '../group/group';
import { type Product, WARE_COUNT } from '../product/product';
import { type Rng, between } from '../shared/random';
import { wholesaleOffer } from './offer';

const START_MONEY = 1000;
const MONEY_LIMIT = 1_000_000;

export const zeros = (length: number): number[] => new Array<number>(length).fill(0);
export const at = (list: number[], i: number): number => list[i] ?? 0;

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

export function isOver(state: State): boolean {
  return (state.week === state.weeks && state.day === 0) || isTillFull(state);
}

export const isTillFull = (state: State): boolean => state.money >= MONEY_LIMIT;
