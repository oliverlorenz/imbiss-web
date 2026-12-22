// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { $, click, enter, press, seedRandom, startApp, text } from '../test-app';

const till = (): string => text('.stats .money');
const buyButton = (): HTMLButtonElement => $<HTMLButtonElement>('[data-action="buy"]');

function startGame(weeks = 2): void {
  enter('#weeks', String(weeks));
  click('[data-action="start"]');
}

/** Ein Tag ohne Einkauf: öffnen, Verkauf überspringen. */
function sellWithoutShopping(): void {
  click('[data-action="open"]');
  click('[data-action="report"]');
}

beforeEach(async () => {
  seedRandom();
  await startApp();
});

describe('Start', () => {
  it('zeigt die gewählte Wochenzahl an', () => {
    enter('#weeks', '7');
    expect(text('.weeks output')).toBe('7 Wochen');
  });

  it('beginnt das Spiel mit 10 DM am Montag', () => {
    startGame(3);
    expect(till()).toBe('10,00 DM');
    expect(text('.stats')).toContain('1 / 3');
    expect(text('.stats')).toContain('Montag');
  });
});

describe('Einkauf', () => {
  beforeEach(() => startGame());

  it('zählt die Bestellung mit den Knöpfen, ohne unter 0 zu fallen', () => {
    click('[data-step="1"][data-ware="0"]');
    expect($<HTMLInputElement>('[data-order="0"]').value).toBe('1');
    click('[data-step="-1"][data-ware="0"]');
    click('[data-step="-1"][data-ware="0"]');
    expect($<HTMLInputElement>('[data-order="0"]').value).toBe('0');
    expect(buyButton().disabled).toBe(true);
  });

  it('sperrt den Einkauf, wenn das Geld nicht reicht', () => {
    enter('[data-order="0"]', '999');
    expect(text('#order-info')).toContain('zu teuer');
    expect(buyButton().disabled).toBe(true);
  });

  it('füllt das Lager und erlaubt nur einen Einkauf am Tag', () => {
    enter('[data-order="0"]', '2');
    click('[data-action="buy"]');
    expect(text('.ware .stock')).toBe('Lager2');
    expect(till()).not.toBe('10,00 DM');
    expect(text('#order-info')).toBe('Für heute ist eingekauft.');
    expect(buyButton().disabled).toBe(true);
  });

  it('übernimmt Verkaufspreise und begrenzt sie', () => {
    enter('[data-order="0"]', '1');
    click('[data-action="buy"]');
    enter('[data-price="0"]', '123456');
    expect($<HTMLInputElement>('[data-price="0"]').value).toBe('9999');
  });
});

describe('Verkauf', () => {
  beforeEach(() => {
    startGame();
    enter('[data-order="0"]', '3');
    click('[data-action="buy"]');
    enter('[data-price="0"]', '40');
    vi.useFakeTimers();
  });

  it('spielt die Kunden nacheinander ab und endet im Tagesbericht', () => {
    click('[data-action="open"]');
    vi.advanceTimersByTime(450);
    expect(text('.bubble')).toContain('bitte!');
    vi.runAllTimers();
    expect(text('h2')).toBe('Tagesbericht');
    expect(document.querySelectorAll('tbody tr')).toHaveLength(7);
  });

  it('lässt sich überspringen und führt zum nächsten Tag', () => {
    sellWithoutShopping();
    expect(text('h2')).toBe('Tagesbericht');
    click('[data-action="next"]');
    expect(text('.stats')).toContain('Dienstag');
  });
});

describe('Wochenende und Ende', () => {
  beforeEach(() => startGame());

  it('sperrt am Samstag den Großhändler', () => {
    for (let day = 0; day < 5; day++) {
      sellWithoutShopping();
      click('[data-action="next"]');
    }
    expect(text('#order-info')).toBe('Wochenende: Der Großhändler hat zu.');
  });

  it('rechnet nach der letzten Woche ab und lässt neu beginnen', () => {
    for (let day = 0; day < 14; day++) {
      sellWithoutShopping();
      click('[data-action="next"]');
    }
    expect(text('h1')).toBe('Das Spiel ist zu Ende');
    expect(text('.verdict')).toContain('Australien');
    click('[data-action="restart"]');
    expect(text('h1')).toBe('Deine eigene Imbissbude');
  });
});

describe('Kopfzeile und Tasten', () => {
  beforeEach(() => startGame());

  it('fragt vor dem Neustart eines laufenden Spiels nach', () => {
    window.confirm = vi.fn(() => false);
    click('[data-action="quit"]');
    expect(till()).toBe('10,00 DM');
    window.confirm = vi.fn(() => true);
    click('[data-action="quit"]');
    expect(text('h1')).toBe('Deine eigene Imbissbude');
  });

  it('öffnet Anleitung und Einstellungen', () => {
    click('[data-action="help"]');
    expect($<HTMLDialogElement>('#help').open).toBe(true);
    click('[data-action="settings"]');
    expect($<HTMLDialogElement>('#settings').open).toBe(true);
  });

  it('blendet die Chef-Ansicht mit F7 ein und mit Escape aus', () => {
    press('F7');
    expect($('#boss').hidden).toBe(false);
    press('Escape');
    expect($('#boss').hidden).toBe(true);
  });
});
