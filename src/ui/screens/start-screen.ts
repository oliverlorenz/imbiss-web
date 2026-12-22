import shopImage from '../../../assets/einkauf.png';
import { t } from '../context';
import { queryOrFail } from '../dom';
import { app, onRefresh, session, show } from './session';

export function startScreen(weeks = 4): void {
  session.state = undefined;
  show(`
    <section class="panel center">
      <img class="scene" src="${shopImage}" alt="${t().shopAlt}" />
      <h1>${t().headline}</h1>
      <p>${t().howManyWeeks}</p>
      <label class="weeks"><input id="weeks" type="range" min="2" max="30" value="${weeks}" />
        <output>${t().weeks(weeks)}</output></label>
      <button data-action="start">${t().start}</button>
    </section>`);
  const input = queryOrFail<HTMLInputElement>('#weeks', app);
  input.addEventListener('input', () => {
    queryOrFail('output', app).textContent = t().weeks(Number(input.value));
  });
  onRefresh(() => startScreen(Number(input.value)));
}
