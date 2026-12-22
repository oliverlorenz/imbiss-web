// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { $, click, startApp, text } from './test-app';

beforeEach(async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0);
  await startApp();
  vi.useFakeTimers();
});

describe('Chef-Taste', () => {
  it('tippt Buchstabe für Buchstabe', () => {
    click('[data-action="boss"]');
    expect(text('#boss pre')).toBe('█');
    vi.advanceTimersByTime(600);
    expect(text('#boss pre').length).toBeGreaterThan(5);
  });

  it('hört am Ende des Textes auf', () => {
    click('[data-action="boss"]');
    vi.runAllTimers();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('verschwindet beim Antippen', () => {
    click('[data-action="boss"]');
    click('#boss');
    expect($('#boss').hidden).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });
});
