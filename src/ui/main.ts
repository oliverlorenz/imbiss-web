import shopImage from '../../assets/einkauf.png';
import coldImage from '../../assets/verkauf_kalt.png';
import warmImage from '../../assets/verkauf_warm.png';
import {
  type DayReport, type Sale, type State, MAX_PRICE, DEFAULT_GROUPS, WARE_COUNT, WARES, buy, canBuy, isOver,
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
import {
  type CatalogGroup, MAX_CUSTOM_GROUPS, isBuiltin, loadGroups, saveGroups, toGroup,
} from './groups';
import { type CatalogFactor, MAX_FACTORS, loadFactors, saveFactors, toFactor } from './factors';
import data from '../game/data.json';
import './style.css';

const app = document.querySelector<HTMLElement>('#app')!;
const rng = Math.random;

/** Katalog für das nächste Spiel; `playing` ist der Stand beim Start des laufenden. */
let groups = loadGroups();
let products = loadProducts(groups);
let playing: CustomProduct[] = [];
let factors = loadFactors();
let playingFactors: CatalogFactor[] = [];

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

/** Hinweis auf die Faktoren eines Tages. */
function todayLine(active: string[]): string {
  const names = playingFactors
    .filter((f) => active.includes(f.id))
    .map((f) => `${escapeHtml(f.icon)} ${escapeHtml(f.name)}`);
  return names.length ? `<p class="today">${t().today}: ${names.join(' · ')}</p>` : '';
}

/** Name und Icon einer Ware, HTML-sicher. */
function ware(i: number): { name: string; icon: string } {
  const own = playing[i - WARE_COUNT];
  return own
    ? { name: escapeHtml(own.name), icon: escapeHtml(own.icon) }
    : { name: WARES[i]!.name[settings.language], icon: WARES[i]!.icon };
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
      ${todayLine(report.active)}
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
    playingFactors = [...factors];
    state = newGame(Number(app.querySelector<HTMLInputElement>('#weeks')!.value), rng, playing, groups, playingFactors);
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
    priceStep: texts.priceStep(coin()),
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
  renderGroups(groupPick.value || (groupPick.length ? NEW_GROUP : DEFAULT_GROUPS[0]!.id));
  renderFactors(factorPick.length ? factorPick.value : (factors[0]?.id ?? NEW_FACTOR));
  renderProducts();
}

for (const [code, { name }] of Object.entries(LANGUAGES)) {
  languageSelect.add(new Option(name, code));
}

const productForm = document.querySelector<HTMLFormElement>('#product-form')!;
const productList = document.querySelector<HTMLUListElement>('#product-list')!;
const productError = document.querySelector<HTMLElement>('#product-error')!;
const groupSelect = productForm.elements.namedItem('group') as HTMLSelectElement;
const groupForm = document.querySelector<HTMLFormElement>('#group-form')!;
const groupPick = document.querySelector<HTMLSelectElement>('#group-pick')!;
const groupError = document.querySelector<HTMLElement>('#group-error')!;
const NEW_GROUP = '';

const groupName = (g: CatalogGroup) =>
  g.name ?? data.groups.find((d) => d.id === g.id)?.name[settings.language] ?? g.id;
const groupInput = (name: string) => groupForm.elements.namedItem(name) as HTMLInputElement;

/** Füllt das Formular mit der gewählten Gruppe oder mit Vorschlägen für eine neue. */
function fillGroupForm(): void {
  const group = groups.find((g) => g.id === groupPick.value);
  const values = group ?? { ...DEFAULT_GROUPS[2]!, name: '' };
  const direction = Math.sign(values.temperature);
  groupInput('name').value = group ? groupName(group) : '';
  groupInput('name').disabled = !!group && isBuiltin(group.id);
  for (const key of ['weekday', 'saturday', 'sunday', 'priceDivisor', 'bonusPercent'] as const) {
    groupInput(key).value = String(values[key]);
  }
  (groupForm.elements.namedItem('direction') as HTMLSelectElement).value = String(direction);
  groupInput('degrees').value = String(Math.abs(values.temperature) || 4);
  groupInput('degrees').disabled = !direction;
  groupForm.querySelector<HTMLElement>('[data-reset]')!.hidden = !group || !isBuiltin(group.id);
  groupForm.querySelector<HTMLElement>('[data-delete]')!.hidden = !group || isBuiltin(group.id);
  groupError.textContent = '';
}

function renderGroups(selected = groupPick.value): void {
  groupPick.replaceChildren(
    ...groups.map((g) => new Option(groupName(g), g.id)),
    new Option(t().newGroup, NEW_GROUP),
  );
  groupPick.value = selected;
  const direction = groupForm.elements.namedItem('direction') as HTMLSelectElement;
  direction.replaceChildren(...Object.entries(t().weather).map(([v, label]) => new Option(label, v)));
  fillGroupForm();
}

const factorForm = document.querySelector<HTMLFormElement>('#factor-form')!;
const factorPick = document.querySelector<HTMLSelectElement>('#factor-pick')!;
const factorError = document.querySelector<HTMLElement>('#factor-error')!;
const factorEffects = document.querySelector<HTMLElement>('#factor-effects')!;
const NEW_FACTOR = '';
const factorInput = (name: string) => factorForm.elements.namedItem(name) as HTMLInputElement;

function fillFactorForm(): void {
  const factor = factors.find((f) => f.id === factorPick.value);
  factorInput('name').value = factor?.name ?? '';
  factorInput('icon').value = factor?.icon ?? '';
  factorInput('probability').value = String(factor?.probability ?? 20);
  factorEffects.innerHTML = groups.map((g) => `
    <label class="field">${escapeHtml(groupName(g))}
      <input type="number" data-effect="${escapeHtml(g.id)}" value="${factor?.effects[g.id] ?? 0}" /></label>`)
    .join('');
  factorForm.querySelector<HTMLElement>('[data-delete]')!.hidden = !factor;
  factorError.textContent = '';
}

function renderFactors(selected = factorPick.value): void {
  factorPick.replaceChildren(
    ...factors.map((f) => new Option(`${f.icon} ${f.name}`, f.id)),
    new Option(t().newFactor, NEW_FACTOR),
  );
  factorPick.value = factors.some((f) => f.id === selected) ? selected : NEW_FACTOR;
  fillFactorForm();
}

function updateFactors(next: CatalogFactor[], selected: string): void {
  factors = next;
  saveFactors(factors);
  renderFactors(selected);
}

factorPick.addEventListener('change', fillFactorForm);

factorForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const existing = factors.find((f) => f.id === factorPick.value);
  if (!existing && factors.length >= MAX_FACTORS) {
    factorError.textContent = t().tooManyFactors;
    return;
  }
  const id = existing?.id ?? `f${Date.now().toString(36)}`;
  const inputs = [...factorEffects.querySelectorAll<HTMLInputElement>('[data-effect]')];
  // Bei ungültiger Eingabe liefert ein Zahlenfeld einen leeren Wert: nicht als 0 werten
  const factor = inputs.some((input) => input.validity.badInput) ? undefined : toFactor({
    id,
    name: factorInput('name').value,
    icon: factorInput('icon').value,
    probability: factorInput('probability').value,
    effects: Object.fromEntries(inputs.map((input) => [input.dataset.effect!, input.value])),
  });
  if (!factor) {
    factorError.textContent = t().invalidFactor;
    return;
  }
  updateFactors(existing ? factors.map((f) => (f.id === id ? factor : f)) : [...factors, factor], id);
  factorError.textContent = t().groupSaved;
});

