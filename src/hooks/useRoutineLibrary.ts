import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_MORNING_ROUTINE,
  createRoutineId,
  sanitizeRoutine,
  type PracticeRoutine,
} from '../engine/patterns';

const STORAGE_KEY = 'stringhabit_routines_v1';

interface StoredRoutineLibrary {
  readonly routines: PracticeRoutine[];
  readonly activeRoutineId: string | null;
}

function cloneDefaultRoutine(): PracticeRoutine {
  return {
    ...DEFAULT_MORNING_ROUTINE,
    tempoLevels: [...DEFAULT_MORNING_ROUTINE.tempoLevels],
    steps: DEFAULT_MORNING_ROUTINE.steps.map((step) => ({
      ...step,
      roots: [...step.roots],
      ...(step.fingerPattern ? { fingerPattern: [...step.fingerPattern] } : {}),
    })),
  };
}

function loadRoutineLibrary(): StoredRoutineLibrary {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const starter = cloneDefaultRoutine();
      return { routines: [starter], activeRoutineId: starter.id };
    }

    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') {
      const starter = cloneDefaultRoutine();
      return { routines: [starter], activeRoutineId: starter.id };
    }
    const obj = parsed as Record<string, unknown>;
    if (!Array.isArray(obj.routines)) {
      const starter = cloneDefaultRoutine();
      return { routines: [starter], activeRoutineId: starter.id };
    }
    if (obj.routines.length === 0) {
      return { routines: [], activeRoutineId: null };
    }

    const routines: PracticeRoutine[] = [];
    for (const entry of obj.routines) {
      const clean = sanitizeRoutine(entry);
      if (clean) routines.push(clean);
    }

    if (routines.length === 0) {
      const starter = cloneDefaultRoutine();
      return { routines: [starter], activeRoutineId: starter.id };
    }

    const requestedActive = typeof obj.activeRoutineId === 'string' ? obj.activeRoutineId : null;
    const activeRoutineId = routines.some((r) => r.id === requestedActive)
      ? requestedActive
      : routines[0].id;

    return { routines, activeRoutineId };
  } catch {
    const starter = cloneDefaultRoutine();
    return { routines: [starter], activeRoutineId: starter.id };
  }
}

export function useRoutineLibrary() {
  const [library, setLibrary] = useState<StoredRoutineLibrary>(() => loadRoutineLibrary());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(library));
    } catch {
      // Ignore storage quota/privacy errors
    }
  }, [library]);

  const activeRoutine = useMemo(() => {
    if (library.routines.length === 0) return null;
    return (
      library.routines.find((r) => r.id === library.activeRoutineId) ?? library.routines[0] ?? null
    );
  }, [library]);

  const selectRoutine = useCallback((routineId: string) => {
    setLibrary((prev) => {
      if (!prev.routines.some((r) => r.id === routineId)) return prev;
      return { ...prev, activeRoutineId: routineId };
    });
  }, []);

  const createRoutine = useCallback((routine: Omit<PracticeRoutine, 'id' | 'isBuiltIn'>) => {
    const clean = sanitizeRoutine({
      ...routine,
      id: createRoutineId('routine'),
      isBuiltIn: false,
    });
    if (!clean) return null;

    setLibrary((prev) => ({
      routines: [...prev.routines, clean],
      activeRoutineId: clean.id,
    }));
    return clean;
  }, []);

  const updateRoutine = useCallback((routine: PracticeRoutine) => {
    const clean = sanitizeRoutine(routine);
    if (!clean) return null;

    setLibrary((prev) => ({
      routines: prev.routines.map((r) => (r.id === clean.id ? clean : r)),
      activeRoutineId: prev.activeRoutineId ?? clean.id,
    }));
    return clean;
  }, []);

  const duplicateRoutine = useCallback((routineId: string) => {
    let created: PracticeRoutine | null = null;
    setLibrary((prev) => {
      const source = prev.routines.find((r) => r.id === routineId);
      if (!source) return prev;
      const newId = createRoutineId('routine');
      const copy: PracticeRoutine = {
        ...source,
        id: newId,
        name: `${source.name} (Copy)`,
        isBuiltIn: false,
        tempoLevels: [...source.tempoLevels],
        steps: source.steps.map((step, idx) => ({
          ...step,
          id: createRoutineId(`step${idx + 1}`),
          roots: [...step.roots],
          ...(step.fingerPattern ? { fingerPattern: [...step.fingerPattern] } : {}),
        })),
      };
      created = copy;
      return {
        routines: [...prev.routines, copy],
        activeRoutineId: copy.id,
      };
    });
    return created;
  }, []);

  const deleteRoutine = useCallback((routineId: string) => {
    setLibrary((prev) => {
      const nextRoutines = prev.routines.filter((r) => r.id !== routineId);
      const nextActive =
        prev.activeRoutineId === routineId ? (nextRoutines[0]?.id ?? null) : prev.activeRoutineId;
      return {
        routines: nextRoutines,
        activeRoutineId: nextActive,
      };
    });
  }, []);

  const restoreDefaultRoutine = useCallback(() => {
    setLibrary((prev) => {
      const existing = prev.routines.find((r) => r.id === DEFAULT_MORNING_ROUTINE.id);
      if (existing) {
        return { ...prev, activeRoutineId: existing.id };
      }
      const starter = cloneDefaultRoutine();
      return {
        routines: [starter, ...prev.routines],
        activeRoutineId: starter.id,
      };
    });
  }, []);

  return {
    routines: library.routines,
    activeRoutine,
    activeRoutineId: activeRoutine?.id ?? null,
    selectRoutine,
    createRoutine,
    updateRoutine,
    duplicateRoutine,
    deleteRoutine,
    restoreDefaultRoutine,
  };
}
