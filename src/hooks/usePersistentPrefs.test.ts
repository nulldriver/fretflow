import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { guitarAudio } from '../engine/audio';
import { usePersistentPrefs } from './usePersistentPrefs';

vi.mock('../engine/audio', () => ({
  guitarAudio: {
    setEnabled: vi.fn(),
  },
}));

const STORAGE_KEY = 'stringhabit_prefs_v1';
const LEGACY_STORAGE_KEY = 'fretflow_prefs_v1';

describe('usePersistentPrefs', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('loads default preferences when storage is empty and syncs audio enabled state', () => {
    const { result } = renderHook(() => usePersistentPrefs());

    expect(result.current.prefs).toEqual({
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
      fretboardWood: 'rosewood',
    });
    expect(guitarAudio.setEnabled).toHaveBeenCalledWith(true);
  });

  it('updates preferences, persists them to localStorage, and notifies guitarAudio', () => {
    const { result } = renderHook(() => usePersistentPrefs());

    act(() => {
      result.current.updatePrefs({
        selectedStrings: [6, 5],
        accidentalStyle: 'flat',
        soundEnabled: false,
        metroBpm: 132,
        fretboardWood: 'maple',
      });
    });

    expect(result.current.prefs.selectedStrings).toEqual([6, 5]);
    expect(result.current.prefs.accidentalStyle).toBe('flat');
    expect(result.current.prefs.soundEnabled).toBe(false);
    expect(result.current.prefs.metroBpm).toBe(132);
    expect(result.current.prefs.fretboardWood).toBe('maple');
    expect(guitarAudio.setEnabled).toHaveBeenLastCalledWith(false);

    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!) as Record<string, unknown>;
    expect(saved.selectedStrings).toEqual([6, 5]);
    expect(saved.accidentalStyle).toBe('flat');
    expect(saved.soundEnabled).toBe(false);
    expect(saved.metroBpm).toBe(132);
    expect(saved.fretboardWood).toBe('maple');
  });

  it('sanitizes invalid, out-of-range, and legacy preference values', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        selectedStrings: [0, 9],
        metroBpm: 999,
        thinkFirst: false,
        noteFilter: 'invalid',
        quizType: 'unknown',
        fretboardWood: 'plastic',
      }),
    );

    const { result } = renderHook(() => usePersistentPrefs());
    expect(result.current.prefs.selectedStrings).toEqual([6]);
    expect(result.current.prefs.metroBpm).toBe(220);
    expect(result.current.prefs.recallMs).toBe(0);
    expect(result.current.prefs.noteFilter).toBe('all');
    expect(result.current.prefs.quizType).toBe('mixed');
    expect(result.current.prefs.fretboardWood).toBe('rosewood');
  });

  it('falls back to defaults when stored JSON is malformed', () => {
    localStorage.setItem(STORAGE_KEY, '{not valid json');

    const { result } = renderHook(() => usePersistentPrefs());
    expect(result.current.prefs.selectedStrings).toEqual([6]);
    expect(result.current.prefs.metroBpm).toBe(100);
    expect(result.current.prefs.recallMs).toBe(2500);
  });

  it('migrates preferences saved under the legacy fretflow_prefs_v1 key', () => {
    localStorage.setItem(
      LEGACY_STORAGE_KEY,
      JSON.stringify({
        selectedStrings: [5, 4],
        accidentalStyle: 'flat',
        metroBpm: 140,
      }),
    );

    const { result } = renderHook(() => usePersistentPrefs());
    expect(result.current.prefs.selectedStrings).toEqual([5, 4]);
    expect(result.current.prefs.accidentalStyle).toBe('flat');
    expect(result.current.prefs.metroBpm).toBe(140);

    const migrated = JSON.parse(localStorage.getItem(STORAGE_KEY)!) as Record<string, unknown>;
    expect(migrated.selectedStrings).toEqual([5, 4]);
    expect(migrated.accidentalStyle).toBe('flat');
    expect(migrated.metroBpm).toBe(140);
  });
});
