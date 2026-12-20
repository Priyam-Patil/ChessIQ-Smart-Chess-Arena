import { describe, expect, it } from 'vitest';
import { makeGame, play } from './game';
import { explainMove } from './moveCoach';

describe('Move Coach', () => {
  it('explains a capture factually', () => {
    const game = makeGame();
    play(game, 'e2', 'e4');
    play(game, 'd7', 'd5');
    const move = play(game, 'e4', 'd5');
    expect(move && explainMove(game, move)).toBe('Captures an opposing pawn.');
  });

  it('explains castling and check', () => {
    const game = makeGame(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6']);
    const castle = play(game, 'e1', 'g1');
    expect(castle && explainMove(game, castle)).toContain('king safety');
  });
});
