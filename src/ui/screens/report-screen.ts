import { type DayReport } from '../../game/sale';
import { isOver } from '../../game/state';
import { money, t } from '../context';
import { currentState, onRefresh, show, todayLine, ware } from './session';

export function reportScreen(report: DayReport): void {
  const rows = report.sold
    .map(
      (sold, i) => `
    <tr><th><span class="icon">${ware(i).icon} </span>${ware(i).name}</th><td>${report.stockBefore[i]}</td><td>${report.wanted[i]}</td>
    <td>${sold}</td><td>${money(sold * (report.price[i] ?? 0))}</td></tr>`,
    )
    .join('');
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
      <div class="actions"><button data-action="next">${isOver(currentState()) ? t().settlement : t().nextDay}</button></div>
    </section>`);
  onRefresh(() => reportScreen(report));
}
