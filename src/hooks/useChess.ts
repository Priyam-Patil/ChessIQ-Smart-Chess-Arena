import { useEffect, useState } from 'react';
import { Chess } from 'chess.js';
import { restoreGame } from '../chess/game';

const KEY = 'chessiq-game-v1';
export function useChess() {
  const [game,setGame] = useState(() => { try { return restoreGame(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { return restoreGame(null); } });
  const [,refresh] = useState(0);
  const update = () => refresh(v => v + 1);
  useEffect(() => { localStorage.setItem(KEY,JSON.stringify({history:game.game.history(),redo:game.redo})); },[game,game.game.history().length,game.redo]);
  const mutate = (fn: () => void) => { fn(); update(); };
  const restart = () => mutate(() => { game.game.reset(); game.redo=[]; });
  const undo = () => mutate(() => { const move=game.game.undo(); if(move) game.redo.unshift(move.san); });
  const redo = () => mutate(() => { const san=game.redo.shift(); if(san) game.game.move(san); });
  return { game:game.game, redo:game.redo, mutate, restart, undo, redoMove:redo };
}
