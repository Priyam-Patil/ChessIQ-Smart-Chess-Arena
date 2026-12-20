import { beforeEach, describe, expect, it } from 'vitest';
import {
  defaultPreferences,
  loadPreferences,
  savePreferences,
} from './preferences';

describe('local preferences', () => {
  beforeEach(() => localStorage.clear());
  it('persists sound volume and board theme', () => {
    const changed = {
      ...defaultPreferences,
      sound: false,
      volume: 0.7,
      theme: 'ocean' as const,
    };
    savePreferences(changed);
    expect(loadPreferences()).toEqual(changed);
  });
  it('falls back safely for malformed or invalid stored settings', () => {
    localStorage.setItem('chessiq-settings-v2', '{');
    expect(loadPreferences()).toEqual(defaultPreferences);
    localStorage.setItem(
      'chessiq-settings-v2',
      JSON.stringify({ volume: 9, theme: 'invalid' }),
    );
    expect(loadPreferences()).toEqual({ ...defaultPreferences, volume: 1 });
  });
  it('reset is persisted by writing defaults', () => {
    savePreferences({ ...defaultPreferences, sound: false, theme: 'walnut' });
    savePreferences(defaultPreferences);
    expect(loadPreferences()).toEqual(defaultPreferences);
  });
});
