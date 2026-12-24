import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_MORNING_ROUTINE } from '../engine/patterns';
import { useRoutineLibrary } from './useRoutineLibrary';

const STORAGE_KEY = 'stringhabit_routines_v1';

describe('useRoutineLibrary', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('seeds Morning Warmup when storage is empty', () => {
    const { result } = renderHook(() => useRoutineLibrary());
    expect(result.current.routines).toHaveLength(1);
    expect(result.current.activeRoutine?.id).toBe(DEFAULT_MORNING_ROUTINE.id);
    expect(result.current.activeRoutine?.tempoLevels).toEqual([110, 176, 220]);
  });

  it('supports create, update, duplicate, delete, and restore with localStorage persistence', () => {
    const { result } = renderHook(() => useRoutineLibrary());

    act(() => {
      result.current.createRoutine({
        name: 'Speed Drill',
        tempoLevels: [120, 160],
        steps: [
          {
            id: 'sp-1',
            title: 'Spider 1-3-2-4',
            category: 'spider',
            roots: [],
            fingerPattern: [1, 3, 2, 4],
            startFret: 1,
            direction: 'asc',
            repeats: 1,
          },
        ],
      });
    });

    expect(result.current.routines).toHaveLength(2);
    expect(result.current.activeRoutine?.name).toBe('Speed Drill');

    const createdId = result.current.activeRoutine!.id;

    act(() => {
      result.current.updateRoutine({
        ...result.current.activeRoutine!,
        name: 'Speed Drill Pro',
        tempoLevels: [120, 160, 200],
      });
    });
    expect(result.current.activeRoutine?.name).toBe('Speed Drill Pro');
    expect(result.current.activeRoutine?.tempoLevels).toEqual([120, 160, 200]);

    act(() => {
      result.current.duplicateRoutine(createdId);
    });
    expect(result.current.routines).toHaveLength(3);
    expect(result.current.activeRoutine?.name).toBe('Speed Drill Pro (Copy)');

    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY)!) as {
      routines: Array<{ name: string }>;
    };
    expect(stored.routines).toHaveLength(3);

    // Delete all routines and restore Morning Warmup
    const ids = result.current.routines.map((r) => r.id);
    for (const id of ids) {
      act(() => {
        result.current.deleteRoutine(id);
      });
    }
    expect(result.current.routines).toHaveLength(0);
    expect(result.current.activeRoutine).toBeNull();

    act(() => {
      result.current.restoreDefaultRoutine();
    });
    expect(result.current.routines).toHaveLength(1);
    expect(result.current.activeRoutine?.id).toBe(DEFAULT_MORNING_ROUTINE.id);
  });

  it('preserves an explicitly emptied routine library across reloads', () => {
    const first = renderHook(() => useRoutineLibrary());
    const id = first.result.current.activeRoutine!.id;

    act(() => {
      first.result.current.deleteRoutine(id);
    });
    expect(first.result.current.routines).toHaveLength(0);
    first.unmount();

    const reloaded = renderHook(() => useRoutineLibrary());
    expect(reloaded.result.current.routines).toHaveLength(0);
    expect(reloaded.result.current.activeRoutine).toBeNull();
  });

  it('recovers gracefully from malformed JSON in localStorage', () => {
    localStorage.setItem(STORAGE_KEY, '{corrupt json');
    const { result } = renderHook(() => useRoutineLibrary());
    expect(result.current.routines).toHaveLength(1);
    expect(result.current.activeRoutine?.id).toBe(DEFAULT_MORNING_ROUTINE.id);
  });

  it('falls back to Morning Warmup when stored routines payload is invalid', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ routines: 'invalid' }));
    const { result } = renderHook(() => useRoutineLibrary());
    expect(result.current.routines).toHaveLength(1);
    expect(result.current.activeRoutine?.id).toBe(DEFAULT_MORNING_ROUTINE.id);
  });
});
