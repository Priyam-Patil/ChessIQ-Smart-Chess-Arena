# ChessIQ — Smart Chess Arena

**Think. Move. Conquer.** A polished, responsive chess experience for local multiplayer or a Stockfish computer opponent.

## Implemented features

- Chess.js powered legal play, click/tap and desktop drag moves, coordinates, check indication, captures, castling, en passant, and promotion.
- Checkmate, stalemate, insufficient material, threefold repetition, and 50 move draw handling through Chess.js.
- SAN move history, read only position replay, undo/redo, board flip, material balance, resignation, restart confirmation, and rematch.
- Focus mode and three persisted board palettes: Royal Sage, Classic Walnut, and Ocean Mist.
- Local Stockfish computer matches with five difficulty levels and white, black, or random player color.
- Engine hints validated against Chess.js legal moves, factual Move Coach explanations, and full match recovery including the move history and opponent setup.
- Versioned local persistence for a full SAN game history and redo queue, plus display, board, and sound preferences.
- Synthesized short Web Audio cues with volume control. Audio is optional and can be muted.

## Technology

React, TypeScript, Vite, Tailwind CSS, Chess.js, Lucide React, Web Audio API, LocalStorage, Vitest, ESLint, and Prettier. A UCI adapter loads a local Stockfish Web Worker; computer moves are checked against Chess.js before being played.

## Install and run

```sh
npm install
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

- `src/chess`: Chess.js helpers and chess rule tests.
- `src/hooks`: game lifecycle and persistence.
- `src/services`: preferences and Web Audio cues.
- `src/services/stockfish.ts`: Stockfish UCI Worker client and cancellation queue.
- `src/App.tsx`: home, board, game controls, replay, and dialogs.
- `src/styles.css`, `src/premium.css`: base and responsive visual design.

## Draw rule behavior

Chess.js reports claimable threefold repetition and 50 move draws through its game over API. ChessIQ ends the game when the library reports these conditions; it does not expose a separate draw claim action. Insufficient material and automatic terminal positions are also handled by Chess.js.

## Attribution

Chess pieces are Unicode glyphs rendered from system fonts; no image assets are bundled. The local Stockfish 19.0.2 Lite single-thread engine files are copied from the `stockfish` npm package and remain unmodified. Stockfish.js is distributed under GPL-3.0; the complete license is included at `public/engine/Stockfish-GPL-3.0.txt`. Source: [Stockfish.js](https://github.com/nmrugg/stockfish.js/). Runtime dependencies include React and Vite (MIT), Chess.js (BSD-2-Clause), and Lucide React (ISC). The optional Google Fonts stylesheet in `src/styles.css` requests DM Sans and Playfair Display with system font fallbacks.

## Engine limitations

The Stockfish Lite single-thread build runs locally in the browser and does not use a backend or paid API. Difficulty controls adjust Stockfish skill, depth, and move time; these are practical levels rather than calibrated ratings. Chess.js remains authoritative for game legality and draw outcomes. Move Coach provides short rule-based descriptions, not engine analysis.
