import { useEffect, useState } from 'react';
import { Chess } from 'chess.js';
import type { Color } from 'chess.js';
import { restoreGame } from '../chess/game';
import type { Difficulty, GameMode } from '../chess/computer';

const KEY = 'chessiq-game-v3';
const LEGACY_KEY = 'chessiq-game-v2';
function load() {
  try {
    const raw = localStorage.getItem(KEY) ?? localStorage.getItem(LEGACY_KEY);
    const saved = JSON.parse(raw ?? 'null') as {
      version?: number;
      history?: unknown;
      redo?: unknown;
      resigned?: 'w' | 'b' | null;
      mode?: GameMode;
      difficulty?: Difficulty;
      playerColor?: Color;
      boardFlipped?: boolean | null;
    } | null;
    const restored = restoreGame(saved);
    return {
      ...restored,
      mode:
        saved?.version === 3 && saved.mode === 'computer'
          ? ('computer' as const)
          : ('local' as const),
      difficulty:
        saved?.version === 3 && saved.difficulty
          ? saved.difficulty
          : ('medium' as const),
      playerColor:
        saved?.version === 3 &&
        (saved.playerColor === 'w' || saved.playerColor === 'b')
          ? saved.playerColor
          : ('w' as const),
      boardFlipped:
        saved?.version === 3 && typeof saved.boardFlipped === 'boolean'
          ? saved.boardFlipped
          : null,
      resigned:
        (saved?.version === 2 || saved?.version === 3) &&
        (saved.resigned === 'w' || saved.resigned === 'b')
          ? saved.resigned
          : null,
    };
  } catch {
    return {
      game: new Chess(),
      redo: [] as string[],
      mode: 'local' as GameMode,
      difficulty: 'medium' as Difficulty,
      playerColor: 'w' as Color,
      boardFlipped: null as boolean | null,
      resigned: null as 'w' | 'b' | null,
    };
  }
}
export function useChess() {
  const [state] = useState(load);
  const [, refresh] = useState(0);
  const update = () => refresh((v) => v + 1);
  useEffect(() => {
    try {
      localStorage.setItem(
        KEY,
        JSON.stringify({
          version: 3,
          history: state.game.history(),
          redo: state.redo,
          resigned: state.resigned,
          mode: state.mode,
          difficulty: state.difficulty,
          playerColor: state.playerColor,
          boardFlipped: state.boardFlipped,
        }),
      );
    } catch {
      /* private mode or full storage: game remains playable in memory */
    }
  });
  const mutate = (fn: () => void) => {
    fn();
    update();
  };
  const restart = () =>
    mutate(() => {
      state.game.reset();
      state.redo.length = 0;
      state.resigned = null;
      state.boardFlipped = null;
    });
  const startGame = (
    mode: GameMode,
    difficulty: Difficulty,
    playerColor: Color,
  ) =>
    mutate(() => {
      state.game.reset();
      state.redo.length = 0;
      state.resigned = null;
      state.mode = mode;
      state.difficulty = difficulty;
      state.playerColor = playerColor;
      state.boardFlipped = null;
    });
  const undo = (count = 1) =>
    mutate(() => {
      for (let i = 0; i < count; i += 1) {
        const move = state.game.undo();
        if (move) state.redo.unshift(move.san);
      }
      state.resigned = null;
    });
  const redoMove = (count = 1) =>
    mutate(() => {
      for (let i = 0; i < count; i += 1) {
        const san = state.redo.shift();
        if (san) state.game.move(san);
      }
    });
  const resign = () =>
    mutate(() => {
      if (!state.game.isGameOver()) state.resigned = state.game.turn();
    });
  const setResigned = (color: 'w' | 'b' | null) =>
    mutate(() => {
      state.resigned = color;
    });
  const setBoardFlipped = (flipped: boolean | null) =>
    mutate(() => {
      state.boardFlipped = flipped;
    });
  return {
    game: state.game,
    redo: state.redo,
    mode: state.mode,
    difficulty: state.difficulty,
    playerColor: state.playerColor,
    boardFlipped: state.boardFlipped,
    resigned: state.resigned,
    mutate,
    restart,
    startGame,
    undo,
    redoMove,
    resign,
    setResigned,
    setBoardFlipped,
  };
}
