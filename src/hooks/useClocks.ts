import { useCallback, useEffect, useRef, useState } from 'react';
import type { Color } from 'chess.js';
import {
  advanceClock,
  completeTimedMove,
  createClock,
  type ClockState,
  type TimeControl,
} from '../services/clocks';
const STORAGE = 'chessiq-clock-v1';
function loadClock(control: TimeControl): ClockState {
  try {
    const value = JSON.parse(
      localStorage.getItem(STORAGE) ?? 'null',
    ) as ClockState | null;
    if (
      !value ||
      !['w', 'b', null].includes(value.active) ||
      (value.whiteMs !== null && !(value.whiteMs >= 0)) ||
      (value.blackMs !== null && !(value.blackMs >= 0))
    )
      return createClock(control, Date.now(), false);
    return value;
  } catch {
    return createClock(control, Date.now(), false);
  }
}
export function useClocks(
  control: TimeControl,
  enabled: boolean,
  increment: number,
  onFlag: (color: Color) => void,
  onLowTime: () => void,
) {
  const [clock, setClock] = useState(() => loadClock(control));
  const [, render] = useState(0);
  const lowAlert = useRef({ w: false, b: false });
  const expirationNotified = useRef(false);
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE, JSON.stringify(clock));
    } catch {
      /* game remains playable without storage */
    }
  }, [clock]);
  useEffect(() => {
    if (!enabled || !clock.active) return;
    const interval = window.setInterval(() => {
      setClock((old) => {
        const next = advanceClock(old, Date.now());
        if (next.expired && !expirationNotified.current) {
          expirationNotified.current = true;
          onFlag(next.expired);
        }
        const remaining = next.active === 'w' ? next.whiteMs : next.blackMs;
        if (next.active && remaining !== null && remaining > 10_000)
          lowAlert.current[next.active] = false;
        if (
          next.active &&
          remaining !== null &&
          remaining <= 10_000 &&
          !next.expired &&
          !lowAlert.current[next.active]
        ) {
          lowAlert.current[next.active] = true;
          onLowTime();
        }
        return next;
      });
      render((v) => v + 1);
    }, 200);
    return () => window.clearInterval(interval);
  }, [enabled, clock.active, onFlag, onLowTime]);
  const start = useCallback(
    (color: Color = 'w', selected = control) => {
      expirationNotified.current = false;
      lowAlert.current = { w: false, b: false };
      setClock(() => ({
        ...createClock(selected, Date.now(), true),
        active: selected.baseSeconds === null ? null : color,
      }));
    },
    [control],
  );
  const move = useCallback(
    (color: Color) =>
      setClock((old) => completeTimedMove(old, color, Date.now(), increment)),
    [increment],
  );
  const stop = useCallback(
    () =>
      setClock((old) => ({ ...advanceClock(old, Date.now()), active: null })),
    [],
  );
  const syncTurn = useCallback(
    (color: Color) =>
      setClock((old) => {
        const current = advanceClock(old, Date.now());
        if (current.expired || current.whiteMs === null) return current;
        return { ...current, active: color, lastAt: Date.now() };
      }),
    [],
  );
  const reset = useCallback(
    (running = false, selected = control) =>
      setClock(createClock(selected, Date.now(), running)),
    [control],
  );
  const current = advanceClock(clock, Date.now());
  return { clock: current, start, move, stop, reset, syncTurn };
}
