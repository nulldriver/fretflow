// Live Web Audio microphone pitch detection (YIN) & standard guitar tuning analysis.
// Audio samples are analyzed transiently in-place and never recorded, stored, or transmitted.

import { PITCH_CLASSES, STRINGS_LOW_TO_HIGH, getNoteAt } from './theory.js';

export const IN_TUNE_CENTS_TOLERANCE = 5;
export const METER_MAX_CENTS = 50;
export const MIN_TUNER_FREQ = 55;
export const MAX_TUNER_FREQ = 1000;

const DEFAULT_RMS_THRESHOLD = 0.0075;
const DEFAULT_YIN_THRESHOLD = 0.15;
const FALLBACK_YIN_THRESHOLD = 0.28;
const NOTE_HOLD_MS = 650;
const ANALYSIS_INTERVAL_MS = 32;

// Standard guitar tuning (6th Low E -> 1st High e): E2, A2, D3, G3, B3, E4
export const STANDARD_TUNING_STRINGS = STRINGS_LOW_TO_HIGH.map((str) => {
  const open = getNoteAt(str.number, 0);
  return {
    stringNumber: str.number,
    shortName: str.shortName,
    label: str.label,
    openNote: open.sharp,
    noteWithOctave: `${open.sharp}${open.octave}`,
    octave: open.octave,
    midi: open.midi,
    pc: open.pc,
    freq: open.freq,
  };
});

export function getStandardTuningString(stringNumber) {
  return (
    STANDARD_TUNING_STRINGS.find((s) => s.stringNumber === Number(stringNumber)) ||
    STANDARD_TUNING_STRINGS[0]
  );
}

export function frequencyToCents(freq, referenceFreq) {
  return 1200 * Math.log2(freq / referenceFreq);
}

/**
 * Maps a detected frequency in Hz to its nearest equal-tempered chromatic note (A4 = 440 Hz).
 */
export function getDetectedNoteFromFrequency(freq) {
  if (!Number.isFinite(freq) || freq <= 0) return null;
  const exactMidi = 69 + 12 * Math.log2(freq / 440);
  const midi = Math.round(exactMidi);
  const pc = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  const noteFreq = 440 * Math.pow(2, (midi - 69) / 12);
  const centsFromNearest = frequencyToCents(freq, noteFreq);
  const pitchInfo = PITCH_CLASSES[pc];

  return {
    midi,
    pc,
    octave,
    freq: noteFreq,
    centsFromNearest,
    isNatural: pitchInfo.isNatural,
    sharp: pitchInfo.sharp,
    flat: pitchInfo.flat,
    both: pitchInfo.both,
  };
}

/**
 * Finds the closest standard-tuning open guitar string (E2, A2, D3, G3, B3, E4) to a frequency.
 */
export function findClosestStandardString(freq) {
  if (!Number.isFinite(freq) || freq <= 0) return null;
  let bestTarget = STANDARD_TUNING_STRINGS[0];
  let bestCents = frequencyToCents(freq, bestTarget.freq);

  for (let i = 1; i < STANDARD_TUNING_STRINGS.length; i++) {
    const candidate = STANDARD_TUNING_STRINGS[i];
    const cents = frequencyToCents(freq, candidate.freq);
    if (Math.abs(cents) < Math.abs(bestCents)) {
      bestTarget = candidate;
      bestCents = cents;
    }
  }

  return {
    target: bestTarget,
    cents: bestCents,
  };
}

/**
 * Computes complete tuning analysis for a detected pitch relative to the selected guitar string,
 * including detected note, closest target string, flat/sharp/in-tune status, and meter position.
 */
