import { describe, expect, it } from 'vitest';
import {
  ShuffledDeck,
  TunerPitchSmoother,
  analyzeTunerPitch,
  buildNotePool,
  createYinWorkBuffers,
  detectPitchYin,
  formatFretLabel,
  formatNote,
  formatPitchClass,
  getMatchingFretsOnString,
  getNoteAt,
  getTempoMarking,
  midiToFreq,
  ordinal,
  parseNoteInput,
} from './theory';

function generateSineWave(freq: number, sampleRate: number, length: number): Float32Array {
  const samples = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    samples[i] = 0.5 * Math.sin((2 * Math.PI * freq * i) / sampleRate);
  }
  return samples;
}

describe('ordinal', () => {
  it('formats standard guitar string ordinals', () => {
    expect(ordinal(1)).toBe('1st');
    expect(ordinal(2)).toBe('2nd');
    expect(ordinal(3)).toBe('3rd');
    expect(ordinal(4)).toBe('4th');
    expect(ordinal(6)).toBe('6th');
  });
});

describe('getTempoMarking', () => {
  it('returns the expected marking across tempo boundaries', () => {
    expect(getTempoMarking(59)).toBe('Largo');
    expect(getTempoMarking(60)).toBe('Adagio');
    expect(getTempoMarking(75)).toBe('Adagio');
    expect(getTempoMarking(76)).toBe('Andante');
    expect(getTempoMarking(95)).toBe('Andante');
    expect(getTempoMarking(96)).toBe('Moderato');
    expect(getTempoMarking(119)).toBe('Moderato');
    expect(getTempoMarking(120)).toBe('Allegro');
    expect(getTempoMarking(155)).toBe('Allegro');
    expect(getTempoMarking(156)).toBe('Vivace');
    expect(getTempoMarking(175)).toBe('Vivace');
    expect(getTempoMarking(176)).toBe('Presto');
    expect(getTempoMarking(220)).toBe('Presto');
  });
});

describe('midiToFreq', () => {
  it('converts standard MIDI note numbers to frequencies', () => {
    expect(midiToFreq(69)).toBeCloseTo(440, 5);
    expect(midiToFreq(40)).toBeCloseTo(82.4069, 3);
    expect(midiToFreq(64)).toBeCloseTo(329.6276, 3);
  });
});

describe('getNoteAt', () => {
  it('returns open string notes and 12th fret octaves', () => {
    const lowE = getNoteAt(6, 0);
    expect(lowE).not.toBeNull();
    expect(lowE?.sharp).toBe('E');
    expect(lowE?.octave).toBe(2);
    expect(lowE?.midi).toBe(40);
    expect(lowE?.isNatural).toBe(true);

    const octaveE = getNoteAt(6, 12);
    expect(octaveE?.sharp).toBe('E');
    expect(octaveE?.octave).toBe(3);
    expect(octaveE?.midi).toBe(52);
    expect(octaveE?.freq).toBeCloseTo((lowE?.freq ?? 0) * 2, 5);
  });

  it('returns accidental metadata and null for invalid string numbers', () => {
    const fSharp = getNoteAt(6, 2);
    expect(fSharp?.isNatural).toBe(false);
    expect(fSharp?.sharp).toBe('F♯');
    expect(fSharp?.flat).toBe('G♭');
    expect(fSharp?.both).toBe('F♯/G♭');

    expect(getNoteAt(0, 0)).toBeNull();
    expect(getNoteAt(7, 3)).toBeNull();
  });
});

describe('formatting helpers', () => {
  it('formats pitch classes and handles negative/wrap-around values', () => {
    expect(formatPitchClass(0, 'sharp')).toBe('C');
    expect(formatPitchClass(0, 'flat')).toBe('C');
    expect(formatPitchClass(1, 'sharp')).toBe('C♯');
    expect(formatPitchClass(1, 'flat')).toBe('D♭');
    expect(formatPitchClass(1, 'both')).toBe('C♯/D♭');
    expect(formatPitchClass(-1, 'sharp')).toBe('B');
    expect(formatPitchClass(13, 'flat')).toBe('D♭');
  });

  it('formats FretNote objects and fret labels', () => {
    const note = getNoteAt(5, 1)!;
    expect(formatNote(note, 'sharp')).toBe('A♯');
    expect(formatNote(note, 'flat')).toBe('B♭');
    expect(formatNote(note, 'both')).toBe('A♯/B♭');

    expect(formatFretLabel(0)).toBe('Open (Fret 0)');
    expect(formatFretLabel(5)).toBe('Fret 5');
  });
});

