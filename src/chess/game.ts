import { Chess, type Square, type PieceSymbol, type Color } from 'chess.js';

export type SavedGame = {
  version: 2;
  history: string[];
  redo: string[];
  resigned?: 'w' | 'b' | null;
};
export function makeGame(history: string[] = []): Chess {
  const game = new Chess();
  for (const san of history) game.move(san);
  return game;
}
export function restoreGame(value: unknown): { game: Chess; redo: string[] } {
  if (!value || typeof value !== 'object')
    return { game: new Chess(), redo: [] };
  const item = value as Partial<SavedGame>;
  if (item.version !== 2 && item.version !== 3)
    return { game: new Chess(), redo: [] };
  if (
    !Array.isArray(item.history) ||
    !Array.isArray(item.redo) ||
    !item.history.every((x) => typeof x === 'string') ||
    !item.redo.every((x) => typeof x === 'string')
  )
    return { game: new Chess(), redo: [] };
  try {
    const game = makeGame(item.history);
    const check = makeGame(item.history);
    for (const san of item.redo) check.move(san);
    return { game, redo: item.redo };
  } catch {
    return { game: new Chess(), redo: [] };
  }
}
export function play(
  game: Chess,
  from: Square,
  to: Square,
  promotion?: PieceSymbol,
) {
  try {
    return game.move({ from, to, promotion });
  } catch {
    return null;
  }
}
export function resultText(
  game: Chess,
  resigned: Color | null = null,
): string | null {
  if (resigned)
    return `${colorName(resigned === 'w' ? 'b' : 'w')} wins by resignation`;
  if (game.isCheckmate())
    return `${game.turn() === 'w' ? 'Black' : 'White'} wins by checkmate`;
  if (game.isStalemate()) return 'Draw by stalemate';
  if (game.isInsufficientMaterial()) return 'Draw by insufficient material';
  if (positionRepetitions(game) >= 5) return 'Draw by fivefold repetition';
  if (Number(game.fen().split(' ')[4]) >= 150) return 'Draw by 75-move rule';
  return null;
}
function positionRepetitions(game: Chess) {
  const history = game.history({ verbose: true });
  const scan = new Chess(history[0]?.before ?? game.fen());
  const key = (fen: string) => fen.split(' ').slice(0, 4).join(' ');
  const current = key(game.fen());
  let count = key(scan.fen()) === current ? 1 : 0;
  for (const move of history) {
    scan.move(move.san);
    if (key(scan.fen()) === current) count++;
  }
  return count;
}
export function canClaimDraw(game: Chess) {
  if (game.isCheckmate() || resultText(game)) return false;
  if (game.isThreefoldRepetition() || Number(game.fen().split(' ')[4]) >= 100)
    return true;
  return game.moves({ verbose: true }).some((move) => {
    const history = game.history({ verbose: true });
    const future = new Chess(history[0]?.before ?? game.fen());
    history.forEach((played) => future.move(played.san));
    future.move(move.san);
    return (
      future.isThreefoldRepetition() ||
      Number(future.fen().split(' ')[4]) >= 100
    );
  });
}
export const colorName = (color: Color) => (color === 'w' ? 'White' : 'Black');
