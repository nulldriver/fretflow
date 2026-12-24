import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { guitarAudio } from '../engine/audio';
import type { PracticeRoutine } from '../engine/patterns';
import type { MetronomeTick } from './useMetronome';
import { usePracticeRoutine } from './usePracticeRoutine';

vi.mock('../engine/audio', () => ({
  guitarAudio: {
    pluck: vi.fn(),
  },
}));

const MINI_ROUTINE: PracticeRoutine = {
  id: 'mini',
  name: 'Mini Routine',
  tempoLevels: [110, 176],
  steps: [
    {
      id: 's1',
      title: 'Step 1',
      category: 'spider',
      roots: [],
      fingerPattern: [1, 4, 2, 3],
      startFret: 1,
      direction: 'asc',
      repeats: 1,
    },
    {
      id: 's2',
      title: 'Step 2',
      category: 'minor-pentatonic',
      roots: [9],
      direction: 'asc',
      repeats: 1,
    },
  ],
};

function makeTick(
  beatIndex: number,
  isSubdivision = false,
  beatsPerBar = 4,
  time = 1,
  stepInBar = beatIndex,
): MetronomeTick {
  return {
    time,
    beatIndex,
    isSubdivision,
    subIndex: isSubdivision ? 1 : 0,
    beatsPerBar,
    stepInBar,
  };
}

