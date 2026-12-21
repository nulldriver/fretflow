// Guitar fretboard note definitions, pitch math, YIN pitch detection, and shuffled deck utilities

export type NoteFilter = 'all' | 'naturals' | 'accidentals' | 'markers';
export type AccidentalStyle = 'sharp' | 'flat';
export type TunerMode = 'guitar' | 'chromatic';
export type TunerStatus = 'in-tune' | 'flat' | 'sharp';

export interface PitchClassInfo {
  readonly pc: number;
  readonly sharp: string;
  readonly flat: string;
  readonly both: string;
  readonly isNatural: boolean;
  readonly asciiSharp?: string;
  readonly asciiFlat?: string;
}

export interface GuitarString {
  readonly number: number;
  readonly id: string;
  readonly shortName: string;
  readonly label: string;
  readonly openNote: string;
  readonly openMidi: number;
  readonly thickness: number;
  readonly wound: boolean;
}

export interface FretNote {
  readonly stringNumber: number;
  readonly stringLabel: string;
  readonly stringShort: string;
  readonly fret: number;
  readonly midi: number;
  readonly pc: number;
  readonly octave: number;
  readonly freq: number;
  readonly isNatural: boolean;
  readonly sharp: string;
  readonly flat: string;
  readonly both: string;
}

export interface TunerStringTarget {
  readonly stringNumber: number;
  readonly shortName: string;
  readonly label: string;
  readonly ordinal: string;
  readonly midi: number;
  readonly pc: number;
  readonly octave: number;
  readonly freq: number;
  readonly displayName: string;
}

export interface YinWorkBuffers {
  centered: Float32Array;
  diff: Float32Array;
  cmndf: Float32Array;
}

export interface YinDetectionResult {
  readonly freq: number | null;
  readonly rms: number;
  readonly confidence: number;
}

export interface TunerAnalysisResult {
  readonly freq: number;
  readonly targetFreq: number;
  readonly targetMidi: number;
  readonly pc: number;
  readonly octave: number;
  readonly cents: number;
  readonly clampedCents: number;
  readonly isOutOfScale: boolean;
  readonly status: TunerStatus;
  readonly isInTune: boolean;
  readonly isClose: boolean;
  readonly stringNumber: number | null;
  readonly stringLabel: string | null;
  readonly stringShort: string | null;
  readonly heardMidi: number;
  readonly heardPc: number;
  readonly heardOctave: number;
}

export interface DeckDraw<T> {
  readonly item: T;
  readonly indexInRound: number;
  readonly totalInRound: number;
  readonly round: number;
}

export const PITCH_CLASSES: readonly PitchClassInfo[] = [
  { pc: 0, sharp: 'C', flat: 'C', both: 'C', isNatural: true },
  {
    pc: 1,
    sharp: 'C♯',
    flat: 'D♭',
    both: 'C♯/D♭',
    isNatural: false,
    asciiSharp: 'C#',
    asciiFlat: 'Db',
  },
  { pc: 2, sharp: 'D', flat: 'D', both: 'D', isNatural: true },
  {
    pc: 3,
    sharp: 'D♯',
    flat: 'E♭',
    both: 'D♯/E♭',
    isNatural: false,
    asciiSharp: 'D#',
    asciiFlat: 'Eb',
  },
  { pc: 4, sharp: 'E', flat: 'E', both: 'E', isNatural: true },
  { pc: 5, sharp: 'F', flat: 'F', both: 'F', isNatural: true },
  {
    pc: 6,
    sharp: 'F♯',
    flat: 'G♭',
    both: 'F♯/G♭',
    isNatural: false,
    asciiSharp: 'F#',
    asciiFlat: 'Gb',
  },
  { pc: 7, sharp: 'G', flat: 'G', both: 'G', isNatural: true },
  {
    pc: 8,
    sharp: 'G♯',
    flat: 'A♭',
    both: 'G♯/A♭',
    isNatural: false,
    asciiSharp: 'G#',
    asciiFlat: 'Ab',
  },
  { pc: 9, sharp: 'A', flat: 'A', both: 'A', isNatural: true },
  {
    pc: 10,
    sharp: 'A♯',
    flat: 'B♭',
    both: 'A♯/B♭',
    isNatural: false,
    asciiSharp: 'A#',
    asciiFlat: 'Bb',
  },
  { pc: 11, sharp: 'B', flat: 'B', both: 'B', isNatural: true },
];

