/** Bewertung am Spielende. */
import { type State, isTillFull } from './state';

export type Rating = 'emigrate' | 'cans' | 'single' | 'afloat' | 'microwave' | 'hawaii' | 'porsche';

/** Bewertung am Ende. Ab 5000 pro Woche gibt das Original keinen Spruch mehr aus. */
export function verdict(state: State): { perWeek: number; rating?: Rating; overflow: boolean } {
  const perWeek = state.money / state.weeks / 100;
  const ratings: [number, Rating][] = [
    [10, 'emigrate'],
    [50, 'cans'],
    [100, 'single'],
    [500, 'afloat'],
    [750, 'microwave'],
    [900, 'hawaii'],
    [5000, 'porsche'],
  ];
  const rating = ratings.find(([below]) => perWeek < below)?.[1];
  return { perWeek, rating, overflow: isTillFull(state) };
}
