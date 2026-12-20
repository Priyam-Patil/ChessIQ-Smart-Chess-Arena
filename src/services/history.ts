import { makeGame, resultText } from '../chess/game';
import type { Difficulty, GameMode } from '../chess/computer';
import type { TimeControl } from './clocks';
const KEY = 'chessiq-history-v1';
export type GameRecord = {
  id: string;
  date: string;
  mode: GameMode;
  playerColor: 'w' | 'b';
  difficulty: Difficulty | null;
  control: TimeControl;
  result: string;
  plies: number;
  san: string[];
  pgn: string;
};
export function loadHistory(): GameRecord[] {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(value)
      ? value.filter(
          (x) => x && typeof x.id === 'string' && Array.isArray(x.san),
        )
      : [];
  } catch {
    return [];
  }
}
export function saveHistory(records: GameRecord[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(records));
  } catch {
    /* keep the current session usable */
  }
}
export function recordCompleted(record: GameRecord): GameRecord[] {
  const old = loadHistory();
  if (old.some((x) => x.id === record.id)) return old;
  const next = [record, ...old].slice(0, 500);
  saveHistory(next);
  return next;
}
export function deleteRecord(id: string) {
  const next = loadHistory().filter((x) => x.id !== id);
  saveHistory(next);
  return next;
}
export function clearHistory() {
  saveHistory([]);
  return [];
}
export function exportPgn(record: GameRecord) {
  const game = makeGame(record.san);
  const result = record.result.includes('Draw')
    ? '1/2-1/2'
    : record.result.startsWith('White')
      ? '1-0'
      : '0-1';
  game.header(
    'Event',
    `ChessIQ ${record.mode === 'computer' ? 'Computer' : 'Local'} Game`,
    'Date',
    record.date.slice(0, 10).replace(/-/g, '.'),
    'White',
    record.mode === 'computer' && record.playerColor === 'b'
      ? 'Stockfish'
      : 'White',
    'Black',
    record.mode === 'computer' && record.playerColor === 'w'
      ? 'Stockfish'
      : 'Black',
    'Result',
    result,
  );
  return `${game.pgn()}\n`;
}
export function isCompleted(san: string[], resigned: 'w' | 'b' | null) {
  return resultText(makeGame(san), resigned);
}
