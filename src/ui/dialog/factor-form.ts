/** Formular für die Einflussfaktoren. */
import { type CatalogFactor, toFactor, canAddFactor } from '../../factor/factor';
import { saveFactors } from '../../factor/factor.storage';
import { escapeHtml } from '../html';
import { catalog, t } from '../context';
import { queryOrFail } from '../dom';
import { groupName } from './group-names';

const factorForm = queryOrFail<HTMLFormElement>('#factor-form');
const factorPick = queryOrFail<HTMLSelectElement>('#factor-pick');
const factorError = queryOrFail('#factor-error');
const factorEffects = queryOrFail('#factor-effects');
const NEW_FACTOR = '';

/** Behält die Auswahl, beim ersten Aufruf ist der erste Faktor gewählt. */
export function currentFactorSelection(): string {
  return factorPick.length ? factorPick.value : (catalog.factors[0]?.id ?? NEW_FACTOR);
}

const factorInput = (name: string): HTMLInputElement =>
  factorForm.elements.namedItem(name) as HTMLInputElement;

function fillFactorForm(): void {
  const factor = catalog.factors.find((f) => f.id === factorPick.value);
  factorInput('name').value = factor?.name ?? '';
  factorInput('icon').value = factor?.icon ?? '';
  factorInput('probability').value = String(factor?.probability ?? 20);
  factorEffects.innerHTML = catalog.groups
    .map(
      (g) => `
    <label class="field">${escapeHtml(groupName(g))}
      <input type="number" data-effect="${escapeHtml(g.id)}" value="${factor?.effects[g.id] ?? 0}" /></label>`,
    )
    .join('');
  queryOrFail<HTMLElement>('[data-delete]', factorForm).hidden = !factor;
  factorError.textContent = '';
}

export function renderFactors(selected = factorPick.value): void {
  factorPick.replaceChildren(
    ...catalog.factors.map((f) => new Option(`${f.icon} ${f.name}`, f.id)),
    new Option(t().newFactor, NEW_FACTOR),
  );
  factorPick.value = catalog.factors.some((f) => f.id === selected) ? selected : NEW_FACTOR;
  fillFactorForm();
}

function updateFactors(next: CatalogFactor[], selected: string): void {
  catalog.factors = next;
  saveFactors(next);
  renderFactors(selected);
}

function submitFactor(): void {
  const existing = catalog.factors.find((f) => f.id === factorPick.value);
  if (!existing && !canAddFactor(catalog.factors)) {
    factorError.textContent = t().tooManyFactors;
    return;
  }
  const id = existing?.id ?? `f${Date.now().toString(36)}`;
  const inputs = [...factorEffects.querySelectorAll<HTMLInputElement>('[data-effect]')];
  // Bei ungültiger Eingabe liefert ein Zahlenfeld einen leeren Wert: nicht als 0 werten
  const factor = inputs.some((input) => input.validity.badInput)
    ? undefined
    : toFactor({
        id,
        name: factorInput('name').value,
        icon: factorInput('icon').value,
        probability: factorInput('probability').value,
        effects: Object.fromEntries(
          inputs.map((input) => [input.dataset.effect ?? '', input.value]),
        ),
      });
  if (!factor) {
    factorError.textContent = t().invalidFactor;
    return;
  }
  updateFactors(
    existing
      ? catalog.factors.map((f) => (f.id === id ? factor : f))
      : [...catalog.factors, factor],
    id,
  );
  factorError.textContent = t().groupSaved;
}

export function initFactorForm(): void {
  factorPick.addEventListener('change', fillFactorForm);
  factorForm.addEventListener('submit', (event) => {
    event.preventDefault();
    submitFactor();
  });
  queryOrFail('[data-delete]', factorForm).addEventListener('click', () => {
    updateFactors(
      catalog.factors.filter((f) => f.id !== factorPick.value),
      NEW_FACTOR,
    );
  });
}
