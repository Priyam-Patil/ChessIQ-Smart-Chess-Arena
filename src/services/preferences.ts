export type BoardTheme = 'sage' | 'walnut' | 'ocean';
export type Preferences = {
  sound: boolean;
  volume: number;
  hints: boolean;
  previous: boolean;
  flipped: boolean;
  animate: boolean;
  moveCoach: boolean;
  theme: BoardTheme;
};
export const defaultPreferences: Preferences = {
  sound: true,
  volume: 0.42,
  hints: true,
  previous: true,
  flipped: false,
  animate: true,
  moveCoach: false,
  theme: 'sage',
};
const KEY = 'chessiq-settings-v2';
export function loadPreferences(): Preferences {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (!raw || typeof raw !== 'object') return defaultPreferences;
    return {
      ...defaultPreferences,
      ...raw,
      volume:
        typeof raw.volume === 'number'
          ? Math.min(1, Math.max(0, raw.volume))
          : defaultPreferences.volume,
      theme: ['sage', 'walnut', 'ocean'].includes(raw.theme)
        ? raw.theme
        : defaultPreferences.theme,
    };
  } catch {
    return defaultPreferences;
  }
}
export function savePreferences(value: Preferences) {
  try {
    localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    /* settings still apply for the current session */
  }
}
