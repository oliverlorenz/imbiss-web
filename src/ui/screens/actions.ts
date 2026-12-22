/** Verbindet die Bedienelemente der Seite mit den Spielbildschirmen. */
import { buy } from '../../game/purchase';
import { isOver, newGame } from '../../game/state';
import { toggleBoss } from '../boss';
import { catalog, preferences, t } from '../context';
import { queryOrFail } from '../dom';
import { changeOrder, changePrice, dayScreen } from './day-screen';
import { endScreen } from './end-screen';
import { openShop } from './sale-screen';
import { app, currentState, emptyOrder, session } from './session';
import { startScreen } from './start-screen';

function startGame(): void {
  session.products = [...catalog.products];
  session.factors = [...catalog.factors];
  session.state = newGame(
    Number(queryOrFail<HTMLInputElement>('#weeks', app).value),
    Math.random,
    session.products,
    catalog.groups,
    session.factors,
  );
  session.order = emptyOrder();
  dayScreen();
}

const actions: Record<string, () => void> = {
  start: startGame,
  buy: () => {
    session.state = buy(currentState(), session.order);
    session.order = emptyOrder();
    dayScreen();
  },
  open: openShop,
  next: () => (isOver(currentState()) ? endScreen() : dayScreen()),
  restart: () => startScreen(),
  quit: () => {
    if (!session.state || window.confirm(t().confirmQuit)) startScreen();
  },
  help: () => queryOrFail<HTMLDialogElement>('#help').showModal(),
  boss: () => toggleBoss(preferences.settings.language, true),
  settings: () => queryOrFail<HTMLDialogElement>('#settings').showModal(),
};

function handleClick(event: Event): void {
  const button = (event.target as Element).closest('button');
  if (!button) return;
  const { action, step, ware } = button.dataset;
  if (step !== undefined) {
    changeOrder(Number(ware), (session.order[Number(ware)] ?? 0) + Number(step));
  } else if (action !== undefined) actions[action]?.();
}

function handleKey(event: KeyboardEvent): void {
  if (event.key === 'F7') {
    event.preventDefault();
    toggleBoss(preferences.settings.language);
  } else if (event.key === 'Escape') toggleBoss(preferences.settings.language, false);
}

export function initActions(): void {
  document.addEventListener('click', handleClick);
  document.addEventListener('keydown', handleKey);
  app.addEventListener('input', (event) => {
    const input = event.target as HTMLInputElement;
    if (input.dataset.order !== undefined) {
      changeOrder(Number(input.dataset.order), Number(input.value));
    }
  });
  app.addEventListener('change', (event) => {
    const input = event.target as HTMLInputElement;
    if (input.dataset.price !== undefined) changePrice(input, Number(input.dataset.price));
  });
}