export function analyzeTuningPitch(freq, targetStringNumber = 6) {
  if (!Number.isFinite(freq) || freq <= 0) return null;

  const targetString = getStandardTuningString(targetStringNumber);
  const detectedNote = getDetectedNoteFromFrequency(freq);
  const closest = findClosestStandardString(freq);
  const cents = frequencyToCents(freq, targetString.freq);
  const clampedCents = Math.max(-METER_MAX_CENTS, Math.min(METER_MAX_CENTS, cents));
  const isFarOff = Math.abs(cents) > METER_MAX_CENTS;

  let direction = 'in-tune';
  if (cents < -IN_TUNE_CENTS_TOLERANCE) {
    direction = 'flat';
  } else if (cents > IN_TUNE_CENTS_TOLERANCE) {
    direction = 'sharp';
  }

  return {
    frequency: freq,
    detectedNote,
    targetString,
    closestString: closest.target,
    closestStringCents: closest.cents,
    matchesClosestString: closest.target.stringNumber === targetString.stringNumber,
    cents,
    roundedCents: Math.round(cents),
    clampedCents,
    isFarOff,
    direction,
    isInTune: direction === 'in-tune',
  };
}

/**
 * Time-domain fundamental pitch detector using the YIN cumulative mean normalized difference
 * algorithm with parabolic lag interpolation. Resistant to strong upper guitar harmonics.
 */
export function detectPitchYin(buffer, sampleRate, options = {}) {
  if (!buffer || buffer.length < 64 || !Number.isFinite(sampleRate) || sampleRate <= 0) {
    return { frequency: null, rms: 0, clarity: 0, reason: 'invalid-input' };
  }

  const minFreq = options.minFreq ?? MIN_TUNER_FREQ;
  const maxFreq = options.maxFreq ?? MAX_TUNER_FREQ;
  const rmsThreshold = options.rmsThreshold ?? DEFAULT_RMS_THRESHOLD;
  const yinThreshold = options.yinThreshold ?? DEFAULT_YIN_THRESHOLD;

  const n = buffer.length;

  // Compute DC-adjusted RMS amplitude to gate out ambient room noise
  let mean = 0;
  for (let i = 0; i < n; i++) {
    mean += buffer[i];
  }
  mean /= n;

  let sumSq = 0;
  for (let i = 0; i < n; i++) {
    const centered = buffer[i] - mean;
    sumSq += centered * centered;
  }
  const rms = Math.sqrt(sumSq / n);

  if (rms < rmsThreshold) {
    return { frequency: null, rms, clarity: 0, reason: 'quiet' };
  }

  const minTau = Math.max(2, Math.floor(sampleRate / maxFreq));
  const maxTau = Math.min(Math.floor(n / 2) - 2, Math.ceil(sampleRate / minFreq));
  if (maxTau <= minTau) {
    return { frequency: null, rms, clarity: 0, reason: 'invalid-window' };
  }

  const windowSize = Math.min(2048, n - maxTau - 2);
  const workBuffer =
    options.workBuffer && options.workBuffer.length >= maxTau + 2
      ? options.workBuffer
      : new Float32Array(maxTau + 2);

  workBuffer[0] = 1;
  let runningSum = 0;

  for (let tau = 1; tau <= maxTau + 1; tau++) {
    let diffSum = 0;
    for (let i = 0; i < windowSize; i++) {
      const delta = buffer[i] - buffer[i + tau];
      diffSum += delta * delta;
    }
    runningSum += diffSum;
    workBuffer[tau] = runningSum > 0 ? (diffSum * tau) / runningSum : 1;
  }

  // Pick the first local minimum below threshold to avoid sub-octave lock
  let bestTau = -1;
  for (let tau = minTau; tau <= maxTau; tau++) {
    if (workBuffer[tau] < yinThreshold) {
      while (tau + 1 <= maxTau && workBuffer[tau + 1] < workBuffer[tau]) {
        tau += 1;
      }
      bestTau = tau;
      break;
    }
  }

  if (bestTau === -1) {
    let minVal = Infinity;
    let minIdx = -1;
    for (let tau = minTau; tau <= maxTau; tau++) {
      if (workBuffer[tau] < minVal) {
        minVal = workBuffer[tau];
        minIdx = tau;
      }
    }
    if (minIdx !== -1 && minVal < FALLBACK_YIN_THRESHOLD) {
      bestTau = minIdx;
    }
  }

  if (bestTau === -1) {
    return { frequency: null, rms, clarity: 0, reason: 'aperiodic' };
  }

  // Parabolic interpolation around bestTau for sub-sample frequency precision
  const y0 = workBuffer[bestTau - 1];
  const y1 = workBuffer[bestTau];
  const y2 = workBuffer[bestTau + 1];
  const denom = 2 * (y0 - 2 * y1 + y2);

  let refinedTau = bestTau;
  if (Math.abs(denom) > 1e-12) {
    const shift = (y0 - y2) / denom;
    if (Math.abs(shift) < 1) {
      refinedTau = bestTau + shift;
    }
  }

  const frequency = sampleRate / refinedTau;
  const clarity = Math.max(0, Math.min(1, 1 - y1));

  if (!Number.isFinite(frequency) || frequency < minFreq || frequency > maxFreq) {
    return { frequency: null, rms, clarity: 0, reason: 'out-of-range' };
  }

  return { frequency, rms, clarity };
}

