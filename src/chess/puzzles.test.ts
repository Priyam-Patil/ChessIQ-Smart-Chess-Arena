import { describe, expect, it } from 'vitest';
import { dailyPuzzleIndex, puzzles, validatePuzzle } from './puzzles';
describe('offline puzzle collection', () => {
  it('contains at least 30 valid positions and legal solution lines', () => {
    expect(puzzles.length).toBeGreaterThanOrEqual(30);
    expect(puzzles.every(validatePuzzle)).toBe(true);
  });
  it('chooses a stable daily puzzle index from the local date', () => {
    expect(dailyPuzzleIndex('2026-12-20')).toBe(dailyPuzzleIndex('2026-12-20'));
    expect(dailyPuzzleIndex('2026-12-20')).toBeGreaterThanOrEqual(0);
  });
});
