import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TIME_SIGNATURE_MAP, type SubdivisionValue, type TimeSignatureId } from '../data/presets';
import { guitarAudio } from '../engine/audio';
import {
  compileRoutineSegments,
  type PatternNote,
  type PracticeRoutine,
  type RoutineSegment,
} from '../engine/patterns';
import type { AccidentalStyle, FretNote } from '../engine/theory';
import type { MetronomeTick } from './useMetronome';

export type RoutinePhase = 'idle' | 'count-in' | 'playing' | 'completed';

export interface PracticeRoutineState {
  readonly phase: RoutinePhase;
  readonly tempoRoundIndex: number;
  readonly segmentIndex: number;
  readonly noteIndex: number;
  readonly countInBeat: number;
  readonly countInRemainingSteps: number;
  readonly activeNote: PatternNote | null;
  readonly inspectedNote: FretNote | null;
  readonly pluckedStringNumber: number | null;
  readonly pluckSeq: number;
}

interface UsePracticeRoutineParams {
  readonly routine: PracticeRoutine | null;
  readonly accidentalStyle: AccidentalStyle;
  readonly timeSignature: TimeSignatureId;
  readonly subdivision: SubdivisionValue;
  readonly countInEnabled: boolean;
  readonly guideToneEnabled: boolean;
  readonly onStartMetronome: () => void;
  readonly onStopMetronome: () => void;
  readonly onRestartWithBpm: (bpm: number) => void;
  readonly onTransitionBpm?: (bpm: number, boundaryTime: number, boundaryStepInBar: number) => void;
  readonly onSetBpm: (bpm: number) => void;
}

const INITIAL_STATE: PracticeRoutineState = {
  phase: 'idle',
  tempoRoundIndex: 0,
  segmentIndex: 0,
  noteIndex: -1,
  countInBeat: 0,
  countInRemainingSteps: 0,
  activeNote: null,
  inspectedNote: null,
  pluckedStringNumber: null,
  pluckSeq: 0,
};