// Ordered top-to-bottom as viewed on a standard fretboard diagram (1st string High e -> 6th string Low E)
export const STRINGS: readonly GuitarString[] = [
  {
    number: 1,
    id: 's1',
    shortName: 'e',
    label: '1st · High e',
    openNote: 'E',
    openMidi: 64,
    thickness: 1.35,
    wound: false,
  },
  {
    number: 2,
    id: 's2',
    shortName: 'B',
    label: '2nd · B',
    openNote: 'B',
    openMidi: 59,
    thickness: 1.7,
    wound: false,
  },
  {
    number: 3,
    id: 's3',
    shortName: 'G',
    label: '3rd · G',
    openNote: 'G',
    openMidi: 55,
    thickness: 2.1,
    wound: false,
  },
  {
    number: 4,
    id: 's4',
    shortName: 'D',
    label: '4th · D',
    openNote: 'D',
    openMidi: 50,
    thickness: 2.6,
    wound: true,
  },
  {
    number: 5,
    id: 's5',
    shortName: 'A',
    label: '5th · A',
    openNote: 'A',
    openMidi: 45,
    thickness: 3.1,
    wound: true,
  },
  {
    number: 6,
    id: 's6',
    shortName: 'E',
    label: '6th · Low E',
    openNote: 'E',
    openMidi: 40,
    thickness: 3.65,
    wound: true,
  },
];

// Selector order from 6th string (Low E) to 1st string (High e), matching how guitarists usually learn strings
export const STRINGS_LOW_TO_HIGH: readonly GuitarString[] = [...STRINGS].reverse();

export const MAX_FRET = 12;
export const INLAY_SINGLE_FRETS: readonly number[] = [3, 5, 7, 9];
export const INLAY_DOUBLE_FRETS: readonly number[] = [12];
export const MARKER_FRETS: ReadonlySet<number> = new Set([
  ...INLAY_SINGLE_FRETS,
  ...INLAY_DOUBLE_FRETS,
]);

export function ordinal(n: number): string {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

export function getTempoMarking(bpm: number): string {
  if (bpm < 60) return 'Largo';
  if (bpm < 76) return 'Adagio';
  if (bpm < 96) return 'Andante';
  if (bpm < 120) return 'Moderato';
  if (bpm < 156) return 'Allegro';
  if (bpm < 176) return 'Vivace';
  return 'Presto';
}

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function getStringByNumber(stringNumber: number): GuitarString | undefined {
  return STRINGS.find((s) => s.number === Number(stringNumber));
}

export function getNoteAt(stringNumber: number, fret: number): FretNote | null {
  const str = getStringByNumber(stringNumber);
  if (!str) return null;
  const midi = str.openMidi + fret;
  const pc = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  const freq = midiToFreq(midi);
  const pitchInfo = PITCH_CLASSES[pc];

  return {
    stringNumber: str.number,
    stringLabel: str.label,
    stringShort: str.shortName,
    fret,
    midi,
    pc,
    octave,
    freq,
    isNatural: pitchInfo.isNatural,
    sharp: pitchInfo.sharp,
    flat: pitchInfo.flat,
    both: pitchInfo.both,
  };
}

export function formatPitchClass(
  pc: number,
  accidentalStyle: AccidentalStyle | 'both' = 'sharp',
): string {
  const info = PITCH_CLASSES[((pc % 12) + 12) % 12];
  if (info.isNatural) return info.sharp;
  if (accidentalStyle === 'flat') return info.flat;
  if (accidentalStyle === 'both') return info.both;
  return info.sharp;
}

export function formatNote(
  note: Pick<FretNote, 'pc'>,
  accidentalStyle: AccidentalStyle | 'both' = 'sharp',
): string {
  return formatPitchClass(note.pc, accidentalStyle);
}

export function formatFretLabel(fret: number): string {
  return fret === 0 ? 'Open (Fret 0)' : `Fret ${fret}`;
}

export function getMatchingFretsOnString(
  stringNumber: number,
  targetPc: number,
  includeOpen = true,
): number[] {
  const minFret = includeOpen ? 0 : 1;
  const matches: number[] = [];
  for (let fret = minFret; fret <= MAX_FRET; fret++) {
    const note = getNoteAt(stringNumber, fret);
    if (note && note.pc === targetPc) {
      matches.push(fret);
    }
  }
  return matches;
}

export function buildNotePool({
  selectedStrings,
  noteFilter = 'all',
  includeOpen = true,
}: {
  selectedStrings: Iterable<number>;
  noteFilter?: NoteFilter;
  includeOpen?: boolean;
}): FretNote[] {
  const targets = new Set(selectedStrings);
  const minFret = includeOpen ? 0 : 1;
  const pool: FretNote[] = [];

  for (const str of STRINGS_LOW_TO_HIGH) {
    if (!targets.has(str.number)) continue;
    for (let fret = minFret; fret <= MAX_FRET; fret++) {
      const note = getNoteAt(str.number, fret);
      if (!note) continue;
      if (noteFilter === 'naturals' && !note.isNatural) continue;
      if (noteFilter === 'accidentals' && note.isNatural) continue;
      if (noteFilter === 'markers' && !MARKER_FRETS.has(fret)) continue;
      pool.push(note);
    }
  }
  return pool;
}

export function parseNoteInput(raw: string): number | null {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/\s+/g, '');
  if (!cleaned) return null;

  const letter = cleaned[0].toUpperCase();
  const baseMap: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  if (!(letter in baseMap)) return null;

  const pc = baseMap[letter];
  const rest = cleaned.slice(1);
  if (rest === '') return pc;
  if (rest === '#' || rest === '♯' || rest.toLowerCase() === 's') {
    return (pc + 1) % 12;
  }
  if (rest === 'b' || rest === '♭' || (rest === 'B' && cleaned.length === 2)) {
    return (pc + 11) % 12;
  }
  return null;
}