describe('getMatchingFretsOnString', () => {
  it('returns both open and 12th fret for octave notes when includeOpen is true', () => {
    expect(getMatchingFretsOnString(6, 4, true)).toEqual([0, 12]);
    expect(getMatchingFretsOnString(6, 4, false)).toEqual([12]);
  });

  it('returns a single matching fret for non-open pitch classes', () => {
    expect(getMatchingFretsOnString(6, 7, true)).toEqual([3]);
    expect(getMatchingFretsOnString(5, 0, false)).toEqual([3]);
  });
});

describe('buildNotePool', () => {
  it('filters notes by string selection, open strings, and noteFilter', () => {
    expect(buildNotePool({ selectedStrings: [] })).toEqual([]);
    expect(buildNotePool({ selectedStrings: [6], includeOpen: true })).toHaveLength(13);
    expect(buildNotePool({ selectedStrings: [6], includeOpen: false })).toHaveLength(12);
    expect(buildNotePool({ selectedStrings: [6, 5], includeOpen: false })).toHaveLength(24);

    const naturals = buildNotePool({
      selectedStrings: [6],
      noteFilter: 'naturals',
      includeOpen: false,
    });
    expect(naturals).toHaveLength(7);
    expect(naturals.every((n) => n.isNatural)).toBe(true);

    const accidentals = buildNotePool({
      selectedStrings: [6],
      noteFilter: 'accidentals',
      includeOpen: false,
    });
    expect(accidentals).toHaveLength(5);
    expect(accidentals.every((n) => !n.isNatural)).toBe(true);

    const markers = buildNotePool({
      selectedStrings: [6],
      noteFilter: 'markers',
      includeOpen: true,
    });
    expect(markers.map((n) => n.fret)).toEqual([3, 5, 7, 9, 12]);
  });
});

describe('parseNoteInput', () => {
  it('parses natural notes, sharps, flats, and ignores whitespace', () => {
    expect(parseNoteInput('C')).toBe(0);
    expect(parseNoteInput(' a ')).toBe(9);
    expect(parseNoteInput('F#')).toBe(6);
    expect(parseNoteInput('F♯')).toBe(6);
    expect(parseNoteInput('fs')).toBe(6);
    expect(parseNoteInput('Gb')).toBe(6);
    expect(parseNoteInput('G♭')).toBe(6);
    expect(parseNoteInput('BB')).toBe(10);
    expect(parseNoteInput('C b')).toBe(11);
    expect(parseNoteInput('B#')).toBe(0);
  });

  it('returns null for invalid inputs', () => {
    expect(parseNoteInput('')).toBeNull();
    expect(parseNoteInput('   ')).toBeNull();
    expect(parseNoteInput('H')).toBeNull();
    expect(parseNoteInput('C##')).toBeNull();
    expect(parseNoteInput('A2')).toBeNull();
  });
});

describe('ShuffledDeck', () => {
  it('returns null when empty', () => {
    const deck = new ShuffledDeck([]);
    expect(deck.next()).toBeNull();
  });

  it('draws every unique item once per round and avoids immediate repeats across rounds', () => {
    const pool = buildNotePool({ selectedStrings: [6], includeOpen: false });
    const deck = new ShuffledDeck(pool);

    const round1Keys: string[] = [];
    for (let i = 0; i < pool.length; i++) {
      const draw = deck.next()!;
      expect(draw.round).toBe(1);
      expect(draw.indexInRound).toBe(i + 1);
      expect(draw.totalInRound).toBe(pool.length);
      round1Keys.push(`${draw.item.stringNumber}:${draw.item.fret}`);
    }
    expect(new Set(round1Keys).size).toBe(pool.length);

    const firstOfRound2 = deck.next()!;
    expect(firstOfRound2.round).toBe(2);
    expect(firstOfRound2.indexInRound).toBe(1);
    expect(`${firstOfRound2.item.stringNumber}:${firstOfRound2.item.fret}`).not.toBe(
      round1Keys[round1Keys.length - 1],
    );
  });
});

