export type ChimeKind = 'sessionComplete' | 'breakComplete' | 'stageUp' | 'treeMatured' | 'preview';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume();
  }
  return sharedAudioCtx;
}

interface ToneNote {
  freq: number;
  offsetSec: number;
  durationSec: number;
  gain: number;
}

const CHIME_PATTERNS: Record<ChimeKind, ToneNote[]> = {
  // Warm marimba fifth + octave
  sessionComplete: [
    { freq: 392.0, offsetSec: 0, durationSec: 0.55, gain: 0.42 }, // G4
    { freq: 493.88, offsetSec: 0.14, durationSec: 0.65, gain: 0.38 }, // B4
    { freq: 587.33, offsetSec: 0.28, durationSec: 0.95, gain: 0.45 } // D5
  ],
  // Gentle two-note descending rest chime
  breakComplete: [
    { freq: 523.25, offsetSec: 0, durationSec: 0.5, gain: 0.36 }, // C5
    { freq: 392.0, offsetSec: 0.18, durationSec: 0.85, gain: 0.38 } // G4
  ],
  // Light ascending botanical flourish
  stageUp: [
    { freq: 440.0, offsetSec: 0, durationSec: 0.45, gain: 0.34 }, // A4
    { freq: 554.37, offsetSec: 0.13, durationSec: 0.65, gain: 0.36 } // C#5
  ],
  // Rich four-note harmonic bloom
  treeMatured: [
    { freq: 329.63, offsetSec: 0, durationSec: 0.6, gain: 0.36 }, // E4
    { freq: 440.0, offsetSec: 0.14, durationSec: 0.65, gain: 0.38 }, // A4
    { freq: 554.37, offsetSec: 0.28, durationSec: 0.75, gain: 0.4 }, // C#5
    { freq: 659.25, offsetSec: 0.44, durationSec: 1.25, gain: 0.44 } // E5
  ],
  preview: [
    { freq: 440.0, offsetSec: 0, durationSec: 0.45, gain: 0.38 },
    { freq: 587.33, offsetSec: 0.15, durationSec: 0.7, gain: 0.4 }
  ]
};

export function playChime(kind: ChimeKind, volume: number, enabled: boolean): void {
  if (!enabled || volume <= 0.001) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const master = ctx.createGain();
  master.gain.value = Math.min(1, Math.max(0, volume)) * 0.55;
  master.connect(ctx.destination);

  const now = ctx.currentTime + 0.02;
  const notes = CHIME_PATTERNS[kind];

  for (const note of notes) {
    const start = now + note.offsetSec;
    const end = start + note.durationSec;

    // Warm wooden fundamental (sine)
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(note.freq, start);

    // Subtle soft marimba harmonic (triangle at 2x frequency, quick decay)
    const harmonic = ctx.createOscillator();
    harmonic.type = 'triangle';
    harmonic.frequency.setValueAtTime(note.freq * 2, start);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.exponentialRampToValueAtTime(note.gain, start + 0.014);
    env.gain.exponentialRampToValueAtTime(0.0001, end);

    const harmEnv = ctx.createGain();
    harmEnv.gain.setValueAtTime(0.0001, start);
    harmEnv.gain.exponentialRampToValueAtTime(note.gain * 0.22, start + 0.01);
    harmEnv.gain.exponentialRampToValueAtTime(0.0001, start + note.durationSec * 0.35);

    osc.connect(env);
    harmonic.connect(harmEnv);
    env.connect(master);
    harmEnv.connect(master);

    osc.start(start);
    harmonic.start(start);
    osc.stop(end + 0.02);
    harmonic.stop(start + note.durationSec * 0.38);
  }
}
