import {
  PITCH_CLASSES,
  midiToFreq,
  ordinal,
  type AccidentalStyle,
  type NoteFilter,
  type TunerMode,
  type TunerStringTarget,
} from '../engine/theory';

export type AppView = 'practice' | 'learn' | 'test' | 'tuner' | 'metronome';
export type QuizType = 'mixed' | 'fret-to-note' | 'note-to-fret';
export type TuningPresetId = 'standard' | 'dropd' | 'halfdown' | 'openg';
export type TimeSignatureId = '4/4' | '3/4' | '6/8' | '2/4';
export type SubdivisionValue = 1 | 2 | 3;
export type FretboardWoodId = 'ebony' | 'rosewood' | 'pau-ferro' | 'roasted-maple' | 'maple';

export interface FretboardWoodOption {
  readonly id: FretboardWoodId;
  readonly label: string;
  readonly swatch: string;
}

export const DEFAULT_FRETBOARD_WOOD: FretboardWoodId = 'rosewood';

export const FRETBOARD_WOOD_OPTIONS: readonly FretboardWoodOption[] = [
  {
    id: 'ebony',
    label: 'Ebony',
    swatch: 'linear-gradient(135deg, #2c2f36 0%, #14161a 55%, #090a0c 100%)',
  },
  {
    id: 'rosewood',
    label: 'Rosewood',
    swatch: 'linear-gradient(135deg, #4b2f23 0%, #2b1a13 55%, #1a0f0a 100%)',
  },
  {
    id: 'pau-ferro',
    label: 'Pau Ferro',
    swatch: 'linear-gradient(135deg, #7c4c33 0%, #563220 55%, #3a2014 100%)',
  },
  {
    id: 'roasted-maple',
    label: 'Roasted Maple',
    swatch: 'linear-gradient(135deg, #ab7444 0%, #83542d 55%, #5e391b 100%)',
  },
  {
    id: 'maple',
    label: 'Maple',
    swatch: 'linear-gradient(135deg, #e2c18a 0%, #c69a5d 55%, #a4793f 100%)',
  },
];

export function isFretboardWoodId(value: unknown): value is FretboardWoodId {
  return FRETBOARD_WOOD_OPTIONS.some((option) => option.id === value);
}

export interface AppTabItem {
  readonly id: AppView;
  readonly label: string;
  readonly dotClass: string;
  readonly brandTag: string;
}

export const APP_TABS: readonly AppTabItem[] = [
  {
    id: 'practice',
    label: 'Practice',
    dotClass: 'bg-coral shadow-[0_0_8px_var(--color-coral)]',
    brandTag: 'Practice Routines',
  },
  {
    id: 'learn',
    label: 'Learn',
    dotClass: 'bg-amber shadow-[0_0_8px_var(--color-amber)]',
    brandTag: 'Frets 0–12',
  },
  {
    id: 'test',
    label: 'Test',
    dotClass: 'bg-cyan shadow-[0_0_8px_var(--color-cyan)]',
    brandTag: 'Frets 0–12',
  },
  {
    id: 'tuner',
    label: 'Tuner',
    dotClass: 'bg-violet shadow-[0_0_8px_var(--color-violet)]',
    brandTag: 'Guitar Tuner',
  },
  {
    id: 'metronome',
    label: 'Metronome',
    dotClass: 'bg-emerald shadow-[0_0_8px_var(--color-emerald)]',
    brandTag: 'Metronome',
  },
];

export interface DurationPreset {
  readonly shortLabel: string;
  readonly ms: number;
  readonly readout: string;
}

export const FLASH_PACE_PRESETS: readonly DurationPreset[] = [
  { shortLabel: '5s', ms: 5000, readout: '5.0s · Relaxed' },
  { shortLabel: '3s', ms: 3000, readout: '3.0s · Slow' },
  { shortLabel: '1.7s', ms: 1700, readout: '1.7s · Medium' },
  { shortLabel: '1s', ms: 1000, readout: '1.0s · Fast' },
  { shortLabel: '.65s', ms: 650, readout: '0.65s · Blitz' },
];

