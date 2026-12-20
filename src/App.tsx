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
} from 'lucide-react';
import type { PieceSymbol, Square, Color } from 'chess.js';
import { makeGame, play, colorName, resultText } from './chess/game';
import { materialBalance } from './chess/material';
import { useChess } from './hooks/useChess';
import {
  defaultPreferences,
  loadPreferences,
  savePreferences,
  type Preferences,
} from './services/preferences';
import { playSound } from './services/sound';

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
    const x = JSON.parse(localStorage.getItem('chessiq-game-v2') ?? 'null');
    return (
      x?.version === 2 &&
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
    [confirm, setConfirm] = useState<'restart' | 'resign' | 'reset' | null>(
      null,
    );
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
    if (history.length) setConfirm('restart');
    else {
      setScreen('game');
      playSound('start', prefs);
    }
  };
  const doMove = (from: Square, to: Square, promo?: PieceSymbol) => {
    if (reviewing || result) return;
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
  };
  const chooseSquare = (square: Square) => {
    if (result || reviewing) return;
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
    chess.restart();
    setConfirm(null);
    setSelected(null);
    setViewPly(null);
    setScreen('game');
    playSound('start', prefs);
  };
  const replayTo = (ply: number) =>
    setViewPly(Math.min(history.length, Math.max(0, ply)));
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
              onClick={() => setScreen('home')}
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
                  <small>
                    {result
                      ? result
                      : game.turn() === 'b'
                        ? 'To move'
                        : 'Local player'}
                  </small>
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
                          className={`square ${light ? 'light' : 'dark'} ${selected === square ? 'selected' : ''} ${prefs.previous && last && (last.from === square || last.to === square) ? 'last-move' : ''} ${shownGame.isCheck() && piece?.type === 'k' && piece.color === shownGame.turn() ? 'in-check' : ''}`}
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
                              draggable={!reviewing}
                              onDragStart={(e) => {
                                if (reviewing) {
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
                </div>
              </div>
              <div
                className={`players player-bottom ${game.turn() === 'w' && !result ? 'is-active' : ''}`}
              >
                <div className="avatar white-avatar">♙</div>
                <div className="player-name">
                  <b>White</b>
                  <small>
                    {result
                      ? result
                      : game.turn() === 'w'
                        ? 'To move'
                        : 'Local player'}
                  </small>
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
                  onClick={chess.undo}
                  disabled={!history.length || reviewing}
                  title="Undo"
                >
                  <RotateCcw size={17} />
                  <span>Undo</span>
                </button>
                <button
                  onClick={chess.redoMove}
                  disabled={!chess.redo.length || reviewing}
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
                <button onClick={() => setConfirm('restart')} title="Restart">
                  <RotateCcw size={17} />
                  <span>Restart</span>
                </button>
                <button
                  onClick={() => setConfirm('resign')}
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
      {confirm && (
        <div className="modal-backdrop">
          <section className="modal confirm-modal">
            <div className="eyebrow small-eye">
              {confirm === 'resign'
                ? 'RESIGN GAME'
                : confirm === 'reset'
                  ? 'RESET PREFERENCES'
                  : 'NEW GAME'}
            </div>
            <h2>
              {confirm === 'resign'
                ? 'Resign this game?'
                : confirm === 'reset'
                  ? 'Restore defaults?'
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
                  if (confirm === 'restart') finishRestart();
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
                {confirm === 'restart'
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
