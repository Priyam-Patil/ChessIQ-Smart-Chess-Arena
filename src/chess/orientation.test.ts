import { describe, expect, it } from 'vitest';
import {
  boardCoordinates,
  boardFlippedForGame,
  boardSides,
} from './orientation';

describe('board orientation', () => {
  it('places the assigned human color at the bottom in computer games', () => {
    expect(boardFlippedForGame('computer', 'w', true, null)).toBe(false);
    expect(boardFlippedForGame('computer', 'b', false, null)).toBe(true);
    expect(boardSides(false)).toEqual({ top: 'b', bottom: 'w' });
    expect(boardSides(true)).toEqual({ top: 'w', bottom: 'b' });
  });

  it('keeps local defaults and an explicit manual flip', () => {
    expect(boardFlippedForGame('local', 'w', false, null)).toBe(false);
    expect(boardFlippedForGame('local', 'w', true, null)).toBe(true);
    expect(boardFlippedForGame('computer', 'b', false, false)).toBe(false);
    expect(boardFlippedForGame('computer', 'w', false, true)).toBe(true);
  });

  it('places each file and rank once in the correct edge order', () => {
    expect(boardCoordinates(false)).toEqual({
      files: 'abcdefgh',
      ranks: [8, 7, 6, 5, 4, 3, 2, 1],
    });
    expect(boardCoordinates(true)).toEqual({
      files: 'hgfedcba',
      ranks: [1, 2, 3, 4, 5, 6, 7, 8],
    });
    for (const flipped of [false, true]) {
      const { files, ranks } = boardCoordinates(flipped);
      expect(new Set(files).size).toBe(8);
      expect(new Set(ranks).size).toBe(8);
    }
  });
});
