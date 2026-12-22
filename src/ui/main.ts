import shopImage from '../../assets/einkauf.png';
import coldImage from '../../assets/verkauf_kalt.png';
import warmImage from '../../assets/verkauf_warm.png';
import {
  type DayReport, type Sale, type State, MAX_PRICE, GROUPS, WARE_COUNT, buy, canBuy, isOver,
  isWeekend, newGame, orderCost, sellDay, setPrice, verdict,
} from '../game/rules';
import { toggleBoss } from './boss';
import { LANGUAGES, type LanguageCode } from './i18n';
import {
  CURRENCIES, type CurrencyCode, formatMoney, loadSettings, saveSettings,
} from './settings';
import {
  type CustomProduct, MAX_PRODUCTS, escapeHtml, loadProducts, saveProducts, toProduct,
} from './products';
import './style.css';

const app = document.querySelector<HTMLElement>('#app')!;
const ICONS = ['🍫', '🍦', '🍓', '🥤', '🚬', '🌭', '🍟'];
const rng = Math.random;

/** Katalog für das nächste Spiel; `playing` ist der Stand beim Start des laufenden. */
let products = loadProducts();
let playing: CustomProduct[] = [];

const emptyOrder = () => new Array<number>(WARE_COUNT + playing.length).fill(0);

let state: State | undefined;
let order: number[] = [];
let saleTimer: number | undefined;

let settings = loadSettings();
/** Zeichnet den sichtbaren Bildschirm neu, wenn sich Einstellungen ändern. */
let refresh = () => {};

const money = (hundredths: number) => formatMoney(hundredths, settings);
const t = () => LANGUAGES[settings.language];
const coin = () => t().currencies[settings.currency].coin;

/** Name und Icon einer Ware, HTML-sicher. */
function ware(i: number): { name: string; icon: string } {
  const own = playing[i - WARE_COUNT];
  return own
    ? { name: escapeHtml(own.name), icon: escapeHtml(own.icon) }
    : { name: t().wares[i]!, icon: ICONS[i]! };
}
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

function show(html: string): void {
  window.clearInterval(saleTimer);
  refresh = () => {};
  app.innerHTML = html;
  window.scrollTo(0, 0);
}

function startScreen(weeks = 4): void {
  state = undefined;
  show(`
    <section class="panel center">
      <img class="scene" src="${shopImage}" alt="${t().shopAlt}" />
      <h1>${t().headline}</h1>
      <p>${t().howManyWeeks}</p>
      <label class="weeks"><input id="weeks" type="range" min="2" max="30" value="${weeks}" />
        <output>${t().weeks(weeks)}</output></label>
      <button data-action="start">${t().start}</button>
    </section>`);
  const input = app.querySelector<HTMLInputElement>('#weeks')!;
  input.addEventListener('input', () => {
    input.nextElementSibling!.textContent = t().weeks(Number(input.value));
  });
  refresh = () => startScreen(Number(input.value));
}

function stats(s: State): string {
  return `
    <dl class="stats">
      <div><dt>${t().week}</dt><dd>${s.week + 1} / ${s.weeks}</dd></div>
      <div><dt>${t().day}</dt><dd>${t().weekdays[s.day]}</dd></div>
      <div><dt>${t().temperature}</dt><dd>${s.temperature} °C</dd></div>
      <div><dt>${t().till}</dt><dd class="money">${money(s.money)}</dd></div>
    </dl>`;
}