/**
 * Inspects browser capabilities before attempting microphone access.
 */
export function checkMicrophoneSupport(env = globalThis) {
  if (env.isSecureContext === false) {
    return {
      supported: false,
      kind: 'unavailable',
      reason: 'insecure-context',
      title: 'Secure connection required',
      message:
        'Microphone access requires HTTPS or localhost. Open FretFlow over a secure connection to use the live tuner, or use Play Reference to tune by ear.',
    };
  }

  const mediaDevices = env.navigator?.mediaDevices;
  if (!mediaDevices || typeof mediaDevices.getUserMedia !== 'function') {
    return {
      supported: false,
      kind: 'unavailable',
      reason: 'unsupported-browser',
      title: 'Microphone unavailable in this browser',
      message:
        'This browser does not support live microphone input. Try a modern browser with microphone support, or use Play Reference to tune by ear.',
    };
  }

  const AudioCtx = env.AudioContext || env.webkitAudioContext;
  if (!AudioCtx) {
    return {
      supported: false,
      kind: 'unavailable',
      reason: 'no-audio-context',
      title: 'Web Audio unavailable',
      message:
        'Web Audio is unavailable in this browser, so live pitch detection cannot run. You can still select strings to inspect standard tuning.',
    };
  }

  return { supported: true };
}

/**
 * Translates getUserMedia / Web Audio errors into clear, actionable messages.
 */
export function classifyMicrophoneError(err) {
  const name = err?.name || '';

  if (
    name === 'NotAllowedError' ||
    name === 'PermissionDeniedError' ||
    name === 'SecurityError'
  ) {
    return {
      kind: 'denied',
      reason: 'permission-denied',
      title: 'Microphone access was blocked',
      message:
        'FretFlow needs microphone permission to hear your guitar strings. Allow microphone access in your browser’s address bar or site settings, then click Try Again. Audio is analyzed live and never stored.',
    };
  }

  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return {
      kind: 'unavailable',
      reason: 'device-not-found',
      title: 'No microphone detected',
      message:
        'No audio input device was found on this device. Connect a microphone or guitar audio interface, then click Try Again.',
    };
  }

  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return {
      kind: 'unavailable',
      reason: 'device-busy',
      title: 'Microphone could not be started',
      message:
        'Another application or browser tab may be using your microphone. Close other audio apps and click Try Again.',
    };
  }

  return {
    kind: 'unavailable',
    reason: 'unknown-error',
    title: 'Unable to access microphone',
    message:
      'Microphone input could not be started. Check your audio input device and browser permissions, then click Try Again.',
  };
}