export class ShuffledDeck<T extends { readonly stringNumber: number; readonly fret: number }> {
  private source: T[] = [];
  private queue: T[] = [];
  private lastKey: string | null = null;
  public round = 1;
  public indexInRound = 0;

  constructor(items: readonly T[] = []) {
    this.setItems(items);
  }

  public get length(): number {
    return this.source.length;
  }

  public setItems(items: readonly T[]): void {
    this.source = [...items];
    this.queue = [];
    this.lastKey = null;
    this.round = 1;
    this.indexInRound = 0;
    this.refill(true);
  }

  private itemKey(item: T): string {
    return `${item.stringNumber}:${item.fret}`;
  }

  private refill(isInitial = false): void {
    if (this.source.length === 0) {
      this.queue = [];
      return;
    }
    const copy = [...this.source];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    if (copy.length > 1 && this.lastKey && this.itemKey(copy[0]) === this.lastKey) {
      const swapIdx = 1 + Math.floor(Math.random() * (copy.length - 1));
      [copy[0], copy[swapIdx]] = [copy[swapIdx], copy[0]];
    }
    this.queue = copy;
    if (!isInitial) {
      this.round += 1;
    }
    this.indexInRound = 0;
  }

  public next(): DeckDraw<T> | null {
    if (this.source.length === 0) return null;
    if (this.queue.length === 0) {
      this.refill(false);
    }
    const item = this.queue.shift()!;
    this.indexInRound += 1;
    this.lastKey = this.itemKey(item);
    return {
      item,
      indexInRound: this.indexInRound,
      totalInRound: this.source.length,
      round: this.round,
    };
  }
}

/* ================= GUITAR TUNER & PITCH DETECTION ================= */

export const TUNER_A4_HZ = 440;
export const TUNER_MIN_FREQ = 55; // A1, comfortably below E2 (82.41 Hz) and D2 (73.42 Hz)
export const TUNER_MAX_FREQ = 1200; // Above 22nd fret on High e
export const TUNER_IN_TUNE_CENTS = 5;
export const TUNER_CLOSE_CENTS = 15;

export const OPEN_STRING_TARGETS: readonly TunerStringTarget[] = STRINGS_LOW_TO_HIGH.map((str) => {
  const open = getNoteAt(str.number, 0)!;
  return {
    stringNumber: str.number,
    shortName: str.shortName,
    label: str.label,
    ordinal: ordinal(str.number),
    midi: open.midi,
    pc: open.pc,
    octave: open.octave,
    freq: open.freq,
    displayName: `${str.shortName}${open.octave}`,
  };
});

export function createYinWorkBuffers(bufferSize = 4096): YinWorkBuffers {
  const half = Math.ceil(bufferSize / 2) + 2;
  return {
    centered: new Float32Array(bufferSize),
    diff: new Float32Array(half),
    cmndf: new Float32Array(half),
  };
}

