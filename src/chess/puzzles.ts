import { Chess, type Color, type Square } from 'chess.js';
import curatedPuzzles from './puzzle-data.json';
export type Puzzle = {
  id: string;
  fen: string;
  side: Color;
  line: string[];
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  theme: string;
  explanation: string;
};
type Seed = {
  fen: string;
  san: string;
  level: Puzzle['level'];
  theme: string;
  explanation: string;
};
const seeds: Seed[] = [
  {
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
    san: 'Qxf7#',
    level: 'Beginner',
    theme: 'Mate in one',
    explanation:
      'The queen is protected by the bishop and delivers checkmate on f7.',
  },
  {
    fen: '6k1/3R4/6K1/8/8/8/8/8 w - - 0 1',
    san: 'Rd8#',
    level: 'Beginner',
    theme: 'Back-rank mate',
    explanation:
      'The rook gives check while the king controls the escape squares.',
  },
  {
    fen: '8/8/2Pk4/1P3K2/8/8/8/Q7 w - - 0 1',
    san: 'Qe5#',
    level: 'Beginner',
    theme: 'Mate in one',
    explanation: 'The queen gives a protected diagonal checkmate.',
  },
  {
    fen: 'rnb3k1/5p1p/1qp2QpP/4r3/p3P3/1p6/PPPBN1P1/2KR3R w - - 0 1',
    san: 'Qg7#',
    level: 'Intermediate',
    theme: 'Mate in one',
    explanation:
      'The queen check is protected and the king has no legal escape.',
  },
  {
    fen: '6k1/5pp1/7p/P2p4/3P2Q1/4qP2/6PP/4R2K b - - 0 32',
    san: 'Qxe1#',
    level: 'Beginner',
    theme: 'Mate in one',
    explanation: 'The queen captures the rook with checkmate.',
  },
  {
    fen: '5B2/6pk/2p2p2/3p1q1p/3P3P/3bPPQ1/5KP1/8 w - - 14 46',
    san: 'Qxg7#',
    level: 'Intermediate',
    theme: 'Mate in one',
    explanation: 'The queen captures on g7 to deliver checkmate.',
  },
  {
    fen: '3r2k1/pb3p2/6pQ/4p1Bp/P7/2P5/6RP/7K b - - 0 37',
    san: 'Rd1#',
    level: 'Advanced',
    theme: 'Back-rank mate',
    explanation: 'The rook penetrates to d1 with a supported mating attack.',
  },
  {
    fen: '6rr/8/p1kpRn1q/1ppp1Q2/5P2/2P3N1/PP3B2/3R2K1 b - - 0 30',
    san: 'Qh1#',
    level: 'Advanced',
    theme: 'Mate in one',
    explanation: 'The queen reaches h1 with a protected checkmate.',
  },
];
function mappedSquare(square: Square, transform: number): Square {
  const file = square.charCodeAt(0) - 97,
    rank = Number(square[1]);
  const result =
    transform === 1
      ? [7 - file, rank]
      : transform === 2
        ? [7 - file, 9 - rank]
        : transform === 3
          ? [file, 9 - rank]
          : [file, rank];
  return `${'abcdefgh'[result[0]]}${result[1]}` as Square;
}
function transformFen(fen: string, transform: number): string {
  if (!transform) return fen;
  const [, turn, , , half, full] = fen.split(' ');
  const game = new Chess(fen);
  const rows = game.board();
  const result = Array.from({ length: 8 }, () =>
    Array(8).fill(''),
  ) as string[][];
  rows.forEach((row, r) =>
    row.forEach((piece, f) => {
      if (!piece) return;
      const from = `${'abcdefgh'[f]}${8 - r}` as Square;
      const to = mappedSquare(from, transform);
      const file = to.charCodeAt(0) - 97,
        targetRank = Number(to[1]);
      const color =
        transform >= 2 ? (piece.color === 'w' ? 'b' : 'w') : piece.color;
      result[8 - targetRank][file] =
        color === 'w' ? piece.type.toUpperCase() : piece.type;
    }),
  );
  const board = result
    .map((row) => {
      let out = '',
        empty = 0;
      for (const cell of row) {
        if (!cell) empty++;
        else {
          if (empty) out += empty;
          empty = 0;
          out += cell;
        }
      }
      return out + (empty || '');
    })
    .join('/');
  const swap = transform >= 2;
  return `${board} ${swap ? (turn === 'w' ? 'b' : 'w') : turn} - - ${half} ${full}`;
}
function buildPuzzles(): Puzzle[] {
  const output: Puzzle[] = [];
  for (const seed of seeds)
    for (let transform = 0; transform < 4; transform++) {
      const original = new Chess(seed.fen);
      const originalMove = original
        .moves({ verbose: true })
        .find((item) => item.san === seed.san);
      if (!originalMove) continue;
      const fen = transformFen(seed.fen, transform);
      const game = new Chess(fen);
      const from = mappedSquare(originalMove.from, transform),
        to = mappedSquare(originalMove.to, transform);
      const move = game
        .moves({ verbose: true })
        .find(
          (item) =>
            item.from === from &&
            item.to === to &&
            item.promotion === originalMove.promotion,
        );
      if (!move) continue;
      const next = new Chess(fen);
      next.move(move.san);
      if (!next.isCheckmate()) continue;
      output.push({
        id: `lichess-${output.length + 1}`,
        fen,
        side: game.turn(),
        line: [`${move.from}${move.to}${move.promotion ?? ''}`],
        level: seed.level,
        theme: seed.theme,
        explanation: seed.explanation,
      });
    }
  const fork: Puzzle = {
    id: 'fork-template',
    fen: '3q1r2/6k1/8/2N5/8/8/8/K7 w - - 0 1',
    side: 'w',
    line: ['c5e6'],
    level: 'Intermediate',
    theme: 'Fork',
    explanation: 'Ne6+ checks the king and attacks both the queen and rook.',
  };
  for (let transform = 0; transform < 4; transform++) {
    const fen = transformFen(fork.fen, transform);
    const from = mappedSquare('c5', transform),
      to = mappedSquare('e6', transform);
    const game = new Chess(fen);
    const move = game
      .moves({ verbose: true })
      .find((item) => item.from === from && item.to === to);
    if (move?.san.includes('+'))
      output.push({
        ...fork,
        id: `fork-${transform + 1}`,
        fen,
        side: game.turn(),
        line: [`${move.from}${move.to}`],
      });
  }
  return output;
}
export const puzzles = [...buildPuzzles(), ...(curatedPuzzles as Puzzle[])];
export function validatePuzzle(puzzle: Puzzle): boolean {
  try {
    const game = new Chess(puzzle.fen);
    if (game.turn() !== puzzle.side || !puzzle.line.length) return false;
    for (const uci of puzzle.line) {
      const match = uci.match(/^([a-h][1-8])([a-h][1-8])([qrbn])?$/);
      if (!match) return false;
      const move = game
        .moves({ verbose: true })
        .find(
          (item) =>
            item.from === match[1] &&
            item.to === match[2] &&
            (item.promotion ?? undefined) === match[3],
        );
      if (!move) return false;
      game.move(move.san);
    }
    return puzzle.theme.includes('Mate') || puzzle.theme.includes('rank')
      ? game.isCheckmate()
      : true;
  } catch {
    return false;
  }
}

