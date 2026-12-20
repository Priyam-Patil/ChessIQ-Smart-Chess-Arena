import { describe, it, expect } from 'vitest';
import { Chess } from 'chess.js';
import { canClaimDraw, makeGame, play, restoreGame, resultText } from './game';
import { materialBalance } from './material';

describe('Chess.js game rules', () => {
  it('starts in the standard position', () => {
    const game = new Chess();
    expect(
      game
        .board()[0]
        .map((p) => p?.type)
        .join(''),
    ).toBe('rnbqkbnr');
    expect(game.turn()).toBe('w');
  });
  it('accepts legal moves, rejects illegal moves, and changes turns', () => {
    const game = new Chess();
    expect(play(game, 'e2', 'e4')).not.toBeNull();
    expect(game.turn()).toBe('b');
    expect(play(game, 'e7', 'e5')).not.toBeNull();
    expect(play(game, 'e4', 'e5')).toBeNull();
  });
  it('captures pieces', () => {
    const game = makeGame(['e4', 'd5', 'exd5']);
    expect(game.get('d5')?.type).toBe('p');
    expect(game.history()).toHaveLength(3);
  });
  it('supports castling', () => {
    const game = makeGame(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6']);
    expect(play(game, 'e1', 'g1')).not.toBeNull();
    expect(game.get('f1')?.type).toBe('r');
  });
  it('supports en passant', () => {
    const game = makeGame(['e4', 'a6', 'e5', 'd5']);
    expect(play(game, 'e5', 'd6')).not.toBeNull();
    expect(game.get('d5')).toBeUndefined();
  });
  it('supports pawn promotion', () => {
    const game = new Chess('7k/P7/8/8/8/8/8/7K w - - 0 1');
    expect(play(game, 'a7', 'a8', 'q')).not.toBeNull();
    expect(game.get('a8')?.type).toBe('q');
  });
  it('detects checkmate and stalemate', () => {
    expect(resultText(makeGame(['f3', 'e5', 'g4', 'Qh4#']))).toContain(
      'checkmate',
    );
    expect(resultText(new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'))).toBe(
      'Draw by stalemate',
    );
  });
  it('detects threefold repetition', () => {
    const game = makeGame([
      'Nf3',
      'Nf6',
      'Ng1',
      'Ng8',
      'Nf3',
      'Nf6',
      'Ng1',
      'Ng8',
    ]);
    expect(resultText(game)).toBe(null);
    expect(canClaimDraw(game)).toBe(true);
  });
  it('detects the 50-move rule and insufficient material', () => {
    const fiftyMove = new Chess('4k2r/8/8/8/8/8/8/R3K3 w - - 100 51');
    expect(resultText(fiftyMove)).toBe(null);
    expect(canClaimDraw(fiftyMove)).toBe(true);
    expect(canClaimDraw(new Chess('4k2r/8/8/8/8/8/8/R3K3 w - - 99 51'))).toBe(
      true,
    );
    expect(resultText(new Chess('4k2r/8/8/8/8/8/8/R3K3 w - - 150 76'))).toBe(
      'Draw by 75-move rule',
    );
    expect(resultText(new Chess('8/8/8/8/8/3k4/8/4K3 w - - 0 1'))).toBe(
      'Draw by insufficient material',
    );
  });
  it('restores versioned saved history and safely handles corrupt or old data', () => {
    const saved = { version: 2 as const, history: ['e4', 'e5'], redo: [] };
    expect(restoreGame(saved).game.history()).toEqual(saved.history);
    expect(
      restoreGame({
        version: 2,
        history: ['invalid'],
        redo: [],
      }).game.history(),
    ).toEqual([]);
    expect(restoreGame({ history: ['e4'], redo: [] }).game.history()).toEqual(
      [],
    );
  });
  it('calculates material balance using standard piece values', () => {
    const game = new Chess('4k3/8/8/8/8/8/4Q3/4K3 w - - 0 1');
    expect(materialBalance(game)).toEqual({ white: 9, black: 0, advantage: 9 });
  });
  it('supports read-only replay positions from an exact history prefix', () => {
    const game = makeGame(['e4', 'e5', 'Nf3']);
    expect(makeGame(game.history().slice(0, 2)).fen()).toBe(
      makeGame(['e4', 'e5']).fen(),
    );
  });
  it('reports resignation as a decisive result', () => {
    expect(resultText(new Chess(), 'w')).toBe('Black wins by resignation');
  });
  it('can undo and redo a move', () => {
    const game = new Chess();
    game.move('e4');
    const move = game.undo();
    expect(move?.san).toBe('e4');
    game.move(move!.san);
    expect(game.history()).toEqual(['e4']);
  });
  it('restarts to the initial position', () => {
    const game = makeGame(['e4', 'e5']);
    game.reset();
    expect(game.history()).toEqual([]);
    expect(game.turn()).toBe('w');
  });
});