function medianOfSorted(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Manages live microphone capture and real-time pitch updates without storing any audio.
 */
export class MicrophoneTunerEngine {
  constructor({ onStateChange, onPitchUpdate } = {}) {
    this.onStateChange = onStateChange || (() => {});
    this.onPitchUpdate = onPitchUpdate || (() => {});

    this.status = 'idle'; // 'idle' | 'requesting' | 'listening' | 'denied' | 'unavailable'
    this.errorInfo = null;

    this._sessionToken = 0;
    this._audioCtx = null;
    this._stream = null;
    this._sourceNode = null;
    this._analyser = null;
    this._sampleBuffer = null;
    this._yinWorkBuffer = null;
    this._rafId = null;
    this._lastAnalysisTime = 0;

    this._recentFreqs = [];
    this._smoothedFreq = null;
    this._mismatchFrames = 0;
    this._lastValidAt = 0;
  }

  isListening() {
    return this.status === 'listening';
  }

  isBusy() {
    return this.status === 'requesting';
  }

  async start() {
    if (this.status === 'listening' || this.status === 'requesting') {
      return this.status === 'listening';
    }

    const support = checkMicrophoneSupport();
    if (!support.supported) {
      this._cleanupResources();
      this.status = support.kind;
      this.errorInfo = support;
      this.onStateChange(this.status, this.errorInfo);
      return false;
    }

    const token = ++this._sessionToken;
    this.status = 'requesting';
    this.errorInfo = null;
    this.onStateChange(this.status, null);

    let stream = null;
    try {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
        });
      } catch (constraintErr) {
        if (
          constraintErr?.name === 'OverconstrainedError' ||
          constraintErr?.name === 'TypeError'
        ) {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } else {
          throw constraintErr;
        }
      }

      // If stop() was called while awaiting permission, release tracks immediately
      if (token !== this._sessionToken) {
        for (const track of stream.getTracks()) {
          track.stop();
        }
        return false;
      }

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      this._audioCtx = ctx;
      this._stream = stream;
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      if (token !== this._sessionToken) {
        for (const track of stream.getTracks()) {
          track.stop();
        }
        ctx.close().catch(() => {});
        return false;
      }

      const analyser = ctx.createAnalyser();
      analyser.fftSize = ctx.sampleRate > 64000 ? 8192 : 4096;
      analyser.smoothingTimeConstant = 0;

      // Connect microphone exclusively to the analyser (never to destination speakers or any recorder)
      const source = ctx.createMediaStreamSource(stream);
      source.connect(analyser);

      const maxTau = Math.ceil(ctx.sampleRate / MIN_TUNER_FREQ);
      this._audioCtx = ctx;
      this._stream = stream;
      this._sourceNode = source;
      this._analyser = analyser;
      this._sampleBuffer = new Float32Array(analyser.fftSize);
      this._yinWorkBuffer = new Float32Array(maxTau + 4);
      this._resetPitchSmoothing();

      for (const track of stream.getAudioTracks()) {
        track.addEventListener('ended', () => {
          if (token === this._sessionToken && this.status === 'listening') {
            this._cleanupResources();
            this.status = 'unavailable';
            this.errorInfo = {
              kind: 'unavailable',
              reason: 'device-disconnected',
              title: 'Microphone disconnected',
              message:
                'Microphone input stopped unexpectedly. Reconnect your microphone and click Start Microphone to continue.',
            };
            this.onStateChange(this.status, this.errorInfo);
          }
        });
      }

      this.status = 'listening';
      this.errorInfo = null;
      this.onStateChange(this.status, null);
      this._scheduleLoop(token);
      return true;
    } catch (err) {
      if (stream) {
        for (const track of stream.getTracks()) {
          track.stop();
        }
      }
      if (token !== this._sessionToken) {
        return false;
      }
      this._cleanupResources();
      const classified = classifyMicrophoneError(err);
      this.status = classified.kind;
      this.errorInfo = classified;
      this.onStateChange(this.status, this.errorInfo);
      return false;
    }
  }

  stop() {
    this._sessionToken += 1;
    const wasActive = this.status !== 'idle';
    this._cleanupResources();
    this.status = 'idle';
    this.errorInfo = null;
    if (wasActive) {
      this.onStateChange('idle', null);
    }
  }

  _resetPitchSmoothing() {
    this._recentFreqs = [];
    this._smoothedFreq = null;
    this._mismatchFrames = 0;
    this._lastValidAt = 0;
    this._lastAnalysisTime = 0;
  }

  _cleanupResources() {
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }

    if (this._sourceNode) {
      try {
        this._sourceNode.disconnect();
      } catch {
        // Ignore already disconnected node
      }
      this._sourceNode = null;
    }

    if (this._analyser) {
      try {
        this._analyser.disconnect();
      } catch {
        // Ignore already disconnected node
      }
      this._analyser = null;
    }

    if (this._stream) {
      for (const track of this._stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // Ignore stopped tracks
        }
      }
      this._stream = null;
    }

    if (this._audioCtx) {
      const ctx = this._audioCtx;
      this._audioCtx = null;
      ctx.close().catch(() => {});
    }

    // Explicitly zero transient buffers so no captured audio samples linger in memory
    if (this._sampleBuffer) {
      this._sampleBuffer.fill(0);
      this._sampleBuffer = null;
    }
    if (this._yinWorkBuffer) {
      this._yinWorkBuffer.fill(0);
      this._yinWorkBuffer = null;
    }

    this._resetPitchSmoothing();
  }

  _scheduleLoop(token) {
    const tick = (timestamp) => {
      if (token !== this._sessionToken || this.status !== 'listening' || !this._analyser) {
        return;
      }

      if (timestamp - this._lastAnalysisTime >= ANALYSIS_INTERVAL_MS) {
        this._lastAnalysisTime = timestamp;
        this._processAudioFrame(timestamp);
      }

      this._rafId = requestAnimationFrame(tick);
    };

    this._rafId = requestAnimationFrame(tick);
  }

  _processAudioFrame(nowMs) {
    if (!this._analyser || !this._sampleBuffer || !this._audioCtx) return;

    this._analyser.getFloatTimeDomainData(this._sampleBuffer);
    const result = detectPitchYin(this._sampleBuffer, this._audioCtx.sampleRate, {
      workBuffer: this._yinWorkBuffer,
    });
    // Zero sample buffer immediately after transient pitch extraction
    this._sampleBuffer.fill(0);

    if (result.frequency !== null) {
      const rawFreq = result.frequency;

      if (this._smoothedFreq !== null) {
        const jumpCents = Math.abs(frequencyToCents(rawFreq, this._smoothedFreq));
        if (jumpCents > 180) {
          this._mismatchFrames += 1;
          if (this._mismatchFrames >= 2) {
            // Genuine string/note change: reset history immediately for crisp response
            this._recentFreqs = [rawFreq];
            this._smoothedFreq = rawFreq;
            this._mismatchFrames = 0;
          }
        } else {
          this._mismatchFrames = 0;
          this._recentFreqs.push(rawFreq);
          if (this._recentFreqs.length > 5) {
            this._recentFreqs.shift();
          }
          const medianFreq = medianOfSorted(this._recentFreqs);
          this._smoothedFreq += 0.34 * (medianFreq - this._smoothedFreq);
        }
      } else {
        this._recentFreqs = [rawFreq];
        this._smoothedFreq = rawFreq;
        this._mismatchFrames = 0;
      }

      this._lastValidAt = nowMs;
      this.onPitchUpdate({
        hasSignal: true,
        isHolding: false,
        frequency: this._smoothedFreq,
        rms: result.rms,
        clarity: result.clarity,
      });
      return;
    }

    // Briefly hold last reading between plucks before returning to waiting state
    if (this._smoothedFreq !== null && nowMs - this._lastValidAt <= NOTE_HOLD_MS) {
      this.onPitchUpdate({
        hasSignal: true,
        isHolding: true,
        frequency: this._smoothedFreq,
        rms: result.rms,
        clarity: 0,
      });
      return;
    }

    if (this._smoothedFreq !== null) {
      this._resetPitchSmoothing();
    }

    this.onPitchUpdate({
      hasSignal: false,
      isHolding: false,
      frequency: null,
      rms: result.rms,
      clarity: 0,
    });
  }
}
