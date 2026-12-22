import coldImage from '../../../assets/verkauf_kalt.png';
import warmImage from '../../../assets/verkauf_warm.png';
import { type Sale, sellDay } from '../../game/rules';
import { money, t } from '../context';
import { queryOrFail } from '../dom';
import { reportScreen } from './report-screen';
import { app, currentState, emptyOrder, session, setSaleTimer, show, ware } from './session';

function saleLine(sale: Sale): string {
  const note = { served: '', last: t().lastOne, soldOut: t().soldOut }[sale.outcome];
  return `<strong>${t().order1(sale.wanted, `${ware(sale.ware).icon} ${ware(sale.ware).name}`)}</strong><span>${note}</span>`;
}

export function openShop(): void {
  const { state: next, report } = sellDay(currentState(), Math.random);
  session.state = next;
  session.order = emptyOrder();
  show(`
    <section class="panel center">
      <img class="scene" src="${report.temperature > 19 ? warmImage : coldImage}" alt="${t().saleAlt}" />
      <p class="bubble" aria-live="polite">${report.customers ? t().opened : t().nobody}</p>
      <progress max="${Math.max(report.customers, 1)}" value="0"></progress>
      <p class="money till">${money(report.moneyBefore)}</p>
      <button class="secondary" data-action="report">${t().skip}</button>
    </section>`);
  queryOrFail<HTMLElement>('[data-action="report"]', app).addEventListener('click', () =>
    reportScreen(report),
  );

  let served = 0;
  let till = report.moneyBefore;
  setSaleTimer(() => {
    const sale = report.sales[served++];
    if (!sale) return reportScreen(report);
    till += sale.sold * (report.price[sale.ware] ?? 0);
    queryOrFail('.bubble', app).innerHTML = saleLine(sale);
    queryOrFail<HTMLProgressElement>('progress', app).value = served;
    queryOrFail<HTMLElement>('.till', app).textContent = money(till);
  }, 450);
}
