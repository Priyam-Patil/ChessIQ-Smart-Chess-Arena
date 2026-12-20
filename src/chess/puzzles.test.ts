import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import {
  dailyPuzzleIndex,
  playPuzzleStep,
  puzzles,
  validatePuzzle,
  type Puzzle,
} from './puzzles';
describe('offline puzzle collection', () => {
  it('contains at least 50 distinct positions with legal solution lines', () => {
    expect(puzzles.length).toBeGreaterThanOrEqual(50);
    expect(new Set(puzzles.map((puzzle) => puzzle.id)).size).toBe(
      puzzles.length,
    );
    expect(new Set(puzzles.map((puzzle) => puzzle.fen)).size).toBe(
      puzzles.length,
    );
    expect(puzzles.every(validatePuzzle)).toBe(true);
    expect(puzzles.some((puzzle) => puzzle.theme === 'Mate in two')).toBe(true);
    expect(puzzles.some((puzzle) => puzzle.theme === 'Pin')).toBe(true);
    expect(puzzles.some((puzzle) => puzzle.theme === 'Skewer')).toBe(true);
    expect(puzzles.some((puzzle) => puzzle.theme === 'Discovered attack')).toBe(
      true,
    );
    expect(puzzles.some((puzzle) => puzzle.line.length >= 3)).toBe(true);
  });
  it('chooses a stable daily puzzle index from the local date', () => {
    expect(dailyPuzzleIndex('2026-12-20')).toBe(dailyPuzzleIndex('2026-12-20'));
    expect(dailyPuzzleIndex('2026-12-20')).toBeGreaterThanOrEqual(0);
  });
  it('plays recorded opponent replies and completes multi-move lines', () => {
    const puzzle: Puzzle = {
      id: 'lichess-3XuAm',
      fen: 'r5k1/p4pp1/1pp2n1r/q2p1Q1P/5P2/1PN1P3/PK1P4/3B2R1 w - - 0 1',
      side: 'w',
      line: ['f5g5', 'h6h7', 'g5f6'],
      level: 'Advanced',
      theme: 'Pin',
      explanation: 'Exploit the pin with the recorded forcing line.',
    };
    const game = new Chess(puzzle.fen);
    const first = playPuzzleStep(game, puzzle, 0, 'f5g5');
    expect(first).toMatchObject({
      correct: true,
      nextIndex: 2,
      complete: false,
      opponentReply: 'h6h7',
    });
    expect(game.turn()).toBe('w');
    const last = playPuzzleStep(game, puzzle, first.nextIndex, 'g5f6');
    expect(last).toMatchObject({ correct: true, nextIndex: 3, complete: true });
  });
  it('does not mutate the position for an incorrect puzzle move', () => {
    const puzzle = puzzles[0];
    const game = new Chess(puzzle.fen);
    const before = game.fen();
    expect(playPuzzleStep(game, puzzle, 0, 'a2a4').correct).toBe(false);
    expect(game.fen()).toBe(before);
  });
});
