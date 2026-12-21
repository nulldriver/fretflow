import { useCallback, useEffect, useRef, useState } from 'react';
import { guitarAudio } from '../engine/audio';
import {
  ShuffledDeck,
  buildNotePool,
  type FretNote,
  type NoteFilter,
} from '../engine/theory';

export type LearnPhase = 'idle' | 'mystery' | 'revealed' | 'explore';

export interface LearnDrillState {
  readonly isRunning: boolean;
  readonly phase: LearnPhase;
  readonly activeNote: FretNote | null;
  readonly round: number;
  readonly indexInRound: number;
  readonly totalInRound: number;
  readonly timerBarKey: number;
  readonly timerBarMs: number;
  readonly timerBarColor: 'amber' | 'cyan';
  readonly pluckedStringNumber: number | null;
  readonly pluckSeq: number;
}

interface UseLearnDrillParams {
  readonly selectedStrings: readonly number[];
  readonly noteFilter: NoteFilter;
  readonly includeOpen: boolean;
  readonly flashDurationMs: number;
  readonly recallMs: number;
}

export function useLearnDrill({
  selectedStrings,
  noteFilter,
  includeOpen,
  flashDurationMs,
  recallMs,
}: UseLearnDrillParams) {
  const deckRef = useRef<ShuffledDeck<FretNote>>(new ShuffledDeck([]));
  const timerRef = useRef<number | null>(null);
  const runningRef = useRef(false);
  const flashMsRef = useRef(flashDurationMs);
  const recallMsRef = useRef(recallMs);

  flashMsRef.current = flashDurationMs;
  recallMsRef.current = recallMs;

  const [drill, setDrill] = useState<LearnDrillState>({
    isRunning: false,
    phase: 'idle',
    activeNote: null,
    round: 1,
    indexInRound: 0,
    totalInRound: 12,
    timerBarKey: 0,
    timerBarMs: 0,
    timerBarColor: 'amber',
    pluckedStringNumber: null,
    pluckSeq: 0,
  });

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    clearTimer();
    runningRef.current = false;
    setDrill((prev) => ({
      ...prev,
      isRunning: false,
      timerBarMs: 0,
      phase: prev.phase === 'explore' ? 'explore' : 'idle',
      activeNote: prev.phase === 'explore' ? prev.activeNote : null,
    }));
  }, [clearTimer]);

  const drawAndFlash = useCallback(
    (continueLoop: boolean) => {
      clearTimer();
      const draw = deckRef.current.next();
      if (!draw) {
        runningRef.current = false;
        setDrill((prev) => ({
          ...prev,
          isRunning: false,
          phase: 'idle',
          activeNote: null,
          timerBarMs: 0,
          totalInRound: 0,
          indexInRound: 0,
        }));
        return;
      }

      const note = draw.item;
      const currentRecallMs = recallMsRef.current;
      const currentFlashMs = flashMsRef.current;

      if (currentRecallMs > 0) {
        setDrill((prev) => ({
          ...prev,
          isRunning: continueLoop,
          phase: 'mystery',
          activeNote: note,
          round: draw.round,
          indexInRound: draw.indexInRound,
          totalInRound: draw.totalInRound,
          timerBarKey: prev.timerBarKey + 1,
          timerBarMs: currentRecallMs,
          timerBarColor: 'cyan',
        }));

        timerRef.current = window.setTimeout(() => {
          guitarAudio.pluck(note.freq);
          setDrill((prev) => ({
            ...prev,
            phase: 'revealed',
            activeNote: note,
            timerBarKey: prev.timerBarKey + 1,
            timerBarMs: currentFlashMs,
            timerBarColor: 'amber',
            pluckedStringNumber: note.stringNumber,
            pluckSeq: prev.pluckSeq + 1,
          }));

          timerRef.current = window.setTimeout(() => {
            if (runningRef.current && continueLoop) {
              drawAndFlash(true);
            } else {
              setDrill((prev) => ({
                ...prev,
                phase: 'idle',
                activeNote: null,
                timerBarMs: 0,
              }));
            }
          }, currentFlashMs);
        }, currentRecallMs);
      } else {
        guitarAudio.pluck(note.freq);
        setDrill((prev) => ({
          ...prev,
          isRunning: continueLoop,
          phase: 'revealed',
          activeNote: note,
          round: draw.round,
          indexInRound: draw.indexInRound,
          totalInRound: draw.totalInRound,
          timerBarKey: prev.timerBarKey + 1,
          timerBarMs: currentFlashMs,
          timerBarColor: 'amber',
          pluckedStringNumber: note.stringNumber,
          pluckSeq: prev.pluckSeq + 1,
        }));

        timerRef.current = window.setTimeout(() => {
          if (runningRef.current && continueLoop) {
            drawAndFlash(true);
          } else {
            setDrill((prev) => ({
              ...prev,
              phase: 'idle',
              activeNote: null,
              timerBarMs: 0,
            }));
          }
        }, currentFlashMs);
      }
    },
    [clearTimer]
  );

  // Rebuild deck whenever pool criteria change
  useEffect(() => {
    const pool = buildNotePool({ selectedStrings, noteFilter, includeOpen });
    deckRef.current.setItems(pool);
    clearTimer();

    if (runningRef.current && pool.length > 0) {
      drawAndFlash(true);
    } else {
      runningRef.current = false;
      setDrill((prev) => ({
        ...prev,
        isRunning: false,
        phase: 'idle',
        activeNote: null,
        round: 1,
        indexInRound: 0,
        totalInRound: pool.length,
        timerBarMs: 0,
      }));
    }
  }, [selectedStrings, noteFilter, includeOpen, clearTimer, drawAndFlash]);

  useEffect(() => clearTimer, [clearTimer]);

  const toggleRun = useCallback(() => {
    if (runningRef.current) {
      clearTimer();
      runningRef.current = false;
      setDrill((prev) => ({
        ...prev,
        isRunning: false,
        phase: 'idle',
        activeNote: null,
        timerBarMs: 0,
      }));
    } else {
      if (deckRef.current.length === 0) return;
      runningRef.current = true;
      drawAndFlash(true);
    }
  }, [clearTimer, drawAndFlash]);

  const stepNext = useCallback(() => {
    if (deckRef.current.length === 0) return;
    if (runningRef.current) {
      drawAndFlash(true);
    } else {
      drawAndFlash(false);
    }
  }, [drawAndFlash]);

  const inspectFret = useCallback(
    (note: FretNote) => {
      if (runningRef.current) return;
      clearTimer();
      guitarAudio.pluck(note.freq);
      setDrill((prev) => ({
        ...prev,
        phase: 'explore',
        activeNote: note,
        timerBarKey: prev.timerBarKey + 1,
        timerBarMs: 1400,
        timerBarColor: 'amber',
        pluckedStringNumber: note.stringNumber,
        pluckSeq: prev.pluckSeq + 1,
      }));

      timerRef.current = window.setTimeout(() => {
        setDrill((prev) => {
          if (runningRef.current || prev.phase !== 'explore') return prev;
          return {
            ...prev,
            phase: 'idle',
            activeNote: null,
            timerBarMs: 0,
          };
        });
      }, 1400);
    },
    [clearTimer]
  );

  return {
    drill,
    toggleRun,
    stepNext,
    inspectFret,
    stop,
  };
}
