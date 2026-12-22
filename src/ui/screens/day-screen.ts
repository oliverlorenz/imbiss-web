import { type State, isWeekend } from '../../game/state';
import { MAX_PRICE } from '../../product/product';
import { canBuy, orderCost, setPrice, fitsInStock, MAX_QUANTITY } from '../../game/purchase';
import { coin, money, t } from '../context';
import { queryOrFail } from '../dom';
import { app, currentState, onRefresh, session, show, todayLine, ware } from './session';

function stats(s: State): string {
  return `
    <dl class="stats">
      <div><dt>${t().week}</dt><dd>${s.week + 1} / ${s.weeks}</dd></div>
      <div><dt>${t().day}</dt><dd>${t().weekdays[s.day]}</dd></div>
      <div><dt>${t().temperature}</dt><dd>${s.temperature} °C</dd></div>
      <div><dt>${t().till}</dt><dd class="money">${money(s.money)}</dd></div>
    </dl>`;
}

export function dayScreen(): void {
  const s = currentState();
  const shopping = canBuy(s);
  const closed = isWeekend(s) ? t().weekend : t().alreadyBought;
  const rows = s.stock
    .map((stock, i) => {
      const { name, icon } = ware(i);
      const inStock = stock > 0;
      return `
      <li class="ware">
        <span class="name">${icon} ${name}</span>
        <span class="stock"><small>${t().stock}</small>${s.stock[i]}</span>
        <div class="buy">
          <small>${shopping ? t().purchaseAt(s.offer[i] ?? 0, coin()) : t().purchase}</small>
          <div class="stepper">
            <button data-step="-1" data-ware="${i}" ${shopping ? '' : 'disabled'} aria-label="${t().less(name)}">−</button>
            <input type="number" inputmode="numeric" min="0" max="${MAX_QUANTITY}" value="${session.order[i]}" data-order="${i}" ${shopping ? '' : 'disabled'} aria-label="${t().quantity(name)}" />
            <button data-step="1" data-ware="${i}" ${shopping ? '' : 'disabled'} aria-label="${t().more(name)}">+</button>
          </div>
        </div>
        <label class="price"><small>${t().salePrice(coin())}</small>
          <input type="number" inputmode="numeric" min="0" max="${MAX_PRICE}" value="${s.price[i]}" data-price="${i}" ${inStock ? '' : 'disabled'} />
        </label>
      </li>`;
    })
    .join('');

  show(`
    ${stats(s)}
    ${todayLine(s.active)}
    <section class="panel">
      <ul class="wares">${rows}</ul>
      <div class="actions">
        <span id="order-info">${shopping ? '' : closed}</span>
        <button class="secondary" data-action="buy" ${shopping ? '' : 'disabled'}>${t().buy}</button>
        <button data-action="open">${t().openShop}</button>
      </div>
    </section>`);
  if (shopping) updateOrder();
  onRefresh(dayScreen);
}

const sum = (list: number[]): number => list.reduce((a, b) => a + b, 0);

function updateOrder(): void {
  const s = currentState();
  const cost = orderCost(s, session.order);
  const tooMuch = cost > s.money || !fitsInStock(s, session.order);
  const info = queryOrFail<HTMLElement>('#order-info', app);
  info.textContent = t().order(money(cost)) + (cost > s.money ? ` – ${t().tooExpensive}` : '');
  info.classList.toggle('error', tooMuch);
  queryOrFail<HTMLButtonElement>('[data-action="buy"]', app).disabled =
    tooMuch || sum(session.order) === 0;
}

export function changeOrder(ware: number, amount: number): void {
  session.order[ware] = Math.min(MAX_QUANTITY, Math.max(0, Math.trunc(amount) || 0));
  queryOrFail<HTMLInputElement>(`[data-order="${ware}"]`, app).value = String(session.order[ware]);
  updateOrder();
}

export function changePrice(input: HTMLInputElement, ware: number): void {
  const price = Math.min(MAX_PRICE, Math.max(0, Math.trunc(Number(input.value)) || 0));
  session.state = setPrice(currentState(), ware, price);
  input.value = String(session.state.price[ware]);
}
