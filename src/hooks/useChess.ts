import { useEffect, useState } from 'react';
import { Chess } from 'chess.js';
import { restoreGame } from '../chess/game';

const KEY = 'chessiq-game-v2';
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as {
      version?: number;
      history?: unknown;
      redo?: unknown;
      resigned?: 'w' | 'b' | null;
    } | null;
    const restored = restoreGame(saved);
    return {
      ...restored,
      resigned:
        saved?.version === 2 &&
        (saved.resigned === 'w' || saved.resigned === 'b')
          ? saved.resigned
          : null,
    };
  } catch {
    return {
      game: new Chess(),
      redo: [] as string[],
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
          version: 2,
          history: state.game.history(),
          redo: state.redo,
          resigned: state.resigned,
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
    });
  const undo = () =>
    mutate(() => {
      const move = state.game.undo();
      if (move) state.redo.unshift(move.san);
      state.resigned = null;
    });
  const redoMove = () =>
    mutate(() => {
      const san = state.redo.shift();
      if (san) state.game.move(san);
    });
  const resign = () =>
    mutate(() => {
      if (!state.game.isGameOver()) state.resigned = state.game.turn();
    });
  const setResigned = (color: 'w' | 'b' | null) =>
    mutate(() => {
      state.resigned = color;
    });
  return {
    game: state.game,
    redo: state.redo,
    resigned: state.resigned,
    mutate,
    restart,
    undo,
    redoMove,
    resign,
    setResigned,
  };
}
