/** Einkauf beim Großhändler und Verkaufspreise. */
import { MAX_PRICE } from '../product/product';
import { type State, at, isWeekend } from './state';

/** Höchstmenge je Ware, beim Bestellen wie im Lager. */
export const MAX_QUANTITY = 999;

export const canBuy = (state: State): boolean => !state.bought && !isWeekend(state);

export function fitsInStock(state: State, quantities: number[]): boolean {
  return quantities.every((n, i) => at(state.stock, i) + n <= MAX_QUANTITY);
}

export function orderCost(state: State, quantities: number[]): number {
  return quantities.reduce((sum, n, i) => sum + n * at(state.offer, i), 0);
}

/** Einkauf ist einmal pro Werktag möglich. */
export function buy(state: State, quantities: number[]): State {
  if (!canBuy(state)) throw new Error('Heute ist kein Einkauf möglich');
  const valid =
    quantities.length === state.stock.length &&
    quantities.every((n) => Number.isInteger(n) && n >= 0 && n <= MAX_QUANTITY) &&
    fitsInStock(state, quantities);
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
