import shopImage from '../../assets/einkauf.png';
import coldImage from '../../assets/verkauf_kalt.png';
import warmImage from '../../assets/verkauf_warm.png';
import {
  type DayReport, type Sale, type State, MAX_PRICE, WARES, WEEKDAYS, buy, canBuy, isOver,
  isWeekend, newGame, orderCost, sellDay, setPrice, verdict,
} from '../game/rules';
import { toggleBoss } from './boss';
import './style.css';

const app = document.querySelector<HTMLElement>('#app')!;
const ICONS = ['🍫', '🍦', '🍓', '🥤', '🚬', '🌭', '🍟'];
const rng = Math.random;

let state: State | undefined;
let order = WARES.map(() => 0);
let saleTimer: number | undefined;

const dm = (pfennig: number) =>
  `${(pfennig / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} DM`;
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

function show(html: string): void {
  window.clearInterval(saleTimer);
  app.innerHTML = html;
  window.scrollTo(0, 0);
}

function startScreen(): void {
  state = undefined;
  show(`
    <section class="panel center">
      <img class="scene" src="${shopImage}" alt="Imbissbude mit Lieferwagen" />
      <h1>Deine eigene Imbissbude</h1>
      <p>Wie viele Wochen willst du arbeiten?</p>
      <label class="weeks"><input id="weeks" type="range" min="2" max="30" value="4" />
        <output>4 Wochen</output></label>
      <button data-action="start">Los geht’s</button>
    </section>`);
  const input = app.querySelector<HTMLInputElement>('#weeks')!;
  input.addEventListener('input', () => {
    input.nextElementSibling!.textContent = `${input.value} Wochen`;
  });
}

function stats(s: State): string {
  return `
    <dl class="stats">
      <div><dt>Woche</dt><dd>${s.week + 1} / ${s.weeks}</dd></div>
      <div><dt>Tag</dt><dd>${WEEKDAYS[s.day]}</dd></div>
      <div><dt>Temperatur</dt><dd>${s.temperature} °C</dd></div>
      <div><dt>Kasse</dt><dd class="money">${dm(s.money)}</dd></div>
    </dl>`;
}

function dayScreen(): void {
  const s = state!;
  const shopping = canBuy(s);
  const closed = isWeekend(s) ? 'Wochenende: Der Großhändler hat zu.' : 'Für heute ist eingekauft.';
  const rows = WARES.map((name, i) => {
    const inStock = s.stock[i]! > 0;
    return `
      <li class="ware">
        <span class="name">${ICONS[i]} ${name}</span>
        <span class="stock"><small>Lager</small>${s.stock[i]}</span>
        <div class="buy">
          <small>${shopping ? `Einkauf je ${s.offer[i]} Pf` : 'Einkauf'}</small>
          <div class="stepper">
            <button data-step="-1" data-ware="${i}" ${shopping ? '' : 'disabled'} aria-label="weniger ${name}">−</button>
            <input type="number" inputmode="numeric" min="0" max="999" value="${order[i]}" data-order="${i}" ${shopping ? '' : 'disabled'} aria-label="Menge ${name}" />
            <button data-step="1" data-ware="${i}" ${shopping ? '' : 'disabled'} aria-label="mehr ${name}">+</button>
          </div>
        </div>
        <label class="price"><small>Verkauf (Pf)</small>
          <input type="number" inputmode="numeric" min="0" max="${MAX_PRICE}" value="${s.price[i]}" data-price="${i}" ${inStock ? '' : 'disabled'} />
        </label>
      </li>`;
  }).join('');

  show(`
    ${stats(s)}
    <section class="panel">
      <ul class="wares">${rows}</ul>
      <div class="actions">
        <span id="order-info">${shopping ? '' : closed}</span>
        <button class="secondary" data-action="buy" ${shopping ? '' : 'disabled'}>Einkaufen</button>
        <button data-action="open">Laden öffnen ▶</button>
      </div>
    </section>`);
  if (shopping) updateOrder();
}

function updateOrder(): void {
  const s = state!;
  const cost = orderCost(s, order);
  const tooMuch = cost > s.money || order.some((n, i) => s.stock[i]! + n >= 1000);
  const info = app.querySelector<HTMLElement>('#order-info')!;
  info.textContent = `Bestellung: ${dm(cost)}${cost > s.money ? ' – zu teuer!' : ''}`;
  info.classList.toggle('error', tooMuch);
  app.querySelector<HTMLButtonElement>('[data-action="buy"]')!.disabled = tooMuch || sum(order) === 0;
}

function changeOrder(ware: number, amount: number): void {
  order[ware] = Math.min(999, Math.max(0, Math.trunc(amount) || 0));
  app.querySelector<HTMLInputElement>(`[data-order="${ware}"]`)!.value = String(order[ware]);
  updateOrder();
}

