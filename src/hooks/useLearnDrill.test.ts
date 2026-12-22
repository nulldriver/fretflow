import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { guitarAudio } from '../engine/audio';
import { getNoteAt } from '../engine/theory';
import { useLearnDrill } from './useLearnDrill';

vi.mock('../engine/audio', () => ({
  guitarAudio: {
    pluck: vi.fn(),
  },
}));

const STRING_6 = [6];

describe('useLearnDrill', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts idle with 12 notes for string 6 when open strings are excluded', () => {
    const { result } = renderHook(() =>
      useLearnDrill({
        selectedStrings: STRING_6,
        noteFilter: 'all',
        includeOpen: false,
        flashDurationMs: 1000,
        recallMs: 2500,
      }),
    );

    expect(result.current.drill.phase).toBe('idle');
    expect(result.current.drill.isRunning).toBe(false);
    expect(result.current.drill.totalInRound).toBe(12);
    expect(result.current.drill.activeNote).toBeNull();
  });

  it('transitions idle -> mystery -> revealed -> next note when recallMs > 0', () => {
    const { result } = renderHook(() =>
      useLearnDrill({
        selectedStrings: STRING_6,
        noteFilter: 'all',
        includeOpen: false,
        flashDurationMs: 1000,
        recallMs: 2500,
      }),
    );

    act(() => {
      result.current.toggleRun();
    });
    expect(result.current.drill.isRunning).toBe(true);
    expect(result.current.drill.phase).toBe('mystery');
    expect(result.current.drill.indexInRound).toBe(1);
    expect(guitarAudio.pluck).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(2500);
    });
    expect(result.current.drill.phase).toBe('revealed');
    expect(guitarAudio.pluck).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.drill.phase).toBe('mystery');
    expect(result.current.drill.indexInRound).toBe(2);
  });

  it('reveals immediately and plucks when recallMs is 0', () => {
    const { result } = renderHook(() =>
      useLearnDrill({
        selectedStrings: STRING_6,
        noteFilter: 'all',
        includeOpen: false,
        flashDurationMs: 1000,
        recallMs: 0,
      }),
    );

    act(() => {
      result.current.toggleRun();
    });
    expect(result.current.drill.isRunning).toBe(true);
    expect(result.current.drill.phase).toBe('revealed');
    expect(guitarAudio.pluck).toHaveBeenCalledTimes(1);
  });

  it('stops active drill and cancels pending timers', () => {
    const { result } = renderHook(() =>
      useLearnDrill({
        selectedStrings: STRING_6,
        noteFilter: 'all',
        includeOpen: false,
        flashDurationMs: 1000,
        recallMs: 2500,
      }),
    );

    act(() => {
      result.current.toggleRun();
    });
    act(() => {
      result.current.stop();
    });
    expect(result.current.drill.isRunning).toBe(false);
    expect(result.current.drill.phase).toBe('idle');
    expect(result.current.drill.activeNote).toBeNull();

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(guitarAudio.pluck).not.toHaveBeenCalled();
  });

  it('inspects a fret in explore mode when paused and ignores it while running', () => {
    const { result } = renderHook(() =>
      useLearnDrill({
        selectedStrings: STRING_6,
        noteFilter: 'all',
        includeOpen: false,
        flashDurationMs: 1000,
        recallMs: 2500,
      }),
    );

    const gNote = getNoteAt(6, 3)!;
    act(() => {
      result.current.inspectFret(gNote);
    });
    expect(result.current.drill.phase).toBe('explore');
    expect(result.current.drill.activeNote).toEqual(gNote);
    expect(guitarAudio.pluck).toHaveBeenCalledWith(gNote.freq);

    act(() => {
      vi.advanceTimersByTime(1400);
    });
    expect(result.current.drill.phase).toBe('idle');
    expect(result.current.drill.activeNote).toBeNull();

    // Ignored while running
    act(() => {
      result.current.toggleRun();
    });
    vi.clearAllMocks();
    act(() => {
      result.current.inspectFret(gNote);
    });
    expect(result.current.drill.phase).toBe('mystery');
    expect(guitarAudio.pluck).not.toHaveBeenCalled();
  });
});
