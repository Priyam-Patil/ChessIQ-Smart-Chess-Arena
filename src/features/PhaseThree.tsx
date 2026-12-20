import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Download,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Chess, type Square } from 'chess.js';
import {
  puzzles,
  dailyPuzzleIndex,
  playPuzzleStep,
  type Puzzle,
} from '../chess/puzzles';
import { StockfishClient } from '../services/stockfish';
import { calculateStatistics } from '../services/statistics';
import {
  clearHistory,
  deleteRecord,
  exportPgn,
  loadHistory,
  type GameRecord,
} from '../services/history';
import { playSound } from '../services/sound';
import { loadPreferences } from '../services/preferences';
import { boardCoordinates } from '../chess/orientation';

export type PhasePage = 'puzzles' | 'daily' | 'history' | 'stats';
const glyph: Record<string, string> = {
  wk: '♔',
  wq: '♕',
  wr: '♖',
  wb: '♗',
  wn: '♘',
  wp: '♙',
  bk: '♚',
  bq: '♛',
  br: '♜',
  bb: '♝',
  bn: '♞',
  bp: '♟',
};
function getProgress() {
  try {
    return JSON.parse(
      localStorage.getItem('chessiq-puzzles-v1') ??
        '{"attempted":[],"solved":[]}',
    ) as { attempted: string[]; solved: string[]; revealed?: string[] };
  } catch {
    return { attempted: [], solved: [], revealed: [] };
  }
}
function setProgress(progress: {
  attempted: string[];
  solved: string[];
  revealed?: string[];
}) {
  try {
    localStorage.setItem('chessiq-puzzles-v1', JSON.stringify(progress));
  } catch {
    /* puzzle stays playable */
  }
}
function dateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
function dailyData() {
  try {
    return JSON.parse(
      localStorage.getItem('chessiq-daily-v1') ?? '{"completed":[]}',
    ) as { completed: string[] };
  } catch {
    return { completed: [] };
  }
}
function dailyStreak(dates: string[]) {
  const done = new Set(dates);
  const now = new Date();
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!done.has(dateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let count = 0;
  while (done.has(dateKey(cursor))) {
    count++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return count;
}

function PuzzleBoard({
  puzzle,
  onSolved,
  revealed,
  hinted,
}: {
  puzzle: Puzzle;
  onSolved: (revealed: boolean) => void;
  revealed: boolean;
  hinted: boolean;
}) {
  const [game, setGame] = useState(() => new Chess(puzzle.fen));
  const [selected, setSelected] = useState<Square | null>(null);
  const [feedback, setFeedback] = useState('Find the best move.');
  const [done, setDone] = useState(false);
  const [lineIndex, setLineIndex] = useState(0);
  const prefs = loadPreferences();
  const { files, ranks } = boardCoordinates(puzzle.side === 'b');
  const legal = selected ? game.moves({ square: selected, verbose: true }) : [];
  const playSquare = (to: Square) => {
    if (done) return;
    const piece = game.get(to);
    if (!selected) {
      if (piece?.color === game.turn()) setSelected(to);
      return;
    }
    const target = legal.find((item) => item.to === to);
    if (!target) {
      if (piece?.color === game.turn()) setSelected(to);
      else setSelected(null);
      return;
    }
    const uci = `${target.from}${target.to}${target.promotion ?? ''}`;
    const step = playPuzzleStep(game, puzzle, lineIndex, uci);
    if (!step.correct) {
      const progress = getProgress();
      progress.attempted = Array.from(
        new Set([...progress.attempted, puzzle.id]),
      );
      setProgress(progress);
      setFeedback('Not this move. Look for the forcing idea and try again.');
      setSelected(null);
      playSound('puzzleWrong', prefs);
      return;
    }
    setGame(new Chess(game.fen()));
    setLineIndex(step.nextIndex);
    setSelected(null);
    setDone(step.complete);
    setFeedback(
      step.complete
        ? game.isCheckmate()
          ? 'Checkmate. Puzzle solved.'
          : 'Correct move. Puzzle solved.'
        : step.opponentReply
          ? 'Correct. The opponent’s forced reply was played.'
          : 'Correct move. Find the next forcing move.',
    );
    const progress = getProgress();
    progress.attempted = Array.from(
      new Set([...progress.attempted, puzzle.id]),
    );
    if (step.complete && !revealed)
      progress.solved = Array.from(new Set([...progress.solved, puzzle.id]));
    setProgress(progress);
    playSound(step.complete ? 'puzzleDone' : 'puzzleCorrect', prefs);
    if (step.complete) onSolved(revealed);
  };
  const target = puzzle.line[Math.min(lineIndex, puzzle.line.length - 1)];
  const hintedFrom = target.slice(0, 2);
  const hintedTo = target.slice(2, 4);
  return (
    <div className="puzzle-board-wrap">
      <div className="puzzle-board">
        {ranks.flatMap((rank) =>
          [...files].map((file) => {
            const sq = `${file}${rank}` as Square;
            const piece = game.get(sq);
            const m = legal.find((item) => item.to === sq);
            return (
              <button
                key={sq}
                aria-label={`${sq}${piece ? ` ${piece.color === 'w' ? 'white' : 'black'} ${piece.type}` : ''}`}
                onClick={() => playSquare(sq)}
                className={`square ${(file.charCodeAt(0) - 97 + rank) % 2 ? 'dark' : 'light'} ${selected === sq ? 'selected' : ''} ${m ? 'puzzle-target' : ''} ${(revealed || hinted) && (hintedFrom === sq || hintedTo === sq) ? 'puzzle-hint' : ''}`}
              >
                {piece && (
                  <span
                    className={`piece ${piece.color === 'w' ? 'white-piece' : 'black-piece'}`}
                  >
                    {glyph[`${piece.color}${piece.type}`]}
                  </span>
                )}
              </button>
            );
          }),
        )}
      </div>
      <p
        className={`puzzle-feedback ${done ? 'success' : ''}`}
        role="status"
        aria-live="polite"
      >
        {done
          ? feedback
          : revealed
            ? `Solution: ${target} — ${puzzle.explanation}`
            : hinted
              ? 'Hint: focus on the highlighted move and its tactical target.'
              : feedback}
      </p>
    </div>
  );
}

export default function PhaseThree({
  page,
  onBack,
}: {
  page: PhasePage;
  onBack: () => void;
}) {
  const [index, setIndex] = useState(() =>
    page === 'daily' ? dailyPuzzleIndex(dateKey()) : 0,
  );
  const [level, setLevel] = useState<Puzzle['level'] | 'All'>('All');
  const [refresh, setRefresh] = useState(0);
  const [reveal, setReveal] = useState(false);
  const [hinted, setHinted] = useState(false);
  const [history, setHistory] = useState(loadHistory());
  const [selectedRecord, setSelectedRecord] = useState<GameRecord | null>(null);
  const [replayPly, setReplayPly] = useState(0);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<
    Array<{
      ply: number;
      played: string;
      best: string;
      score: number | null;
      mate: number | null;
      kind: string;
    }>
  >([]);
  const [analysisProgress, setAnalysisProgress] = useState('');
  const [analysisPly, setAnalysisPly] = useState(0);
  const cancelAnalysis = useRef(0);
  const analysisEngineRef = useRef<StockfishClient | null>(null);
  const [analysisGame, setAnalysisGame] = useState<GameRecord | null>(null);
  useEffect(
    () => () => {
      cancelAnalysis.current++;
      analysisEngineRef.current?.terminate();
      analysisEngineRef.current = null;
    },
    [],
  );
  useEffect(() => {
    if (!confirmId) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setConfirmId(null);
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [confirmId]);
  const collection = useMemo(
    () =>
      level === 'All' ? puzzles : puzzles.filter((p) => p.level === level),
    [level],
  );
  const puzzle = collection[index % Math.max(collection.length, 1)];
  const progress = getProgress();
  const today = dateKey(),
    daily = dailyData(),
    stats = calculateStatistics();
  const solveDaily = (revealed: boolean) => {
    if (page !== 'daily' || revealed) return;
    const value = dailyData();
    if (!value.completed.includes(today)) {
      value.completed.push(today);
      try {
        localStorage.setItem('chessiq-daily-v1', JSON.stringify(value));
      } catch {
        /* optional storage */
      }
      setRefresh((v) => v + 1);
    }
  };
  const remove = (id: string) => {
    setHistory(id === 'all' ? clearHistory() : deleteRecord(id));
    setConfirmId(null);
  };
  const analyze = async (record: GameRecord) => {
    const generation = ++cancelAnalysis.current;
    setAnalysis([]);
    setAnalysisPly(0);
    setAnalysisGame(record);
    setSelectedRecord(record);
    setReplayPly(0);
    setAnalysisProgress(`Preparing ${record.san.length} plies…`);
    const engine = new StockfishClient();
    analysisEngineRef.current = engine;
    const rows: typeof analysis = [];
    try {
      const game = new Chess();
      for (let ply = 0; ply < record.san.length; ply++) {
        if (generation !== cancelAnalysis.current) break;
        const before = game.fen();
        const mover = game.turn();
        const played = record.san[ply];
        const move = game.move(played);
        const result = await engine.search(before, 'beginner');
        if (generation !== cancelAnalysis.current) break;
        if (result?.bestMove) {
          const beforeGame = new Chess(before);
          const uci = result.bestMove;
          const candidate = beforeGame
            .moves({ verbose: true })
            .find((m) => `${m.from}${m.to}${m.promotion ?? ''}` === uci);
          const after = game.fen();
          const replyEval = await engine.search(after, 'beginner');
          if (generation !== cancelAnalysis.current) break;
          const bestScore = result.scoreCp;
          const playedScore =
            replyEval?.scoreCp == null ? undefined : -replyEval.scoreCp;
          let kind = 'Evaluation unavailable';
          if (result.scoreMate !== null || replyEval?.scoreMate != null)
            kind = 'Mate evaluation';
          else if (bestScore != null && playedScore !== undefined) {
            const loss = Math.max(0, bestScore - playedScore);
            kind =
              loss <= 20
                ? 'Best move'
                : loss <= 60
                  ? 'Good move'
                  : loss <= 130
                    ? 'Inaccuracy'
                    : loss <= 250
                      ? 'Mistake'
                      : 'Blunder';
          }
          rows.push({
            ply: ply + 1,
            played: move.san,
            best: candidate?.san ?? 'Unavailable',
            score:
              bestScore == null ? null : mover === 'w' ? bestScore : -bestScore,
            mate:
              result.scoreMate === null
                ? null
                : mover === 'w'
                  ? result.scoreMate
                  : -result.scoreMate,
            kind,
          });
          setAnalysis([...rows]);
        }
        setAnalysisProgress(
          `Analyzed ${ply + 1} / ${record.san.length} half-moves`,
        );
      }
      setAnalysisProgress(
        generation !== cancelAnalysis.current
          ? 'Analysis cancelled.'
          : 'Analysis complete.',
      );
    } catch {
      setAnalysisProgress(
        'Analysis could not be completed. No scores are shown for unavailable positions.',
      );
    } finally {
      engine.terminate();
      if (analysisEngineRef.current === engine)
        analysisEngineRef.current = null;
    }
  };
  return (
    <main className="phase-page">
      <header className="game-header">
        <button
          className="back-button"
          onClick={onBack}
          aria-label="Back to ChessIQ"
        >
          <ArrowLeft size={18} />
        </button>
        <div className="brand compact">
          <div className="brand-mark">♞</div>
          <span>
            Chess<span className="brand-iq">IQ</span>
          </span>
        </div>
        <span className="header-spacer" />
        <span className="eyebrow small-eye">
          {page === 'puzzles'
            ? 'TACTICAL TRAINING'
            : page === 'daily'
              ? 'DAILY CHALLENGE'
              : page === 'history'
                ? 'YOUR GAMES'
                : 'PERSONAL RECORD'}
        </span>
      </header>
      {page === 'puzzles' || page === 'daily' ? (
        <section className="phase-card puzzle-card">
          <div className="phase-title">
            <div>
              <div className="eyebrow small-eye">
                {page === 'daily'
                  ? `TODAY · ${today}`
                  : `PUZZLE ${index + 1} OF ${collection.length}`}
              </div>
              <h1>{page === 'daily' ? 'Daily Challenge' : 'Chess Puzzles'}</h1>
              <p>
                {puzzle?.level} · {puzzle?.theme} ·{' '}
                {puzzle?.side === 'w' ? 'White' : 'Black'} to move
              </p>
            </div>
            <div className="puzzle-count">
              {page === 'daily'
                ? `${dailyStreak(daily.completed)} day streak`
                : `${new Set(progress.solved).size} solved`}
            </div>
          </div>
          {page === 'puzzles' && (
            <div className="puzzle-levels">
              {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map(
                (item) => (
                  <button
                    className={level === item ? 'active' : ''}
                    key={item}
                    onClick={() => {
                      setLevel(item);
                      setIndex(0);
                      setReveal(false);
                      setHinted(false);
                      setRefresh((v) => v + 1);
                    }}
                  >
                    {item}
                  </button>
                ),
              )}
            </div>
          )}
          {puzzle && (
            <PuzzleBoard
              key={`${puzzle.id}-${refresh}`}
              puzzle={puzzle}
              hinted={hinted}
              onSolved={(wasRevealed) => {
                const saved = getProgress();
                saved.attempted = Array.from(
                  new Set([...saved.attempted, puzzle.id]),
                );
                setProgress(saved);
                solveDaily(wasRevealed);
              }}
              revealed={
                reveal || Boolean(progress.revealed?.includes(puzzle.id))
              }
            />
          )}
          <div className="puzzle-actions">
            <button
              onClick={() => {
                setRefresh((v) => v + 1);
                setReveal(false);
                setHinted(false);
              }}
            >
              Retry <RotateCcw size={15} />
            </button>
            <button
              onClick={() => {
                setHinted(true);
              }}
            >
              <Lightbulb size={15} /> Hint
            </button>
            <button
              onClick={() => {
                const saved = getProgress();
                saved.revealed = Array.from(
                  new Set([...(saved.revealed ?? []), puzzle.id]),
                );
                setProgress(saved);
                setReveal(true);
                setRefresh((v) => v + 1);
              }}
            >
              <Sparkles size={15} /> Show solution
            </button>
            {page === 'puzzles' && (
              <button
                className="primary"
                onClick={() => {
                  setIndex((index + 1) % collection.length);
                  setReveal(false);
                  setHinted(false);
                  setRefresh((v) => v + 1);
                }}
              >
                Next puzzle <ChevronRight size={16} />
              </button>
            )}
          </div>
          {reveal && (
            <p className="solution-note">
              Solution: {puzzle.line.join(' · ')} — {puzzle.explanation}{' '}
              Revealing a solution does not count as an independent solve.
            </p>
          )}
        </section>
      ) : page === 'history' ? (
        <section className="phase-card">
          <div className="phase-title">
            <div>
              <div className="eyebrow small-eye">COMPLETED MATCHES</div>
              <h1>Game History</h1>
            </div>
            <div className="history-actions-head">
              <span className="puzzle-count">{history.length} saved</span>
              {history.length > 0 && (
                <button onClick={() => setConfirmId('all')}>
                  Clear history
                </button>
              )}
            </div>
          </div>
          {!history.length ? (
            <div className="empty-state">
              Completed local and computer games will appear here.
            </div>
          ) : (
            <div className="history-table">
              {history.map((record) => (
                <article className="history-entry" key={record.id}>
                  <div>
                    <b>
                      {record.mode === 'computer'
                        ? `vs Stockfish · ${record.difficulty}`
                        : 'Local multiplayer'}
                    </b>
                    <small>
                      {new Date(record.date).toLocaleString()} · {record.plies}{' '}
                      half-moves · {record.control.label}
                    </small>
                  </div>
                  <strong>{record.result}</strong>
                  <button
                    onClick={() => {
                      setSelectedRecord(record);
                      setReplayPly(0);
                    }}
                  >
                    Review
                  </button>
                  <button onClick={() => analyze(record)}>Analyze</button>
                  <button
                    onClick={() => {
                      const blob = new Blob([exportPgn(record)], {
                        type: 'application/x-chess-pgn',
                      });
                      const href = URL.createObjectURL(blob);
                      const link = document.createElement('a');
                      link.href = href;
                      link.download = `chessiq-${record.id}.pgn`;
                      link.click();
                      URL.revokeObjectURL(href);
                    }}
                    aria-label="Export PGN"
                  >
                    <Download size={16} />
                  </button>
                  <button
                    onClick={() => setConfirmId(record.id)}
                    aria-label="Delete game"
                  >
                    <Trash2 size={16} />
                  </button>
                </article>
              ))}
            </div>
          )}
          {selectedRecord && (
            <div className="replay-panel">
              <h2>Replay · {selectedRecord.result}</h2>
              <div className="puzzle-board replay-board">
                {makeReplay(selectedRecord.san, replayPly)
                  .board()
                  .flatMap((row, r) =>
                    row.map((piece, f) => {
                      const square = `${'abcdefgh'[f]}${8 - r}`;
                      return (
                        <div
                          key={square}
                          className={`square ${(r + f) % 2 ? 'dark' : 'light'}`}
                        >
                          {piece && (
                            <span
                              className={`piece ${piece.color === 'w' ? 'white-piece' : 'black-piece'}`}
                            >
                              {glyph[`${piece.color}${piece.type}`]}
                            </span>
                          )}
                        </div>
                      );
                    }),
                  )}
              </div>
              <input
                aria-label="Replay move"
                type="range"
                min="0"
                max={selectedRecord.plies}
                value={replayPly}
                onChange={(event) => setReplayPly(Number(event.target.value))}
              />
              <p>
                {selectedRecord.san.map((san, i) => (
                  <button
                    className={replayPly === i + 1 ? 'active' : ''}
                    key={`${san}-${i}`}
                    onClick={() => setReplayPly(i + 1)}
                  >
                    {san}
                  </button>
                ))}
              </p>
              <div className="replay-controls">
                <button
                  onClick={() => setReplayPly(Math.max(0, replayPly - 1))}
                >
                  Previous
                </button>
                <button
                  onClick={() =>
                    setReplayPly(Math.min(selectedRecord.plies, replayPly + 1))
                  }
                >
                  Next
                </button>
              </div>
              <button onClick={() => setSelectedRecord(null)}>
                Close replay
              </button>
            </div>
          )}
          {analysisGame && (
            <div className="analysis-panel">
              <div className="phase-title">
                <div>
                  <div className="eyebrow small-eye">STOCKFISH ANALYSIS</div>
                  <h2>{analysisGame.result}</h2>
                </div>
                <button
                  onClick={() => {
                    cancelAnalysis.current++;
                    void analysisEngineRef.current?.cancel();
                    setAnalysisProgress('Stopping analysis…');
                  }}
                  disabled={
                    !analysisProgress.startsWith('Analyzed') &&
                    !analysisProgress.startsWith('Preparing')
                  }
                >
                  Cancel
                </button>
              </div>
              <div className="analysis-progress">{analysisProgress}</div>
              {analysis.length > 0 && (
                <div
                  className="analysis-eval"
                  aria-label="Evaluation from White's perspective"
                >
                  <span>Black</span>
                  <div>
                    <i
                      style={{
                        left: `${Math.max(4, Math.min(96, 50 + (analysis[analysis.length - 1]?.score ?? 0) / 20))}%`,
                      }}
                    />
                  </div>
                  <span>White</span>
                </div>
              )}
              {analysis.map((row) => (
                <button
                  className={`analysis-row ${analysisPly === row.ply ? 'active' : ''}`}
                  key={row.ply}
                  onClick={() => {
                    setAnalysisPly(row.ply);
                    setSelectedRecord(analysisGame);
                    setReplayPly(row.ply);
                  }}
                >
                  <span>{row.ply}</span>
                  <b>{row.played}</b>
                  <span>Best: {row.best}</span>
                  <span>
                    {row.mate !== null
                      ? `Mate ${row.mate > 0 ? 'for White' : 'for Black'} in ${Math.abs(row.mate)}`
                      : row.score === null
                        ? 'Evaluation unavailable'
                        : `${row.score > 0 ? '+' : ''}${(row.score / 100).toFixed(2)}`}
                  </span>
                  <strong>{row.kind}</strong>
                </button>
              ))}
            </div>
          )}
          {confirmId && (
            <div className="modal-backdrop">
              <section
                className="modal confirm-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="history-confirm-title"
              >
                <h2 id="history-confirm-title">
                  {confirmId === 'all'
                    ? 'Clear all game history?'
                    : 'Delete this game?'}
                </h2>
                <p>
                  This removes{' '}
                  {confirmId === 'all'
                    ? 'all saved matches'
                    : 'the saved match'}{' '}
                  from this device.
                </p>
                <div className="modal-actions">
                  <button
                    className="secondary"
                    onClick={() => setConfirmId(null)}
                  >
                    Cancel
                  </button>
                  <button className="primary" onClick={() => remove(confirmId)}>
                    Delete
                  </button>
                </div>
              </section>
            </div>
          )}
        </section>
      ) : (
        <section className="phase-card">
          <div className="eyebrow small-eye">BASED ON SAVED PLAY</div>
          <h1>Personal Statistics</h1>
          {stats.computerPlayed +
            stats.localCompleted +
            stats.puzzlesAttempted ===
          0 ? (
            <div className="empty-state">
              Your real ChessIQ activity will appear here after you play a game
              or solve a puzzle.
            </div>
          ) : (
            <div className="stats-grid">
              {[
                ['Computer games', stats.computerPlayed],
                ['Wins', stats.wins],
                ['Losses', stats.losses],
                ['Draws', stats.draws],
                [
                  'Computer win rate',
                  stats.winRate === null ? '—' : `${stats.winRate}%`,
                ],
                ['Local matches', stats.localCompleted],
                ['Puzzles attempted', stats.puzzlesAttempted],
                ['Solved independently', stats.puzzlesSolved],
                [
                  'Puzzle success',
                  stats.puzzleRate === null ? '—' : `${stats.puzzleRate}%`,
                ],
                ['Daily streak', `${dailyStreak(daily.completed)} days`],
              ].map(([label, value]) => (
                <div className="stat-tile" key={String(label)}>
                  <span>{label}</span>
                  <b>{value}</b>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
      {analysisGame &&
        analysis.length === 0 &&
        !analysisProgress.startsWith('Analysis complete') && (
          <span className="sr-only">Analysis is preparing positions</span>
        )}
      <footer className="game-footer">ChessIQ — Smart Chess Arena</footer>
    </main>
  );
}
function makeReplay(san: string[], ply: number) {
  const game = new Chess();
  san.slice(0, ply).forEach((move) => game.move(move));
  return game;
}
