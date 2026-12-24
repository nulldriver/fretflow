// Web Audio API warm plucked guitar string synthesizer, woodblock metronome & mic input chain

export type MetronomeAccentLevel = 'strong' | 'medium' | 'normal' | 'subdivision';

interface AudioContextError extends Error {
  code?: string;
}

interface ScheduledClickEntry {
  readonly time: number;
  readonly gain: GainNode;
  readonly osc: OscillatorNode;
  readonly noise: AudioBufferSourceNode;
}

class GuitarAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private readonly activeVoices = new Set<GainNode>();
  private readonly scheduledClicks = new Set<ScheduledClickEntry>();
  private clickNoiseBuf: AudioBuffer | null = null;

  private tunerSessionId = 0;
  private tunerStream: MediaStream | null = null;
  private tunerSource: MediaStreamAudioSourceNode | null = null;
  private tunerHighpass: BiquadFilterNode | null = null;
  private tunerLowpass: BiquadFilterNode | null = null;
  private tunerAnalyser: AnalyserNode | null = null;
  private tunerTimeBuf: Float32Array<ArrayBuffer> | null = null;

  public ensureClockContext(): AudioContext | null {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    return this.ensureClockContext();
  }

  private getClickNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.clickNoiseBuf && this.clickNoiseBuf.sampleRate === ctx.sampleRate) {
      return this.clickNoiseBuf;
    }
    const len = Math.max(1, Math.floor(ctx.sampleRate * 0.009));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    }
    this.clickNoiseBuf = buf;
    return buf;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = Boolean(enabled);
    if (!this.enabled) {
      this.stopAll();
    }
  }

  public cancelScheduledClicks(afterTime?: number): void {
    if (!this.ctx) {
      this.scheduledClicks.clear();
      return;
    }
    const now = this.ctx.currentTime;
    for (const entry of [...this.scheduledClicks]) {
      if (afterTime !== undefined && entry.time <= afterTime + 0.0005) {
        continue;
      }
      try {
        entry.osc.onended = null;
        entry.osc.stop(now);
      } catch {
        // Ignore already-stopped oscillators
      }
      try {
        entry.noise.stop(now);
      } catch {
        // Ignore already-stopped noise sources
      }
      try {
        entry.gain.gain.cancelScheduledValues(now);
        entry.gain.gain.setValueAtTime(0.0001, now);
        entry.gain.disconnect();
      } catch {
        // Ignore disconnected gain nodes
      }
      this.activeVoices.delete(entry.gain);
      this.scheduledClicks.delete(entry);
    }
  }

  public stopAll(): void {
    this.cancelScheduledClicks();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const gain of this.activeVoices) {
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setTargetAtTime(0.0001, now, 0.03);
      } catch {
        // Ignore stopped nodes
      }
    }
    this.activeVoices.clear();
  }

  public pluck(freq: number, duration = 1.6): void {
    const ctx = this.ensureContext();
    if (!ctx || !freq) return;

    const now = ctx.currentTime;

    const voiceGain = ctx.createGain();
    voiceGain.gain.setValueAtTime(0.0001, now);
    voiceGain.gain.linearRampToValueAtTime(0.26, now + 0.008);
    voiceGain.gain.exponentialRampToValueAtTime(0.09, now + 0.22);
    voiceGain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    const bodyFilter = ctx.createBiquadFilter();
    bodyFilter.type = 'lowpass';
    const peakCutoff = Math.min(freq * 6.5, 5200);
    const warmCutoff = Math.min(freq * 2.2, 1800);
    bodyFilter.frequency.setValueAtTime(peakCutoff, now);
    bodyFilter.frequency.exponentialRampToValueAtTime(warmCutoff, now + 0.32);
    bodyFilter.Q.setValueAtTime(1.1, now);

    const resonance = ctx.createBiquadFilter();
    resonance.type = 'peaking';
    resonance.frequency.setValueAtTime(195, now);
    resonance.Q.setValueAtTime(1.4, now);
    resonance.gain.setValueAtTime(3.2, now);

    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sawtooth';
    osc2.frequency.setValueAtTime(freq, now);
    osc2.detune.setValueAtTime(1.8, now);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.38, now);
    osc2Gain.gain.exponentialRampToValueAtTime(0.05, now + 0.45);

    const osc3 = ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 2, now);

    const osc3Gain = ctx.createGain();
    osc3Gain.gain.setValueAtTime(0.18, now);
    osc3Gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);

    const noiseLen = Math.floor(ctx.sampleRate * 0.018);
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / noiseLen);
    }
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.09, now);

    osc1.connect(bodyFilter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(bodyFilter);
    osc3.connect(osc3Gain);
    osc3Gain.connect(bodyFilter);
    noiseSrc.connect(noiseGain);
    noiseGain.connect(bodyFilter);

    bodyFilter.connect(resonance);
    resonance.connect(voiceGain);
    voiceGain.connect(ctx.destination);

    this.activeVoices.add(voiceGain);

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);
    noiseSrc.start(now);

    const stopAt = now + duration + 0.05;
    osc1.stop(stopAt);
    osc2.stop(stopAt);
    osc3.stop(stopAt);

    osc1.onended = () => {
      this.activeVoices.delete(voiceGain);
      voiceGain.disconnect();
    };
  }

  public playWrongCue(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.linearRampToValueAtTime(138, now + 0.16);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public scheduleMetronomeClick(
    when: number | undefined,
    accentLevel: MetronomeAccentLevel = 'normal',
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const t = Math.max(ctx.currentTime, when ?? ctx.currentTime);
    const isStrong = accentLevel === 'strong';
    const isMedium = accentLevel === 'medium';
    const isSub = accentLevel === 'subdivision';

    const startFreq = isStrong ? 1140 : isMedium ? 880 : isSub ? 620 : 740;
    const endFreq = isStrong ? 680 : isMedium ? 540 : isSub ? 400 : 460;
    const peakGain = isStrong ? 0.34 : isMedium ? 0.24 : isSub ? 0.11 : 0.18;
    const decayDur = isStrong ? 0.046 : isMedium ? 0.04 : isSub ? 0.025 : 0.035;
    const snapLevel = isStrong ? 0.11 : isMedium ? 0.075 : isSub ? 0.03 : 0.05;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, t);
    masterGain.gain.linearRampToValueAtTime(peakGain, t + 0.0018);
    masterGain.gain.exponentialRampToValueAtTime(0.0008, t + decayDur);

    const toneFilter = ctx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    toneFilter.frequency.setValueAtTime(isStrong ? 3200 : isSub ? 1900 : 2500, t);
    toneFilter.Q.setValueAtTime(1.1, t);

    const osc = ctx.createOscillator();
    osc.type = isStrong ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(endFreq, t + 0.024);

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this.getClickNoiseBuffer(ctx);

    const snapFilter = ctx.createBiquadFilter();
    snapFilter.type = 'bandpass';
    snapFilter.frequency.setValueAtTime(isStrong ? 2600 : isSub ? 1700 : 2100, t);
    snapFilter.Q.setValueAtTime(1.5, t);

    const snapGain = ctx.createGain();
    snapGain.gain.setValueAtTime(snapLevel, t);
    snapGain.gain.exponentialRampToValueAtTime(0.001, t + 0.009);

    osc.connect(toneFilter);
    toneFilter.connect(masterGain);

    noiseSrc.connect(snapFilter);
    snapFilter.connect(snapGain);
    snapGain.connect(masterGain);

    masterGain.connect(ctx.destination);
    this.activeVoices.add(masterGain);

    const entry: ScheduledClickEntry = {
      time: t,
      gain: masterGain,
      osc,
      noise: noiseSrc,
    };
    this.scheduledClicks.add(entry);

    const stopAt = t + decayDur + 0.01;
    osc.start(t);
    noiseSrc.start(t);
    osc.stop(stopAt);

    osc.onended = () => {
      this.activeVoices.delete(masterGain);
      this.scheduledClicks.delete(entry);
      masterGain.disconnect();
    };
  }

  public isTunerMicActive(): boolean {
    return Boolean(this.tunerAnalyser && this.tunerStream);
  }

  public async startTunerMic({ onEnded }: { onEnded?: () => void } = {}): Promise<{
    cancelled: boolean;
    sampleRate?: number;
  }> {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      const err: AudioContextError = new Error(
        'Microphone input is not supported in this browser or context.',
      );
      err.code = 'MIC_UNSUPPORTED';
      throw err;
    }

    this.stopTunerMic();
    const sessionId = ++this.tunerSessionId;

    const ctx = this.ensureClockContext();
    if (!ctx) {
      const err: AudioContextError = new Error('Web Audio API is unavailable.');
      err.code = 'AUDIO_CTX_UNAVAILABLE';
      throw err;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
    } catch (err) {
      const domErr = err as { name?: string };
      if (domErr?.name === 'OverconstrainedError' || domErr?.name === 'TypeError') {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } else {
        throw err;
      }
    }

    if (sessionId !== this.tunerSessionId) {
      for (const track of stream.getTracks()) track.stop();
      return { cancelled: true };
    }

    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Ignore; read loop will resume if needed
      }
    }

    if (sessionId !== this.tunerSessionId) {
      for (const track of stream.getTracks()) track.stop();
      return { cancelled: true };
    }

    const source = ctx.createMediaStreamSource(stream);

    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.setValueAtTime(52, ctx.currentTime);
    highpass.Q.setValueAtTime(0.707, ctx.currentTime);

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(1400, ctx.currentTime);
    lowpass.Q.setValueAtTime(0.707, ctx.currentTime);

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 4096;
    analyser.smoothingTimeConstant = 0;

    source.connect(highpass);
    highpass.connect(lowpass);
    lowpass.connect(analyser);

    this.tunerStream = stream;
    this.tunerSource = source;
    this.tunerHighpass = highpass;
    this.tunerLowpass = lowpass;
    this.tunerAnalyser = analyser;
    if (!this.tunerTimeBuf || this.tunerTimeBuf.length !== analyser.fftSize) {
      this.tunerTimeBuf = new Float32Array(new ArrayBuffer(analyser.fftSize * 4));
    }

    const primaryTrack = stream.getAudioTracks()[0];
    if (primaryTrack && typeof onEnded === 'function') {
      primaryTrack.addEventListener(
        'ended',
        () => {
          if (this.tunerSessionId === sessionId) {
            this.stopTunerMic();
            onEnded();
          }
        },
        { once: true },
      );
    }

    return { cancelled: false, sampleRate: ctx.sampleRate };
  }

  public readTunerSamples(): { samples: Float32Array; sampleRate: number } | null {
    if (!this.tunerAnalyser || !this.tunerTimeBuf || !this.ctx) return null;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
      return null;
    }
    this.tunerAnalyser.getFloatTimeDomainData(this.tunerTimeBuf);
    return {
      samples: this.tunerTimeBuf,
      sampleRate: this.ctx.sampleRate,
    };
  }

  public stopTunerMic(): void {
    this.tunerSessionId += 1;

    for (const node of [
      this.tunerSource,
      this.tunerHighpass,
      this.tunerLowpass,
      this.tunerAnalyser,
    ]) {
      if (node) {
        try {
          node.disconnect();
        } catch {
          // Ignore already-disconnected nodes
        }
      }
    }

    if (this.tunerStream) {
      for (const track of this.tunerStream.getTracks()) {
        try {
          track.stop();
        } catch {
          // Ignore stopped tracks
        }
      }
    }

    this.tunerStream = null;
    this.tunerSource = null;
    this.tunerHighpass = null;
    this.tunerLowpass = null;
    this.tunerAnalyser = null;
  }
}

export const guitarAudio = new GuitarAudioEngine();