describe('usePracticeRoutine', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('runs a 1-bar quarter count-in, advances beat by beat, bumps tempo round, and completes', () => {
    const onStartMetronome = vi.fn();
    const onStopMetronome = vi.fn();
    const onRestartWithBpm = vi.fn();
    const onTransitionBpm = vi.fn();
    const onSetBpm = vi.fn();

    const { result } = renderHook(() =>
      usePracticeRoutine({
        routine: MINI_ROUTINE,
        accidentalStyle: 'sharp',
        timeSignature: '4/4',
        subdivision: 1,
        countInEnabled: true,
        guideToneEnabled: false,
        onStartMetronome,
        onStopMetronome,
        onRestartWithBpm,
        onTransitionBpm,
        onSetBpm,
      }),
    );

    act(() => {
      result.current.start();
    });

    expect(onRestartWithBpm).toHaveBeenCalledWith(110);
    expect(result.current.state.phase).toBe('count-in');

    // 4 count-in beats
    for (let b = 0; b < 4; b++) {
      act(() => {
        result.current.handleMetronomeTick(makeTick(b));
      });
      expect(result.current.state.phase).toBe('count-in');
      expect(result.current.state.countInBeat).toBe(b + 1);
    }

    // Beat 5 starts playing note 0
    act(() => {
      result.current.handleMetronomeTick(makeTick(0));
    });
    expect(result.current.state.phase).toBe('playing');
    expect(result.current.state.segmentIndex).toBe(0);
    expect(result.current.state.noteIndex).toBe(0);
    expect(result.current.state.activeNote?.fret).toBe(1);
    expect(result.current.state.activeNote?.stringNumber).toBe(6);

    // Next beat advances to note 1 (fret 4 on Low E)
    act(() => {
      result.current.handleMetronomeTick(makeTick(1));
    });
    expect(result.current.state.noteIndex).toBe(1);
    expect(result.current.state.activeNote?.fret).toBe(4);

    // Play remaining 22 notes of segment 1
    for (let i = 2; i < 24; i++) {
      act(() => {
        result.current.handleMetronomeTick(makeTick(i % 4));
      });
    }
    expect(result.current.state.noteIndex).toBe(23);

    // Next tick enters segment 2 count-in (tick 1 of 4)
    act(() => {
      result.current.handleMetronomeTick(makeTick(0));
    });
    expect(result.current.state.phase).toBe('count-in');
    expect(result.current.state.segmentIndex).toBe(1);

    // Remaining 3 count-in ticks
    for (let b = 1; b < 4; b++) {
      act(() => {
        result.current.handleMetronomeTick(makeTick(b));
      });
    }
    expect(result.current.state.phase).toBe('count-in');

    // First note of A Minor Pentatonic (12 notes)
    act(() => {
      result.current.handleMetronomeTick(makeTick(0));
    });
    expect(result.current.state.phase).toBe('playing');
    expect(result.current.state.activeNote?.stringNumber).toBe(6);
    expect(result.current.state.activeNote?.fret).toBe(5);

    // Play remaining 11 notes -> next tick advances seamlessly to Tempo Round 2 (176 BPM)
    for (let i = 1; i < 12; i++) {
      act(() => {
        result.current.handleMetronomeTick(makeTick(i % 4));
      });
    }
    act(() => {
      result.current.handleMetronomeTick(makeTick(0, false, 4, 12.5, 0));
    });
    expect(onTransitionBpm).toHaveBeenCalledWith(176, 12.5, 0);
    expect(onRestartWithBpm).toHaveBeenCalledTimes(1); // Only initial manual start
    expect(result.current.state.tempoRoundIndex).toBe(1);
    expect(result.current.state.segmentIndex).toBe(0);
    expect(result.current.state.phase).toBe('count-in');
    expect(result.current.state.countInBeat).toBe(1);

    // Remaining 3 count-in ticks keep counting 2, 3, 4
    for (let b = 1; b < 4; b++) {
      act(() => {
        result.current.handleMetronomeTick(makeTick(b));
      });
      expect(result.current.state.phase).toBe('count-in');
      expect(result.current.state.countInBeat).toBe(b + 1);
    }
    // Next tick begins playing note 0 of round 2
    act(() => {
      result.current.handleMetronomeTick(makeTick(0));
    });
    expect(result.current.state.phase).toBe('playing');
    expect(result.current.state.noteIndex).toBe(0);
  });

  it('tracks count-in beats relatively even when starting mid-bar', () => {
    const { result } = renderHook(() =>
      usePracticeRoutine({
        routine: MINI_ROUTINE,
        accidentalStyle: 'sharp',
        timeSignature: '4/4',
        subdivision: 1,
        countInEnabled: true,
        guideToneEnabled: false,
        onStartMetronome: vi.fn(),
        onStopMetronome: vi.fn(),
        onRestartWithBpm: vi.fn(),
        onSetBpm: vi.fn(),
      }),
    );

    act(() => {
      result.current.start();
    });

    // Simulate metronome bar indices starting on beat 2 (index 1): 1, 2, 3, 0
    const expected = [1, 2, 3, 4];
    [1, 2, 3, 0].forEach((barBeatIndex, i) => {
      act(() => {
        result.current.handleMetronomeTick(makeTick(barBeatIndex));
      });
      expect(result.current.state.countInBeat).toBe(expected[i]);
    });
  });

  it('stops the metronome when editing removes the active segment or tempo round mid-playback', () => {
    const onStopMetronome = vi.fn();

    const { result, rerender } = renderHook(
      ({ routine }) =>
        usePracticeRoutine({
          routine,
          accidentalStyle: 'sharp',
          timeSignature: '4/4',
          subdivision: 1,
          countInEnabled: false,
          guideToneEnabled: false,
          onStartMetronome: vi.fn(),
          onStopMetronome,
          onRestartWithBpm: vi.fn(),
          onSetBpm: vi.fn(),
        }),
      { initialProps: { routine: MINI_ROUTINE } },
    );

    act(() => {
      result.current.selectSegment(1);
      result.current.start();
    });
    expect(result.current.isActive).toBe(true);

    // Edit routine in place to remove segment 1
    const trimmedRoutine: PracticeRoutine = {
      ...MINI_ROUTINE,
      steps: [MINI_ROUTINE.steps[0]],
    };
    rerender({ routine: trimmedRoutine });

    expect(result.current.state.phase).toBe('idle');
    expect(result.current.state.segmentIndex).toBe(0);
    expect(onStopMetronome).toHaveBeenCalledTimes(1);
  });

  it('pauses an active routine when the page becomes hidden', () => {
    const onStopMetronome = vi.fn();

    const { result } = renderHook(() =>
      usePracticeRoutine({
        routine: MINI_ROUTINE,
        accidentalStyle: 'sharp',
        timeSignature: '4/4',
        subdivision: 1,
        countInEnabled: false,
        guideToneEnabled: false,
        onStartMetronome: vi.fn(),
        onStopMetronome,
        onRestartWithBpm: vi.fn(),
        onSetBpm: vi.fn(),
      }),
    );

    act(() => {
      result.current.start();
    });
    expect(result.current.isActive).toBe(true);

    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(result.current.state.phase).toBe('idle');
    expect(onStopMetronome).toHaveBeenCalledTimes(1);

    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
  });

  it('plays guide tones when enabled, jumps without count-in, and completes final round', () => {
    const onStopMetronome = vi.fn();
    const onRestartWithBpm = vi.fn();

    const { result } = renderHook(() =>
      usePracticeRoutine({
        routine: MINI_ROUTINE,
        accidentalStyle: 'sharp',
        timeSignature: '4/4',
        subdivision: 1,
        countInEnabled: false,
        guideToneEnabled: true,
        onStartMetronome: vi.fn(),
        onStopMetronome,
        onRestartWithBpm,
        onSetBpm: vi.fn(),
      }),
    );

    act(() => {
      result.current.selectTempoRound(1);
      result.current.selectSegment(1);
    });
    expect(result.current.state.tempoRoundIndex).toBe(1);
    expect(result.current.state.segmentIndex).toBe(1);

    act(() => {
      result.current.start();
    });
    expect(onRestartWithBpm).toHaveBeenLastCalledWith(176);

    // Play all 12 notes of A minor pentatonic
    for (let i = 0; i < 12; i++) {
      act(() => {
        result.current.handleMetronomeTick(makeTick(i % 4));
      });
    }
    expect(guitarAudio.pluck).toHaveBeenCalledTimes(12);

    // One more tick finishes the routine
    act(() => {
      result.current.handleMetronomeTick(makeTick(0));
    });
    expect(result.current.state.phase).toBe('completed');
    expect(onStopMetronome).toHaveBeenCalledTimes(1);
  });

  it('counts full eighth-note bars during count-in', () => {
    const { result } = renderHook(() =>
      usePracticeRoutine({
        routine: MINI_ROUTINE,
        accidentalStyle: 'sharp',
        timeSignature: '4/4',
        subdivision: 2,
        countInEnabled: true,
        guideToneEnabled: false,
        onStartMetronome: vi.fn(),
        onStopMetronome: vi.fn(),
        onRestartWithBpm: vi.fn(),
        onSetBpm: vi.fn(),
      }),
    );

    act(() => {
      result.current.start();
    });

    // 4/4 eighth notes = 8 ticks of count-in
    for (let step = 0; step < 8; step++) {
      act(() => {
        result.current.handleMetronomeTick(makeTick(Math.floor(step / 2), step % 2 !== 0, 4));
      });
      expect(result.current.state.phase).toBe('count-in');
    }

    // 9th tick starts note 0
    act(() => {
      result.current.handleMetronomeTick(makeTick(0, false, 4));
    });
    expect(result.current.state.phase).toBe('playing');
    expect(result.current.state.noteIndex).toBe(0);
  });
});
