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
} from 'lucide-react';
import type { PieceSymbol, Square, Color } from 'chess.js';
import { useCallback, useEffect, useRef } from 'react';
import type { Difficulty, GameMode } from './chess/computer';
import { difficulties, parseUciMove } from './chess/computer';
import { makeGame, play, colorName, resultText } from './chess/game';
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
export default function App() {
  const chess = useChess(),
    game = chess.game;
  const [screen, setScreen] = useState<'home' | 'game'>('home');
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
  }>({ difficulty: 'medium', color: 'w', theme: prefs.theme });
  const [pendingGame, setPendingGame] = useState<{
    mode: GameMode;
    difficulty: Difficulty;
    color: Color;
  } | null>(null);
  const [thinking, setThinking] = useState(false);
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
  const result = resultText(game, chess.resigned);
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
    beginGame('local', chess.difficulty, 'w');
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
      setPendingGame({ mode, difficulty, color: playerColor });
      setConfirm('new-game');
      return;
    }
    chess.startGame(mode, difficulty, playerColor);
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
    [reviewing, result, computerTurn, hintBusy, prefs, game, chess.redo],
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
    if (pendingGame) {
      chess.startGame(
        pendingGame.mode,
        pendingGame.difficulty,
        pendingGame.color,
      );
      setPendingGame(null);
    }
    setConfirm(null);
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
    });
    setSetupOpen(true);
  };
  const confirmComputerSetup = () => {
    const color =
      setup.color === 'random'
        ? Math.random() < 0.5
          ? 'w'
          : 'b'
        : setup.color;
    setSetupOpen(false);
    beginGame('computer', setup.difficulty, color);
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
      .search(liveFen, chess.difficulty, moves)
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
    const count =
      chess.mode === 'computer' && game.turn() === chess.playerColor
        ? Math.min(2, history.length)
        : 1;
    chess.undo(count);
  };
  const redo = () => {
    if (chess.mode === 'computer') {
      const count = Math.min(2, chess.redo.length);
      chess.redoMove(count);
    } else chess.redoMove();
  };
  return (
    <div
      className={`app-shell theme-${prefs.theme} ${!prefs.animate ? 'no-animation' : ''}`}
    >
      {screen === 'home' ? (
        <main className="home premium-home">
          <header className="brand">
            <div className="brand-mark">♞</div>
            <span>
              Chess<span className="brand-iq">IQ</span>
            </span>
          </header>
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
                  onClick={() => setFocus((v) => !v)}
                  title={focus ? 'Exit focus mode' : 'Focus mode'}
                >
                  {focus ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
                  <span>{focus ? 'Exit focus' : 'Focus'}</span>
                </button>
                <button
                  onClick={() => {
                    stopEngine();
                    setConfirm('restart');
                  }}
                  title="Restart"
                >
                  <RotateCcw size={17} />
                  <span>Restart</span>
                </button>
                <button
                  onClick={askToResign}
                  disabled={Boolean(result)}
                  title="Resign"
                >
                  <Flag size={16} />
                  <span>Resign</span>
                </button>
              </div>
            </section>
            {!focus && (
              <aside className="history-card">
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
                      <span>Reviewing position after {viewPly} half-moves</span>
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
                <button
                  className="hint-button"
                  onClick={() => void requestHint()}
                  disabled={
                    thinking ||
                    hintBusy ||
                    reviewing ||
                    Boolean(result) ||
                    (chess.mode === 'computer' &&
                      game.turn() !== chess.playerColor)
                  }
                >
                  <Lightbulb size={16} />{' '}
                  {hintBusy
                    ? 'Finding a hint…'
                    : visibleHint
                      ? 'Hint shown'
                      : 'Show a hint'}
                </button>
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
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <div className="eyebrow small-eye">PREFERENCES</div>
                <h2>Settings</h2>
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
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <div className="eyebrow small-eye">COMPUTER MATCH</div>
                <h2>Set up your game</h2>
              </div>
              <button
                className="icon-button"
                onClick={() => setSetupOpen(false)}
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </div>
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
            <div className="modal-actions">
              <button className="secondary" onClick={() => setSetupOpen(false)}>
                Cancel
              </button>
              <button className="primary" onClick={confirmComputerSetup}>
                <Bot size={17} /> Start match
              </button>
            </div>
          </section>
        </div>
      )}
      {confirm && (
        <div className="modal-backdrop">
          <section className="modal confirm-modal">
            <div className="eyebrow small-eye">
              {confirm === 'resign'
                ? 'RESIGN GAME'
                : confirm === 'reset'
                  ? 'RESET PREFERENCES'
                  : confirm === 'new-game'
                    ? 'START NEW GAME'
                    : 'RESTART GAME'}
            </div>
            <h2>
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
          <section className="modal promotion-modal">
            <div className="eyebrow small-eye">PAWN PROMOTION</div>
            <h2>Choose a piece</h2>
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
          <section className="modal result-modal">
            <div className="result-crown">
              <Crown size={25} />
            </div>
            <div className="eyebrow small-eye">GAME COMPLETE</div>
            <h2>{result}</h2>
            <p>{history.length} half-moves played</p>
            <div className="modal-actions">
              <button className="secondary" onClick={() => setScreen('home')}>
                Main menu
              </button>
              <button
                className="primary"
                onClick={() => {
                  chess.restart();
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
