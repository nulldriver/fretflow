import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { guitarAudio } from '../engine/audio';
import { useMetronome } from './useMetronome';

vi.mock('../engine/audio', () => ({
  guitarAudio: {
    ensureClockContext: vi.fn(),
    scheduleMetronomeClick: vi.fn(),
  },
}));

describe('useMetronome', () => {
  let currentTime = 0;
  let rafCallbacks = new Map<number, FrameRequestCallback>();
  let nextRafId = 1;

  beforeEach(() => {
    vi.useFakeTimers();
    currentTime = 0;
    rafCallbacks = new Map();
    nextRafId = 1;

    vi.mocked(guitarAudio.ensureClockContext).mockImplementation(
      () => ({ currentTime }) as AudioContext,
    );
    vi.mocked(guitarAudio.scheduleMetronomeClick).mockClear();

    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      const id = nextRafId++;
      rafCallbacks.set(id, cb);
      return id;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => {
      rafCallbacks.delete(id);
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const flushRaf = () => {
    const callbacks = Array.from(rafCallbacks.values());
    rafCallbacks.clear();
    for (const cb of callbacks) {
      cb(currentTime * 1000);
    }
  };

  it('does not accumulate duplicate requestAnimationFrame loops when restartWithBpm runs inside onVisualTick', () => {
    let restarted = false;
    const onBpmChange = vi.fn();

    const { result } = renderHook(() =>
      useMetronome({
        bpm: 120,
        timeSignature: '4/4',
        subdivision: 1,
        accentBeat1: true,
        onBpmChange,
        onVisualTick: () => {
          if (!restarted) {
            restarted = true;
            result.current.restartWithBpm(176);
          }
        },
      }),
    );

    act(() => {
      result.current.start();
    });
    expect(rafCallbacks.size).toBe(1);

    // Advance past first scheduled click (+0.04s)
    act(() => {
      vi.advanceTimersByTime(30);
      currentTime = 0.05;
      flushRaf();
    });

    expect(restarted).toBe(true);
    expect(onBpmChange).toHaveBeenCalledWith(176);
    // Only the new session's RAF loop should remain scheduled
    expect(rafCallbacks.size).toBe(1);

    // Subsequent frames must continue with a single RAF loop
    act(() => {
      currentTime = 0.12;
      flushRaf();
    });
    expect(rafCallbacks.size).toBe(1);
  });

  it('updates BPM seamlessly via setBpm without scheduling an extra immediate click', () => {
    const onBpmChange = vi.fn();

    const { result } = renderHook(() =>
      useMetronome({
        bpm: 120, // 0.5s per beat
        timeSignature: '4/4',
        subdivision: 1,
        accentBeat1: true,
        onBpmChange,
      }),
    );

    act(() => {
      result.current.start();
    });
    act(() => {
      vi.advanceTimersByTime(30);
    });
    const scheduledBefore = vi.mocked(guitarAudio.scheduleMetronomeClick).mock.calls.length;
    expect(scheduledBefore).toBeGreaterThan(0);

    act(() => {
      result.current.setBpm(180);
    });
    expect(onBpmChange).toHaveBeenCalledWith(180);
    expect(vi.mocked(guitarAudio.scheduleMetronomeClick).mock.calls.length).toBe(scheduledBefore);
  });
});
