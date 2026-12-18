// Guitar fretboard note definitions, pitch math, and shuffled deck utilities

export const PITCH_CLASSES = [
  { pc: 0, sharp: 'C',  flat: 'C',  both: 'C',     isNatural: true },
  { pc: 1, sharp: 'C♯', flat: 'D♭', both: 'C♯/D♭', isNatural: false, asciiSharp: 'C#', asciiFlat: 'Db' },
  { pc: 2, sharp: 'D',  flat: 'D',  both: 'D',     isNatural: true },
  { pc: 3, sharp: 'D♯', flat: 'E♭', both: 'D♯/E♭', isNatural: false, asciiSharp: 'D#', asciiFlat: 'Eb' },
  { pc: 4, sharp: 'E',  flat: 'E',  both: 'E',     isNatural: true },
  { pc: 5, sharp: 'F',  flat: 'F',  both: 'F',     isNatural: true },
  { pc: 6, sharp: 'F♯', flat: 'G♭', both: 'F♯/G♭', isNatural: false, asciiSharp: 'F#', asciiFlat: 'Gb' },
  { pc: 7, sharp: 'G',  flat: 'G',  both: 'G',     isNatural: true },
  { pc: 8, sharp: 'G♯', flat: 'A♭', both: 'G♯/A♭', isNatural: false, asciiSharp: 'G#', asciiFlat: 'Ab' },
  { pc: 9, sharp: 'A',  flat: 'A',  both: 'A',     isNatural: true },
  { pc: 10, sharp: 'A♯', flat: 'B♭', both: 'A♯/B♭', isNatural: false, asciiSharp: 'A#', asciiFlat: 'Bb' },
  { pc: 11, sharp: 'B',  flat: 'B',  both: 'B',     isNatural: true },
];

// Ordered top-to-bottom as viewed on a standard fretboard diagram (1st string High e -> 6th string Low E)
export const STRINGS = [
  { number: 1, id: 's1', shortName: 'e', label: '1st · High e', openNote: 'E', openMidi: 64, thickness: 1.35, wound: false },
  { number: 2, id: 's2', shortName: 'B', label: '2nd · B',      openNote: 'B', openMidi: 59, thickness: 1.7,  wound: false },
  { number: 3, id: 's3', shortName: 'G', label: '3rd · G',      openNote: 'G', openMidi: 55, thickness: 2.1,  wound: false },
  { number: 4, id: 's4', shortName: 'D', label: '4th · D',      openNote: 'D', openMidi: 50, thickness: 2.6,  wound: true },
  { number: 5, id: 's5', shortName: 'A', label: '5th · A',      openNote: 'A', openMidi: 45, thickness: 3.1,  wound: true },
  { number: 6, id: 's6', shortName: 'E', label: '6th · Low E',  openNote: 'E', openMidi: 40, thickness: 3.65, wound: true },
];

// Selector order from 6th string (Low E) to 1st string (High e), matching how guitarists usually learn strings
export const STRINGS_LOW_TO_HIGH = [...STRINGS].reverse();

export const MAX_FRET = 12;
export const INLAY_SINGLE_FRETS = [3, 5, 7, 9];
export const INLAY_DOUBLE_FRETS = [12];
export const MARKER_FRETS = new Set([...INLAY_SINGLE_FRETS, ...INLAY_DOUBLE_FRETS]);

export function getStringByNumber(stringNumber) {
  return STRINGS.find((s) => s.number === Number(stringNumber));
}

