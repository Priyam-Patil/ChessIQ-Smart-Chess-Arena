import type { Color } from 'chess.js';
import type { GameMode } from './computer';

export function boardFlippedForGame(
  mode: GameMode,
  playerColor: Color,
  localDefault: boolean,
  override: boolean | null,
) {
  return override ?? (mode === 'computer' ? playerColor === 'b' : localDefault);
}

export function boardCoordinates(flipped: boolean) {
  return {
    files: flipped ? 'hgfedcba' : 'abcdefgh',
    ranks: flipped ? [1, 2, 3, 4, 5, 6, 7, 8] : [8, 7, 6, 5, 4, 3, 2, 1],
  };
}

export function boardSides(flipped: boolean): { top: Color; bottom: Color } {
  return flipped ? { top: 'w', bottom: 'b' } : { top: 'b', bottom: 'w' };
}
