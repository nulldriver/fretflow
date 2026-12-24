import { useCallback, useEffect, useState } from 'react';
import { guitarAudio } from '../engine/audio';
import type { AccidentalStyle, NoteFilter, TunerMode } from '../engine/theory';
import {
  BPM_MAX,
  BPM_MIN,
  DEFAULT_FRETBOARD_WOOD,
  FLASH_PACE_PRESETS,
  RECALL_DELAY_PRESETS,
  isFretboardWoodId,
  type FretboardWoodId,
  type QuizType,
  type SubdivisionValue,
  type TimeSignatureId,
  type TuningPresetId,
} from '../data/presets';

const STORAGE_KEY = 'stringhabit_prefs_v1';
const LEGACY_STORAGE_KEY = 'fretflow_prefs_v1';

export interface StringHabitPrefs {
  readonly selectedStrings: number[];
  readonly noteFilter: NoteFilter;
  readonly accidentalStyle: AccidentalStyle;
  readonly soundEnabled: boolean;
  readonly hasSeenWelcome: boolean;
  readonly flashDurationMs: number;
  readonly recallMs: number;
  readonly quizType: QuizType;
  readonly tunerPreset: TuningPresetId;
  readonly tunerMode: TunerMode;
  readonly metroBpm: number;
  readonly metroTimeSig: TimeSignatureId;
  readonly metroSubdiv: SubdivisionValue;
  readonly metroAccentBeat1: boolean;
  readonly fretboardWood: FretboardWoodId;
}

const DEFAULT_PREFS: StringHabitPrefs = {
  selectedStrings: [6],
  noteFilter: 'all',
  accidentalStyle: 'sharp',
  soundEnabled: true,
  hasSeenWelcome: false,
  flashDurationMs: 1000,
  recallMs: 2500,
  quizType: 'mixed',
  tunerPreset: 'standard',
  tunerMode: 'guitar',
  metroBpm: 100,
  metroTimeSig: '4/4',
  metroSubdiv: 1,
  metroAccentBeat1: true,
  fretboardWood: DEFAULT_FRETBOARD_WOOD,
};

function snapToNearestMs(value: number, allowed: readonly number[]): number {
  let best = allowed[0];
  let bestDist = Math.abs(value - best);
  for (let i = 1; i < allowed.length; i++) {
    const dist = Math.abs(value - allowed[i]);
    if (dist < bestDist) {
      best = allowed[i];
      bestDist = dist;
    }
  }
  return best;
}

function loadPrefs(): StringHabitPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const saved = JSON.parse(raw) as Record<string, unknown>;

    const selectedStrings = Array.isArray(saved.selectedStrings)
      ? saved.selectedStrings
          .map((n) => Number(n))
          .filter((n) => Number.isInteger(n) && n >= 1 && n <= 6)
      : DEFAULT_PREFS.selectedStrings;

    const noteFilter: NoteFilter =
      saved.noteFilter === 'naturals' ||
      saved.noteFilter === 'accidentals' ||
      saved.noteFilter === 'markers'
        ? saved.noteFilter
        : 'all';

    const accidentalStyle: AccidentalStyle = saved.accidentalStyle === 'flat' ? 'flat' : 'sharp';

    const flashAllowed = FLASH_PACE_PRESETS.map((p) => p.ms);
    const rawFlash =
      typeof saved.flashDurationMs === 'number'
        ? saved.flashDurationMs
        : DEFAULT_PREFS.flashDurationMs;
    const flashDurationMs = snapToNearestMs(rawFlash, flashAllowed);

    const recallAllowed = RECALL_DELAY_PRESETS.map((p) => p.ms);
    let recallMs = DEFAULT_PREFS.recallMs;
    if (saved.thinkFirst === false) {
      recallMs = 0;
    } else if (typeof saved.recallMs === 'number') {
      recallMs = snapToNearestMs(saved.recallMs, recallAllowed);
    } else if (typeof saved.mysteryDurationMs === 'number') {
      recallMs = snapToNearestMs(saved.mysteryDurationMs, recallAllowed);
    }

    const quizType: QuizType =
      saved.quizType === 'fret-to-note' || saved.quizType === 'note-to-fret'
        ? saved.quizType
        : 'mixed';

    const tunerPreset: TuningPresetId =
      saved.tunerPreset === 'dropd' ||
      saved.tunerPreset === 'halfdown' ||
      saved.tunerPreset === 'openg'
        ? saved.tunerPreset
        : 'standard';

    const tunerMode: TunerMode = saved.tunerMode === 'chromatic' ? 'chromatic' : 'guitar';

    const metroBpm =
      typeof saved.metroBpm === 'number' && Number.isFinite(saved.metroBpm)
        ? Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(saved.metroBpm)))
        : DEFAULT_PREFS.metroBpm;

    const metroTimeSig: TimeSignatureId =
      saved.metroTimeSig === '2/4' || saved.metroTimeSig === '3/4' || saved.metroTimeSig === '6/8'
        ? saved.metroTimeSig
        : '4/4';

    const metroSubdiv: SubdivisionValue =
      saved.metroSubdiv === 2 || saved.metroSubdiv === 3 ? saved.metroSubdiv : 1;

    const fretboardWood: FretboardWoodId = isFretboardWoodId(saved.fretboardWood)
      ? saved.fretboardWood
      : DEFAULT_PREFS.fretboardWood;

    return {
      selectedStrings: selectedStrings.length > 0 ? selectedStrings : [6],
      noteFilter,
      accidentalStyle,
      soundEnabled: typeof saved.soundEnabled === 'boolean' ? saved.soundEnabled : true,
      hasSeenWelcome: Boolean(saved.hasSeenWelcome),
      flashDurationMs,
      recallMs,
      quizType,
      tunerPreset,
      tunerMode,
      metroBpm,
      metroTimeSig,
      metroSubdiv,
      metroAccentBeat1: typeof saved.metroAccentBeat1 === 'boolean' ? saved.metroAccentBeat1 : true,
      fretboardWood,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function usePersistentPrefs() {
  const [prefs, setPrefs] = useState<StringHabitPrefs>(() => loadPrefs());

  useEffect(() => {
    guitarAudio.setEnabled(prefs.soundEnabled);
  }, [prefs.soundEnabled]);

  useEffect(() => {
    try {
      const payload = {
        ...prefs,
        thinkFirst: prefs.recallMs > 0,
        mysteryDurationMs: prefs.recallMs > 0 ? prefs.recallMs : 2500,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota/privacy errors
    }
  }, [prefs]);

  const updatePrefs = useCallback((patch: Partial<StringHabitPrefs>) => {
    setPrefs((prev) => ({ ...prev, ...patch }));
  }, []);

  return { prefs, updatePrefs };
}