function dayScreen(): void {
  const s = state!;
  const shopping = canBuy(s);
  const closed = isWeekend(s) ? t().weekend : t().alreadyBought;
  const rows = s.stock.map((_, i) => {
    const { name, icon } = ware(i);
    const inStock = s.stock[i]! > 0;
    return `
      <li class="ware">
        <span class="name">${icon} ${name}</span>
        <span class="stock"><small>${t().stock}</small>${s.stock[i]}</span>
        <div class="buy">
          <small>${shopping ? t().purchaseAt(s.offer[i]!, coin()) : t().purchase}</small>
          <div class="stepper">
            <button data-step="-1" data-ware="${i}" ${shopping ? '' : 'disabled'} aria-label="${t().less(name)}">−</button>
            <input type="number" inputmode="numeric" min="0" max="999" value="${order[i]}" data-order="${i}" ${shopping ? '' : 'disabled'} aria-label="${t().quantity(name)}" />
            <button data-step="1" data-ware="${i}" ${shopping ? '' : 'disabled'} aria-label="${t().more(name)}">+</button>
          </div>
        </div>
        <label class="price"><small>${t().salePrice(coin())}</small>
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
        <button class="secondary" data-action="buy" ${shopping ? '' : 'disabled'}>${t().buy}</button>
        <button data-action="open">${t().openShop}</button>
      </div>
    </section>`);
  if (shopping) updateOrder();
  refresh = dayScreen;
}

function updateOrder(): void {
  const s = state!;
  const cost = orderCost(s, order);
  const tooMuch = cost > s.money || order.some((n, i) => s.stock[i]! + n >= 1000);
  const info = app.querySelector<HTMLElement>('#order-info')!;
  info.textContent = t().order(money(cost)) + (cost > s.money ? ` – ${t().tooExpensive}` : '');
  info.classList.toggle('error', tooMuch);
  app.querySelector<HTMLButtonElement>('[data-action="buy"]')!.disabled = tooMuch || sum(order) === 0;
}

function changeOrder(ware: number, amount: number): void {
  order[ware] = Math.min(999, Math.max(0, Math.trunc(amount) || 0));
  app.querySelector<HTMLInputElement>(`[data-order="${ware}"]`)!.value = String(order[ware]);
  updateOrder();
}

function saleLine(sale: Sale): string {
  const note = { served: '', last: t().lastOne, soldOut: t().soldOut }[sale.outcome];
  return `<strong>${t().order1(sale.wanted, `${ware(sale.ware).icon} ${ware(sale.ware).name}`)}</strong><span>${note}</span>`;
}

function openShop(): void {
  const { state: next, report } = sellDay(state!, rng);
  state = next;
  order = emptyOrder();
  show(`
    <section class="panel center">
      <img class="scene" src="${report.temperature > 19 ? warmImage : coldImage}" alt="${t().saleAlt}" />
      <p class="bubble" aria-live="polite">${report.customers ? t().opened : t().nobody}</p>
      <progress max="${Math.max(report.customers, 1)}" value="0"></progress>
      <p class="money till">${money(report.moneyBefore)}</p>
      <button class="secondary" data-action="report">${t().skip}</button>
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
    app.querySelector('.till')!.textContent = money(till);
  }, 450);
}

function reportScreen(report: DayReport): void {
  const rows = report.sold.map((_, i) => `
    <tr><th><span class="icon">${ware(i).icon} </span>${ware(i).name}</th><td>${report.stockBefore[i]}</td><td>${report.wanted[i]}</td>
    <td>${report.sold[i]}</td><td>${money(report.sold[i]! * report.price[i]!)}</td></tr>`).join('');
  show(`
    <section class="panel">
      <h2>${t().report}</h2>
      <div class="scroll"><table>
        <thead><tr><th>${t().ware}</th><th>${t().stock}</th><th>${t().wanted}</th><th>${t().sold}</th><th>${t().revenue}</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>
      <p>${t().served(report.served, report.customers)} · ${report.temperature} °C</p>
      <p>${t().till}: ${money(report.moneyBefore)} + ${money(report.moneyAfter - report.moneyBefore)} =
        <strong class="money">${money(report.moneyAfter)}</strong></p>
      <div class="actions"><button data-action="next">${isOver(state!) ? t().settlement : t().nextDay}</button></div>
    </section>`);
  refresh = () => reportScreen(report);
}

function endScreen(): void {
  const s = state!;
  const { perWeek, rating, overflow } = verdict(s);
  const text = [rating && t().ratings[rating], overflow && t().overflow].filter(Boolean).join(' ');
  show(`
    <section class="panel center">
      <h1>${t().gameOver}</h1>
      <p>${t().inTill} <strong class="money">${money(s.money)}</strong></p>
      <p>${t().perWeek(money(Math.round(perWeek * 100)))}</p>
      <p class="verdict">${text}</p>
      <button data-action="restart">${t().again}</button>
    </section>`);
  refresh = endScreen;
}

const actions: Record<string, () => void> = {
  start: () => {
    playing = [...products];
    state = newGame(Number(app.querySelector<HTMLInputElement>('#weeks')!.value), rng, playing);
    order = emptyOrder();
    dayScreen();
  },
  buy: () => {
    state = buy(state!, order);
    order = emptyOrder();
    dayScreen();
  },
  open: openShop,
  next: () => (isOver(state!) ? endScreen() : dayScreen()),
  restart: () => startScreen(),
  quit: () => {
    if (!state || window.confirm(t().confirmQuit)) startScreen();
  },
  help: () => document.querySelector<HTMLDialogElement>('#help')!.showModal(),
  boss: () => toggleBoss(settings.language, true),
  settings: () => document.querySelector<HTMLDialogElement>('#settings')!.showModal(),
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
    toggleBoss(settings.language);
  } else if (event.key === 'Escape') toggleBoss(settings.language, false);
});

const currencySelect = document.querySelector<HTMLSelectElement>('#currency')!;
const languageSelect = document.querySelector<HTMLSelectElement>('#language')!;

/** Setzt Sprache und Währung in den festen Teilen der Seite. */
function applySettings(): void {
  const texts = t();
  const { coins } = texts.currencies[settings.currency];
  const fixed: Record<string, string> = {
    ...(Object.fromEntries(
      Object.entries(texts).filter(([, value]) => typeof value === 'string'),
    ) as Record<string, string>),
    helpIntro: texts.helpIntro(CURRENCIES[settings.currency]),
    helpPrices: texts.helpPrices(coins),
    productPrice: texts.productPrice(coin()),
  };
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    el.textContent = fixed[el.dataset.i18n!] ?? '';
  });
  document.documentElement.lang = settings.language;
  currencySelect.replaceChildren(
    ...Object.entries(CURRENCIES).map(
      ([code, symbol]) =>
        new Option(`${texts.currencies[code as CurrencyCode].label} (${symbol})`, code),
    ),
  );
  currencySelect.value = settings.currency;
  languageSelect.value = settings.language;
  productError.textContent = '';
  renderProducts();
}

for (const [code, { name }] of Object.entries(LANGUAGES)) {
  languageSelect.add(new Option(name, code));
}

const productForm = document.querySelector<HTMLFormElement>('#product-form')!;
const productList = document.querySelector<HTMLUListElement>('#product-list')!;
const productError = document.querySelector<HTMLElement>('#product-error')!;
const groupSelect = productForm.elements.namedItem('group') as HTMLSelectElement;

function renderProducts(): void {
  const texts = t();
  productList.innerHTML = products.map((p, i) => `
    <li><span>${escapeHtml(p.icon)} ${escapeHtml(p.name)}
        <small>${texts.groups[p.group]} · ${p.basePrice} ${coin()}</small></span>
      <button type="button" class="ghost" data-remove="${i}"
        aria-label="${texts.removeProduct(escapeHtml(p.name))}">✕</button></li>`).join('');
  const selected = groupSelect.value;
  groupSelect.replaceChildren(...GROUPS.map((g) => new Option(texts.groups[g], g)));
  groupSelect.value = selected || GROUPS[0]!;
}

function updateProducts(next: CustomProduct[]): void {
  products = next;
  saveProducts(products);
  productError.textContent = '';
  renderProducts();
}

productForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (products.length >= MAX_PRODUCTS) {
    productError.textContent = t().tooManyProducts;
    return;
  }
  const product = toProduct(Object.fromEntries(new FormData(productForm)));
  if (!product) {
    productError.textContent = t().invalidProduct;
    return;
  }
  updateProducts([...products, product]);
  productForm.reset();
});

productList.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLElement>('[data-remove]');
  if (button) updateProducts(products.filter((_, i) => i !== Number(button.dataset.remove)));
});

function changeSettings(): void {
  settings = {
    currency: currencySelect.value as CurrencyCode,
    language: languageSelect.value as LanguageCode,
  };
  saveSettings(settings);
  applySettings();
  refresh();
}
currencySelect.addEventListener('change', changeSettings);
languageSelect.addEventListener('change', changeSettings);

applySettings();
startScreen();
