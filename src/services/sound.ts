import type { Preferences } from './preferences';
let context: AudioContext | null = null;
export function playSound(
  kind:
    | 'move'
    | 'capture'
    | 'castle'
    | 'check'
    | 'mate'
    | 'promote'
    | 'start'
    | 'finish'
    | 'puzzleCorrect'
    | 'puzzleWrong'
    | 'puzzleDone'
    | 'lowTime'
    | 'flag',
  prefs: Preferences,
) {
  if (!prefs.sound || prefs.volume <= 0 || typeof window === 'undefined')
    return;
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume();
    const now = context.currentTime;
    const notes: Record<typeof kind, number[]> = {
      move: [480],
      capture: [280, 190],
      castle: [390, 530],
      check: [620, 840],
      mate: [520, 390, 260],
      promote: [440, 590, 740],
      start: [420, 560],
      finish: [550, 420, 330],
      puzzleCorrect: [640, 790],
      puzzleWrong: [230],
      puzzleDone: [540, 680, 860],
      lowTime: [700],
      flag: [310, 210],
    };
    notes[kind].forEach((frequency, index) => {
      const oscillator = context!.createOscillator();
      const gain = context!.createGain();
      const start = now + index * 0.075;
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(
        0.12 * prefs.volume,
        start + 0.012,
      );
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.11);
      oscillator.connect(gain);
      gain.connect(context!.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.12);
    });
  } catch {
    /* audio is optional and never blocks a move */
  }
}
