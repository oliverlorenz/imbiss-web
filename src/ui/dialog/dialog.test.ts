// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { $, click, enter, seedRandom, startApp, submit, text } from '../test-app';

const options = (selector: string): string[] =>
  [...$<HTMLSelectElement>(selector).options].map((o) => o.text);

function addGroup(name: string): void {
  enter('#group-pick', '');
  enter('#group-form [name="name"]', name);
  submit('#group-form');
}

function addFactor(name: string, probability = '100'): void {
  enter('#factor-pick', '');
  enter('#factor-form [name="name"]', name);
  enter('#factor-form [name="probability"]', probability);
  submit('#factor-form');
}

function addProduct(name: string, price = '50'): void {
  enter('#product-form [name="name"]', name);
  enter('#product-form [name="basePrice"]', price);
  submit('#product-form');
}

const products = (): number => document.querySelectorAll('#product-list li').length;

beforeEach(async () => {
  seedRandom();
  await startApp();
});

describe('Sprache und Währung', () => {
  it('übersetzt die Seite und zeichnet den Bildschirm neu', () => {
    enter('#language', 'en');
    expect(document.documentElement.lang).toBe('en');
    expect(text('h1')).not.toBe('Deine eigene Imbissbude');
    expect(options('#group-pick')).not.toContain('+ Neue Gruppe');
  });

  it('wechselt im laufenden Spiel die Währung', () => {
    click('[data-action="start"]');
    enter('#currency', 'EUR');
    expect(text('.stats .money')).toBe('10,00 €');
  });

  it('merkt sich die Wahl über einen Neustart', async () => {
    enter('#currency', 'CHF');
    await startApp();
    expect($<HTMLSelectElement>('#currency').value).toBe('CHF');
  });
});

describe('Warengruppen', () => {
  it('legt eine Gruppe an, die erhalten bleibt', async () => {
    addGroup('Suppen');
    expect(text('#group-error')).toBe('Gespeichert.');
    await startApp();
    expect(options('#group-pick')).toContain('Suppen');
  });

  it('lehnt unvollständige Angaben ab', () => {
    addGroup('');
    expect(text('#group-error')).toContain('Bitte alle Felder');
  });

  it('verlangt bei Wettereinfluss eine Gradzahl', () => {
    enter('#group-pick', '');
    enter('#group-form [name="direction"]', '1');
    enter('#group-form [name="degrees"]', '0');
    submit('#group-form');
    expect(text('#group-error')).toContain('Bitte alle Felder');
  });

  it('sperrt die Gradzahl, wenn das Wetter egal ist', () => {
    enter('#group-form [name="direction"]', '0');
    expect($<HTMLInputElement>('#group-form [name="degrees"]').disabled).toBe(true);
  });

  it('lässt höchstens fünf eigene Gruppen zu', () => {
    for (let i = 1; i <= 6; i++) addGroup(`Gruppe ${i}`);
    expect(text('#group-error')).toBe('Mehr Gruppen gehen nicht.');
  });

  it('setzt eine Originalgruppe zurück', () => {
    const weekday = '#group-form [name="weekday"]';
    const original = $<HTMLInputElement>(weekday).value;
    enter(weekday, '99');
    submit('#group-form');
    click('#group-form [data-reset]');
    expect($<HTMLInputElement>(weekday).value).toBe(original);
  });

  it('löscht eine Gruppe erst, wenn keine Produkte mehr darin sind', () => {
    addGroup('Suppen');
    const id = $<HTMLSelectElement>('#group-pick').value;
    enter('#product-form [name="group"]', id);
    addProduct('Brühe');
    click('#group-form [data-delete]');
    expect(text('#group-error')).toBe('Erst die Produkte dieser Gruppe entfernen.');
    click('#product-list [data-remove]');
    click('#group-form [data-delete]');
    expect(options('#group-pick')).not.toContain('Suppen');
  });
});

describe('Einflussfaktoren', () => {
  it('wirkt im nächsten Spiel und wird als heutiger Einfluss genannt', () => {
    addFactor('Regen');
    click('[data-action="start"]');
    expect(text('.today')).toContain('Regen');
  });

  it('ändert einen Faktor, statt ihn zu verdoppeln', () => {
    addFactor('Regen');
    enter('#factor-form [name="name"]', 'Sturm');
    submit('#factor-form');
    expect(options('#factor-pick')).toEqual(['✨ Sturm', '+ Neuer Faktor']);
  });

  it('lehnt eine Wahrscheinlichkeit über 100 ab', () => {
    addFactor('Regen', '101');
    expect(text('#factor-error')).toContain('Bitte Name');
  });

  it('lässt höchstens acht zu', () => {
    for (let i = 1; i <= 9; i++) addFactor(`Faktor ${i}`);
    expect(text('#factor-error')).toBe('Mehr Faktoren gehen nicht.');
  });

  it('löscht einen Faktor', () => {
    addFactor('Regen');
    click('#factor-form [data-delete]');
    expect(options('#factor-pick')).toEqual(['+ Neuer Faktor']);
  });
});

describe('Eigene Produkte', () => {
  it('erscheint im nächsten Spiel als zusätzliche Ware', () => {
    addProduct('Waffel');
    click('[data-action="start"]');
    expect(document.querySelectorAll('.ware')).toHaveLength(8);
    expect(text('.wares')).toContain('Waffel');
  });

  it('setzt Eingaben nicht als HTML ein', () => {
    addProduct('<b>x</b>');
    expect(document.querySelector('#product-list b')).toBeNull();
    click('[data-action="start"]');
    expect(document.querySelector('.wares b')).toBeNull();
  });

  it('lehnt einen fehlenden Preis ab', () => {
    addProduct('Waffel', '');
    expect(text('#product-error')).toContain('Bitte Name');
    expect(products()).toBe(0);
  });

  it('lässt höchstens zehn zu', () => {
    for (let i = 1; i <= 11; i++) addProduct(`Ware ${i}`);
    expect(products()).toBe(10);
    expect(text('#product-error')).toBe('Mehr Produkte gehen nicht.');
  });
});
