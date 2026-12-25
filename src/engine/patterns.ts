// Practice routine definitions, scale/pattern fret formulas, and sequence compiler

import { BPM_MAX, BPM_MIN } from '../data/presets';
import {
  STRINGS,
  STRINGS_LOW_TO_HIGH,
  formatPitchClass,
  getNoteAt,
  type AccidentalStyle,
  type FretNote,
} from './theory';

export type PatternCategory =
  | 'spider'
  | 'major-caged'
  | 'major-3nps'
  | 'minor-pentatonic'
  | 'major-pentatonic'
  | 'natural-minor';

export type PatternDirection = 'asc' | 'desc' | 'asc-desc';

export type ScalePlaybackOrder = 'linear' | 'sequenced';
export type ScaleSequencePattern = 'groups-of-3' | 'groups-of-4' | 'thirds';

export interface RoutineStep {
  readonly id: string;
  readonly title: string;
  readonly category: PatternCategory;
  readonly roots: readonly number[];
  readonly fingerPattern?: readonly number[];
  readonly startFret?: number;
  readonly direction: PatternDirection;
  readonly playbackOrder?: ScalePlaybackOrder;
  readonly sequencePattern?: ScaleSequencePattern;
  readonly repeats: number;
  readonly notes?: string;
}

export interface PracticeRoutine {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly tempoLevels: readonly number[];
  readonly steps: readonly RoutineStep[];
  readonly isBuiltIn?: boolean;
}

export interface PatternNote extends FretNote {
  readonly isRoot: boolean;
  readonly label: string;
  readonly finger?: number;
}

export interface PatternPosition {
  readonly stringNumber: number;
  readonly fret: number;
  readonly pc: number;
  readonly isRoot: boolean;
  readonly label: string;
}

export interface RoutineSegment {
  readonly segmentIndex: number;
  readonly stepId: string;
  readonly stepIndex: number;
  readonly stepTitle: string;
  readonly category: PatternCategory;
  readonly keyLabel: string;
  readonly keyIndex: number;
  readonly keyCount: number;
  readonly rootPc: number | null;
  readonly accidentalStyle: AccidentalStyle;
  readonly notes?: string;
  readonly playbackOrder?: ScalePlaybackOrder;
  readonly sequencePattern?: ScaleSequencePattern;
  readonly sequence: readonly PatternNote[];
  readonly patternPositions: readonly PatternPosition[];
  readonly minFret: number;
  readonly maxFret: number;
}

export interface PatternCategoryMeta {
  readonly id: PatternCategory;
  readonly label: string;
  readonly shortLabel: string;
  readonly isScale: boolean;
}

export const PATTERN_CATEGORIES: readonly PatternCategoryMeta[] = [
  { id: 'spider', label: 'Spider / Finger Warmup', shortLabel: 'Warmup', isScale: false },
  { id: 'major-caged', label: 'Major Scale (CAGED)', shortLabel: 'Major', isScale: true },
  { id: 'major-3nps', label: 'Major Scale (Ionian 3NPS)', shortLabel: '3NPS Major', isScale: true },
  {
    id: 'minor-pentatonic',
    label: 'Minor Pentatonic (Box 1)',
    shortLabel: 'Min Pent',
    isScale: true,
  },
  { id: 'major-pentatonic', label: 'Major Pentatonic', shortLabel: 'Maj Pent', isScale: true },
  {
    id: 'natural-minor',
    label: 'Natural Minor (Aeolian 3NPS)',
    shortLabel: 'Nat Minor',
    isScale: true,
  },
];

export const PATTERN_DIRECTION_OPTIONS: readonly {
  readonly value: PatternDirection;
  readonly label: string;
}[] = [
  { value: 'asc', label: 'Ascend' },
  { value: 'desc', label: 'Descend' },
  { value: 'asc-desc', label: 'Asc & Desc' },
];

export const SCALE_PLAYBACK_ORDER_OPTIONS: readonly {
  readonly value: ScalePlaybackOrder;
  readonly label: string;
}[] = [
  { value: 'linear', label: 'Linear' },
  { value: 'sequenced', label: 'Sequenced' },
];

export const SCALE_SEQUENCE_PATTERN_OPTIONS: readonly {
  readonly value: ScaleSequencePattern;
  readonly label: string;
  readonly shortLabel: string;
}[] = [
  { value: 'groups-of-3', label: '3s (1-2-3)', shortLabel: '3s' },
  { value: 'groups-of-4', label: '4s (1-2-3-4)', shortLabel: '4s' },
  { value: 'thirds', label: 'Thirds (1-3)', shortLabel: 'Thirds' },
];

