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
