<div align="center">

# ♟️ ChessIQ — Smart Chess Arena

### Think. Move. Conquer.

A premium, intelligent chess platform featuring Stockfish-powered gameplay, tactical puzzles, smart hints, game analysis, and a seamless mobile experience.

![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Stockfish](https://img.shields.io/badge/Stockfish-Chess_Engine-35654D?style=for-the-badge)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)

![Tests](https://img.shields.io/badge/Tests-35_Passed-success?style=flat-square)
![Puzzles](https://img.shields.io/badge/Chess_Puzzles-71-orange?style=flat-square)
![Responsive](https://img.shields.io/badge/Responsive-Mobile_%26_Desktop-blue?style=flat-square)
![API Keys](https://img.shields.io/badge/API_Keys-Not_Required-success?style=flat-square)

</div>

---

## 📖 Overview

ChessIQ is a modern browser-based chess platform designed for casual players and chess enthusiasts. It combines intelligent computer gameplay, tactical training, personalized statistics, and an elegant responsive interface.

All chess processing takes place directly in the browser without requiring a backend, database, or external AI API.

## ✨ Features

| Feature | Description |
|---|---|
| 🤖 Computer Gameplay | Stockfish-powered opponent with five difficulty levels |
| 👥 Local Multiplayer | Play against a friend on the same device |
| 🧩 Chess Puzzles | 71 validated tactical puzzles with hints and solutions |
| 📅 Daily Challenge | Daily puzzles and completion streaks |
| ⏱️ Chess Clocks | Bullet, Blitz, Rapid, Classical, and custom time controls |
| 💡 Smart Hints | Engine-powered move recommendations |
| 🧠 Move Coach | Rule-based explanations of chess moves |
| 📊 Game Analysis | Engine evaluations and move classifications |
| 📜 Game History | Review, replay, and export completed games as PGN |
| 📈 Personal Statistics | Track wins, losses, draws, and puzzle progress |
| 🎨 Board Themes | Sage, Walnut, and Ocean themes |
| 🔊 Sound Controls | Interactive sound effects with volume adjustment |
| 💾 Auto Save | Restore saved games and preferences |
| 📱 Responsive Design | Optimized for desktop, tablet, and mobile |

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| React & TypeScript | Application development |
| Vite | Development and production builds |
| Tailwind CSS & CSS | Responsive styling and animations |
| Chess.js | Chess rules and move validation |
| Stockfish | Computer gameplay and engine analysis |
| Web Workers | Background chess engine processing |
| Web Audio API | Interactive sound effects |
| LocalStorage | Game progress and preferences |
| Lucide React | Interface icons |
| Vitest | Automated testing |
| ESLint & Prettier | Code quality and formatting |

## 🏗️ Project Structure

```text
ChessIQ-Smart-Chess-Arena/
├── public/
│   └── engine/       # Stockfish assets and licenses
├── src/
│   ├── chess/        # Chess logic and validation
│   ├── features/     # Game features
│   ├── hooks/        # State management
│   ├── services/     # Engine, audio and storage
│   ├── App.tsx       # Application interface
│   ├── styles.css    # Core styling
│   └── premium.css   # Premium responsive styling
├── package.json
└── README.md
```

## 🚀 Getting Started

Clone the repository:

```bash
git clone https://github.com/Priyam-Patil/ChessIQ-Smart-Chess-Arena.git
cd ChessIQ-Smart-Chess-Arena
```

Install dependencies:

```bash
npm ci
```

Start the development server:

```bash
npm run dev
```

Open `http://localhost:5173` in your browser.

## 🧪 Testing & Production

```bash
npm test
npm run build
npm run preview
```

- 35 automated tests passed.
- TypeScript, ESLint, and Prettier checks passed.
- Production build verified.
- Responsive layouts tested from 320px to 1920px.
- Zero reported dependency vulnerabilities at the final audit.

## ☁️ Deployment

ChessIQ is prepared for static deployment on Vercel.

| Configuration | Value |
|---|---|
| Framework | Vite |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Install Command | `npm ci` |
| Environment Variables | Not required |

## 🔒 Privacy

Game history, puzzle progress, statistics, and preferences are stored locally in the user's browser. No account, database, or API key is required.

## 🙌 Acknowledgements

- [Stockfish](https://stockfishchess.org/) — Open-source chess engine under GPL-3.0.
- [Chess.js](https://github.com/jhlywa/chess.js) — Chess move validation and game logic.
- [Lichess](https://database.lichess.org/) — CC0 chess puzzle data.
- [Lucide](https://lucide.dev/) — Interface icons.

Third-party license notices and Stockfish source information are included in the project.

## 👨‍💻 Developer

**Priyam Patil**

[![GitHub](https://img.shields.io/badge/GitHub-Priyam--Patil-181717?style=for-the-badge&logo=github)](https://github.com/Priyam-Patil)

---

<div align="center">

### ♟️ ChessIQ — Smart Chess Arena

**Think. Move. Conquer.**

⭐ Star this repository if you enjoy the project!

</div>
