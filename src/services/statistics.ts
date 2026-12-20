import { loadHistory } from './history';
export function calculateStatistics() {
  const games = loadHistory();
  const computer = games.filter((game) => game.mode === 'computer');
  const local = games.filter((game) => game.mode === 'local');
  const wins = computer.filter(
    (game) =>
      (game.result.startsWith('White wins') && game.playerColor === 'w') ||
      (game.result.startsWith('Black wins') && game.playerColor === 'b'),
  ).length;
  const losses = computer.filter(
    (game) =>
      (game.result.startsWith('White wins') && game.playerColor === 'b') ||
      (game.result.startsWith('Black wins') && game.playerColor === 'w'),
  ).length;
  const draws = computer.length - wins - losses;
  let puzzles: { attempted?: string[]; solved?: string[] } = {};
  try {
    puzzles = JSON.parse(localStorage.getItem('chessiq-puzzles-v1') ?? '{}');
  } catch {
    /* ignore corrupt progress */
  }
  return {
    computerPlayed: computer.length,
    wins,
    losses,
    draws,
    winRate: computer.length
      ? Math.round((wins / computer.length) * 100)
      : null,
    localCompleted: local.length,
    puzzlesAttempted: new Set(puzzles.attempted ?? []).size,
    puzzlesSolved: new Set(puzzles.solved ?? []).size,
    puzzleRate:
      (puzzles.attempted?.length ?? 0)
        ? Math.round(
            ((puzzles.solved?.length ?? 0) / puzzles.attempted!.length) * 100,
          )
        : null,
  };
}
