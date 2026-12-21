import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { guitarAudio } from '../engine/audio';
import {
  TUNER_A4_HZ,
  TunerPitchSmoother,
  analyzeTunerPitch,
  createYinWorkBuffers,
  detectPitchYin,
  formatPitchClass,
  type AccidentalStyle,
  type TunerMode,
} from '../engine/theory';
import {
  TUNING_PRESET_MAP,
  type ChromaticReferenceNote,
  type TuningPresetId,
} from '../data/presets';

export type TuneBadgeState = 'idle' | 'in-tune' | 'close' | 'off';

export interface TunerReadout {
  readonly noteName: string;
  readonly octave: string;
  readonly centsText: string;
  readonly freqText: string;
  readonly tuneState: TuneBadgeState;
  readonly matchedIndex: number | null;
  readonly matchedChromaticPc: number | null;
  readonly flatCue: 'none' | 'warn' | 'far';
  readonly sharpCue: 'none' | 'warn' | 'far';
  readonly statusText: string;
  readonly statusInTune: boolean;
}

const ANALYZE_INTERVAL_MS = 28;
const HOLD_READING_MS = 1200;
const TUNED_LATCH_MS = 550;

function centsToPct(clampedCents: number): number {
  return 50 + (clampedCents / 50) * 46;
}

function formatSignedCents(cents: number): string {
  const rounded = Math.round(cents);
  if (rounded === 0) return '0¢ · In Tune';
  return rounded > 0 ? `+${rounded}¢` : `−${Math.abs(rounded)}¢`;
}

function makeIdleReadout(
  mode: TunerMode,
  preset: TuningPresetId,
  statusText?: string
): TunerReadout {
  const presetInfo = TUNING_PRESET_MAP[preset];
  return {
    noteName: '—',
    octave: '',
    centsText: `A4 = ${TUNER_A4_HZ} Hz`,
    freqText: mode === 'chromatic' ? 'Chromatic · All 12 Notes' : presetInfo.fullLabel,
    tuneState: 'idle',
    matchedIndex: null,
    matchedChromaticPc: null,
    flatCue: 'none',
    sharpCue: 'none',
    statusText:
      statusText ??
      (mode === 'chromatic'
        ? 'Chromatic mode active — play any note to check pitch, or tap a reference tone below.'
        : 'Enable your mic to tune live, or tap any string below to hear its reference pitch.'),
    statusInTune: false,
  };
}

interface UseTunerParams {
  readonly preset: TuningPresetId;
  readonly mode: TunerMode;
  readonly accidentalStyle: AccidentalStyle;
  readonly needleRef: RefObject<HTMLDivElement | null>;
  readonly levelFillRef: RefObject<HTMLDivElement | null>;
}

