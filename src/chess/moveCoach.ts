import type { Chess, Move, Square } from 'chess.js';

const center = new Set<Square>(['d4', 'e4', 'd5', 'e5']);
export function explainMove(game: Chess, move: Move): string {
  if (move.isPromotion()) return 'Promotes a pawn to a more powerful piece.';
  if (game.isCheck()) return 'Gives check to the opposing king.';
  if (move.isCapture() || move.isEnPassant()) {
    const captured = move.captured;
    const name = captured ? pieceName(captured) : 'piece';
    return `Captures an opposing ${name}.`;
  }
  if (move.isKingsideCastle() || move.isQueensideCastle())
    return 'Castles to improve king safety.';
  if (move.piece === 'n' || move.piece === 'b')
    return `Develops a ${pieceName(move.piece)}${center.has(move.to) ? ' toward the center' : ''}.`;
  if (center.has(move.to)) return 'Moves a piece to a central square.';
  const destination = game.get(move.to);
  if (destination) return `Moves the ${pieceName(move.piece)} to ${move.to}.`;
  return `Moves the ${pieceName(move.piece)} to ${move.to}.`;
}

function pieceName(piece: string) {
  return (
    (
      {
        p: 'pawn',
        n: 'knight',
        b: 'bishop',
        r: 'rook',
        q: 'queen',
        k: 'king',
      } as Record<string, string>
    )[piece] ?? 'piece'
  );
}