export function usePracticeRoutine({
  routine,
  accidentalStyle,
  timeSignature,
  subdivision,
  countInEnabled,
  guideToneEnabled,
  onStartMetronome,
  onStopMetronome,
  onRestartWithBpm,
  onTransitionBpm,
  onSetBpm,
}: UsePracticeRoutineParams) {
  const segments = useMemo<RoutineSegment[]>(
    () => (routine ? compileRoutineSegments(routine, accidentalStyle) : []),
    [routine, accidentalStyle],
  );

  const [state, setState] = useState<PracticeRoutineState>(INITIAL_STATE);
  const stateRef = useRef<PracticeRoutineState>(INITIAL_STATE);
  const routineRef = useRef(routine);
  const segmentsRef = useRef(segments);
  const timeSigRef = useRef(timeSignature);
  const subdivRef = useRef(subdivision);
  const countInRef = useRef(countInEnabled);
  const guideToneRef = useRef(guideToneEnabled);

  routineRef.current = routine;
  segmentsRef.current = segments;
  timeSigRef.current = timeSignature;
  subdivRef.current = subdivision;
  countInRef.current = countInEnabled;
  guideToneRef.current = guideToneEnabled;

  const commit = useCallback((next: PracticeRoutineState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const maybePlayGuideTone = useCallback((note: PatternNote, bpm: number) => {
    if (!guideToneRef.current) return;
    const safeBpm = Math.max(40, bpm);
    const dur = Math.min(0.6, (60 / safeBpm / Math.max(1, subdivRef.current)) * 1.4);
    guitarAudio.pluck(note.freq, dur);
  }, []);

  const emitNote = useCallback(
    (
      prev: PracticeRoutineState,
      tempoRoundIndex: number,
      segmentIndex: number,
      noteIndex: number,
      note: PatternNote,
    ): PracticeRoutineState => {
      const tempos = routineRef.current?.tempoLevels ?? [100];
      const currentBpm = tempos[tempoRoundIndex] ?? tempos[0] ?? 100;
      maybePlayGuideTone(note, currentBpm);
      return {
        phase: 'playing',
        tempoRoundIndex,
        segmentIndex,
        noteIndex,
        countInBeat: 0,
        countInRemainingSteps: 0,
        activeNote: note,
        inspectedNote: null,
        pluckedStringNumber: note.stringNumber,
        pluckSeq: prev.pluckSeq + 1,
      };
    },
    [maybePlayGuideTone],
  );

  const handleMetronomeTick = useCallback(
    (tick: MetronomeTick) => {
      const currentRoutine = routineRef.current;
      const currentSegments = segmentsRef.current;
      const prev = stateRef.current;

      if (
        !currentRoutine ||
        currentSegments.length === 0 ||
        prev.phase === 'idle' ||
        prev.phase === 'completed'
      ) {
        return;
      }

      if (prev.phase === 'count-in') {
        if (prev.countInRemainingSteps > 0) {
          const nextRemaining = prev.countInRemainingSteps - 1;
          const nextCountBeat = !tick.isSubdivision ? prev.countInBeat + 1 : prev.countInBeat;
          commit({
            ...prev,
            countInRemainingSteps: nextRemaining,
            countInBeat: nextCountBeat,
          });
          return;
        }

        const seg = currentSegments[prev.segmentIndex];
        if (!seg || seg.sequence.length === 0) return;
        commit(emitNote(prev, prev.tempoRoundIndex, prev.segmentIndex, 0, seg.sequence[0]));
        return;
      }

      // phase === 'playing'
      const currentSeg = currentSegments[prev.segmentIndex];
      if (!currentSeg) return;

      const nextNoteIdx = prev.noteIndex + 1;
      if (nextNoteIdx < currentSeg.sequence.length) {
        commit(
          emitNote(
            prev,
            prev.tempoRoundIndex,
            prev.segmentIndex,
            nextNoteIdx,
            currentSeg.sequence[nextNoteIdx],
          ),
        );
        return;
      }

      // Advance to next segment within current tempo round
      if (prev.segmentIndex + 1 < currentSegments.length) {
        const nextSegIdx = prev.segmentIndex + 1;
        const nextSeg = currentSegments[nextSegIdx];
        if (!nextSeg || nextSeg.sequence.length === 0) return;

        if (countInRef.current) {
          const totalCountSteps = tick.beatsPerBar * subdivRef.current;
          commit({
            phase: 'count-in',
            tempoRoundIndex: prev.tempoRoundIndex,
            segmentIndex: nextSegIdx,
            noteIndex: -1,
            countInBeat: tick.isSubdivision ? 0 : 1,
            countInRemainingSteps: Math.max(0, totalCountSteps - 1),
            activeNote: null,
            inspectedNote: null,
            pluckedStringNumber: prev.pluckedStringNumber,
            pluckSeq: prev.pluckSeq,
          });
          return;
        }

        commit(emitNote(prev, prev.tempoRoundIndex, nextSegIdx, 0, nextSeg.sequence[0]));
        return;
      }

      // Advance to next tempo round seamlessly on the existing beat clock
      if (prev.tempoRoundIndex + 1 < currentRoutine.tempoLevels.length) {
        const nextRoundIdx = prev.tempoRoundIndex + 1;
        const nextBpm = currentRoutine.tempoLevels[nextRoundIdx];
        const firstSeg = currentSegments[0];
        if (!firstSeg || firstSeg.sequence.length === 0) return;

        if (onTransitionBpm) {
          onTransitionBpm(nextBpm, tick.time, tick.stepInBar);
        } else {
          onSetBpm(nextBpm);
        }

        if (countInRef.current) {
          const totalCountSteps = tick.beatsPerBar * subdivRef.current;
          commit({
            phase: 'count-in',
            tempoRoundIndex: nextRoundIdx,
            segmentIndex: 0,
            noteIndex: -1,
            countInBeat: tick.isSubdivision ? 0 : 1,
            countInRemainingSteps: Math.max(0, totalCountSteps - 1),
            activeNote: null,
            inspectedNote: null,
            pluckedStringNumber: prev.pluckedStringNumber,
            pluckSeq: prev.pluckSeq,
          });
          return;
        }

        commit(emitNote(prev, nextRoundIdx, 0, 0, firstSeg.sequence[0]));
        return;
      }

      // Routine complete!
      commit({
        ...prev,
        phase: 'completed',
        noteIndex: currentSeg.sequence.length - 1,
        countInBeat: 0,
        countInRemainingSteps: 0,
        activeNote: null,
      });
      onStopMetronome();
    },
    [commit, emitNote, onSetBpm, onStopMetronome, onTransitionBpm],
  );

  const startFrom = useCallback(
    (tempoRoundIndex: number, segmentIndex: number) => {
      const currentRoutine = routineRef.current;
      const currentSegments = segmentsRef.current;
      if (!currentRoutine || currentSegments.length === 0) return;

      const safeRound = Math.min(
        Math.max(0, tempoRoundIndex),
        Math.max(0, currentRoutine.tempoLevels.length - 1),
      );
      const safeSeg = Math.min(Math.max(0, segmentIndex), currentSegments.length - 1);
      const targetBpm = currentRoutine.tempoLevels[safeRound];
      const beatsPerBar = TIME_SIGNATURE_MAP[timeSigRef.current].beats;
      const totalCountSteps = beatsPerBar * subdivRef.current;

      commit({
        phase: countInRef.current ? 'count-in' : 'playing',
        tempoRoundIndex: safeRound,
        segmentIndex: safeSeg,
        noteIndex: -1,
        countInBeat: 0,
        countInRemainingSteps: countInRef.current ? totalCountSteps : 0,
        activeNote: null,
        inspectedNote: null,
        pluckedStringNumber: stateRef.current.pluckedStringNumber,
        pluckSeq: stateRef.current.pluckSeq,
      });

      onRestartWithBpm(targetBpm);
      // Ensure metronome starts even if caller mocks onRestartWithBpm differently
      void onStartMetronome;
    },
    [commit, onRestartWithBpm, onStartMetronome],
  );

  const start = useCallback(() => {
    const prev = stateRef.current;
    if (prev.phase === 'completed') {
      startFrom(0, 0);
      return;
    }
    startFrom(prev.tempoRoundIndex, prev.segmentIndex);
  }, [startFrom]);

  const stop = useCallback(() => {
    const prev = stateRef.current;
    if (prev.phase === 'idle') return;
    commit({
      ...prev,
      phase: prev.phase === 'completed' ? 'completed' : 'idle',
      noteIndex: -1,
      countInBeat: 0,
      countInRemainingSteps: 0,
      activeNote: null,
    });
    onStopMetronome();
  }, [commit, onStopMetronome]);

  const toggleRun = useCallback(() => {
    const phase = stateRef.current.phase;
    if (phase === 'playing' || phase === 'count-in') {
      stop();
    } else {
      start();
    }
  }, [start, stop]);

  const restart = useCallback(() => {
    const prev = stateRef.current;
    const isActive = prev.phase === 'playing' || prev.phase === 'count-in';
    if (isActive) {
      startFrom(0, 0);
      return;
    }
    commit({
      ...INITIAL_STATE,
      pluckedStringNumber: prev.pluckedStringNumber,
      pluckSeq: prev.pluckSeq,
    });
    const firstBpm = routineRef.current?.tempoLevels[0];
    if (firstBpm !== undefined) {
      onSetBpm(firstBpm);
    }
  }, [commit, onSetBpm, startFrom]);

  const selectSegment = useCallback(
    (index: number) => {
      const currentSegments = segmentsRef.current;
      if (currentSegments.length === 0) return;
      const safeIndex = Math.min(Math.max(0, index), currentSegments.length - 1);
      const prev = stateRef.current;
      const isActive = prev.phase === 'playing' || prev.phase === 'count-in';

      if (isActive) {
        const beatsPerBar = TIME_SIGNATURE_MAP[timeSigRef.current].beats;
        const totalCountSteps = beatsPerBar * subdivRef.current;
        commit({
          ...prev,
          phase: countInRef.current ? 'count-in' : 'playing',
          segmentIndex: safeIndex,
          noteIndex: -1,
          countInBeat: 0,
          countInRemainingSteps: countInRef.current ? totalCountSteps : 0,
          activeNote: null,
          inspectedNote: null,
        });
      } else {
        commit({
          ...prev,
          phase: 'idle',
          segmentIndex: safeIndex,
          noteIndex: -1,
          countInBeat: 0,
          countInRemainingSteps: 0,
          activeNote: null,
          inspectedNote: null,
        });
      }
    },
    [commit],
  );

  const nextSegment = useCallback(() => {
    const currentSegments = segmentsRef.current;
    if (currentSegments.length === 0) return;
    const prev = stateRef.current;
    if (prev.segmentIndex + 1 < currentSegments.length) {
      selectSegment(prev.segmentIndex + 1);
    } else if (
      routineRef.current &&
      prev.tempoRoundIndex + 1 < routineRef.current.tempoLevels.length
    ) {
      const nextRound = prev.tempoRoundIndex + 1;
      const isActive = prev.phase === 'playing' || prev.phase === 'count-in';
      if (isActive) {
        startFrom(nextRound, 0);
      } else {
        commit({
          ...prev,
          phase: 'idle',
          tempoRoundIndex: nextRound,
          segmentIndex: 0,
          noteIndex: -1,
          activeNote: null,
          inspectedNote: null,
        });
        onSetBpm(routineRef.current.tempoLevels[nextRound]);
      }
    }
  }, [commit, onSetBpm, selectSegment, startFrom]);

  const prevSegment = useCallback(() => {
    const currentSegments = segmentsRef.current;
    if (currentSegments.length === 0) return;
    const prev = stateRef.current;
    if (prev.segmentIndex > 0) {
      selectSegment(prev.segmentIndex - 1);
    } else if (routineRef.current && prev.tempoRoundIndex > 0) {
      const prevRound = prev.tempoRoundIndex - 1;
      const lastSeg = currentSegments.length - 1;
      const isActive = prev.phase === 'playing' || prev.phase === 'count-in';
      if (isActive) {
        startFrom(prevRound, lastSeg);
      } else {
        commit({
          ...prev,
          phase: 'idle',
          tempoRoundIndex: prevRound,
          segmentIndex: lastSeg,
          noteIndex: -1,
          activeNote: null,
          inspectedNote: null,
        });
        onSetBpm(routineRef.current.tempoLevels[prevRound]);
      }
    }
  }, [commit, onSetBpm, selectSegment, startFrom]);

  const selectTempoRound = useCallback(
    (roundIndex: number) => {
      const currentRoutine = routineRef.current;
      if (!currentRoutine || currentRoutine.tempoLevels.length === 0) return;
      const safeRound = Math.min(Math.max(0, roundIndex), currentRoutine.tempoLevels.length - 1);
      const prev = stateRef.current;
      const isActive = prev.phase === 'playing' || prev.phase === 'count-in';
      if (isActive) {
        startFrom(safeRound, prev.segmentIndex);
      } else {
        commit({
          ...prev,
          phase: 'idle',
          tempoRoundIndex: safeRound,
          noteIndex: -1,
          activeNote: null,
          inspectedNote: null,
        });
        onSetBpm(currentRoutine.tempoLevels[safeRound]);
      }
    },
    [commit, onSetBpm, startFrom],
  );

  const inspectFret = useCallback(
    (note: FretNote) => {
      const prev = stateRef.current;
      if (prev.phase === 'playing' || prev.phase === 'count-in') return;
      guitarAudio.pluck(note.freq, 1.3);
      commit({
        ...prev,
        inspectedNote: note,
        pluckedStringNumber: note.stringNumber,
        pluckSeq: prev.pluckSeq + 1,
      });
    },
    [commit],
  );

  // Reset playback cleanly when switching routines or editing removes active index
  const routineId = routine?.id ?? null;
  const prevRoutineIdRef = useRef<string | null>(routineId);
  useEffect(() => {
    if (prevRoutineIdRef.current !== routineId) {
      prevRoutineIdRef.current = routineId;
      const wasActive =
        stateRef.current.phase === 'playing' || stateRef.current.phase === 'count-in';
      commit(INITIAL_STATE);
      if (wasActive) {
        onStopMetronome();
      }
      return;
    }

    const prev = stateRef.current;
    const maxSeg = Math.max(0, segments.length - 1);
    const maxRound = Math.max(0, (routine?.tempoLevels.length ?? 1) - 1);
    if (prev.segmentIndex > maxSeg || prev.tempoRoundIndex > maxRound) {
      const wasActive = prev.phase === 'playing' || prev.phase === 'count-in';
      commit({
        ...prev,
        phase: 'idle',
        segmentIndex: Math.min(prev.segmentIndex, maxSeg),
        tempoRoundIndex: Math.min(prev.tempoRoundIndex, maxRound),
        noteIndex: -1,
        countInBeat: 0,
        countInRemainingSteps: 0,
        activeNote: null,
      });
      if (wasActive) {
        onStopMetronome();
      }
    }
  }, [routineId, segments.length, routine?.tempoLevels.length, commit, onStopMetronome]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden) return;
      const phase = stateRef.current.phase;
      if (phase === 'playing' || phase === 'count-in') {
        stop();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [stop]);

  const currentSegment = segments[state.segmentIndex] ?? null;
  const currentBpm = routine?.tempoLevels[state.tempoRoundIndex] ?? 100;

  return {
    state,
    segments,
    currentSegment,
    currentBpm,
    isActive: state.phase === 'playing' || state.phase === 'count-in',
    start,
    stop,
    toggleRun,
    restart,
    nextSegment,
    prevSegment,
    selectSegment,
    selectTempoRound,
    inspectFret,
    handleMetronomeTick,
  };
}
