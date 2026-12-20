import { beforeEach, describe, expect, it } from 'vitest';
import {
  deleteRecord,
  exportPgn,
  loadHistory,
  recordCompleted,
  type GameRecord,
} from './history';

const sample: GameRecord = {
  id: 'verified-1',
  date: '2026-12-20T10:00:00.000Z',
  mode: 'computer',
  playerColor: 'w',
  difficulty: 'medium',
  control: {
    id: 'blitz-3',
    label: 'Blitz · 3 min',
    baseSeconds: 180,
    incrementSeconds: 0,
  },
  result: 'White wins by checkmate',
  plies: 4,
  san: ['f3', 'e5', 'g4', 'Qh4#'],
  pgn: '',
};

describe('local game history', () => {
  beforeEach(() => localStorage.clear());
  it('deduplicates completed sessions and deletes a selected record', () => {
    expect(recordCompleted(sample)).toHaveLength(1);
    expect(recordCompleted(sample)).toHaveLength(1);
    expect(loadHistory()[0].id).toBe(sample.id);
    expect(deleteRecord(sample.id)).toEqual([]);
  });
  it('exports a valid PGN result and SAN movetext', () => {
    const pgn = exportPgn(sample);
    expect(pgn).toContain('[Result "1-0"]');
    expect(pgn).toContain('Qh4#');
  });
});
