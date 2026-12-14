// Web Audio API warm plucked guitar string synthesizer & subtle feedback chimes

class GuitarAudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.activeVoices = new Set();
  }

  _ensureContext() {
    if (!this.enabled) return null;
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
}

export const guitarAudio = new GuitarAudioEngine();