export function getNoteAt(stringNumber, fret) {
  const str = getStringByNumber(stringNumber);
  if (!str) return null;
  const midi = str.openMidi + fret;
  const pc = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  const freq = 440 * Math.pow(2, (midi - 69) / 12);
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

export function formatPitchClass(pc, accidentalStyle = 'sharp') {
  const info = PITCH_CLASSES[((pc % 12) + 12) % 12];
  if (info.isNatural) return info.sharp;
  if (accidentalStyle === 'flat') return info.flat;
  if (accidentalStyle === 'both') return info.both;
  return info.sharp;
}

export function formatNote(note, accidentalStyle = 'sharp') {
  return formatPitchClass(note.pc, accidentalStyle);
}

/**
 * Returns all valid frets on a given string matching a pitch class,
 * respecting whether Fret 0 (Open) is included in the active range.
 * For example, if includeOpen is true, E on the 6th string matches both fret 0 and fret 12.
 */
export function getMatchingFretsOnString(stringNumber, targetPc, includeOpen = true) {
  const minFret = includeOpen ? 0 : 1;
  const matches = [];
  for (let fret = minFret; fret <= MAX_FRET; fret++) {
    const note = getNoteAt(stringNumber, fret);
    if (note && note.pc === targetPc) {
      matches.push(fret);
    }
  }
  return matches;
}

/**
 * Builds the candidate pool of fretboard positions for the active string selection and filters.
 * selectedStrings: iterable of string numbers (1..6)
 * selectedString: legacy single-string number (1..6) or 'all', used when selectedStrings is omitted
 * noteFilter: 'all' | 'naturals' | 'accidentals' | 'markers'
 * includeOpen: boolean (whether Fret 0 is included alongside Frets 1..12)
 */
export function buildNotePool({ selectedStrings, selectedString = 6, noteFilter = 'all', includeOpen = true }) {
  const targets = new Set(
    selectedStrings ?? (selectedString === 'all' ? STRINGS.map((str) => str.number) : [Number(selectedString)])
  );

  const minFret = includeOpen ? 0 : 1;
  const pool = [];

  for (const str of STRINGS_LOW_TO_HIGH) {
    if (!targets.has(str.number)) continue;
    for (let fret = minFret; fret <= MAX_FRET; fret++) {
      const note = getNoteAt(str.number, fret);
      if (noteFilter === 'naturals' && !note.isNatural) continue;
      if (noteFilter === 'accidentals' && note.isNatural) continue;
      if (noteFilter === 'markers' && !MARKER_FRETS.has(fret)) continue;
      pool.push(note);
    }
  }
  return pool;
}

/**
 * Parses typed user note input (e.g. "F#", "gb", "c♯", "bb", "a") into pitch class 0..11, or null if invalid.
 */
export function parseNoteInput(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/\s+/g, '');
  if (!cleaned) return null;

  const letter = cleaned[0].toUpperCase();
  const baseMap = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  if (!(letter in baseMap)) return null;

  let pc = baseMap[letter];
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

/**
 * Shuffled deck that guarantees every item in the pool is visited once per cycle
 * in random order without back-to-back repeats across cycle boundaries.
 */
export class ShuffledDeck {
  constructor(items = []) {
    this.setItems(items);
  }

  setItems(items) {
    this.source = [...items];
    this.queue = [];
    this.lastKey = null;
    this.round = 1;
    this.indexInRound = 0;
    this._refill(true);
  }

  _itemKey(item) {
    return `${item.stringNumber}:${item.fret}`;
  }

  _refill(isInitial = false) {
    if (this.source.length === 0) {
      this.queue = [];
      return;
    }
    const copy = [...this.source];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    // Prevent consecutive identical item across cycle boundary when pool has > 1 item
    if (copy.length > 1 && this.lastKey && this._itemKey(copy[0]) === this.lastKey) {
      const swapIdx = 1 + Math.floor(Math.random() * (copy.length - 1));
      [copy[0], copy[swapIdx]] = [copy[swapIdx], copy[0]];
    }
    this.queue = copy;
    if (!isInitial) {
      this.round += 1;
    }
    this.indexInRound = 0;
  }

  next() {
    if (this.source.length === 0) return null;
    if (this.queue.length === 0) {
      this._refill(false);
    }
    const item = this.queue.shift();
    this.indexInRound += 1;
    this.lastKey = this._itemKey(item);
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
export const TUNER_MIN_FREQ = 55; // A1, comfortably below E2 (82.41 Hz) while rejecting mains hum
export const TUNER_MAX_FREQ = 1200; // Above 22nd fret on High e
export const TUNER_IN_TUNE_CENTS = 5;
export const TUNER_CLOSE_CENTS = 15;

export const OPEN_STRING_TARGETS = STRINGS_LOW_TO_HIGH.map((str) => {
  const open = getNoteAt(str.number, 0);
  return {
    stringNumber: str.number,
    shortName: str.shortName,
    label: str.label,
    midi: open.midi,
    pc: open.pc,
    octave: open.octave,
    freq: open.freq,
    displayName: `${str.shortName}${open.octave}`,
  };
});

/**
 * Allocates reusable typed-array scratch buffers for zero-GC real-time YIN pitch detection.
 */
export function createYinWorkBuffers(bufferSize = 4096) {
  const half = Math.ceil(bufferSize / 2) + 2;
  return {
    centered: new Float32Array(bufferSize),
    diff: new Float32Array(half),
    cmndf: new Float32Array(half),
  };
}

/**
 * Time-domain YIN monophonic fundamental pitch detector (de Cheveigné & Kawahara, 2002).
 * Accurately resolves guitar fundamentals (including Low E2 = 82.41 Hz with strong harmonics
 * or attenuated fundamental on laptop/phone mics) without octave jumping.
 */
export function detectPitchYin(
  samples,
  sampleRate,
  {
    minFreq = TUNER_MIN_FREQ,
    maxFreq = TUNER_MAX_FREQ,
    rmsThreshold = 0.0065,
    yinThreshold = 0.15,
    maxYinFallback = 0.3,
    workBuffers = null,
  } = {}
) {
  const n = samples?.length ?? 0;
  if (!n || !sampleRate || n < 64) {
    return { freq: null, rms: 0, confidence: 0 };
  }

  const centered =
    workBuffers?.centered && workBuffers.centered.length >= n
      ? workBuffers.centered
      : new Float32Array(n);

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
    workBuffers?.diff && workBuffers.diff.length >= needed
      ? workBuffers.diff
      : new Float32Array(needed);
  const cmndf =
    workBuffers?.cmndf && workBuffers.cmndf.length >= needed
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

  // Step 4: Absolute threshold — first dip below yinThreshold prevents sub-octave errors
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

  // Fallback: pick earliest interior local minimum near global minimum if still periodic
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

  // Step 5: Parabolic interpolation around bestTau on raw difference function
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

/**
 * Maps a detected frequency (Hz) to either the target guitar string (Standard EADGBE,
 * auto-detected or manually locked) or nearest chromatic semitone, returning cents deviation.
 */
export function analyzeTunerPitch(
  freq,
  {
    tuningMode = 'guitar',
    lockedString = null,
    prevTargetMidi = null,
    prevStringNumber = null,
  } = {}
) {
  if (!Number.isFinite(freq) || freq <= 0) return null;

  const midiFloat = 69 + 12 * Math.log2(freq / TUNER_A4_HZ);
  const heardMidi = Math.round(midiFloat);
  const heardPc = ((heardMidi % 12) + 12) % 12;
  const heardOctave = Math.floor(heardMidi / 12) - 1;

  let targetMidi;
  let targetFreq;
  let pc;
  let octave;
  let targetString = null;

  if (tuningMode === 'chromatic') {
    if (prevTargetMidi !== null && Math.abs(midiFloat - prevTargetMidi) <= 0.55) {
      targetMidi = prevTargetMidi;
    } else {
      targetMidi = heardMidi;
    }
    targetFreq = TUNER_A4_HZ * Math.pow(2, (targetMidi - 69) / 12);
    pc = ((targetMidi % 12) + 12) % 12;
    octave = Math.floor(targetMidi / 12) - 1;
    targetString = OPEN_STRING_TARGETS.find((s) => s.midi === targetMidi) || null;
  } else {
    if (lockedString !== null) {
      targetString =
        OPEN_STRING_TARGETS.find((s) => s.stringNumber === Number(lockedString)) || null;
    }
    if (!targetString) {
      let best = OPEN_STRING_TARGETS[0];
      let bestDist = Math.abs(midiFloat - best.midi);
      for (let i = 1; i < OPEN_STRING_TARGETS.length; i++) {
        const candidate = OPEN_STRING_TARGETS[i];
        const dist = Math.abs(midiFloat - candidate.midi);
        if (dist < bestDist) {
          best = candidate;
          bestDist = dist;
        }
      }
      // Hysteresis prevents string flicker halfway between two adjacent open strings
      if (prevStringNumber !== null && best.stringNumber !== prevStringNumber) {
        const prevTarget = OPEN_STRING_TARGETS.find((s) => s.stringNumber === prevStringNumber);
        if (prevTarget && Math.abs(midiFloat - prevTarget.midi) - bestDist < 0.18) {
          best = prevTarget;
        }
      }
      targetString = best;
    }

    targetMidi = targetString.midi;
    targetFreq = targetString.freq;
    pc = targetString.pc;
    octave = targetString.octave;
  }

  const cents = (midiFloat - targetMidi) * 100;
  const clampedCents = Math.max(-50, Math.min(50, cents));
  const absCents = Math.abs(cents);
  const isInTune = absCents <= TUNER_IN_TUNE_CENTS;
  const status = isInTune ? 'in-tune' : cents < 0 ? 'flat' : 'sharp';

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

/**
 * Filters single-frame transient pitch spikes via 5-sample median + 2-frame jump confirmation
 * and applies exponential smoothing for a responsive, jitter-free tuner needle.
 */
export class TunerPitchSmoother {
  constructor({ windowSize = 5, maxAgeMs = 260, alpha = 0.32 } = {}) {
    this.windowSize = windowSize;
    this.maxAgeMs = maxAgeMs;
    this.alpha = alpha;
    this.reset();
  }

  reset() {
    this.history = [];
    this.smoothedMidi = null;
    this.pendingJumpMidi = null;
  }

  push(freq, nowMs = performance.now()) {
    if (!Number.isFinite(freq) || freq <= 0) return null;

    const midi = 69 + 12 * Math.log2(freq / TUNER_A4_HZ);
    this.history = this.history.filter((entry) => nowMs - entry.timeMs <= this.maxAgeMs);

    if (this.smoothedMidi !== null && Math.abs(midi - this.smoothedMidi) > 1.8) {
      if (this.pendingJumpMidi !== null && Math.abs(midi - this.pendingJumpMidi) < 0.7) {
        // Confirmed new note/string pluck — snap immediately without sluggish needle travel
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