describe('detectPitchYin', () => {
  const sampleRate = 44100;
  const bufferSize = 4096;

  it('returns null frequency for silence and short buffers', () => {
    const silence = new Float32Array(bufferSize);
    expect(detectPitchYin(silence, sampleRate).freq).toBeNull();

    const short = new Float32Array(32);
    expect(detectPitchYin(short, sampleRate).freq).toBeNull();
  });

  it.each([82.41, 110, 440])(
    'detects %f Hz pure sine wave accurately with and without work buffers',
    (targetFreq) => {
      const wave = generateSineWave(targetFreq, sampleRate, bufferSize);

      const withoutBuf = detectPitchYin(wave, sampleRate);
      expect(withoutBuf.freq).not.toBeNull();
      expect(Math.abs((withoutBuf.freq ?? 0) - targetFreq)).toBeLessThanOrEqual(0.5);
      expect(withoutBuf.confidence).toBeGreaterThan(0.9);

      const workBuffers = createYinWorkBuffers(bufferSize);
      const withBuf = detectPitchYin(wave, sampleRate, { workBuffers });
      expect(withBuf.freq).not.toBeNull();
      expect(Math.abs((withBuf.freq ?? 0) - targetFreq)).toBeLessThanOrEqual(0.5);
      expect(withBuf.confidence).toBeGreaterThan(0.9);
    },
  );
});

describe('analyzeTunerPitch', () => {
  it('returns null for invalid frequencies', () => {
    expect(analyzeTunerPitch(0)).toBeNull();
    expect(analyzeTunerPitch(-100)).toBeNull();
    expect(analyzeTunerPitch(Number.NaN)).toBeNull();
  });

  it('auto-selects nearest string and reports tuning status in guitar mode', () => {
    const inTune = analyzeTunerPitch(82.41)!;
    expect(inTune.stringNumber).toBe(6);
    expect(inTune.status).toBe('in-tune');
    expect(inTune.isInTune).toBe(true);
    expect(inTune.isClose).toBe(true);

    const flat = analyzeTunerPitch(81.5)!;
    expect(flat.stringNumber).toBe(6);
    expect(flat.status).toBe('flat');
    expect(flat.cents).toBeLessThan(-5);

    const sharp = analyzeTunerPitch(83.5)!;
    expect(sharp.stringNumber).toBe(6);
    expect(sharp.status).toBe('sharp');
    expect(sharp.cents).toBeGreaterThan(5);

    const farOff = analyzeTunerPitch(92)!;
    expect(farOff.isOutOfScale).toBe(true);
    expect(farOff.clampedCents).toBe(50);

    const locked = analyzeTunerPitch(110, { lockedString: 6 })!;
    expect(locked.stringNumber).toBe(6);
    expect(locked.status).toBe('sharp');
    expect(locked.isOutOfScale).toBe(true);
  });

  it('tracks nearest pitch class in chromatic mode', () => {
    const res = analyzeTunerPitch(440, { tuningMode: 'chromatic' })!;
    expect(res.targetMidi).toBe(69);
    expect(res.pc).toBe(9);
    expect(res.octave).toBe(4);
    expect(res.isInTune).toBe(true);
  });
});

describe('TunerPitchSmoother', () => {
  it('returns null for invalid frequencies', () => {
    const smoother = new TunerPitchSmoother();
    expect(smoother.push(0, 0)).toBeNull();
    expect(smoother.push(Number.NaN, 10)).toBeNull();
  });

  it('smooths minor jitter, filters single-frame octave outliers, accepts sustained jumps, and resets', () => {
    const smoother = new TunerPitchSmoother();
    expect(smoother.push(110, 0)).toBeCloseTo(110, 2);

    const jittered = smoother.push(111.5, 40)!;
    expect(jittered).toBeGreaterThanOrEqual(110);
    expect(jittered).toBeLessThan(111.5);

    // Single-frame octave jump should be rejected
    const afterOutlier = smoother.push(220, 80)!;
    expect(afterOutlier).toBeCloseTo(jittered, 2);

    // Consistent second frame at 220 Hz should be accepted
    const afterConfirm = smoother.push(220, 120)!;
    expect(afterConfirm).toBeCloseTo(220, 2);

    // Reset clears internal state so next reading jumps immediately
    smoother.reset();
    expect(smoother.push(82.41, 200)).toBeCloseTo(82.41, 2);
  });
});
