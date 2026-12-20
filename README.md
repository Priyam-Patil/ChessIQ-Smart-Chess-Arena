# ChessIQ — Smart Chess Arena

**Think. Move. Conquer.** A responsive, offline-first chess game for local multiplayer, Stockfish play, tactical training, and reviewing personal games.

## Phase 3 features

- Chess.js-powered legal local and computer play, five Stockfish difficulty levels, player color selection, legal hints, Move Coach, promotion, replay, undo/redo, focus mode, material display, and restart/rematch.
- Timestamp-based White and Black clocks for Unlimited, 1 minute Bullet, 3/5 minute Blitz, 10/15 minute Rapid, 30 minute Classical, and configurable custom minutes plus increment. Clocks use wall-clock timestamps, so they continue to run while the browser is in the background or closed. Returning after a long absence can therefore result in a flag. Unlimited is the default. Undo/redo resumes the restored side's clock without refunding elapsed time.
- A locally bundled collection of 36 Chess.js-validated puzzles spanning mate-in-one and material-winning forks, with difficulty filters, hints, retry, reveal, progress, and deterministic local-date Daily Challenge. Revealed puzzles are excluded from independently solved counts. Progress and actual daily completion dates stay on this device.
- Post-game Stockfish analysis of recorded positions with best move, played move, centipawn or mate evaluation, and move-loss labels. Loss thresholds from the mover's perspective: up to 20 cp Best, 21–60 Good, 61–130 Inaccuracy, 131–250 Mistake, over 250 Blunder. Mate evaluations are shown separately.
- Local completed-game history, replay board and move navigation, PGN export, delete, computer-only win/loss/draw and win-rate statistics, local match count, puzzle completion stats, and a consecutive daily completion streak.
- Claimable threefold repetition and 50-move draws are surfaced as a Claim draw action. Fivefold repetition, 75 moves, stalemate, and chess.js-supported insufficient material are automatic. Local players can agree to a draw.
- Persisted sound toggle and volume. Short Web Audio cues include normal moves, captures, castling, check, mate, promotion, start/end, puzzle feedback, and clock warning/flag.
- Royal Sage, Classic Walnut, and Ocean Mist board themes, sound and animation preferences, focus mode, and local saved-game recovery.

## Puzzle source and licensing

The puzzle seed positions are curated from publicly available chess-puzzle positions and expanded only through board/color symmetries; every generated FEN and UCI solution is checked by Chess.js at startup and in tests. Lichess states that its database exports, including puzzles, are released under CC0: [Lichess open database](https://database.lichess.org/). The checked-in seeds are attributed to the Lichess puzzle collection; no online service is used by the game.

## Technology

React, TypeScript, Vite, Tailwind CSS, Chess.js, Lucide React, Web Audio API, LocalStorage, Vitest, ESLint, Prettier, and npm. Stockfish runs in a local Web Worker; Chess.js validates engine moves.

## Install and run

```sh
npm ci
npm run dev
```

## Checks and production build

```sh
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
npm run preview
```

## Structure

- `src/chess`: rules, puzzles, material, computer settings, and chess tests.
- `src/components`: reusable interface pieces.
- `src/features`: Phase 3 puzzle, daily challenge, history, statistics, and analysis screens.
- `src/hooks`: game state and clock lifecycle.
- `src/services`: Stockfish worker client, clocks, preferences, history, statistics, and sound.
- `src/styles.css`, `src/premium.css`: base and responsive visual system.
- `public/engine`: local Stockfish JavaScript/WASM and GPL notices.

## Known limitations

- Chess.js handles supported dead-position/insufficient-material cases; it is not a general dead-position solver for every theoretically drawn position.
- Draw claims support current-position and intended-next-move threefold/50-move claims. Local draw agreement is immediate since both players share the device.
- Puzzles are focused on validated one-move tactical solutions in this release; the interface does not claim mate-in-two lines.
- Game analysis uses bounded Stockfish searches and can take time on long games. A cancelled analysis stops without saving partial scores as a completed analysis.
- Daily puzzle selection and stats use the device's local calendar and LocalStorage. Clearing browser data clears that activity.
- Computer win rate uses the human player's color; local multiplayer results are kept separate because the app does not assign an account identity to either local player.

## Attribution

Chess pieces are Unicode glyphs from system fonts. Stockfish Lite single-thread 19.0.2 is bundled locally from the `stockfish` npm package under GPL-3.0; the license and upstream notice are in `public/engine`. Upstream source and build project: [Stockfish.js](https://github.com/nmrugg/stockfish.js/). React and Vite use MIT licenses, Chess.js uses BSD-2-Clause, and Lucide React uses ISC. DM Sans and Playfair Display are requested from Google Fonts with system fallbacks.