function saleLine(sale: Sale): string {
  const note = { served: '', last: 'Das ist das Letzte!', soldOut: 'Ausverkauft! Sorry!' }[sale.outcome];
  return `<strong>${sale.wanted} × ${ICONS[sale.ware]} ${WARES[sale.ware]}, bitte!</strong><span>${note}</span>`;
}

function openShop(): void {
  const { state: next, report } = sellDay(state!, rng);
  state = next;
  order = WARES.map(() => 0);
  show(`
    <section class="panel center">
      <img class="scene" src="${report.temperature > 19 ? warmImage : coldImage}" alt="Verkauf an der Imbissbude" />
      <p class="bubble" aria-live="polite">${report.customers ? 'Der Laden ist geöffnet …' : 'Niemand kommt. Ohne Ware keine Kundschaft.'}</p>
      <progress max="${Math.max(report.customers, 1)}" value="0"></progress>
      <p class="money till">${dm(report.moneyBefore)}</p>
      <button class="secondary" data-action="report">Überspringen</button>
    </section>`);
  app.querySelector('[data-action="report"]')!.addEventListener('click', () => reportScreen(report));

  let served = 0;
  let till = report.moneyBefore;
  saleTimer = window.setInterval(() => {
    const sale = report.sales[served++];
    if (!sale) return reportScreen(report);
    till += sale.sold * report.price[sale.ware]!;
    app.querySelector('.bubble')!.innerHTML = saleLine(sale);
    app.querySelector('progress')!.value = served;
    app.querySelector('.till')!.textContent = dm(till);
  }, 450);
}

function reportScreen(report: DayReport): void {
  const rows = WARES.map((name, i) => `
    <tr><th>${ICONS[i]} ${name}</th><td>${report.stockBefore[i]}</td><td>${report.wanted[i]}</td>
    <td>${report.sold[i]}</td><td>${dm(report.sold[i]! * report.price[i]!)}</td></tr>`).join('');
  show(`
    <section class="panel">
      <h2>Tagesbericht</h2>
      <div class="scroll"><table>
        <thead><tr><th>Ware</th><th>Lager</th><th>Gewünscht</th><th>Verkauft</th><th>Umsatz</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>
      <p>${report.served} von ${report.customers} Kunden bedient · ${report.temperature} °C</p>
      <p>Kasse: ${dm(report.moneyBefore)} + ${dm(report.moneyAfter - report.moneyBefore)} =
        <strong class="money">${dm(report.moneyAfter)}</strong></p>
      <div class="actions"><button data-action="next">${isOver(state!) ? 'Abrechnung' : 'Nächster Tag ▶'}</button></div>
    </section>`);
}

function endScreen(): void {
  const s = state!;
  const { perWeek, text } = verdict(s);
  show(`
    <section class="panel center">
      <h1>Das Spiel ist zu Ende</h1>
      <p>In der Kasse sind <strong class="money">${dm(s.money)}</strong></p>
      <p>Das sind pro Woche ${dm(Math.round(perWeek * 100))}</p>
      <p class="verdict">${text}</p>
      <button data-action="restart">Noch einmal</button>
    </section>`);
}

const actions: Record<string, () => void> = {
  start: () => {
    state = newGame(Number(app.querySelector<HTMLInputElement>('#weeks')!.value), rng);
    order = WARES.map(() => 0);
    dayScreen();
  },
  buy: () => {
    state = buy(state!, order);
    order = WARES.map(() => 0);
    dayScreen();
  },
  open: openShop,
  next: () => (isOver(state!) ? endScreen() : dayScreen()),
  restart: startScreen,
  quit: () => {
    if (!state || window.confirm('Spiel abbrechen und neu beginnen?')) startScreen();
  },
  help: () => document.querySelector<HTMLDialogElement>('#help')!.showModal(),
  boss: () => toggleBoss(true),
};

document.addEventListener('click', (event) => {
  const button = (event.target as Element).closest('button');
  if (!button) return;
  const { action, step, ware } = button.dataset;
  if (step) changeOrder(Number(ware), order[Number(ware)]! + Number(step));
  else if (action) actions[action]?.();
});

app.addEventListener('input', (event) => {
  const input = event.target as HTMLInputElement;
  if (input.dataset.order) changeOrder(Number(input.dataset.order), Number(input.value));
});

app.addEventListener('change', (event) => {
  const input = event.target as HTMLInputElement;
  if (!input.dataset.price) return;
  const ware = Number(input.dataset.price);
  const price = Math.min(MAX_PRICE, Math.max(0, Math.trunc(Number(input.value)) || 0));
  state = setPrice(state!, ware, price);
  input.value = String(state.price[ware]);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'F7') {
    event.preventDefault();
    toggleBoss();
  } else if (event.key === 'Escape') toggleBoss(false);
});

startScreen();