export function getSequencePatternShortLabel(pattern?: ScaleSequencePattern): string {
  const match = SCALE_SEQUENCE_PATTERN_OPTIONS.find((opt) => opt.value === pattern);
  return match?.shortLabel ?? '3s';
}

export interface SpiderPreset {
  readonly label: string;
  readonly pattern: readonly number[];
}

export const SPIDER_PRESETS: readonly SpiderPreset[] = [
  { label: '1-4-2-3', pattern: [1, 4, 2, 3] },
  { label: '1-3-2-4', pattern: [1, 3, 2, 4] },
  { label: '1-2-3-4', pattern: [1, 2, 3, 4] },
  { label: '1-2-4-3', pattern: [1, 2, 4, 3] },
  { label: '4-3-2-1', pattern: [4, 3, 2, 1] },
];

export interface KeySequencePreset {
  readonly label: string;
  readonly roots: readonly number[];
}

export const KEY_SEQUENCE_PRESETS: readonly KeySequencePreset[] = [
  { label: 'G → E', roots: [7, 9, 11, 0, 2, 4] },
  { label: 'A · G · E', roots: [9, 7, 4] },
  { label: 'C Only', roots: [0] },
];

// Per-string fret offsets relative to the 6th-string root fret r.
// Ordered Low E (6) -> High e (1), matching STRINGS_LOW_TO_HIGH.
const SCALE_SHAPE_OFFSETS: Readonly<
  Record<Exclude<PatternCategory, 'spider'>, readonly (readonly number[])[]>
> = {
  'major-caged': [
    [0, 2],
    [-1, 0, 2],
    [-1, 1, 2],
    [-1, 1, 2],
    [0, 2],
    [-1, 0],
  ],
  'major-3nps': [
    [0, 2, 4],
    [0, 2, 4],
    [1, 2, 4],
    [1, 2, 4],
    [2, 4, 5],
    [2, 4, 5],
  ],
  'minor-pentatonic': [
    [0, 3],
    [0, 2],
    [0, 2],
    [0, 2],
    [0, 3],
    [0, 3],
  ],
  'major-pentatonic': [
    [0, 2],
    [-1, 2],
    [-1, 2],
    [-1, 1],
    [0, 2],
    [0, 2],
  ],
  'natural-minor': [
    [0, 2, 3],
    [0, 2, 3],
    [0, 2, 4],
    [0, 2, 4],
    [1, 3, 5],
    [2, 3, 5],
  ],
};

const SCALE_ALLOWS_OPEN_ROOT: Readonly<Record<Exclude<PatternCategory, 'spider'>, boolean>> = {
  'major-caged': false,
  'major-3nps': true,
  'minor-pentatonic': true,
  'major-pentatonic': false,
  'natural-minor': true,
};

const MAJOR_FLAT_ROOTS: ReadonlySet<number> = new Set([5, 10, 3, 8, 1, 6]); // F, Bb, Eb, Ab, Db, Gb
const MINOR_FLAT_ROOTS: ReadonlySet<number> = new Set([2, 7, 0, 5, 10, 3]); // D, G, C, F, Bb, Eb

export const DEFAULT_MORNING_ROUTINE: PracticeRoutine = {
  id: 'morning-warmup',
  name: 'Morning Warmup',
  description:
    'Finger warmup, G–E Major scales, Pentatonics, and C Ionian 3NPS across three tempos.',
  tempoLevels: [110, 176, 220],
  isBuiltIn: true,
  steps: [
    {
      id: 'morning-step-1',
      title: 'Loosen Up Fingers (1-4-2-3)',
      category: 'spider',
      roots: [],
      fingerPattern: [1, 4, 2, 3],
      startFret: 1,
      direction: 'asc-desc',
      repeats: 1,
      notes:
        'Go from Low E to High e and back playing frets 1, 4, 2, 3 per string (or edit to 1, 3, 2, 4).',
    },
    {
      id: 'morning-step-2',
      title: 'Major Scales (G → E)',
      category: 'major-caged',
      roots: [7, 9, 11, 0, 2, 4],
      direction: 'asc-desc',
      repeats: 1,
      notes: 'Run G, A, B, C, D, and E Major up the neck.',
    },
    {
      id: 'morning-step-3',
      title: 'Pentatonic Scales',
      category: 'minor-pentatonic',
      roots: [9, 7, 4],
      direction: 'asc-desc',
      repeats: 1,
      notes:
        'Classic Box 1 Minor Pentatonic shapes (A, G, E). Customize keys or switch to Major Pentatonic anytime.',
    },
    {
      id: 'morning-step-4',
      title: 'C Major (C Ionian) 3NPS',
      category: 'major-3nps',
      roots: [0],
      direction: 'asc-desc',
      repeats: 1,
      notes:
        '3-notes-per-string C Ionian pattern. All natural notes (C–D–E–F–G–A–B), starting on root C (8th fret, Low E).',
    },
  ],
};