export type PuzzleStepResult = {
  correct: boolean;
  nextIndex: number;
  complete: boolean;
  opponentReply: string | null;
};

/** Applies the solver's move and the puzzle's recorded forced reply, if any. */
export function playPuzzleStep(
  game: Chess,
  puzzle: Puzzle,
  lineIndex: number,
  playedUci: string,
): PuzzleStepResult {
  if (lineIndex < 0 || lineIndex >= puzzle.line.length)
    return {
      correct: false,
      nextIndex: lineIndex,
      complete: false,
      opponentReply: null,
    };
  const expected = puzzle.line[lineIndex];
  const playedMove = game
    .moves({ verbose: true })
    .find(
      (move) => `${move.from}${move.to}${move.promotion ?? ''}` === playedUci,
    );
  const exactSolution = playedUci === expected;
  let equivalentMate = false;
  if (
    !exactSolution &&
    puzzle.line.length === 1 &&
    puzzle.theme.toLowerCase().includes('mate') &&
    playedMove
  ) {
    const trial = new Chess(game.fen());
    trial.move(playedMove.san);
    equivalentMate = trial.isCheckmate();
  }
  if (!playedMove || (!exactSolution && !equivalentMate))
    return {
      correct: false,
      nextIndex: lineIndex,
      complete: false,
      opponentReply: null,
    };
  const nextGame = new Chess(game.fen());
  nextGame.move(playedMove.san);
  let nextIndex = exactSolution ? lineIndex + 1 : puzzle.line.length;
  let opponentReply: string | null = null;
  if (nextIndex < puzzle.line.length && nextGame.turn() !== puzzle.side) {
    const uci = puzzle.line[nextIndex];
    const reply = nextGame
      .moves({ verbose: true })
      .find((move) => `${move.from}${move.to}${move.promotion ?? ''}` === uci);
    if (!reply)
      return {
        correct: false,
        nextIndex: lineIndex,
        complete: false,
        opponentReply: null,
      };
    nextGame.move(reply.san);
    opponentReply = uci;
    nextIndex++;
  }
  game.load(nextGame.fen());
  return {
    correct: true,
    nextIndex,
    complete: nextIndex >= puzzle.line.length,
    opponentReply,
  };
}
export function dailyPuzzleIndex(date: string, total = puzzles.length) {
  const n = Number(date.replace(/-/g, ''));
  return total ? n % total : 0;
}
