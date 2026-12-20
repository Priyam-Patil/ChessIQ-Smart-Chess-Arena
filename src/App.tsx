import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  RotateCcw,
  RotateCw,
  Rotate3D,
  Settings2,
  Volume2,
  VolumeX,
  X,
  Crown,
  ChevronRight,
  Flag,
  Maximize2,
  Minimize2,
  ChevronLeft,
  SkipBack,
  SkipForward,
  RotateCw as RematchIcon,
  Lightbulb,
  Bot,
  Sparkles,
  MoreHorizontal,
  ChevronDown,
} from 'lucide-react';
import type { PieceSymbol, Square, Color } from 'chess.js';
import { useCallback, useEffect, useRef } from 'react';
import type { Difficulty, GameMode } from './chess/computer';
import { difficulties, parseUciMove } from './chess/computer';
import {
  makeGame,
  play,
  colorName,
  resultText,
  canClaimDraw,
} from './chess/game';
import { materialBalance } from './chess/material';
import { explainMove } from './chess/moveCoach';
import { useChess } from './hooks/useChess';
import {
  defaultPreferences,
  loadPreferences,
  savePreferences,
  type Preferences,
} from './services/preferences';
import { playSound } from './services/sound';
import { StockfishClient } from './services/stockfish';
import PhaseThree from './features/PhaseThree';
import type { PhasePage } from './features/PhaseThree';
import { timeControls, formatClock } from './services/clocks';
import type { TimeControl } from './services/clocks';
import { useClocks } from './hooks/useClocks';
import { recordCompleted } from './services/history';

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
function hasSavedGame() {
  try {
    const x = JSON.parse(
      localStorage.getItem('chessiq-game-v3') ??
        localStorage.getItem('chessiq-game-v2') ??
        'null',
    );
    return (
      (x?.version === 2 || x?.version === 3) &&
      Array.isArray(x.history) &&
      x.history.length > 0 &&
      !resultText(
        makeGame(x.history),
        x.resigned === 'w' || x.resigned === 'b' ? x.resigned : null,
      )
    );
  } catch {
    return false;
  }
}
function simpleHash(value: string) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++)
    hash = Math.imul(hash ^ value.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(36);
}
function loadTimeControl(): TimeControl {
  try {
    const saved = JSON.parse(
      localStorage.getItem('chessiq-time-control-v1') ?? 'null',
    ) as TimeControl | null;
    if (
      saved &&
      typeof saved.id === 'string' &&
      (saved.baseSeconds === null ||
        (Number.isFinite(saved.baseSeconds) && saved.baseSeconds > 0)) &&
      Number.isFinite(saved.incrementSeconds) &&
      saved.incrementSeconds >= 0
    )
      return saved;
  } catch {
    /* use the unlimited default */
  }
  return timeControls[0];
}
export default function App() {
  const chess = useChess(),
    game = chess.game;
  const [screen, setScreen] = useState<'home' | 'game'>('home');
  const [phasePage, setPhasePage] = useState<PhasePage | null>(null);
  const [timeControl, setTimeControl] = useState<TimeControl>(loadTimeControl);
  const [customMinutes, setCustomMinutes] = useState(5);
  const [customIncrement, setCustomIncrement] = useState(3);
  const [flagged, setFlagged] = useState<Color | null>(null);
  const [drawResult, setDrawResult] = useState<string | null>(null);
  const [prefs, setPrefs] = useState(loadPreferences);
  const [showSettings, setShowSettings] = useState(false),
    [confirm, setConfirm] = useState<
      'restart' | 'new-game' | 'resign' | 'reset' | null
    >(null);
  const [setupOpen, setSetupOpen] = useState(false);
  const [setup, setSetup] = useState<{
    difficulty: Difficulty;
    color: Color | 'random';
    theme: Preferences['theme'];
    mode: GameMode;
    timeId: string;
  }>({
    difficulty: 'medium',
    color: 'w',
    theme: prefs.theme,
    mode: 'local',
    timeId: 'unlimited',
  });
  const [pendingGame, setPendingGame] = useState<{
    mode: GameMode;
    difficulty: Difficulty;
    color: Color;
    control: TimeControl;
  } | null>(null);
  const [thinking, setThinking] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [hintBusy, setHintBusy] = useState(false);
  const [engineError, setEngineError] = useState<string | null>(null);
  const [hint, setHint] = useState<{
    from: Square;
    to: Square;
    fen: string;
    explanation: string;
  } | null>(null);
  const engineRef = useRef<StockfishClient | null>(null);
  const searchGeneration = useRef(0);
  const [promotion, setPromotion] = useState<{
    from: Square;
    to: Square;
    color: Color;
  } | null>(null);
  const [selected, setSelected] = useState<Square | null>(null),
    [focus, setFocus] = useState(false),
    [viewPly, setViewPly] = useState<number | null>(null);
  useEffect(() => {
    if (!showSettings && !setupOpen && !confirm && !promotion) return;
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const dialog = document.querySelector<HTMLElement>(
      '.modal-backdrop .modal',
    );
    const focusable = () =>
      dialog?.querySelectorAll<HTMLElement>(
        'button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex="-1"])',
      ) ?? [];
    focusable()[0]?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (confirm) setConfirm(null);
        else if (promotion) {
          setPromotion(null);
          setSelected(null);
        } else if (setupOpen) setSetupOpen(false);
        else setShowSettings(false);
        return;
      }
      if (event.key !== 'Tab' || !dialog) return;
      const items = focusable();
      if (!items.length) return;
      const first = items[0],
        last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      previousFocus?.focus();
    };
  }, [showSettings, setupOpen, confirm, promotion]);
  const onFlag = useCallback(
    (color: Color) => {
      setFlagged(color);
      playSound('flag', prefs);
    },
    [prefs],
  );
  const onLowTime = useCallback(() => playSound('lowTime', prefs), [prefs]);
  const clocks = useClocks(
    timeControl,
    screen === 'game' && !flagged && !resultText(game, chess.resigned),
    timeControl.incrementSeconds,
    onFlag,
    onLowTime,
  );
  const {
    clock,
    start: startClock,
    move: clockMove,
    stop: stopClock,
    syncTurn,
  } = clocks;
  const clockRef = useRef(clock);
  clockRef.current = clock;
  const updatePref = <K extends keyof Preferences>(
    key: K,
    value: Preferences[K],
  ) =>
    setPrefs((old) => {
      const next = { ...old, [key]: value };
      savePreferences(next);
      return next;
    });
  const history = game.history();
  const shownGame = useMemo(
    () => (viewPly === null ? game : makeGame(history.slice(0, viewPly))),
    [game, viewPly, history],
  );
  const reviewing = viewPly !== null && viewPly !== history.length;
  const result =
    drawResult ??
    (flagged
      ? game.isInsufficientMaterial()
        ? 'Draw on time — insufficient mating material'
        : `${colorName(flagged === 'w' ? 'b' : 'w')} wins on time`
      : resultText(game, chess.resigned));
  useEffect(() => {
    if (!result) return;
    stopClock();
    const san = game.history();
    const gameRecord = {
      id: `completed-${simpleHash(`${chess.mode}:${chess.playerColor}:${san.join('|')}:${result}`)}`,
      date: new Date().toISOString(),
      mode: chess.mode,
      playerColor: chess.playerColor,
      difficulty: chess.mode === 'computer' ? chess.difficulty : null,
      control: timeControl,
      result,
      plies: san.length,
      san,
      pgn: game.pgn(),
    };
    recordCompleted(gameRecord);
    if (prefs.sound && !flagged && !game.isCheckmate())
      playSound('finish', prefs);
  }, [
    result,
    game,
    chess.mode,
    chess.playerColor,
    chess.difficulty,
    timeControl,
    prefs,
    flagged,
    stopClock,
  ]);
  const computerTurn =
    chess.mode === 'computer' && game.turn() !== chess.playerColor && !result;
  const getEngine = () => {
    if (!engineRef.current || engineRef.current.isTerminated)
      engineRef.current = new StockfishClient();
    return engineRef.current;
  };
  const stopEngine = () => {
    searchGeneration.current += 1;
    void engineRef.current?.cancel();
    setThinking(false);
    setHintBusy(false);
  };
  const legal =
    selected && !reviewing
      ? game.moves({ square: selected, verbose: true })
      : [];
  const orientation = prefs.flipped
    ? ['h', 'g', 'f', 'e', 'd', 'c', 'b', 'a']
    : ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const ranks = prefs.flipped
    ? [1, 2, 3, 4, 5, 6, 7, 8]
    : [8, 7, 6, 5, 4, 3, 2, 1];
  const balance = materialBalance(game);
  const computerColor: Color = chess.playerColor === 'w' ? 'b' : 'w';
  const playerDescription = (color: Color) => {
    if (chess.mode === 'computer' && color === computerColor)
      return thinking ? 'Stockfish is thinking' : 'Stockfish';
    return !result && game.turn() === color ? 'To move' : 'Local player';
  };
  const visibleHint = hint?.fen === game.fen() && !reviewing ? hint : null;
  const pointFor = (square: Square) => {
    const fileIndex = orientation.indexOf(square[0]);
    const rankIndex = ranks.indexOf(Number(square[1]));
    return `${(fileIndex + 0.5) * 100},${(rankIndex + 0.5) * 100}`;
  };
  const captured = (color: Color) => {
    const initial = { p: 8, n: 2, b: 2, r: 2, q: 1 };
    const current = { p: 0, n: 0, b: 0, r: 0, q: 0 };
    game
      .board()
      .flat()
      .forEach((piece) => {
        if (piece?.color === color && piece.type !== 'k') current[piece.type]++;
      });
    return Object.entries(initial).flatMap(([type, count]) =>
      Array.from(
        { length: Math.max(0, count - current[type as keyof typeof current]) },
        () => glyph[`${color}${type}`],
      ),
    );
  };
  const startNew = () => {
    setSetup({
      difficulty: chess.difficulty,
      color: 'w',
      theme: prefs.theme,
      mode: 'local',
      timeId: timeControl.id,
    });
    setSetupOpen(true);
  };
  const beginGame = (
    mode: GameMode,
    difficulty: Difficulty,
    playerColor: Color,
  ) => {
    stopEngine();
    setHint(null);
    setEngineError(null);
    updatePref('theme', setup.theme);
    if (hasSavedGame()) {
      setPendingGame({
        mode,
        difficulty,
        color: playerColor,
        control: timeControl,
      });
      setConfirm('new-game');
      return;
    }
    chess.startGame(mode, difficulty, playerColor);
    const selectedControl =
      setup.timeId === 'custom'
        ? {
            id: 'custom',
            label: `Custom · ${customMinutes}+${customIncrement}`,
            baseSeconds: customMinutes * 60,
            incrementSeconds: customIncrement,
          }
        : (timeControls.find((control) => control.id === setup.timeId) ??
          timeControls[0]);
    setTimeControl(selectedControl);
    try {
      localStorage.setItem(
        'chessiq-time-control-v1',
        JSON.stringify(selectedControl),
      );
    } catch {
      /* clock remains playable in memory */
    }
    setFlagged(null);
    setDrawResult(null);
    startClock('w', selectedControl);
    setSetupOpen(false);
    setScreen('game');
    setViewPly(null);
    playSound('start', prefs);
  };
  const doMove = useCallback(
    (
      from: Square,
      to: Square,
      promo?: PieceSymbol,
      source: 'human' | 'engine' = 'human',
    ) => {
      if (reviewing || result || (source === 'human' && computerTurn)) return;
      const mover = game.get(from)?.color;
      const runningClock = clockRef.current;
      const remaining =
        mover === 'w' ? runningClock.whiteMs : runningClock.blackMs;
      if (
        mover &&
        runningClock.active === mover &&
        runningClock.lastAt !== null &&
        remaining !== null &&
        remaining <= Date.now() - runningClock.lastAt
      ) {
        onFlag(mover);
        return;
      }
      searchGeneration.current += 1;
      if (source === 'human' && hintBusy) {
        void engineRef.current?.cancel();
        setHintBusy(false);
      }
      setHint(null);
      const piece = game.get(from);
      if (piece?.type === 'p' && (to[1] === '8' || to[1] === '1') && !promo) {
        setPromotion({ from, to, color: piece.color });
        return;
      }
      const move = play(game, from, to, promo);
      if (move) {
        if (piece) clockMove(piece.color);
        chess.redo.length = 0;
        setSelected(null);
        setViewPly(null);
        playSound(
          game.isCheckmate()
            ? 'mate'
            : game.isGameOver()
              ? 'finish'
              : move.isPromotion()
                ? 'promote'
                : game.isCheck()
                  ? 'check'
                  : move.isKingsideCastle() || move.isQueensideCastle()
                    ? 'castle'
                    : move.isCapture() || move.isEnPassant()
                      ? 'capture'
                      : 'move',
          prefs,
        );
      } else setSelected(null);
    },
    [
      reviewing,
      result,
      computerTurn,
      hintBusy,
      prefs,
      game,
      chess.redo,
      clockMove,
      onFlag,
    ],
  );
  const chooseSquare = (square: Square) => {
    if (result || reviewing || computerTurn || thinking) return;
    const piece = game.get(square);
    if (selected) {
      if (legal.some((m) => m.to === square)) {
        doMove(selected, square);
        return;
      }
      if (piece?.color === game.turn()) {
        setSelected(square);
        return;
      }
      setSelected(null);
      return;
    }
    if (piece?.color === game.turn()) setSelected(square);
  };
  const finishRestart = () => {
    stopEngine();
    chess.restart();
    setDrawResult(null);
    setFlagged(null);
    startClock('w', timeControl);
    if (pendingGame) {
      chess.startGame(
        pendingGame.mode,
        pendingGame.difficulty,
        pendingGame.color,
      );
      setTimeControl(pendingGame.control);
      startClock('w', pendingGame.control);
      setPendingGame(null);
    }
    setConfirm(null);
    setSetupOpen(false);
    setSelected(null);
    setHint(null);
    setEngineError(null);
    setViewPly(null);
    setScreen('game');
    playSound('start', prefs);
  };
  const replayTo = (ply: number) =>
    setViewPly(Math.min(history.length, Math.max(0, ply)));
  const askToResign = () => {
    stopEngine();
    setConfirm('resign');
  };
  const startComputerSetup = () => {
    setSetup({
      difficulty: chess.difficulty,
      color: chess.playerColor,
      theme: prefs.theme,
      mode: 'computer',
      timeId: timeControl.id,
    });
    setSetupOpen(true);
  };
  const requestHint = async () => {
    if (result || reviewing || computerTurn || thinking || hintBusy) return;
    const fen = game.fen();
    const generation = ++searchGeneration.current;
    const moves = game
      .history({ verbose: true })
      .map((move) => `${move.from}${move.to}${move.promotion ?? ''}`);
    setHint(null);
    setEngineError(null);
    setHintBusy(true);
    try {
      const response = await getEngine().search(
        fen,
        chess.mode === 'computer' ? chess.difficulty : 'medium',
        moves,
      );
      if (
        !response ||
        generation !== searchGeneration.current ||
        game.fen() !== fen
      )
        return;
      const candidate = parseUciMove(response.bestMove);
      if (!candidate) return;
      const move = game
        .moves({ verbose: true })
        .find(
          (legalMove) =>
            legalMove.from === candidate.from &&
            legalMove.to === candidate.to &&
            (legalMove.promotion ?? undefined) === candidate.promotion,
        );
      if (move)
        setHint({
          from: move.from,
          to: move.to,
          fen,
          explanation: explainMove(game, move),
        });
    } catch (error) {
      if (generation === searchGeneration.current)
        setEngineError(
          error instanceof Error ? error.message : 'Stockfish could not start.',
        );
    } finally {
      if (generation === searchGeneration.current) setHintBusy(false);
    }
  };

  useEffect(() => () => engineRef.current?.terminate(), []);
  const liveFen = game.fen();
  useEffect(() => {
    if (screen !== 'game' || !computerTurn || reviewing) {
      setThinking(false);
      return;
    }
    const generation = ++searchGeneration.current;
    let stale = false;
    const client = getEngine();
    const moves = game
      .history({ verbose: true })
      .map((move) => `${move.from}${move.to}${move.promotion ?? ''}`);
    setThinking(true);
    setEngineError(null);
    void client
      .search(
        liveFen,
        chess.difficulty,
        moves,
        clockRef.current[game.turn() === 'w' ? 'whiteMs' : 'blackMs'] ??
          undefined,
      )
      .then((response) => {
        if (
          stale ||
          !response ||
          generation !== searchGeneration.current ||
          game.fen() !== liveFen
        )
          return;
        const candidate = parseUciMove(response.bestMove);
        if (!candidate) return;
        const legalMove = game
          .moves({ verbose: true })
          .find(
            (move) =>
              move.from === candidate.from &&
              move.to === candidate.to &&
              (move.promotion ?? undefined) === candidate.promotion,
          );
        if (legalMove)
          doMove(legalMove.from, legalMove.to, legalMove.promotion, 'engine');
        else setEngineError('Stockfish returned an invalid move.');
      })
      .catch((error: unknown) => {
        if (!stale && generation === searchGeneration.current)
          setEngineError(
            error instanceof Error
              ? error.message
              : 'Stockfish could not start.',
          );
      })
      .finally(() => {
        if (!stale && generation === searchGeneration.current)
          setThinking(false);
      });
    return () => {
      stale = true;
      searchGeneration.current += 1;
      void client.cancel();
    };
  }, [
    screen,
    computerTurn,
    reviewing,
    liveFen,
    chess.difficulty,
    doMove,
    game,
  ]);

  const undo = () => {
    searchGeneration.current += 1;
    void engineRef.current?.cancel();
    setHint(null);
    setHintBusy(false);
    setDrawResult(null);
    const count =
      chess.mode === 'computer' && game.turn() === chess.playerColor
        ? Math.min(2, history.length)
        : 1;
    chess.undo(count);
    syncTurn(game.turn());
  };
  const redo = () => {
    if (chess.mode === 'computer') {
      const count = Math.min(2, chess.redo.length);
      chess.redoMove(count);
    } else chess.redoMove();
    syncTurn(game.turn());
  };
  return (
    <div
      className={`app-shell theme-${prefs.theme} ${!prefs.animate ? 'no-animation' : ''}`}
    >
      {screen === 'home' ? (
        <main className="home premium-home">
          {!phasePage && (
            <header className="brand">
              <div className="brand-mark">♞</div>
              <span>
                Chess<span className="brand-iq">IQ</span>
              </span>
            </header>
          )}
          {phasePage ? (
            <PhaseThree page={phasePage} onBack={() => setPhasePage(null)} />
          ) : (
            <>
              <section className="hero">
                <div className="eyebrow">
                  <span /> THINK. MOVE. CONQUER.
                </div>
                <h1>
                  Make your
                  <br />
                  <em>next move</em>
                  <br />
                  count.
                </h1>
                <p className="intro">
                  Your board is ready. Take a breath, find your line, and play.
                </p>
                <button className="primary large" onClick={startNew}>
                  Play local multiplayer <ChevronRight size={19} />
                </button>
                <button className="computer-entry" onClick={startComputerSetup}>
                  <Bot size={18} /> Play vs computer <ChevronRight size={17} />
                </button>
                {hasSavedGame() && (
                  <button
                    className="continue-button"
                    onClick={() => {
                      setScreen('game');
                      setViewPly(null);
                    }}
                  >
                    Continue saved game <span>↗</span>
                  </button>
                )}
                <button
                  className="home-settings"
                  onClick={() => setShowSettings(true)}
                >
                  <Settings2 size={17} /> Settings
                </button>
                <nav className="home-feature-nav" aria-label="Chess activities">
                  <button onClick={() => setPhasePage('puzzles')}>
                    Chess puzzles
                  </button>
                  <button onClick={() => setPhasePage('daily')}>
                    Daily challenge
                  </button>
                  <button onClick={() => setPhasePage('history')}>
                    Game history
                  </button>
                  <button onClick={() => setPhasePage('stats')}>
                    Statistics
                  </button>
                </nav>
              </section>
              <aside className="home-art premium-art">
                <div className="art-top">
                  CHESSIQ <span>·</span> EST. YOUR NEXT MOVE
                </div>
                <div className="art-grid" />
                <div className="art-piece">♞</div>
                <div className="gold-orbit" />
                <div className="art-quote">
                  “The beauty of a move lies
                  <br />
                  not in its appearance,
                  <br />
                  but in the thought behind it.”
                </div>
                <div className="art-bottom">
                  <span>01 — OPENING</span>
                  <span>♟ ♜ ♝ ♛</span>
                </div>
              </aside>
              <footer className="footer">ChessIQ — Smart Chess Arena</footer>
            </>
          )}
        </main>
      ) : (
        <main className={`game-layout ${focus ? 'focus-layout' : ''}`}>
          <header className="game-header">
            <button
              className="back-button"
              onClick={() => {
                stopEngine();
                setHint(null);
                setScreen('home');
              }}
              aria-label="Home"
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
            {reviewing && (
              <span className="review-chip">REPLAY · HISTORICAL POSITION</span>
            )}
            {chess.mode === 'computer' && (
              <span className="mode-chip">
                <Bot size={14} /> {difficulties[chess.difficulty].label}
              </span>
            )}
            <button
              className="icon-button"
              onClick={() => updatePref('sound', !prefs.sound)}
              aria-label={prefs.sound ? 'Mute sounds' : 'Enable sounds'}
              title={prefs.sound ? 'Mute sounds' : 'Enable sounds'}
            >
              {prefs.sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>
            <button
              className="icon-button"
              onClick={() => setShowSettings(true)}
              aria-label="Settings"
              title="Settings"
            >
              <Settings2 size={19} />
            </button>
          </header>
          <div className="game-content">
            <section className="board-column">
              <div
                className={`players player-top ${game.turn() === 'b' && !result ? 'is-active' : ''}`}
              >
                <div className="avatar black-avatar">♟</div>
                <div className="player-name">
                  <b>Black</b>
                  <small>{playerDescription('b')}</small>
                </div>
                <span
                  className={`clock ${clock.active === 'b' ? 'clock-active' : ''}`}
                >
                  {formatClock(clock.blackMs)}
                </span>
                <div className="captured">
                  {captured('w').map((p, i) => (
                    <span key={i}>{p}</span>
                  ))}
                </div>
                {balance.advantage < 0 && (
                  <span className="material">
                    +{Math.abs(balance.advantage)}
                  </span>
                )}
                <span
                  className={`turn-dot ${game.turn() === 'b' && !result ? 'active' : ''}`}
                />
              </div>
              <div className="board-wrap">
                <div className="chessboard">
                  {ranks.flatMap((rank) =>
                    orientation.map((file, fi) => {
                      const square = `${file}${rank}` as Square;
                      const piece = shownGame.get(square);
                      const verbose = shownGame.history({ verbose: true });
                      const last = verbose[verbose.length - 1];
                      const hint = legal.find((m) => m.to === square);
                      const light =
                        (orientation.indexOf(file) + rank) % 2 === 0;
                      return (
                        <button
                          key={square}
                          className={`square ${light ? 'light' : 'dark'} ${selected === square ? 'selected' : ''} ${prefs.previous && last && (last.from === square || last.to === square) ? 'last-move' : ''} ${shownGame.isCheck() && piece?.type === 'k' && piece.color === shownGame.turn() ? 'in-check' : ''} ${visibleHint?.from === square ? 'hint-source' : ''} ${visibleHint?.to === square ? 'hint-destination' : ''}`}
                          aria-label={`${square}${piece ? ` ${piece.color === 'w' ? 'white' : 'black'} ${piece.type}` : ''}`}
                          onClick={() => chooseSquare(square)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => {
                            e.preventDefault();
                            const from = e.dataTransfer.getData(
                              'text/plain',
                            ) as Square;
                            if (from) doMove(from, square);
                          }}
                        >
                          {fi === 0 && (
                            <span className="coord rank-coord">{rank}</span>
                          )}
                          {fi === 7 && (
                            <span className="coord file-coord">{file}</span>
                          )}
                          {piece && (
                            <span
                              draggable={
                                !reviewing &&
                                !(
                                  chess.mode === 'computer' &&
                                  piece.color === computerColor
                                )
                              }
                              onDragStart={(e) => {
                                if (
                                  reviewing ||
                                  (chess.mode === 'computer' &&
                                    piece.color === computerColor)
                                ) {
                                  e.preventDefault();
                                  return;
                                }
                                e.dataTransfer.setData('text/plain', square);
                                setSelected(square);
                              }}
                              className={`piece ${piece.color === 'w' ? 'white-piece' : 'black-piece'}`}
                            >
                              {glyph[`${piece.color}${piece.type}`]}
                            </span>
                          )}
                          {prefs.hints && hint && (
                            <span
                              className={`move-hint ${hint.captured ? 'capture-hint' : ''}`}
                            />
                          )}
                        </button>
                      );
                    }),
                  )}
                  {visibleHint && (
                    <svg
                      className="hint-arrow"
                      viewBox="0 0 800 800"
                      aria-hidden="true"
                    >
                      <defs>
                        <marker
                          id="hint-arrow-head"
                          markerWidth="8"
                          markerHeight="8"
                          refX="6"
                          refY="3"
                          orient="auto"
                        >
                          <path d="M0,0 L0,6 L7,3 z" fill="currentColor" />
                        </marker>
                      </defs>
                      <line
                        x1={pointFor(visibleHint.from).split(',')[0]}
                        y1={pointFor(visibleHint.from).split(',')[1]}
                        x2={pointFor(visibleHint.to).split(',')[0]}
                        y2={pointFor(visibleHint.to).split(',')[1]}
                        markerEnd="url(#hint-arrow-head)"
                      />
                    </svg>
                  )}
                </div>
              </div>
              <div
                className={`players player-bottom ${game.turn() === 'w' && !result ? 'is-active' : ''}`}
              >
                <div className="avatar white-avatar">♙</div>
                <div className="player-name">
                  <b>White</b>
                  <small>{playerDescription('w')}</small>
                </div>
                <span
                  className={`clock ${clock.active === 'w' ? 'clock-active' : ''}`}
                >
                  {formatClock(clock.whiteMs)}
                </span>
                <div className="captured">
                  {captured('b').map((p, i) => (
                    <span key={i}>{p}</span>
                  ))}
                </div>
                {balance.advantage > 0 && (
                  <span className="material">+{balance.advantage}</span>
                )}
                <span
                  className={`turn-dot ${game.turn() === 'w' && !result ? 'active' : ''}`}
                />
              </div>
              <div className="controls">
                <button
                  onClick={undo}
                  disabled={!history.length || reviewing || thinking}
                  title="Undo"
                >
                  <RotateCcw size={17} />
                  <span>Undo</span>
                </button>
                <button
                  onClick={redo}
                  disabled={!chess.redo.length || reviewing || thinking}
                  title="Redo"
                >
                  <RotateCw size={17} />
                  <span>Redo</span>
                </button>
                <button
                  onClick={() => updatePref('flipped', !prefs.flipped)}
                  title="Flip board"
                >
                  <Rotate3D size={17} />
                  <span>Flip</span>
                </button>
                <button
                  className="game-hint-control"
                  onClick={() => void requestHint()}
                  disabled={
                    thinking ||
                    hintBusy ||
                    reviewing ||
                    Boolean(result) ||
                    (chess.mode === 'computer' &&
                      game.turn() !== chess.playerColor)
                  }
                  title="Show a chess hint"
                >
                  <Lightbulb size={17} />
                  <span>{hintBusy ? 'Hint…' : 'Hint'}</span>
                </button>
                <button
                  className="more-toggle"
                  aria-expanded={moreOpen}
                  aria-label="More game actions"
                  onClick={() => setMoreOpen((open) => !open)}
                >
                  <MoreHorizontal size={18} />
                  <span>More</span>
                </button>
                {moreOpen && (
                  <div className="game-more-menu">
                    <button
                      onClick={() => {
                        setFocus((v) => !v);
                        setMoreOpen(false);
                      }}
                    >
                      {focus ? (
                        <Minimize2 size={17} />
                      ) : (
                        <Maximize2 size={17} />
                      )}
                      <span>{focus ? 'Exit focus mode' : 'Focus mode'}</span>
                    </button>
                    <button
                      onClick={() => {
                        stopEngine();
                        setConfirm('restart');
                        setMoreOpen(false);
                      }}
                    >
                      <RotateCcw size={17} />
                      <span>Restart game</span>
                    </button>
                    <button
                      onClick={() => {
                        askToResign();
                        setMoreOpen(false);
                      }}
                      disabled={Boolean(result)}
                    >
                      <Flag size={16} />
                      <span>Resign</span>
                    </button>
                    {canClaimDraw(game) && !result && (
                      <button
                        onClick={() => {
                          setDrawResult('Draw claimed under the chess rules');
                          setMoreOpen(false);
                        }}
                        title="Claim a draw under the chess rules"
                      >
                        <span>Claim draw</span>
                      </button>
                    )}
                    {chess.mode === 'local' && !result && (
                      <button
                        onClick={() => {
                          setDrawResult('Draw by agreement');
                          setMoreOpen(false);
                        }}
                        title="Agree to a draw"
                      >
                        <span>Agree draw</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </section>
            {!focus && (
              <aside
                className={`history-card ${mobileHistoryOpen ? 'mobile-history-open' : 'mobile-history-closed'}`}
              >
                <button
                  className="mobile-history-toggle"
                  aria-expanded={mobileHistoryOpen}
                  onClick={() => setMobileHistoryOpen((open) => !open)}
                >
                  <span>
                    <ChevronDown size={17} />{' '}
                    {reviewing ? 'Move replay' : 'Move history'}
                  </span>
                  <b>{history.length} half moves</b>
                </button>
                <div className="history-body">
                  <div className="history-head">
                    <div>
                      <div className="eyebrow small-eye">GAME RECORD</div>
                      <h2>{reviewing ? 'Move replay' : 'Move history'}</h2>
                    </div>
                    <div className="move-count">
                      {history.length}
                      <span>HALF MOVES</span>
                    </div>
                  </div>
                  <div className="status-banner">
                    {reviewing ? (
                      <>
                        <RotateCw size={16} />
                        <span>
                          Reviewing position after {viewPly} half-moves
                        </span>
                      </>
                    ) : result ? (
                      <>
                        <Crown size={17} />
                        <span>{result}</span>
                      </>
                    ) : engineError ? (
                      <>
                        <span className="error-dot" />
                        <span>{engineError}</span>
                      </>
                    ) : thinking ? (
                      <>
                        <span className="status-dot thinking-dot" />
                        <span>Stockfish is thinking…</span>
                      </>
                    ) : (
                      <>
                        <span className="status-dot" />
                        <span>
                          {game.isCheck() ? 'Check — ' : ''}
                          {colorName(game.turn())} to move
                        </span>
                      </>
                    )}
                  </div>
                  {prefs.moveCoach && history.length > 0 && !reviewing && (
                    <div className="coach-note">
                      <Sparkles size={15} />
                      <span>
                        {(() => {
                          const moves = game.history({ verbose: true });
                          return explainMove(game, moves[moves.length - 1]);
                        })()}
                      </span>
                    </div>
                  )}
                  <div className="replay-tools">
                    <button onClick={() => replayTo(0)} title="Start">
                      <SkipBack size={15} />
                    </button>
                    <button
                      onClick={() => replayTo((viewPly ?? history.length) - 1)}
                      title="Previous move"
                    >
                      <ChevronLeft size={17} />
                    </button>
                    <input
                      aria-label="Replay move"
                      type="range"
                      min="0"
                      max={history.length}
                      value={viewPly ?? history.length}
                      onChange={(e) => replayTo(Number(e.target.value))}
                    />
                    <button
                      onClick={() => replayTo((viewPly ?? history.length) + 1)}
                      title="Next move"
                    >
                      <ChevronRight size={17} />
                    </button>
                    <button
                      onClick={() => replayTo(history.length)}
                      title="Live position"
                    >
                      <SkipForward size={15} />
                    </button>
                  </div>
                  <div className="move-list">
                    {Array.from(
                      { length: Math.ceil(history.length / 2) },
                      (_, i) => (
                        <div
                          className={`move-row ${viewPly !== null && viewPly >= i * 2 + 1 && viewPly <= i * 2 + 2 ? 'replay-active' : ''}`}
                          key={i}
                        >
                          <span className="move-num">
                            {String(i + 1).padStart(2, '0')}
                          </span>
                          <button onClick={() => replayTo(i * 2 + 1)}>
                            {history[i * 2]}
                          </button>
                          <button
                            onClick={() =>
                              history[i * 2 + 1] && replayTo(i * 2 + 2)
                            }
                          >
                            {history[i * 2 + 1] ?? '—'}
                          </button>
                        </div>
                      ),
                    )}
                  </div>
                  <div className="history-note">
                    {reviewing
                      ? 'Historical positions are read-only.'
                      : `Material · White ${balance.white} — Black ${balance.black}`}
                  </div>
                  {result && (
                    <button
                      className="rematch-button"
                      onClick={() => {
                        chess.restart();
                        setViewPly(null);
                        setSelected(null);
                        playSound('start', prefs);
                      }}
                    >
                      <RematchIcon size={16} /> Play rematch
                    </button>
                  )}
                </div>
              </aside>
            )}
          </div>
          <footer className="game-footer">ChessIQ — Smart Chess Arena</footer>
        </main>
      )}
      {showSettings && (
        <div className="modal-backdrop" onClick={() => setShowSettings(false)}>
          <section
            className="modal settings-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <div className="eyebrow small-eye">PREFERENCES</div>
                <h2 id="settings-title">Settings</h2>
              </div>
              <button
                className="icon-button"
                onClick={() => setShowSettings(false)}
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </div>
            <label className="setting-row">
              <span>
                {prefs.sound ? <Volume2 size={18} /> : <VolumeX size={18} />}{' '}
                Sound effects
              </span>
              <input
                type="checkbox"
                checked={prefs.sound}
                onChange={(e) => updatePref('sound', e.target.checked)}
              />
              <i className="switch" />
            </label>
            <label className="volume-row">
              Volume{' '}
              <input
                type="range"
                min="0"
                max="1"
                step=".01"
                value={prefs.volume}
                onChange={(e) => updatePref('volume', Number(e.target.value))}
              />
            </label>
            {(
              [
                ['hints', 'Legal move highlights'],
                ['previous', 'Previous move highlights'],
                ['flipped', 'Default board orientation'],
                ['animate', 'Piece animations'],
                ['moveCoach', 'Move Coach'],
              ] as const
            ).map(([key, label]) => (
              <label className="setting-row" key={key}>
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={prefs[key]}
                  onChange={(e) => updatePref(key, e.target.checked)}
                />
                <i className="switch" />
              </label>
            ))}
            <div className="theme-picker">
              <b>Board theme</b>
              <div>
                {(
                  [
                    ['sage', 'Royal Sage'],
                    ['walnut', 'Classic Walnut'],
                    ['ocean', 'Ocean Mist'],
                  ] as const
                ).map(([id, name]) => (
                  <button
                    key={id}
                    className={`theme-choice theme-swatch-${id} ${prefs.theme === id ? 'chosen' : ''}`}
                    onClick={() => updatePref('theme', id)}
                  >
                    <span className="swatch" />
                    {name}
                  </button>
                ))}
              </div>
            </div>
            <button
              className="reset-settings"
              onClick={() => setConfirm('reset')}
            >
              Reset all settings
            </button>
            <p className="settings-foot">
              Saved on this device. Audio starts after your first interaction.
            </p>
          </section>
        </div>
      )}
      {setupOpen && (
        <div className="modal-backdrop" onClick={() => setSetupOpen(false)}>
          <section
            className="modal setup-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="setup-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <div className="eyebrow small-eye">NEW MATCH</div>
                <h2 id="setup-title">Set up your game</h2>
              </div>
              <button
                className="icon-button"
                onClick={() => setSetupOpen(false)}
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </div>
            {setup.mode === 'computer' && (
              <label className="setup-label">
                Difficulty
                <select
                  value={setup.difficulty}
                  onChange={(event) =>
                    setSetup({
                      ...setup,
                      difficulty: event.target.value as Difficulty,
                    })
                  }
                >
                  {Object.entries(difficulties).map(([key, value]) => (
                    <option key={key} value={key}>
                      {value.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {setup.mode === 'computer' && (
              <label className="setup-label">
                Play as
                <select
                  value={setup.color}
                  onChange={(event) =>
                    setSetup({
                      ...setup,
                      color: event.target.value as Color | 'random',
                    })
                  }
                >
                  <option value="w">White</option>
                  <option value="b">Black</option>
                  <option value="random">Random</option>
                </select>
              </label>
            )}
            <label className="setup-label">
              Time control
              <select
                value={setup.timeId}
                onChange={(event) =>
                  setSetup({ ...setup, timeId: event.target.value })
                }
              >
                {timeControls.map((control) => (
                  <option key={control.id} value={control.id}>
                    {control.label}
                  </option>
                ))}
              </select>
            </label>
            {setup.timeId === 'custom' && (
              <div className="custom-clock-fields">
                <label className="setup-label">
                  Minutes
                  <input
                    type="number"
                    min="1"
                    max="180"
                    value={customMinutes}
                    onChange={(event) =>
                      setCustomMinutes(Math.max(1, Number(event.target.value)))
                    }
                  />
                </label>
                <label className="setup-label">
                  Increment seconds
                  <input
                    type="number"
                    min="0"
                    max="60"
                    value={customIncrement}
                    onChange={(event) =>
                      setCustomIncrement(
                        Math.max(0, Number(event.target.value)),
                      )
                    }
                  />
                </label>
              </div>
            )}
            <div className="modal-actions">
              <button className="secondary" onClick={() => setSetupOpen(false)}>
                Cancel
              </button>
              <button
                className="primary"
                onClick={() => {
                  const color =
                    setup.mode === 'computer'
                      ? setup.color === 'random'
                        ? Math.random() < 0.5
                          ? 'w'
                          : 'b'
                        : setup.color
                      : 'w';
                  beginGame(setup.mode, setup.difficulty, color);
                }}
              >
                {setup.mode === 'computer' && <Bot size={17} />} Start match
              </button>
            </div>
          </section>
        </div>
      )}
      {confirm && (
        <div className="modal-backdrop">
          <section
            className="modal confirm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
          >
            <div className="eyebrow small-eye">
              {confirm === 'resign'
                ? 'RESIGN GAME'
                : confirm === 'reset'
                  ? 'RESET PREFERENCES'
                  : confirm === 'new-game'
                    ? 'START NEW GAME'
                    : 'RESTART GAME'}
            </div>
            <h2 id="confirm-title">
              {confirm === 'resign'
                ? 'Resign this game?'
                : confirm === 'reset'
                  ? 'Restore defaults?'
                  : confirm === 'new-game'
                    ? 'Start a new game?'
                    : 'Start over?'}
            </h2>
            <p>
              {confirm === 'resign'
                ? 'Your opponent will win this game.'
                : confirm === 'reset'
                  ? 'Sound, board, and display preferences will return to their defaults.'
                  : 'This will clear the current game and its move history.'}
            </p>
            <div className="modal-actions">
              <button className="secondary" onClick={() => setConfirm(null)}>
                Cancel
              </button>
              <button
                className="primary"
                onClick={() => {
                  if (confirm === 'restart' || confirm === 'new-game')
                    finishRestart();
                  else if (confirm === 'resign') {
                    chess.resign();
                    setConfirm(null);
                    playSound('finish', prefs);
                  } else {
                    setPrefs(defaultPreferences);
                    savePreferences(defaultPreferences);
                    setConfirm(null);
                  }
                }}
              >
                {confirm === 'restart' || confirm === 'new-game'
                  ? 'Restart game'
                  : confirm === 'resign'
                    ? 'Resign'
                    : 'Reset settings'}
              </button>
            </div>
          </section>
        </div>
      )}
      {promotion && (
        <div className="modal-backdrop">
          <section
            className="modal promotion-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="promotion-title"
          >
            <div className="eyebrow small-eye">PAWN PROMOTION</div>
            <h2 id="promotion-title">Choose a piece</h2>
            <div className="promotion-options">
              {(['q', 'r', 'b', 'n'] as PieceSymbol[]).map((piece) => (
                <button
                  key={piece}
                  onClick={() => {
                    doMove(promotion.from, promotion.to, piece);
                    setPromotion(null);
                  }}
                >
                  {glyph[`${promotion.color}${piece}`]}
                </button>
              ))}
            </div>
          </section>
        </div>
      )}
      {screen === 'game' && result && (
        <div className="modal-backdrop">
          <section
            className="modal result-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="result-title"
          >
            <div className="result-crown">
              <Crown size={25} />
            </div>
            <div className="eyebrow small-eye">GAME COMPLETE</div>
            <h2 id="result-title">{result}</h2>
            <p>{history.length} half-moves played</p>
            <div className="modal-actions">
              <button className="secondary" onClick={() => setScreen('home')}>
                Main menu
              </button>
              <button
                className="primary"
                onClick={() => {
                  chess.restart();
                  startClock('w', timeControl);
                  setFlagged(null);
                  setDrawResult(null);
                  setViewPly(null);
                  setSelected(null);
                  playSound('start', prefs);
                }}
              >
                Play rematch
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
