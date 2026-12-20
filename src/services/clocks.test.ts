import { describe, expect, it } from 'vitest';
import {
  advanceClock,
  completeTimedMove,
  createClock,
  timeControls,
} from './clocks';

describe('timestamp chess clocks', () => {
  it('counts down only the active player across long tab suspension', () => {
    const initial = createClock(
      timeControls.find((control) => control.id === 'bullet-1')!,
      1000,
    );
    const next = advanceClock(initial, 11000);
    expect(next.whiteMs).toBe(50000);
    expect(next.blackMs).toBe(60000);
    expect(next.active).toBe('w');
  });
  it('switches after a valid move and applies increment to mover', () => {
    const initial = createClock(
      { id: 'test', label: 'test', baseSeconds: 60, incrementSeconds: 3 },
      0,
    );
    const next = completeTimedMove(initial, 'w', 10000, 3);
    expect(next.whiteMs).toBe(53000);
    expect(next.active).toBe('b');
    expect(next.lastAt).toBe(10000);
  });
  it('flags the player whose timestamp-based clock reaches zero', () => {
    const initial = createClock(
      { id: 'test', label: 'test', baseSeconds: 1, incrementSeconds: 0 },
      0,
    );
    const next = advanceClock(initial, 1001);
    expect(next.expired).toBe('w');
    expect(next.active).toBe(null);
    expect(next.whiteMs).toBe(0);
  });
  it('keeps unlimited clocks inactive', () => {
    expect(createClock(timeControls[0], 100).active).toBe(null);
  });
});
