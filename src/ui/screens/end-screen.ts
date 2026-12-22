import { verdict } from '../../game/verdict';
import { money, t } from '../context';
import { currentState, onRefresh, show } from './session';

export function endScreen(): void {
  const s = currentState();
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
  onRefresh(endScreen);
}