factorForm.querySelector('[data-delete]')!.addEventListener('click', () => {
  updateFactors(factors.filter((f) => f.id !== factorPick.value), NEW_FACTOR);
});

function updateGroups(next: CatalogGroup[], selected: string): void {
  groups = next;
  saveGroups(groups);
  renderGroups(selected);
  renderFactors();
  renderProducts();
}

groupPick.addEventListener('change', fillGroupForm);
groupForm.addEventListener('change', (event) => {
  const target = event.target as HTMLSelectElement;
  if (target.name === 'direction') groupInput('degrees').disabled = target.value === '0';
});

groupForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const existing = groups.find((g) => g.id === groupPick.value);
  if (!existing && groups.length >= DEFAULT_GROUPS.length + MAX_CUSTOM_GROUPS) {
    groupError.textContent = t().tooManyGroups;
    return;
  }
  const direction = Number((groupForm.elements.namedItem('direction') as HTMLSelectElement).value);
  const degrees = Number(groupInput('degrees').value);
  if (direction && !(degrees >= 1)) {
    groupError.textContent = t().invalidGroup;
    return;
  }
  const id = existing?.id ?? `g${Date.now().toString(36)}`;
  const group = toGroup({
    id,
    name: groupInput('name').value,
    temperature: direction * degrees,
    ...Object.fromEntries(['weekday', 'saturday', 'sunday', 'priceDivisor', 'bonusPercent']
      .map((key) => [key, groupInput(key).value])),
  });
  if (!group) {
    groupError.textContent = t().invalidGroup;
    return;
  }
  updateGroups(existing ? groups.map((g) => (g.id === id ? group : g)) : [...groups, group], id);
  groupError.textContent = t().groupSaved;
});

groupForm.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLElement>('[data-reset], [data-delete]');
  if (!button) return;
  const id = groupPick.value;
  if (button.hasAttribute('data-reset')) {
    const original = DEFAULT_GROUPS.find((g) => g.id === id)!;
    updateGroups(groups.map((g) => (g.id === id ? { ...original } : g)), id);
  } else if (products.some((p) => p.group === id)) {
    groupError.textContent = t().groupInUse;
  } else {
    updateGroups(groups.filter((g) => g.id !== id), DEFAULT_GROUPS[0]!.id);
  }
});

function renderProducts(): void {
  const texts = t();
  productList.innerHTML = products.map((p, i) => `
    <li><span>${escapeHtml(p.icon)} ${escapeHtml(p.name)}
        <small>${escapeHtml(groupName(groups.find((g) => g.id === p.group)!))} · ${p.basePrice} ${coin()}</small></span>
      <button type="button" class="ghost" data-remove="${i}"
        aria-label="${texts.removeProduct(escapeHtml(p.name))}">✕</button></li>`).join('');
  const selected = groupSelect.value;
  groupSelect.replaceChildren(...groups.map((g) => new Option(groupName(g), g.id)));
  groupSelect.value = groups.some((g) => g.id === selected) ? selected : DEFAULT_GROUPS[0]!.id;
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
  const product = toProduct(Object.fromEntries(new FormData(productForm)), groups);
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