function normalizePc(pc: number): number {
  return ((Math.round(pc) % 12) + 12) % 12;
}

export function getRootFretOnLowE(rootPc: number, allowOpen: boolean): number {
  const r0 = (((normalizePc(rootPc) - 4) % 12) + 12) % 12;
  if (r0 === 0 && !allowOpen) return 12;
  return r0;
}

export function getScaleAccidentalStyle(
  category: PatternCategory,
  rootPc: number,
  fallbackAccidentalStyle: AccidentalStyle = 'sharp',
): AccidentalStyle {
  if (category === 'spider') return fallbackAccidentalStyle;
  const pc = normalizePc(rootPc);
  if (category === 'minor-pentatonic' || category === 'natural-minor') {
    return MINOR_FLAT_ROOTS.has(pc) ? 'flat' : 'sharp';
  }
  return MAJOR_FLAT_ROOTS.has(pc) ? 'flat' : 'sharp';
}

export function getKeyLabel(
  category: PatternCategory,
  rootPc: number | null,
  accidentalStyle: AccidentalStyle,
  fingerPattern?: readonly number[],
): string {
  if (category === 'spider') {
    const pattern = normalizeFingerPattern(fingerPattern);
    return `Frets ${pattern.join('-')}`;
  }
  const pc = normalizePc(rootPc ?? 0);
  const noteName = formatPitchClass(pc, accidentalStyle);
  switch (category) {
    case 'major-caged':
      return `${noteName} Major`;
    case 'major-3nps':
      return pc === 0 ? 'C Major (Ionian) 3NPS' : `${noteName} Major (Ionian) 3NPS`;
    case 'minor-pentatonic':
      return `${noteName} Minor Pentatonic`;
    case 'major-pentatonic':
      return `${noteName} Major Pentatonic`;
    case 'natural-minor':
      return `${noteName} Natural Minor`;
  }
}

export function normalizeFingerPattern(pattern?: readonly number[]): number[] {
  if (!pattern || pattern.length !== 4) {
    return [1, 4, 2, 3];
  }
  const valid = pattern.every((n) => Number.isInteger(n) && n >= 1 && n <= 4);
  if (!valid) return [1, 4, 2, 3];
  return [...pattern];
}

function clampStartFret(value: number | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 1;
  return Math.min(9, Math.max(1, Math.round(value)));
}

function clampRepeats(value: number | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 1;
  return Math.min(8, Math.max(1, Math.round(value)));
}

function clampBpmValue(value: number): number {
  return Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(value)));
}

function buildSpiderNotes(
  fingerPattern: readonly number[],
  startFret: number,
  direction: PatternDirection,
  accidentalStyle: AccidentalStyle,
): PatternNote[] {
  const buildForStrings = (stringsList: typeof STRINGS_LOW_TO_HIGH): PatternNote[] => {
    const out: PatternNote[] = [];
    for (const str of stringsList) {
      for (const finger of fingerPattern) {
        const fret = startFret + finger - 1;
        const note = getNoteAt(str.number, fret);
        if (!note) continue;
        out.push({
          ...note,
          isRoot: finger === 1 && str.number === 6,
          label: formatPitchClass(note.pc, accidentalStyle),
          finger,
        });
      }
    }
    return out;
  };

  if (direction === 'asc') {
    return buildForStrings(STRINGS_LOW_TO_HIGH);
  }
  if (direction === 'desc') {
    return buildForStrings(STRINGS);
  }
  return [...buildForStrings(STRINGS_LOW_TO_HIGH), ...buildForStrings(STRINGS)];
}