export const RECALL_DELAY_PRESETS: readonly DurationPreset[] = [
  { shortLabel: 'Off', ms: 0, readout: 'Off' },
  { shortLabel: '1.5s', ms: 1500, readout: '1.5s' },
  { shortLabel: '2.5s', ms: 2500, readout: '2.5s' },
  { shortLabel: '4s', ms: 4000, readout: '4.0s' },
];

export const NOTE_FILTER_OPTIONS: readonly {
  readonly value: NoteFilter;
  readonly label: string;
}[] = [
  { value: 'all', label: 'All 12' },
  { value: 'naturals', label: 'Naturals' },
  { value: 'accidentals', label: '♯ / ♭' },
  { value: 'markers', label: 'Markers' },
];

export const ACCIDENTAL_OPTIONS: readonly {
  readonly value: AccidentalStyle;
  readonly label: string;
}[] = [
  { value: 'sharp', label: '♯' },
  { value: 'flat', label: '♭' },
];

export const QUIZ_TYPE_OPTIONS: readonly { readonly value: QuizType; readonly label: string }[] = [
  { value: 'mixed', label: 'Mixed' },
  { value: 'fret-to-note', label: 'Fret → Note' },
  { value: 'note-to-fret', label: 'Note → Fret' },
];

export const TUNER_MODE_OPTIONS: readonly { readonly value: TunerMode; readonly label: string }[] =
  [
    { value: 'guitar', label: 'Guitar Strings' },
    { value: 'chromatic', label: 'Chromatic' },
  ];

function makeTarget(stringNumber: number, shortName: string, midi: number): TunerStringTarget {
  const pc = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  return {
    stringNumber,
    shortName,
    label: `${ordinal(stringNumber)} · ${shortName}`,
    ordinal: ordinal(stringNumber),
    midi,
    pc,
    octave,
    freq: midiToFreq(midi),
    displayName: `${shortName}${octave}`,
  };
}

export interface TuningPreset {
  readonly id: TuningPresetId;
  readonly shortLabel: string;
  readonly fullLabel: string;
  readonly strings: readonly TunerStringTarget[];
}

export const TUNING_PRESETS: readonly TuningPreset[] = [
  {
    id: 'standard',
    shortLabel: 'Standard (E A D G B e)',
    fullLabel: 'Standard (E A D G B e)',
    strings: [
      makeTarget(6, 'E', 40),
      makeTarget(5, 'A', 45),
      makeTarget(4, 'D', 50),
      makeTarget(3, 'G', 55),
      makeTarget(2, 'B', 59),
      makeTarget(1, 'e', 64),
    ],
  },
  {
    id: 'dropd',
    shortLabel: 'Drop D',
    fullLabel: 'Drop D (D A D G B e)',
    strings: [
      makeTarget(6, 'D', 38),
      makeTarget(5, 'A', 45),
      makeTarget(4, 'D', 50),
      makeTarget(3, 'G', 55),
      makeTarget(2, 'B', 59),
      makeTarget(1, 'e', 64),
    ],
  },
  {
    id: 'halfdown',
    shortLabel: 'Half-Step Down (E♭)',
    fullLabel: 'Half-Step Down (E♭ A♭ D♭ G♭ B♭ e♭)',
    strings: [
      makeTarget(6, 'E♭', 39),
      makeTarget(5, 'A♭', 44),
      makeTarget(4, 'D♭', 49),
      makeTarget(3, 'G♭', 54),
      makeTarget(2, 'B♭', 58),
      makeTarget(1, 'e♭', 63),
    ],
  },
  {
    id: 'openg',
    shortLabel: 'Open G',
    fullLabel: 'Open G (D G D G B D)',
    strings: [
      makeTarget(6, 'D', 38),
      makeTarget(5, 'G', 43),
      makeTarget(4, 'D', 50),
      makeTarget(3, 'G', 55),
      makeTarget(2, 'B', 59),
      makeTarget(1, 'D', 62),
    ],
  },
];