export function useTuner({
  preset,
  mode,
  accidentalStyle,
  needleRef,
  levelFillRef,
}: UseTunerParams) {
  const [isListening, setIsListening] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [lockedIndex, setLockedIndex] = useState<number | null>(null);
  const [tunedKeys, setTunedKeys] = useState<ReadonlySet<string>>(() => new Set());
  const [readout, setReadout] = useState<TunerReadout>(() => makeIdleReadout(mode, preset));

  const workBuffersRef = useRef(createYinWorkBuffers(4096));
  const smootherRef = useRef(new TunerPitchSmoother());
  const rafRef = useRef<number | null>(null);
  const listeningRef = useRef(false);
  const lastAnalyzeRef = useRef(0);
  const lastReadingAtRef = useRef(0);
  const prevTargetMidiRef = useRef<number | null>(null);
  const prevStringNumberRef = useRef<number | null>(null);
  const inTuneSinceRef = useRef(0);
  const inTuneCandidateRef = useRef<string | null>(null);

  const presetRef = useRef(preset);
  const modeRef = useRef(mode);
  const lockedIndexRef = useRef(lockedIndex);
  const accidentalRef = useRef(accidentalStyle);

  presetRef.current = preset;
  modeRef.current = mode;
  lockedIndexRef.current = lockedIndex;
  accidentalRef.current = accidentalStyle;

  const autoString = lockedIndex === null;

  const resetNeedleDom = useCallback(() => {
    if (needleRef.current) {
      needleRef.current.style.setProperty('--needle', '50%');
      needleRef.current.className = 'meter-needle';
    }
    if (levelFillRef.current) {
      levelFillRef.current.style.width = '0%';
    }
  }, [needleRef, levelFillRef]);

  const stopMic = useCallback(
    (statusMessage?: string) => {
      listeningRef.current = false;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      guitarAudio.stopTunerMic();
      smootherRef.current.reset();
      prevTargetMidiRef.current = null;
      prevStringNumberRef.current = null;
      inTuneSinceRef.current = 0;
      inTuneCandidateRef.current = null;
      setIsListening(false);
      setIsStarting(false);
      resetNeedleDom();
      setReadout((prev) => ({
        ...prev,
        tuneState: 'idle',
        flatCue: 'none',
        sharpCue: 'none',
        matchedIndex: null,
        matchedChromaticPc: null,
        statusInTune: false,
        statusText: statusMessage ?? 'Mic paused. Tap Start Mic to resume.',
      }));
    },
    [resetNeedleDom]
  );

  // Sync idle label when preset or mode changes while not listening
  useEffect(() => {
    if (!listeningRef.current) {
      setReadout(makeIdleReadout(mode, preset));
    }
  }, [mode, preset]);

  const runFrame = useCallback(() => {
    if (!listeningRef.current) return;

    const data = guitarAudio.readTunerSamples();
    const now = performance.now();

    if (data && now - lastAnalyzeRef.current >= ANALYZE_INTERVAL_MS) {
      lastAnalyzeRef.current = now;
      const detected = detectPitchYin(data.samples, data.sampleRate, {
        workBuffers: workBuffersRef.current,
      });

      // Direct DOM update for 60fps smooth level meter without React re-render
      if (levelFillRef.current) {
        const levelPct = Math.min(100, Math.round(detected.rms * 420));
        levelFillRef.current.style.width = `${levelPct}%`;
      }

      if (detected.freq !== null) {
        const smoothed = smootherRef.current.push(detected.freq, now);
        if (smoothed !== null) {
          const activePreset = TUNING_PRESET_MAP[presetRef.current];
          const targets = activePreset.strings;
          const lockedTarget =
            modeRef.current === 'guitar' && lockedIndexRef.current !== null
              ? targets[lockedIndexRef.current]
              : null;

          const analysis = analyzeTunerPitch(smoothed, {
            tuningMode: modeRef.current,
            lockedString: lockedTarget ? lockedTarget.stringNumber : null,
            prevTargetMidi: prevTargetMidiRef.current,
            prevStringNumber: prevStringNumberRef.current,
            targets,
          });

          if (analysis) {
            lastReadingAtRef.current = now;
            prevTargetMidiRef.current = analysis.targetMidi;
            prevStringNumberRef.current = analysis.stringNumber;

            const pct = centsToPct(analysis.clampedCents);
            const tuneState: TuneBadgeState = analysis.isInTune
              ? 'in-tune'
              : analysis.isClose
                ? 'close'
                : 'off';

            // Direct DOM update for 60fps smooth needle
            if (needleRef.current) {
              needleRef.current.style.setProperty('--needle', `${pct.toFixed(1)}%`);
              needleRef.current.className = `meter-needle active ${tuneState}`;
            }

            const matchedIndex =
              analysis.stringNumber !== null
                ? targets.findIndex((t) => t.stringNumber === analysis.stringNumber)
                : null;

            const resolvedIdx = matchedIndex !== null && matchedIndex >= 0 ? matchedIndex : null;

            // Latch tuned dot after holding steady in tune
            if (modeRef.current === 'guitar' && analysis.isInTune && resolvedIdx !== null) {
              const key = `${presetRef.current}-${resolvedIdx}`;
              if (inTuneCandidateRef.current === key) {
                if (now - inTuneSinceRef.current >= TUNED_LATCH_MS) {
                  setTunedKeys((prev) => {
                    if (prev.has(key)) return prev;
                    const next = new Set(prev);
                    next.add(key);
                    return next;
                  });
                }
              } else {
                inTuneCandidateRef.current = key;
                inTuneSinceRef.current = now;
              }
            } else {
              inTuneCandidateRef.current = null;
              inTuneSinceRef.current = 0;
            }

            const noteName =
              modeRef.current === 'guitar' && resolvedIdx !== null
                ? targets[resolvedIdx].shortName
                : formatPitchClass(analysis.pc, accidentalRef.current);

            const flatCue =
              analysis.cents < -5 ? (analysis.cents < -15 ? 'far' : 'warn') : 'none';
            const sharpCue =
              analysis.cents > 5 ? (analysis.cents > 15 ? 'far' : 'warn') : 'none';

            const statusText = analysis.isInTune
              ? 'In tune!'
              : analysis.cents < 0
                ? 'Tune up (pitch is flat)'
                : 'Tune down (pitch is sharp)';

            setReadout({
              noteName,
              octave: String(analysis.octave),
              centsText: analysis.isInTune ? '0¢ · In Tune' : formatSignedCents(analysis.cents),
              freqText: `${analysis.freq.toFixed(1)} Hz`,
              tuneState,
              matchedIndex: resolvedIdx,
              matchedChromaticPc: modeRef.current === 'chromatic' ? analysis.pc : null,
              flatCue,
              sharpCue,
              statusText,
              statusInTune: analysis.isInTune,
            });
          }
        }
      } else if (
        lastReadingAtRef.current > 0 &&
        now - lastReadingAtRef.current > HOLD_READING_MS
      ) {
        lastReadingAtRef.current = 0;
        smootherRef.current.reset();
        prevTargetMidiRef.current = null;
        prevStringNumberRef.current = null;
        if (needleRef.current) {
          needleRef.current.className = 'meter-needle';
        }
        setReadout((prev) => ({
          ...prev,
          flatCue: 'none',
          sharpCue: 'none',
          statusInTune: false,
          statusText:
            modeRef.current === 'chromatic'
              ? 'Listening… play any note.'
              : 'Listening… pluck an open string.',
        }));
      }
    }

    rafRef.current = requestAnimationFrame(runFrame);
  }, [levelFillRef, needleRef]);

  const toggleMic = useCallback(async () => {
    if (listeningRef.current || isStarting) {
      stopMic();
      return;
    }

    setIsStarting(true);
    try {
      const result = await guitarAudio.startTunerMic({
        onEnded: () => {
          stopMic('Microphone disconnected.');
        },
      });
      if (result.cancelled) {
        setIsStarting(false);
        return;
      }

      listeningRef.current = true;
      smootherRef.current.reset();
      lastAnalyzeRef.current = 0;
      lastReadingAtRef.current = 0;
      setIsStarting(false);
      setIsListening(true);
      setReadout((prev) => ({
        ...prev,
        statusInTune: false,
        statusText:
          modeRef.current === 'chromatic'
            ? 'Listening… play any note.'
            : 'Listening… pluck an open string.',
      }));
      rafRef.current = requestAnimationFrame(runFrame);
    } catch {
      setIsStarting(false);
      setIsListening(false);
      setReadout((prev) => ({
        ...prev,
        statusInTune: false,
        statusText: 'Microphone access unavailable — tap a reference tone below.',
      }));
    }
  }, [isStarting, runFrame, stopMic]);

  const selectStringTarget = useCallback(
    (index: number) => {
      const target = TUNING_PRESET_MAP[preset].strings[index];
      if (!target) return;
      guitarAudio.pluck(target.freq, 1.35);

      if (lockedIndex === index) {
        setLockedIndex(null);
        setReadout((prev) => ({
          ...prev,
          statusInTune: false,
          statusText: `Playing ${target.ordinal} (${target.displayName}). Auto String detection active.`,
        }));
      } else {
        setLockedIndex(index);
        setReadout((prev) => ({
          ...prev,
          statusInTune: false,
          statusText: `Locked to ${target.ordinal} String (${target.displayName} · ${target.freq.toFixed(1)} Hz).`,
        }));
      }
    },
    [lockedIndex, preset]
  );

  const playChromaticReference = useCallback(
    (note: ChromaticReferenceNote) => {
      guitarAudio.pluck(note.freq, 1.35);
      const label = accidentalStyle === 'flat' ? note.flat : note.sharp;
      setReadout((prev) => ({
        ...prev,
        statusInTune: false,
        statusText: `Playing ${label}4 (${note.freq.toFixed(1)} Hz) reference tone.`,
      }));
    },
    [accidentalStyle]
  );

  const enableAutoString = useCallback(() => {
    setLockedIndex(null);
    setReadout((prev) => ({
      ...prev,
      statusInTune: false,
      statusText: isListening
        ? 'Listening… pluck any open string.'
        : 'Auto String detection active. Enable your mic or tap a string reference tone.',
    }));
  }, [isListening]);

  const resetLockForPreset = useCallback(() => {
    setLockedIndex(null);
  }, []);

  useEffect(() => {
    return () => {
      listeningRef.current = false;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      guitarAudio.stopTunerMic();
    };
  }, []);

  return {
    isListening,
    isStarting,
    autoString,
    lockedIndex,
    tunedKeys,
    readout,
    toggleMic,
    stopMic,
    selectStringTarget,
    playChromaticReference,
    enableAutoString,
    resetLockForPreset,
  };
}