function applyScaleSequence(
  orderedNotes: readonly PatternNote[],
  pattern: ScaleSequencePattern,
): PatternNote[] {
  const n = orderedNotes.length;
  const out: PatternNote[] = [];
  if (pattern === 'groups-of-3') {
    if (n < 3) return [...orderedNotes];
    for (let i = 0; i <= n - 3; i++) {
      out.push(orderedNotes[i], orderedNotes[i + 1], orderedNotes[i + 2]);
    }
    return out;
  }
  if (pattern === 'groups-of-4') {
    if (n < 4) return [...orderedNotes];
    for (let i = 0; i <= n - 4; i++) {
      out.push(orderedNotes[i], orderedNotes[i + 1], orderedNotes[i + 2], orderedNotes[i + 3]);
    }
    return out;
  }
  // thirds
  if (n < 3) return [...orderedNotes];
  for (let i = 0; i <= n - 3; i++) {
    out.push(orderedNotes[i], orderedNotes[i + 2]);
  }
  return out;
}

function buildScaleNotes(
  category: Exclude<PatternCategory, 'spider'>,
  rootPc: number,
  direction: PatternDirection,
  accidentalStyle: AccidentalStyle,
  playbackOrder: ScalePlaybackOrder = 'linear',
  sequencePattern: ScaleSequencePattern = 'groups-of-3',
): PatternNote[] {
  const normalizedRoot = normalizePc(rootPc);
  const rootFret = getRootFretOnLowE(normalizedRoot, SCALE_ALLOWS_OPEN_ROOT[category]);
  const offsetsByString = SCALE_SHAPE_OFFSETS[category];
  const baseNotes: PatternNote[] = [];

  for (let i = 0; i < STRINGS_LOW_TO_HIGH.length; i++) {
    const str = STRINGS_LOW_TO_HIGH[i];
    const offsets = offsetsByString[i];
    for (const offset of offsets) {
      const fret = rootFret + offset;
      if (fret < 0) continue;
      const note = getNoteAt(str.number, fret);
      if (!note) continue;
      baseNotes.push({
        ...note,
        isRoot: note.pc === normalizedRoot,
        label: formatPitchClass(note.pc, accidentalStyle),
      });
    }
  }

  if (playbackOrder === 'sequenced') {
    if (direction === 'asc') {
      return applyScaleSequence(baseNotes, sequencePattern);
    }
    if (direction === 'desc') {
      return applyScaleSequence([...baseNotes].reverse(), sequencePattern);
    }
    // Keep both complete halves so 3-note, 4-note, and 2-note rhythmic groupings stay aligned on the beat.
    return [
      ...applyScaleSequence(baseNotes, sequencePattern),
      ...applyScaleSequence([...baseNotes].reverse(), sequencePattern),
    ];
  }

  if (direction === 'asc') {
    return baseNotes;
  }
  if (direction === 'desc') {
    return [...baseNotes].reverse();
  }
  if (baseNotes.length <= 1) {
    return baseNotes;
  }
  return [...baseNotes, ...baseNotes.slice(0, -1).reverse()];
}

function deduplicatePositions(notes: readonly PatternNote[]): PatternPosition[] {
  const seen = new Set<string>();
  const positions: PatternPosition[] = [];
  for (const note of notes) {
    const key = `${note.stringNumber}:${note.fret}`;
    if (seen.has(key)) continue;
    seen.add(key);
    positions.push({
      stringNumber: note.stringNumber,
      fret: note.fret,
      pc: note.pc,
      isRoot: note.isRoot,
      label: note.label,
    });
  }
  return positions;
}

function repeatSequence(base: readonly PatternNote[], repeats: number): PatternNote[] {
  if (repeats <= 1) return [...base];
  const out: PatternNote[] = [];
  for (let i = 0; i < repeats; i++) {
    out.push(...base);
  }
  return out;
}