export function detectPitchYin(
  samples: Float32Array,
  sampleRate: number,
  {
    minFreq = TUNER_MIN_FREQ,
    maxFreq = TUNER_MAX_FREQ,
    rmsThreshold = 0.0065,
    yinThreshold = 0.15,
    maxYinFallback = 0.3,
    workBuffers = null as YinWorkBuffers | null,
  } = {},
): YinDetectionResult {
  const n = samples.length;
  if (!n || !sampleRate || n < 64) {
    return { freq: null, rms: 0, confidence: 0 };
  }

  const centered =
    workBuffers && workBuffers.centered.length >= n ? workBuffers.centered : new Float32Array(n);

  let sum = 0;
  for (let i = 0; i < n; i++) {
    sum += samples[i];
  }
  const mean = sum / n;

  let sqSum = 0;
  for (let i = 0; i < n; i++) {
    const v = samples[i] - mean;
    centered[i] = v;
    sqSum += v * v;
  }
  const rms = Math.sqrt(sqSum / n);
  if (rms < rmsThreshold) {
    return { freq: null, rms, confidence: 0 };
  }

  const tauMin = Math.max(2, Math.floor(sampleRate / maxFreq));
  const tauMax = Math.min(Math.floor(n / 2), Math.ceil(sampleRate / minFreq));
  const windowSize = n - tauMax;
  if (tauMax <= tauMin + 2 || windowSize < 32) {
    return { freq: null, rms, confidence: 0 };
  }

  const needed = tauMax + 2;
  const diff =
    workBuffers && workBuffers.diff.length >= needed ? workBuffers.diff : new Float32Array(needed);
  const cmndf =
    workBuffers && workBuffers.cmndf.length >= needed
      ? workBuffers.cmndf
      : new Float32Array(needed);

  diff[0] = 0;
  cmndf[0] = 1;
  let runningSum = 0;

  for (let tau = 1; tau <= tauMax; tau++) {
    let sumSq = 0;
    for (let i = 0; i < windowSize; i++) {
      const delta = centered[i] - centered[i + tau];
      sumSq += delta * delta;
    }
    diff[tau] = sumSq;
    runningSum += sumSq;
    cmndf[tau] = runningSum > 0 ? (sumSq * tau) / runningSum : 1;
  }

  let bestTau = -1;
  for (let tau = tauMin; tau < tauMax; tau++) {
    if (cmndf[tau] < yinThreshold) {
      while (tau + 1 < tauMax && cmndf[tau + 1] < cmndf[tau]) {
        tau += 1;
      }
      bestTau = tau;
      break;
    }
  }

  if (bestTau === -1) {
    let globalMinVal = Infinity;
    for (let tau = tauMin; tau < tauMax; tau++) {
      if (cmndf[tau] <= cmndf[tau - 1] && cmndf[tau] <= cmndf[tau + 1]) {
        if (cmndf[tau] < globalMinVal) {
          globalMinVal = cmndf[tau];
        }
      }
    }
    if (globalMinVal < maxYinFallback) {
      const acceptCeiling = Math.min(maxYinFallback, globalMinVal + 0.04);
      for (let tau = tauMin; tau < tauMax; tau++) {
        if (
          cmndf[tau] <= cmndf[tau - 1] &&
          cmndf[tau] <= cmndf[tau + 1] &&
          cmndf[tau] <= acceptCeiling
        ) {
          bestTau = tau;
          break;
        }
      }
    }
  }

  if (bestTau === -1) {
    return { freq: null, rms, confidence: 0 };
  }

  let refinedTau = bestTau;
  if (bestTau > 1 && bestTau < tauMax) {
    const s0 = diff[bestTau - 1];
    const s1 = diff[bestTau];
    const s2 = diff[bestTau + 1];
    const denom = 2 * (s0 - 2 * s1 + s2);
    if (denom > 1e-12) {
      const delta = (s0 - s2) / denom;
      if (Math.abs(delta) < 1) {
        refinedTau = bestTau + delta;
      }
    }
  }

  const freq = sampleRate / refinedTau;
  if (!Number.isFinite(freq) || freq < minFreq || freq > maxFreq) {
    return { freq: null, rms, confidence: 0 };
  }

  const confidence = Math.max(0, Math.min(1, 1 - cmndf[bestTau]));
  return { freq, rms, confidence };
}

