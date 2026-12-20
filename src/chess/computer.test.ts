import { describe, expect, it } from 'vitest';
import { difficulties, parseUciMove } from './computer';

describe('computer move protocol', () => {
  it('uses increasing engine strength and time by difficulty', () => {
    expect(difficulties.beginner.skill).toBeLessThan(difficulties.expert.skill);
    expect(difficulties.beginner.moveTime).toBeLessThan(
      difficulties.expert.moveTime,
    );
  });

  it('accepts legal UCI coordinates and promotion suffixes only', () => {
    expect(parseUciMove('e2e4')).toEqual({
      from: 'e2',
      to: 'e4',
      promotion: undefined,
    });
    expect(parseUciMove('a7a8q')?.promotion).toBe('q');
    expect(parseUciMove('e9e4')).toBeNull();
    expect(parseUciMove('bestmove e2e4')).toBeNull();
  });
});
