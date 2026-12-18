// Web Audio API warm plucked guitar string synthesizer & subtle feedback chimes

class GuitarAudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.activeVoices = new Set();
    this._clickNoiseBuf = null;

    this._tunerSessionId = 0;
    this._tunerStream = null;
    this._tunerSource = null;
    this._tunerHighpass = null;
    this._tunerLowpass = null;
    this._tunerAnalyser = null;
    this._tunerTimeBuf = null;
  }

  /**
   * Ensures an AudioContext exists and is running so sample-accurate clocks
   * (such as the metronome scheduler) work even while audio output is muted.
   */
  ensureClockContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _ensureContext() {
    if (!this.enabled) return null;
    return this.ensureClockContext();
  }

  _getClickNoiseBuffer(ctx) {
    if (this._clickNoiseBuf && this._clickNoiseBuf.sampleRate === ctx.sampleRate) {
      return this._clickNoiseBuf;
    }
    const len = Math.max(1, Math.floor(ctx.sampleRate * 0.009));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    }
    this._clickNoiseBuf = buf;
    return buf;
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled) {
      this.stopAll();
    } else {
      this._ensureContext();
    }
  }

  stopAll() {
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

  /**
   * Synthesizes a warm plucked guitar tone at the exact note frequency.
   */
  pluck(freq, duration = 1.6) {
    const ctx = this._ensureContext();
    if (!ctx || !freq) return;

    const now = ctx.currentTime;

    // Master voice envelope
    const voiceGain = ctx.createGain();
    voiceGain.gain.setValueAtTime(0.0001, now);
    voiceGain.gain.linearRampToValueAtTime(0.26, now + 0.008);
    voiceGain.gain.exponentialRampToValueAtTime(0.09, now + 0.22);
    voiceGain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    // Dynamic lowpass filter simulating plucked string brightness decaying into warm wood resonance
    const bodyFilter = ctx.createBiquadFilter();
    bodyFilter.type = 'lowpass';
    const peakCutoff = Math.min(freq * 6.5, 5200);
    const warmCutoff = Math.min(freq * 2.2, 1800);
    bodyFilter.frequency.setValueAtTime(peakCutoff, now);
    bodyFilter.frequency.exponentialRampToValueAtTime(warmCutoff, now + 0.32);
    bodyFilter.Q.setValueAtTime(1.1, now);

    // Warm body peak around 190Hz
    const resonance = ctx.createBiquadFilter();
    resonance.type = 'peaking';
    resonance.frequency.setValueAtTime(195, now);
    resonance.Q.setValueAtTime(1.4, now);
    resonance.gain.setValueAtTime(3.2, now);

    // Fundamental + natural harmonics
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

    // Subtle finger-pluck attack noise transient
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

    // Connect graph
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

  playWrongCue() {
    const ctx = this._ensureContext();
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

  /**
   * Schedules a sample-accurate woodblock-style metronome click at AudioContext time `when`.
   * accentLevel: 'strong' (Beat 1) | 'medium' (compound pulse e.g. Beat 4 in 6/8) | 'normal'
   */
  scheduleMetronomeClick(when, accentLevel = 'normal') {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const t = Math.max(ctx.currentTime, when ?? ctx.currentTime);
    const isStrong = accentLevel === 'strong';
    const isMedium = accentLevel === 'medium';

    const startFreq = isStrong ? 1140 : isMedium ? 880 : 740;
    const endFreq = isStrong ? 680 : isMedium ? 540 : 460;
    const peakGain = isStrong ? 0.34 : isMedium ? 0.24 : 0.18;
    const decayDur = isStrong ? 0.046 : isMedium ? 0.04 : 0.035;
    const snapLevel = isStrong ? 0.11 : isMedium ? 0.075 : 0.05;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, t);
    masterGain.gain.linearRampToValueAtTime(peakGain, t + 0.0018);
    masterGain.gain.exponentialRampToValueAtTime(0.0008, t + decayDur);

    const toneFilter = ctx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    toneFilter.frequency.setValueAtTime(isStrong ? 3200 : 2500, t);
    toneFilter.Q.setValueAtTime(1.1, t);

    const osc = ctx.createOscillator();
    osc.type = isStrong ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(endFreq, t + 0.024);

    // Crisp percussive woodblock attack snap
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this._getClickNoiseBuffer(ctx);

    const snapFilter = ctx.createBiquadFilter();
    snapFilter.type = 'bandpass';
    snapFilter.frequency.setValueAtTime(isStrong ? 2600 : 2100, t);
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

    const stopAt = t + decayDur + 0.01;
    osc.start(t);
    noiseSrc.start(t);
    osc.stop(stopAt);

    osc.onended = () => {
      this.activeVoices.delete(masterGain);
      masterGain.disconnect();
    };
  }

  isTunerMicActive() {
    return Boolean(this._tunerAnalyser && this._tunerStream);
  }

  /**
   * Opens a raw instrument-friendly microphone stream (disabling voice AGC/noise suppression
   * so sustained guitar notes are not gated out) through a 52 Hz–1400 Hz bandpass chain
   * into a 4096-sample time-domain AnalyserNode. Never routes mic audio to speakers.
   */
  async startTunerMic({ onEnded } = {}) {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      const err = new Error('Microphone input is not supported in this browser or context.');
      err.code = 'MIC_UNSUPPORTED';
      throw err;
    }

    this.stopTunerMic();
    const sessionId = ++this._tunerSessionId;

    const ctx = this.ensureClockContext();
    if (!ctx) {
      const err = new Error('Web Audio API is unavailable.');
      err.code = 'AUDIO_CTX_UNAVAILABLE';
      throw err;
    }

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
    } catch (err) {
      if (err?.name === 'OverconstrainedError' || err?.name === 'TypeError') {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } else {
        throw err;
      }
    }

    // Guard against cancellation while permission prompt was open
    if (sessionId !== this._tunerSessionId) {
      for (const track of stream.getTracks()) {
        track.stop();
      }
      return { cancelled: true };
    }

    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Ignore; read loop will resume if needed
      }
    }

    if (sessionId !== this._tunerSessionId) {
      for (const track of stream.getTracks()) {
        track.stop();
      }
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

    this._tunerStream = stream;
    this._tunerSource = source;
    this._tunerHighpass = highpass;
    this._tunerLowpass = lowpass;
    this._tunerAnalyser = analyser;
    if (!this._tunerTimeBuf || this._tunerTimeBuf.length !== analyser.fftSize) {
      this._tunerTimeBuf = new Float32Array(analyser.fftSize);
    }

    const primaryTrack = stream.getAudioTracks()[0];
    if (primaryTrack && typeof onEnded === 'function') {
      primaryTrack.addEventListener(
        'ended',
        () => {
          if (this._tunerSessionId === sessionId) {
            this.stopTunerMic();
            onEnded();
          }
        },
        { once: true }
      );
    }

    return { cancelled: false, sampleRate: ctx.sampleRate };
  }

  readTunerSamples() {
    if (!this._tunerAnalyser || !this._tunerTimeBuf || !this.ctx) return null;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
      return null;
    }
    this._tunerAnalyser.getFloatTimeDomainData(this._tunerTimeBuf);
    return {
      samples: this._tunerTimeBuf,
      sampleRate: this.ctx.sampleRate,
    };
  }

  stopTunerMic() {
    this._tunerSessionId += 1;

    for (const node of [
      this._tunerSource,
      this._tunerHighpass,
      this._tunerLowpass,
      this._tunerAnalyser,
    ]) {
      if (node) {
        try {
          node.disconnect();
        } catch {
          // Ignore already-disconnected nodes
        }
      }
    }

    if (this._tunerStream) {
      for (const track of this._tunerStream.getTracks()) {
        try {
          track.stop();
        } catch {
          // Ignore stopped tracks
        }
      }
    }

    this._tunerStream = null;
    this._tunerSource = null;
    this._tunerHighpass = null;
    this._tunerLowpass = null;
    this._tunerAnalyser = null;
  }
}

export const guitarAudio = new GuitarAudioEngine();