export function analyzeTunerPitch(
  freq: number,
  {
    tuningMode = 'guitar' as TunerMode,
    lockedString = null as number | null,
    prevTargetMidi = null as number | null,
    prevStringNumber = null as number | null,
    targets = OPEN_STRING_TARGETS as readonly TunerStringTarget[],
  } = {},
): TunerAnalysisResult | null {
  if (!Number.isFinite(freq) || freq <= 0) return null;

  const midiFloat = 69 + 12 * Math.log2(freq / TUNER_A4_HZ);
  const heardMidi = Math.round(midiFloat);
  const heardPc = ((heardMidi % 12) + 12) % 12;
  const heardOctave = Math.floor(heardMidi / 12) - 1;

  let targetMidi: number;
  let targetFreq: number;
  let pc: number;
  let octave: number;
  let targetString: TunerStringTarget | null = null;

  if (tuningMode === 'chromatic') {
    if (prevTargetMidi !== null && Math.abs(midiFloat - prevTargetMidi) <= 0.55) {
      targetMidi = prevTargetMidi;
    } else {
      targetMidi = heardMidi;
    }
    targetFreq = TUNER_A4_HZ * Math.pow(2, (targetMidi - 69) / 12);
    pc = ((targetMidi % 12) + 12) % 12;
    octave = Math.floor(targetMidi / 12) - 1;
    targetString = targets.find((s) => s.midi === targetMidi) ?? null;
  } else {
    if (lockedString !== null) {
      targetString = targets.find((s) => s.stringNumber === Number(lockedString)) ?? null;
    }
    if (!targetString && targets.length > 0) {
      let best = targets[0];
      let bestDist = Math.abs(midiFloat - best.midi);
      for (let i = 1; i < targets.length; i++) {
        const candidate = targets[i];
        const dist = Math.abs(midiFloat - candidate.midi);
        if (dist < bestDist) {
          best = candidate;
          bestDist = dist;
        }
      }
      if (prevStringNumber !== null && best.stringNumber !== prevStringNumber) {
        const prevTarget = targets.find((s) => s.stringNumber === prevStringNumber);
        if (prevTarget && Math.abs(midiFloat - prevTarget.midi) - bestDist < 0.18) {
          best = prevTarget;
        }
      }
      targetString = best;
    }

    if (!targetString) return null;

    targetMidi = targetString.midi;
    targetFreq = targetString.freq;
    pc = targetString.pc;
    octave = targetString.octave;
  }

  const cents = (midiFloat - targetMidi) * 100;
  const clampedCents = Math.max(-50, Math.min(50, cents));
  const absCents = Math.abs(cents);
  const isInTune = absCents <= TUNER_IN_TUNE_CENTS;
  const status: TunerStatus = isInTune ? 'in-tune' : cents < 0 ? 'flat' : 'sharp';

  return {
    freq,
    targetFreq,
    targetMidi,
    pc,
    octave,
    cents,
    clampedCents,
    isOutOfScale: absCents > 50,
    status,
    isInTune,
    isClose: absCents <= TUNER_CLOSE_CENTS,
    stringNumber: targetString ? targetString.stringNumber : null,
    stringLabel: targetString ? targetString.label : null,
    stringShort: targetString ? targetString.shortName : null,
    heardMidi,
    heardPc,
    heardOctave,
  };
}

export class TunerPitchSmoother {
  private readonly windowSize: number;
  private readonly maxAgeMs: number;
  private readonly alpha: number;
  private history: Array<{ midi: number; timeMs: number }> = [];
  private smoothedMidi: number | null = null;
  private pendingJumpMidi: number | null = null;

  constructor({ windowSize = 5, maxAgeMs = 260, alpha = 0.32 } = {}) {
    this.windowSize = windowSize;
    this.maxAgeMs = maxAgeMs;
    this.alpha = alpha;
  }

  public reset(): void {
    this.history = [];
    this.smoothedMidi = null;
    this.pendingJumpMidi = null;
  }

  public push(freq: number, nowMs = performance.now()): number | null {
    if (!Number.isFinite(freq) || freq <= 0) return null;

    const midi = 69 + 12 * Math.log2(freq / TUNER_A4_HZ);
    this.history = this.history.filter((entry) => nowMs - entry.timeMs <= this.maxAgeMs);

    if (this.smoothedMidi !== null && Math.abs(midi - this.smoothedMidi) > 1.8) {
      if (this.pendingJumpMidi !== null && Math.abs(midi - this.pendingJumpMidi) < 0.7) {
        this.history = [{ midi, timeMs: nowMs }];
        this.smoothedMidi = midi;
        this.pendingJumpMidi = null;
        return freq;
      }
      this.pendingJumpMidi = midi;
      return TUNER_A4_HZ * Math.pow(2, (this.smoothedMidi - 69) / 12);
    }

    this.pendingJumpMidi = null;
    this.history.push({ midi, timeMs: nowMs });
    if (this.history.length > this.windowSize) {
      this.history.shift();
    }

    const sorted = this.history.map((h) => h.midi).sort((a, b) => a - b);
    const medianMidi = sorted[Math.floor(sorted.length / 2)];

    if (this.smoothedMidi === null) {
      this.smoothedMidi = medianMidi;
    } else {
      this.smoothedMidi += this.alpha * (medianMidi - this.smoothedMidi);
    }

    return TUNER_A4_HZ * Math.pow(2, (this.smoothedMidi - 69) / 12);
  }
}
