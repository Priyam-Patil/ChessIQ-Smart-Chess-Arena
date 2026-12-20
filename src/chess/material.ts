import type { Chess } from 'chess.js';
const values = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export function materialBalance(game: Chess) {
  const score = { w: 0, b: 0 };
  for (const row of game.board())
    for (const piece of row)
      if (piece) score[piece.color] += values[piece.type];
  return { white: score.w, black: score.b, advantage: score.w - score.b };
}