export function compileRoutineSegments(
  routine: PracticeRoutine,
  fallbackAccidentalStyle: AccidentalStyle = 'sharp',
): RoutineSegment[] {
  const segments: RoutineSegment[] = [];
  let segmentIndex = 0;

  routine.steps.forEach((step, stepIndex) => {
    const repeats = clampRepeats(step.repeats);

    if (step.category === 'spider') {
      const fingerPattern = normalizeFingerPattern(step.fingerPattern);
      const startFret = clampStartFret(step.startFret);
      const baseSeq = buildSpiderNotes(
        fingerPattern,
        startFret,
        step.direction,
        fallbackAccidentalStyle,
      );
      const sequence = repeatSequence(baseSeq, repeats);
      const patternPositions = deduplicatePositions(baseSeq);
      const frets = patternPositions.map((p) => p.fret);
      const minFret = frets.length > 0 ? Math.min(...frets) : startFret;
      const maxFret = frets.length > 0 ? Math.max(...frets) : startFret + 3;

      segments.push({
        segmentIndex: segmentIndex++,
        stepId: step.id,
        stepIndex,
        stepTitle: step.title,
        category: step.category,
        keyLabel: getKeyLabel(step.category, null, fallbackAccidentalStyle, fingerPattern),
        keyIndex: 0,
        keyCount: 1,
        rootPc: null,
        accidentalStyle: fallbackAccidentalStyle,
        notes: step.notes,
        sequence,
        patternPositions,
        minFret,
        maxFret,
      });
      return;
    }

    const scaleCategory = step.category;
    const roots = step.roots.length > 0 ? step.roots : [0];
    const playbackOrder: ScalePlaybackOrder =
      step.playbackOrder === 'sequenced' ? 'sequenced' : 'linear';
    const sequencePattern: ScaleSequencePattern | undefined =
      playbackOrder === 'sequenced' ? (step.sequencePattern ?? 'groups-of-3') : undefined;
    roots.forEach((rawRoot, keyIndex) => {
      const rootPc = normalizePc(rawRoot);
      const acc = getScaleAccidentalStyle(scaleCategory, rootPc, fallbackAccidentalStyle);
      const baseSeq = buildScaleNotes(
        scaleCategory,
        rootPc,
        step.direction,
        acc,
        playbackOrder,
        sequencePattern ?? 'groups-of-3',
      );
      const sequence = repeatSequence(baseSeq, repeats);
      const patternPositions = deduplicatePositions(baseSeq);
      const frets = patternPositions.map((p) => p.fret);
      const minFret = frets.length > 0 ? Math.min(...frets) : 0;
      const maxFret = frets.length > 0 ? Math.max(...frets) : 12;

      segments.push({
        segmentIndex: segmentIndex++,
        stepId: step.id,
        stepIndex,
        stepTitle: step.title,
        category: scaleCategory,
        keyLabel: getKeyLabel(scaleCategory, rootPc, acc),
        keyIndex,
        keyCount: roots.length,
        rootPc,
        accidentalStyle: acc,
        notes: step.notes,
        playbackOrder,
        ...(sequencePattern ? { sequencePattern } : {}),
        sequence,
        patternPositions,
        minFret,
        maxFret,
      });
    });
  });

  return segments;
}

export function estimateRoutineDurationSec(
  routine: PracticeRoutine,
  subdivision = 1,
  countInBars = 0,
  beatsPerBar = 4,
): number {
  const segments = compileRoutineSegments(routine);
  const totalNotes = segments.reduce((sum, seg) => sum + seg.sequence.length, 0);
  if (totalNotes === 0 || routine.tempoLevels.length === 0) return 0;

  const safeSubdiv = Math.max(1, subdivision);
  let totalSec = 0;
  for (const bpm of routine.tempoLevels) {
    const secPerStep = 60 / clampBpmValue(bpm) / safeSubdiv;
    const countInSteps = countInBars * beatsPerBar * safeSubdiv * segments.length;
    totalSec += (totalNotes + countInSteps) * secPerStep;
  }
  return Math.round(totalSec);
}

export function generateDefaultStepTitle(
  category: PatternCategory,
  roots: readonly number[],
  fingerPattern?: readonly number[],
): string {
  if (category === 'spider') {
    return `Loosen Up Fingers (${normalizeFingerPattern(fingerPattern).join('-')})`;
  }
  const activeRoots = roots.length > 0 ? roots : [0];
  const firstAcc = getScaleAccidentalStyle(category, activeRoots[0]);
  const lastAcc = getScaleAccidentalStyle(category, activeRoots[activeRoots.length - 1]);
  const firstLabel = formatPitchClass(normalizePc(activeRoots[0]), firstAcc);
  const lastLabel = formatPitchClass(normalizePc(activeRoots[activeRoots.length - 1]), lastAcc);

  const suffixMap: Record<Exclude<PatternCategory, 'spider'>, string> = {
    'major-caged': activeRoots.length > 1 ? 'Major Scales' : 'Major Scale',
    'major-3nps': activeRoots.length > 1 ? 'Major (Ionian) 3NPS' : 'Major (Ionian) 3NPS',
    'minor-pentatonic': activeRoots.length > 1 ? 'Minor Pentatonics' : 'Minor Pentatonic',
    'major-pentatonic': activeRoots.length > 1 ? 'Major Pentatonics' : 'Major Pentatonic',
    'natural-minor': activeRoots.length > 1 ? 'Natural Minors' : 'Natural Minor',
  };

  if (activeRoots.length === 1) {
    if (category === 'major-3nps' && normalizePc(activeRoots[0]) === 0) {
      return 'C Major (C Ionian) 3NPS';
    }
    return `${firstLabel} ${suffixMap[category]}`;
  }
  return `${suffixMap[category]} (${firstLabel} → ${lastLabel})`;
}

