import { useCallback, useEffect, useRef, useState } from 'react';
import { guitarAudio, type MetronomeAccentLevel } from '../engine/audio';
import {
  BPM_MAX,
  BPM_MIN,
  TIME_SIGNATURE_MAP,
  type SubdivisionValue,
  type TimeSignatureId,
} from '../data/presets';

const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD_SEC = 0.1;
const OVERDUE_THRESHOLD_SEC = 0.15;
const TAP_RESET_MS = 2200;
const MAX_TAP_SAMPLES = 5;

function clampBpm(bpm: number): number {
  return Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(bpm)));
}

export interface MetronomeTick {
  readonly time: number;
  readonly beatIndex: number;
  readonly isSubdivision: boolean;
  readonly subIndex: number;
  readonly beatsPerBar: number;
  readonly stepInBar: number;
}

interface UseMetronomeParams {
  readonly bpm: number;
  readonly timeSignature: TimeSignatureId;
  readonly subdivision: SubdivisionValue;
  readonly accentBeat1: boolean;
  readonly onBpmChange: (bpm: number) => void;
  readonly onVisualTick?: (tick: MetronomeTick) => void;
}

type VisualBeatEvent = MetronomeTick;

export function useMetronome({
  bpm,
  timeSignature,
  subdivision,
  accentBeat1,
  onBpmChange,
  onVisualTick,
}: UseMetronomeParams) {
  const [isRunning, setIsRunning] = useState(false);
  const [activeBeatIndex, setActiveBeatIndex] = useState(-1);

  const runningRef = useRef(false);
  const bpmRef = useRef(bpm);
  const timeSigRef = useRef(timeSignature);
  const subdivRef = useRef(subdivision);
  const accentRef = useRef(accentBeat1);
  const onVisualTickRef = useRef(onVisualTick);

  const nextStepTimeRef = useRef(0);
  const nextStepIndexRef = useRef(0);
  const schedulerIdRef = useRef<number | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const sessionIdRef = useRef(0);
  const visualQueueRef = useRef<VisualBeatEvent[]>([]);
  const tapTimesRef = useRef<number[]>([]);

  bpmRef.current = bpm;
  timeSigRef.current = timeSignature;
  subdivRef.current = subdivision;
  accentRef.current = accentBeat1;
  onVisualTickRef.current = onVisualTick;

  const stopLoops = useCallback(() => {
    sessionIdRef.current += 1;
    if (schedulerIdRef.current !== null) {
      window.clearInterval(schedulerIdRef.current);
      schedulerIdRef.current = null;
    }
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    visualQueueRef.current = [];
    guitarAudio.cancelScheduledClicks?.();
  }, []);

  const scheduleStep = useCallback((stepIndex: number, when: number) => {
    const beats = TIME_SIGNATURE_MAP[timeSigRef.current].beats;
    const subdiv = subdivRef.current;
    const beatIndex = Math.floor(stepIndex / subdiv) % beats;
    const subIndex = stepIndex % subdiv;
    const isSub = subIndex !== 0;

    let accentLevel: MetronomeAccentLevel = 'normal';
    if (isSub) {
      accentLevel = 'subdivision';
    } else if (beatIndex === 0 && accentRef.current) {
      accentLevel = 'strong';
    } else if (timeSigRef.current === '6/8' && beatIndex === 3 && accentRef.current) {
      accentLevel = 'medium';
    }

    guitarAudio.scheduleMetronomeClick(when, accentLevel);

    visualQueueRef.current.push({
      time: when,
      beatIndex,
      isSubdivision: isSub,
      subIndex,
      beatsPerBar: beats,
      stepInBar: stepIndex,
    });
  }, []);

  const start = useCallback(() => {
    const ctx = guitarAudio.ensureClockContext();
    if (!ctx) return;

    stopLoops();
    const sessionId = sessionIdRef.current;
    runningRef.current = true;
    nextStepIndexRef.current = 0;
    nextStepTimeRef.current = ctx.currentTime + 0.04;
    setIsRunning(true);

    schedulerIdRef.current = window.setInterval(() => {
      if (!runningRef.current || sessionIdRef.current !== sessionId) return;
      const audioCtx = guitarAudio.ensureClockContext();
      if (!audioCtx) return;

      while (nextStepTimeRef.current < audioCtx.currentTime + SCHEDULE_AHEAD_SEC) {
        const beats = TIME_SIGNATURE_MAP[timeSigRef.current].beats;
        const totalSteps = beats * subdivRef.current;
        const step = nextStepIndexRef.current % totalSteps;

        scheduleStep(step, nextStepTimeRef.current);

        const secPerBeat = 60 / bpmRef.current;
        nextStepTimeRef.current += secPerBeat / subdivRef.current;
        nextStepIndexRef.current = (step + 1) % totalSteps;
      }
    }, LOOKAHEAD_MS);

    const visualTick = () => {
      if (!runningRef.current || sessionIdRef.current !== sessionId) return;
      const audioCtx = guitarAudio.ensureClockContext();
      if (audioCtx) {
        const now = audioCtx.currentTime;
        let latestBeat: number | null = null;
        while (visualQueueRef.current.length > 0 && visualQueueRef.current[0].time <= now + 0.01) {
          const event = visualQueueRef.current.shift()!;
          if (!event.isSubdivision) {
            latestBeat = event.beatIndex;
          }
          if (now - event.time <= OVERDUE_THRESHOLD_SEC) {
            onVisualTickRef.current?.(event);
            if (!runningRef.current || sessionIdRef.current !== sessionId) return;
          }
        }
        if (latestBeat !== null) {
          setActiveBeatIndex(latestBeat);
        }
      }
      if (!runningRef.current || sessionIdRef.current !== sessionId) return;
      rafIdRef.current = requestAnimationFrame(visualTick);
    };
    rafIdRef.current = requestAnimationFrame(visualTick);
  }, [scheduleStep, stopLoops]);

  const stop = useCallback(() => {
    runningRef.current = false;
    stopLoops();
    setIsRunning(false);
    setActiveBeatIndex(-1);
  }, [stopLoops]);

  const restartWithBpm = useCallback(
    (next: number) => {
      const clamped = clampBpm(next);
      bpmRef.current = clamped;
      onBpmChange(clamped);
      start();
    },
    [onBpmChange, start],
  );

  const transitionBpmAt = useCallback(
    (next: number, boundaryTime: number, boundaryStepInBar: number) => {
      const clamped = clampBpm(next);
      bpmRef.current = clamped;
      onBpmChange(clamped);
      guitarAudio.cancelScheduledClicks?.(boundaryTime);
      const queue = visualQueueRef.current;
      let writeIdx = 0;
      for (let i = 0; i < queue.length; i++) {
        if (queue[i].time <= boundaryTime + 0.0005) {
          queue[writeIdx++] = queue[i];
        }
      }
      queue.length = writeIdx;
      const beats = TIME_SIGNATURE_MAP[timeSigRef.current].beats;
      const totalSteps = beats * subdivRef.current;
      nextStepTimeRef.current = boundaryTime + 60 / clamped / subdivRef.current;
      nextStepIndexRef.current = (boundaryStepInBar + 1) % totalSteps;
    },
    [onBpmChange],
  );

  const toggleRunning = useCallback(() => {
    if (runningRef.current) {
      stop();
    } else {
      start();
    }
  }, [start, stop]);

  const setBpm = useCallback(
    (next: number) => {
      const clamped = clampBpm(next);
      bpmRef.current = clamped;
      onBpmChange(clamped);
    },
    [onBpmChange],
  );

  const stepBpm = useCallback(
    (delta: number) => {
      onBpmChange(clampBpm(bpmRef.current + delta));
    },
    [onBpmChange],
  );

  const tapTempo = useCallback(() => {
    const now = performance.now();
    const list = tapTimesRef.current;
    if (list.length > 0 && now - list[list.length - 1] > TAP_RESET_MS) {
      list.length = 0;
    }
    list.push(now);
    if (list.length > MAX_TAP_SAMPLES) {
      list.shift();
    }
    if (list.length >= 2) {
      let sum = 0;
      for (let i = 1; i < list.length; i++) {
        sum += list[i] - list[i - 1];
      }
      const avgMs = sum / (list.length - 1);
      if (avgMs > 0) {
        onBpmChange(clampBpm(60000 / avgMs));
      }
    }
  }, [onBpmChange]);

  // Reset beat index cleanly when time signature changes
  useEffect(() => {
    nextStepIndexRef.current = 0;
    setActiveBeatIndex(-1);
  }, [timeSignature, subdivision]);

  useEffect(() => {
    return () => {
      runningRef.current = false;
      stopLoops();
    };
  }, [stopLoops]);

  return {
    isRunning,
    activeBeatIndex,
    start,
    toggleRunning,
    stop,
    restartWithBpm,
    transitionBpmAt,
    setBpm,
    stepBpm,
    tapTempo,
  };
}