export const TUNING_PRESET_MAP: Readonly<Record<TuningPresetId, TuningPreset>> = {
  standard: TUNING_PRESETS[0],
  dropd: TUNING_PRESETS[1],
  halfdown: TUNING_PRESETS[2],
  openg: TUNING_PRESETS[3],
};

export interface ChromaticReferenceNote {
  readonly pc: number;
  readonly sharp: string;
  readonly flat: string;
  readonly midi: number;
  readonly freq: number;
}

export const CHROMATIC_REFERENCE_NOTES: readonly ChromaticReferenceNote[] = PITCH_CLASSES.map(
  (p) => {
    const midi = 60 + p.pc;
    return {
      pc: p.pc,
      sharp: p.sharp,
      flat: p.flat,
      midi,
      freq: midiToFreq(midi),
    };
  },
);

export interface TimeSignatureOption {
  readonly id: TimeSignatureId;
  readonly beats: number;
}

export const TIME_SIGNATURES: readonly TimeSignatureOption[] = [
  { id: '4/4', beats: 4 },
  { id: '3/4', beats: 3 },
  { id: '6/8', beats: 6 },
  { id: '2/4', beats: 2 },
];

export const TIME_SIGNATURE_MAP: Readonly<Record<TimeSignatureId, TimeSignatureOption>> = {
  '4/4': TIME_SIGNATURES[0],
  '3/4': TIME_SIGNATURES[1],
  '6/8': TIME_SIGNATURES[2],
  '2/4': TIME_SIGNATURES[3],
};

export const SUBDIVISION_OPTIONS: readonly {
  readonly value: SubdivisionValue;
  readonly label: string;
}[] = [
  { value: 1, label: 'Quarter' },
  { value: 2, label: 'Eighth' },
  { value: 3, label: 'Triplet' },
];

export interface TempoPreset {
  readonly name: string;
  readonly bpm: number;
  readonly description: string;
}

export const TEMPO_PRESETS: readonly TempoPreset[] = [
  { name: 'Largo', bpm: 60, description: 'Slow Drill' },
  { name: 'Andante', bpm: 80, description: 'Warmup' },
  { name: 'Moderato', bpm: 100, description: 'Groove' },
  { name: 'Allegro', bpm: 120, description: 'Standard' },
  { name: 'Vivace', bpm: 144, description: 'Upbeat' },
  { name: 'Presto', bpm: 176, description: 'Shred' },
];

export const BPM_MIN = 40;
export const BPM_MAX = 220;
export const BPM_STEPPERS: readonly number[] = [-5, -1, 1, 5];

export interface QuickGuideItem {
  readonly title: string;
  readonly body: string;
}

export const QUICK_GUIDE_ITEMS: readonly QuickGuideItem[] = [
  {
    title: 'Practice Routines',
    body: 'Open Practice to run multi-tempo scale and warmup routines (like Morning Warmup at 110 → 176 → 220 BPM) with beat-synced fretboard notes and optional Peek Notes.',
  },
  {
    title: 'Select Strings',
    body: 'Click string badges (1–6) directly on the fretboard to focus on a single string or practice several together, or click All 6.',
  },
  {
    title: 'Learn Mode',
    body: 'Press Start Flash (or Space) to drill random notes across your selection. Use Recall Delay to quiz yourself before each note name reveals.',
  },
  {
    title: 'Test Mode',
    body: 'Switch to Test for Fret → Note, Note → Fret, or Mixed quizzes with instant visual and audio feedback.',
  },
  {
    title: 'Tuner & Metronome',
    body: 'Open Tuner (T) for live Guitar or Chromatic tuning with reference tones, or press M anytime to start/stop the dedicated Metronome across views.',
  },
];

export const FRET_NUMBERS: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
export const ALL_FRET_NUMBERS: readonly number[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
