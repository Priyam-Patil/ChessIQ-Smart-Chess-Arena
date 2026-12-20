# ChessIQ — Smart Chess Arena

**Think. Move. Conquer.** A polished, responsive local chess experience for two players sharing a board.

## Implemented features

- Chess.js powered legal play, click/tap and desktop drag moves, coordinates, check indication, captures, castling, en passant, and promotion.
- Checkmate, stalemate, insufficient material, threefold repetition, and 50 move draw handling through Chess.js.
- SAN move history, read only position replay, undo/redo, board flip, material balance, resignation, restart confirmation, and rematch.
- Focus mode and three persisted board palettes: Royal Sage, Classic Walnut, and Ocean Mist.
- Versioned local persistence for a full SAN game history and redo queue, plus display, board, and sound preferences.
- Synthesized short Web Audio cues with volume control. Audio is optional and can be muted.
- Play vs Computer and other unimplemented features are omitted.

## Technology

React, TypeScript, Vite, Tailwind CSS, Chess.js, Lucide React, Web Audio API, LocalStorage, Vitest, ESLint, and Prettier. Chess logic remains isolated from the UI to allow a Phase 2 Web Worker engine adapter.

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
- `src/App.tsx`: home, board, game controls, replay, and dialogs.
- `src/styles.css`, `src/premium.css`: base and responsive visual design.

## Draw rule behavior

Chess.js reports claimable threefold repetition and 50 move draws through its game over API. ChessIQ ends the game when the library reports these conditions; it does not expose a separate draw claim action. Insufficient material and automatic terminal positions are also handled by Chess.js.

## Attribution

Chess pieces are Unicode glyphs rendered from system fonts; no image assets are bundled. Runtime dependencies are open source: React and Vite (MIT), Chess.js (BSD-2-Clause), and Lucide React (ISC). The optional Google Fonts stylesheet in `src/styles.css` requests DM Sans and Playfair Display with system font fallbacks.
