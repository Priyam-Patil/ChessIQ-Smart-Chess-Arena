import type { Color } from 'chess.js';

export type Difficulty = 'beginner' | 'easy' | 'medium' | 'hard' | 'expert';
export type GameMode = 'local' | 'computer';
export const difficulties: Record<
  Difficulty,
  { label: string; skill: number; depth: number; moveTime: number }
> = {
  beginner: { label: 'Beginner', skill: 1, depth: 5, moveTime: 160 },
  easy: { label: 'Easy', skill: 4, depth: 7, moveTime: 320 },
  medium: { label: 'Medium', skill: 8, depth: 10, moveTime: 700 },
  hard: { label: 'Hard', skill: 14, depth: 13, moveTime: 1300 },
  expert: { label: 'Expert', skill: 20, depth: 16, moveTime: 2200 },
};
export type ComputerSettings = {
  mode: GameMode;
  difficulty: Difficulty;
  playerColor: Color;
};

export function parseUciMove(value: string | null) {
  const match = value?.match(/^([a-h][1-8])([a-h][1-8])([qrbn])?$/);
  return match
    ? {
        from: match[1],
        to: match[2],
        promotion: match[3],
      }
    : null;
}
