/** Testhilfe: lädt die echte Seite aus `index.html` und startet die Anwendung. */
import { afterEach, vi } from 'vitest';
import page from '../../index.html?raw';
import { queryOrFail } from './dom';

const listeners: Parameters<Document['addEventListener']>[] = [];

/** Frische Seite und frische Module; `localStorage` bleibt erhalten. */
export async function startApp(): Promise<void> {
  cleanUp();
  vi.resetModules();
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('de-DE');
  document.body.innerHTML = /<body>([\s\S]*)<\/body>/.exec(page)?.[1] ?? '';
  const add = document.addEventListener.bind(document);
  const spy = vi.spyOn(document, 'addEventListener').mockImplementation((...args) => {
    listeners.push(args);
    add(...args);
  });
  // jsdom kennt beides nicht
  window.scrollTo = () => {};
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  await import('./main');
  // Sonst umhüllt ein zweiter Start im selben Test den ersten Spion
  spy.mockRestore();
}

/** Listener am `document` überleben sonst den Test und reagieren doppelt. */
function cleanUp(): void {
  for (const args of listeners.splice(0)) document.removeEventListener(args[0], args[1]);
}

afterEach(() => {
  cleanUp();
  vi.restoreAllMocks();
  vi.useRealTimers();
  localStorage.clear();
});

export const $ = <T extends Element = HTMLElement>(selector: string): T => queryOrFail<T>(selector);

export const text = (selector: string): string => $(selector).textContent.trim();

export const click = (selector: string): void => $(selector).click();

/** Setzt ein Feld und löst die Ereignisse aus, die eine Eingabe auslöst. */
export function enter(selector: string, value: string): void {
  const field = $<HTMLInputElement>(selector);
  field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  field.dispatchEvent(new Event('change', { bubbles: true }));
}

export function submit(selector: string): void {
  $(selector).dispatchEvent(new Event('submit', { cancelable: true }));
}

export function press(key: string): void {
  document.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }));
}

/** Zufallsfolge mit festem Startwert anstelle von `Math.random`. */
export function seedRandom(seed = 1): void {
  vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  });
}
