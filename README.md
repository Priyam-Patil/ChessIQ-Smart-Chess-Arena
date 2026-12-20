# ChessIQ — Smart Chess Arena

Think. Move. Conquer. ChessIQ is a polished local two player chess experience built for the browser.

## Phase 1 features

- Local multiplayer with Chess.js rules, click and drag controls, legal move hints, check and game end states.
- Castling, en passant, promotion, draw detection, captured pieces, and algebraic move history.
- Undo, redo, restart confirmation, board flip, and persistent game restoration.
- Responsive home and game screens with persistent sound, hint, orientation, and animation preferences.
- Play vs Computer is marked as coming in Phase 2.

## Stack

React, TypeScript, Vite, Tailwind CSS, Chess.js, Lucide React, ESLint, Prettier, and Vitest. Chess rules are delegated to Chess.js; the isolated `src/chess` module is ready for a future Web Worker engine adapter.

## Development

```sh
npm install
npm run dev
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
```

## Project structure

`src/chess` contains rules and chess tests, `src/hooks` owns game state, `src` contains the application and styles. Config files at the root configure Vite, Tailwind, ESLint, TypeScript, Prettier, and Vitest.

## Attribution

Chess pieces use Unicode chess glyphs from system fonts; no third party image assets are bundled. Runtime dependencies are open source: React (MIT), Chess.js (BSD-2-Clause), Lucide React (ISC), and Vite (MIT). The optional Google Fonts stylesheet requests DM Sans and Playfair Display; system sans serif and serif fonts are used as fallbacks.
