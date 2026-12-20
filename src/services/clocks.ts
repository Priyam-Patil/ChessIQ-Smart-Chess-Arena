import type { Color } from 'chess.js';

export type TimeControl = {
  id: string;
  label: string;
  baseSeconds: number | null;
  incrementSeconds: number;
};
export const timeControls: TimeControl[] = [
  {
    id: 'unlimited',
    label: 'Unlimited',
    baseSeconds: null,
    incrementSeconds: 0,
  },
  {
    id: 'bullet-1',
    label: 'Bullet · 1 min',
    baseSeconds: 60,
    incrementSeconds: 0,
  },
  {
    id: 'blitz-3',
    label: 'Blitz · 3 min',
    baseSeconds: 180,
    incrementSeconds: 0,
  },
  {
    id: 'blitz-5',
    label: 'Blitz · 5 min',
    baseSeconds: 300,
    incrementSeconds: 0,
  },
  {
    id: 'rapid-10',
    label: 'Rapid · 10 min',
    baseSeconds: 600,
    incrementSeconds: 0,
  },
  {
    id: 'rapid-15',
    label: 'Rapid · 15 min',
    baseSeconds: 900,
    incrementSeconds: 0,
  },
  {
    id: 'classical-30',
    label: 'Classical · 30 min',
    baseSeconds: 1800,
    incrementSeconds: 0,
  },
  { id: 'custom', label: 'Custom', baseSeconds: 300, incrementSeconds: 3 },
];
export type ClockState = {
  whiteMs: number | null;
  blackMs: number | null;
  active: Color | null;
  lastAt: number | null;
  expired: Color | null;
};
export function createClock(
  control: TimeControl,
  now: number,
  running = true,
): ClockState {
  const initial =
    control.baseSeconds === null ? null : control.baseSeconds * 1000;
  return {
    whiteMs: initial,
    blackMs: initial,
    active: running && initial !== null ? 'w' : null,
    lastAt: running ? now : null,
    expired: null,
  };
}
export function advanceClock(state: ClockState, now: number): ClockState {
  if (!state.active || state.lastAt === null || state.expired) return state;
  const elapsed = Math.max(0, now - state.lastAt);
  const key = state.active === 'w' ? 'whiteMs' : 'blackMs';
  const current = state[key];
  if (current === null) return { ...state, lastAt: now };
  const left = Math.max(0, current - elapsed);
  return {
    ...state,
    [key]: left,
    lastAt: now,
    ...(left === 0 ? { expired: state.active, active: null } : {}),
  };
}
export function completeTimedMove(
  state: ClockState,
  mover: Color,
  now: number,
  incrementSeconds: number,
): ClockState {
  const advanced = advanceClock(state, now);
  if (advanced.expired) return advanced;
  const key = mover === 'w' ? 'whiteMs' : 'blackMs';
  const remaining = advanced[key];
  return {
    ...advanced,
    [key]: remaining === null ? null : remaining + incrementSeconds * 1000,
    active: mover === 'w' ? 'b' : 'w',
    lastAt: now,
  };
}
export function formatClock(ms: number | null): string {
  if (ms === null) return '∞';
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
}
