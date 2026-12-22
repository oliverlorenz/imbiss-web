/** Formular für die Warengruppen. */
import { DEFAULT_GROUPS } from '../../game/rules';
import { catalog, t } from '../context';
import { queryOrFail } from '../dom';
import { type CatalogGroup, MAX_CUSTOM_GROUPS, isBuiltin, saveGroups, toGroup } from '../groups';
import { FIRST_GROUP, groupName } from './group-names';

const groupForm = queryOrFail<HTMLFormElement>('#group-form');
const groupPick = queryOrFail<HTMLSelectElement>('#group-pick');
const groupError = queryOrFail('#group-error');
const NEW_GROUP = '';
/** Wird nach jeder Änderung an den Gruppen aufgerufen. */
let changed = (): void => {};

const groupInput = (name: string): HTMLInputElement =>
  groupForm.elements.namedItem(name) as HTMLInputElement;

/** Behält die Auswahl, beim ersten Aufruf ist die erste Gruppe gewählt. */
export function currentGroupSelection(): string {
  return groupPick.value || (groupPick.length ? NEW_GROUP : FIRST_GROUP);
}

/** Füllt das Formular mit der gewählten Gruppe oder mit Vorschlägen für eine neue. */
function fillGroupForm(): void {
  const group = catalog.groups.find((g) => g.id === groupPick.value);
  // Eine neue Gruppe startet mit den Werten der letzten Originalgruppe
  const values = group ?? DEFAULT_GROUPS[DEFAULT_GROUPS.length - 1];
  if (!values) throw new Error('Keine Warengruppen in data.json');
  const direction = Math.sign(values.temperature);
  groupInput('name').value = group ? groupName(group) : '';
  groupInput('name').disabled = !!group && isBuiltin(group.id);
  for (const key of ['weekday', 'saturday', 'sunday', 'priceDivisor', 'bonusPercent'] as const) {
    groupInput(key).value = String(values[key]);
  }
  (groupForm.elements.namedItem('direction') as HTMLSelectElement).value = String(direction);
  groupInput('degrees').value = String(Math.abs(values.temperature) || 4);
  groupInput('degrees').disabled = !direction;
  queryOrFail<HTMLElement>('[data-reset]', groupForm).hidden = !group || !isBuiltin(group.id);
  queryOrFail<HTMLElement>('[data-delete]', groupForm).hidden = !group || isBuiltin(group.id);
  groupError.textContent = '';
}

export function renderGroups(selected = groupPick.value): void {
  groupPick.replaceChildren(
    ...catalog.groups.map((g) => new Option(groupName(g), g.id)),
    new Option(t().newGroup, NEW_GROUP),
  );
  groupPick.value = selected;
  const direction = groupForm.elements.namedItem('direction') as HTMLSelectElement;
  direction.replaceChildren(
    ...Object.entries(t().weather).map(([v, label]) => new Option(label, v)),
  );
  fillGroupForm();
}

function updateGroups(next: CatalogGroup[], selected: string): void {
  catalog.groups = next;
  saveGroups(next);
  renderGroups(selected);
  changed();
}

function submitGroup(): void {
  const existing = catalog.groups.find((g) => g.id === groupPick.value);
  if (!existing && catalog.groups.length >= DEFAULT_GROUPS.length + MAX_CUSTOM_GROUPS) {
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
    ...Object.fromEntries(
      ['weekday', 'saturday', 'sunday', 'priceDivisor', 'bonusPercent'].map((key) => [
        key,
        groupInput(key).value,
      ]),
    ),
  });
  if (!group) {
    groupError.textContent = t().invalidGroup;
    return;
  }
  updateGroups(
    existing ? catalog.groups.map((g) => (g.id === id ? group : g)) : [...catalog.groups, group],
    id,
  );
  groupError.textContent = t().groupSaved;
}

function handleGroupButton(event: Event): void {
  const button = (event.target as Element).closest<HTMLElement>('[data-reset], [data-delete]');
  if (!button) return;
  const id = groupPick.value;
  if (button.hasAttribute('data-reset')) {
    const original = DEFAULT_GROUPS.find((g) => g.id === id);
    if (!original) return;
    updateGroups(
      catalog.groups.map((g) => (g.id === id ? { ...original } : g)),
      id,
    );
  } else if (catalog.products.some((p) => p.group === id)) {
    groupError.textContent = t().groupInUse;
  } else {
    updateGroups(
      catalog.groups.filter((g) => g.id !== id),
      FIRST_GROUP,
    );
  }
}

export function initGroupForm(onChange: () => void): void {
  changed = onChange;
  groupPick.addEventListener('change', fillGroupForm);
  groupForm.addEventListener('change', (event) => {
    const target = event.target as HTMLSelectElement;
    if (target.name === 'direction') groupInput('degrees').disabled = target.value === '0';
  });
  groupForm.addEventListener('submit', (event) => {
    event.preventDefault();
    submitGroup();
  });
  groupForm.addEventListener('click', handleGroupButton);
}