export function createRoutineId(prefix = 'routine'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

function isValidCategory(value: unknown): value is PatternCategory {
  return (
    value === 'spider' ||
    value === 'major-caged' ||
    value === 'major-3nps' ||
    value === 'minor-pentatonic' ||
    value === 'major-pentatonic' ||
    value === 'natural-minor'
  );
}

function isValidDirection(value: unknown): value is PatternDirection {
  return value === 'asc' || value === 'desc' || value === 'asc-desc';
}

function isValidPlaybackOrder(value: unknown): value is ScalePlaybackOrder {
  return value === 'linear' || value === 'sequenced';
}

function isValidSequencePattern(value: unknown): value is ScaleSequencePattern {
  return value === 'groups-of-3' || value === 'groups-of-4' || value === 'thirds';
}

export function sanitizeRoutine(raw: unknown): PracticeRoutine | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : null;
  const name = typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : null;
  if (!id || !name) return null;

  const rawTempos = Array.isArray(obj.tempoLevels) ? obj.tempoLevels : [];
  const tempoLevels = rawTempos
    .map((n) => Number(n))
    .filter((n) => Number.isFinite(n))
    .map(clampBpmValue);
  if (tempoLevels.length === 0) return null;

  const rawSteps = Array.isArray(obj.steps) ? obj.steps : [];
  const steps: RoutineStep[] = [];
  for (let i = 0; i < rawSteps.length; i++) {
    const s = rawSteps[i];
    if (!s || typeof s !== 'object') continue;
    const stepObj = s as Record<string, unknown>;
    const category = isValidCategory(stepObj.category) ? stepObj.category : null;
    if (!category) continue;

    const stepId =
      typeof stepObj.id === 'string' && stepObj.id.trim()
        ? stepObj.id.trim()
        : `${id}-step-${i + 1}`;
    const roots = Array.isArray(stepObj.roots)
      ? stepObj.roots
          .map((n) => Number(n))
          .filter((n) => Number.isFinite(n))
          .map(normalizePc)
      : [];
    const direction: PatternDirection = isValidDirection(stepObj.direction)
      ? stepObj.direction
      : 'asc-desc';
    const playbackOrder: ScalePlaybackOrder | undefined =
      category === 'spider'
        ? undefined
        : isValidPlaybackOrder(stepObj.playbackOrder)
          ? stepObj.playbackOrder
          : 'linear';
    const sequencePattern: ScaleSequencePattern | undefined =
      playbackOrder === 'sequenced'
        ? isValidSequencePattern(stepObj.sequencePattern)
          ? stepObj.sequencePattern
          : 'groups-of-3'
        : undefined;
    const fingerPattern =
      category === 'spider'
        ? normalizeFingerPattern(
            Array.isArray(stepObj.fingerPattern)
              ? stepObj.fingerPattern.map((n) => Number(n))
              : undefined,
          )
        : undefined;
    const startFret = category === 'spider' ? clampStartFret(Number(stepObj.startFret)) : undefined;
    const repeats = clampRepeats(Number(stepObj.repeats));
    const safeRoots = category === 'spider' ? [] : roots.length > 0 ? roots : [0];
    const title =
      typeof stepObj.title === 'string' && stepObj.title.trim()
        ? stepObj.title.trim()
        : generateDefaultStepTitle(category, safeRoots, fingerPattern);
    const notes =
      typeof stepObj.notes === 'string' && stepObj.notes.trim() ? stepObj.notes.trim() : undefined;

    steps.push({
      id: stepId,
      title,
      category,
      roots: safeRoots,
      ...(fingerPattern ? { fingerPattern } : {}),
      ...(startFret !== undefined ? { startFret } : {}),
      direction,
      ...(playbackOrder ? { playbackOrder } : {}),
      ...(sequencePattern ? { sequencePattern } : {}),
      repeats,
      ...(notes ? { notes } : {}),
    });
  }

  if (steps.length === 0) return null;

  const description =
    typeof obj.description === 'string' && obj.description.trim()
      ? obj.description.trim()
      : undefined;

  return {
    id,
    name,
    ...(description ? { description } : {}),
    tempoLevels,
    steps,
    ...(obj.isBuiltIn === true ? { isBuiltIn: true } : {}),
  };
}
