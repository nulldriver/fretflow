import React from 'react';
import {
  BPM_MAX,
  BPM_MIN,
  BPM_STEPPERS,
  SUBDIVISION_OPTIONS,
  TEMPO_PRESETS,
  TIME_SIGNATURES,
  TIME_SIGNATURE_MAP,
  type SubdivisionValue,
  type TimeSignatureId,
} from '../data/presets';
import { getTempoMarking } from '../engine/theory';

export interface MetronomeViewProps {
  readonly bpm: number;
  readonly timeSignature: TimeSignatureId;
  readonly subdivision: SubdivisionValue;
  readonly accentBeat1: boolean;
  readonly isRunning: boolean;
  readonly activeBeatIndex: number;
  readonly onToggleRun: () => void;
  readonly onTapTempo: () => void;
  readonly onSetBpm: (bpm: number) => void;
  readonly onStepBpm: (delta: number) => void;
  readonly onChangeTimeSig: (sig: TimeSignatureId) => void;
  readonly onChangeSubdivision: (subdiv: SubdivisionValue) => void;
  readonly onToggleAccentBeat1: () => void;
}

export const MetronomeView: React.FC<MetronomeViewProps> = ({
  bpm,
  timeSignature,
  subdivision,
  accentBeat1,
  isRunning,
  activeBeatIndex,
  onToggleRun,
  onTapTempo,
  onSetBpm,
  onStepBpm,
  onChangeTimeSig,
  onChangeSubdivision,
  onToggleAccentBeat1,
}) => {
  const beats = TIME_SIGNATURE_MAP[timeSignature].beats;
  const beatIndexes = Array.from({ length: beats }, (_, i) => i);
  const tempoMarking = getTempoMarking(bpm);

  return (
    <div className="flex flex-col gap-4" aria-label="Dedicated Metronome">
      {/* Metronome Settings Toolbar */}
      <section
        className="bg-surface dark:bg-surface flex flex-wrap items-center justify-between gap-x-5 gap-y-3 rounded-md border border-white/8 px-4 py-2.5 dark:border-white/8"
        aria-label="Metronome Settings"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-ink-muted dark:text-ink-muted text-[0.73rem] font-semibold tracking-[0.02em]">
            Time
          </span>
          <div
            className="bg-recessed dark:bg-recessed inline-flex gap-0.5 rounded-sm border border-white/8 p-[3px] dark:border-white/8"
            role="group"
            aria-label="Time Signature"
          >
            {TIME_SIGNATURES.map((sig) => {
              const active = timeSignature === sig.id;
              return (
                <button
                  key={sig.id}
                  type="button"
                  onClick={() => onChangeTimeSig(sig.id)}
                  className={`rounded-[6px] px-2.5 py-1 text-[0.78rem] font-semibold whitespace-nowrap transition-all ${
                    active
                      ? 'bg-elevated text-ink-primary dark:bg-elevated dark:text-ink-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                      : 'text-ink-secondary hover:text-ink-primary dark:text-ink-secondary dark:hover:text-ink-primary bg-transparent'
                  }`}
                >
                  {sig.id}
                </button>
              );
            })}
          </div>

          <span className="text-ink-muted dark:text-ink-muted ml-1.5 text-[0.73rem] font-semibold tracking-[0.02em]">
            Subdivision
          </span>
          <div
            className="bg-recessed dark:bg-recessed inline-flex gap-0.5 rounded-sm border border-white/8 p-[3px] dark:border-white/8"
            role="group"
            aria-label="Subdivision"
          >
            {SUBDIVISION_OPTIONS.map((opt) => {
              const active = subdivision === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChangeSubdivision(opt.value)}
                  className={`rounded-[6px] px-2.5 py-1 text-[0.78rem] font-semibold whitespace-nowrap transition-all ${
                    active
                      ? 'bg-elevated text-ink-primary dark:bg-elevated dark:text-ink-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                      : 'text-ink-secondary hover:text-ink-primary dark:text-ink-secondary dark:hover:text-ink-primary bg-transparent'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          aria-pressed={accentBeat1}
          onClick={onToggleAccentBeat1}
          className={`rounded-sm border px-[11px] py-[5px] text-[0.78rem] font-semibold transition-all ${
            accentBeat1
              ? 'border-emerald/55 bg-emerald/15 text-emerald dark:border-emerald/55 dark:bg-emerald/15 dark:text-emerald'
              : 'bg-elevated text-ink-secondary hover:text-ink-primary dark:bg-elevated dark:text-ink-secondary border-white/8 hover:border-white/16 dark:border-white/8'
          }`}
        >
          Accent Beat 1
        </button>
      </section>

      {/* Main Metronome Stage */}
      <section
        className={`bg-surface dark:bg-surface flex flex-col gap-6 rounded-lg border px-7 pt-7 pb-6.5 shadow-[0_14px_40px_rgba(0,0,0,0.32)] transition-all ${
          isRunning
            ? 'border-emerald/55 shadow-[0_14px_40px_rgba(0,0,0,0.32),0_0_32px_rgba(16,185,129,0.12)]'
            : 'border-emerald/25'
        }`}
        aria-label="Metronome Controls"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              aria-pressed={isRunning}
              onClick={onToggleRun}
              className={`inline-flex items-center gap-2.25 rounded-[10px] px-5 py-2.75 text-[0.92rem] font-bold transition-all ${
                isRunning ? 'btn-running-stop' : 'btn-emerald-primary'
              }`}
            >
              <span aria-hidden="true">{isRunning ? '■' : '▶'}</span>
              <span>{isRunning ? 'Stop' : 'Start'}</span>
              <kbd
                className={`rounded-[5px] px-1.5 py-0.5 font-mono text-[0.7rem] font-semibold ${
                  isRunning ? 'bg-white/12' : 'bg-black/18'
                }`}
              >
                Space
              </kbd>
            </button>

            <button
              type="button"
              onClick={onTapTempo}
              className="bg-elevated text-ink-primary hover:bg-hover dark:bg-elevated dark:text-ink-primary dark:hover:bg-hover rounded-[10px] border border-white/16 px-4 py-2.75 text-[0.88rem] font-semibold transition-all hover:border-white/28 dark:border-white/16"
            >
              Tap Tempo
            </button>
          </div>

          <p
            role="status"
            aria-live="polite"
            className="text-ink-secondary dark:text-ink-secondary m-0 text-[0.84rem]"
          >
            {isRunning
              ? `Playing ${bpm} BPM in ${timeSignature}.`
              : 'Press Start or Space to begin, or tap a tempo preset below.'}
          </p>
        </div>

        {/* BPM Hero Readout & Steppers */}
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-baseline gap-3.5">
            <span className="text-ink-primary dark:text-ink-primary font-mono text-[3.4rem] leading-none font-extrabold tracking-[-0.04em]">
              {bpm}
            </span>
            <div className="flex flex-col gap-1">
              <span className="text-emerald dark:text-emerald font-mono text-[0.78rem] font-bold tracking-[0.08em]">
                BPM
              </span>
              <span className="text-ink-secondary dark:text-ink-secondary text-[0.88rem] font-semibold">
                {tempoMarking} · {timeSignature}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Adjust BPM">
            {BPM_STEPPERS.map((delta) => (
              <button
                key={delta}
                type="button"
                onClick={() => onStepBpm(delta)}
                className="bg-elevated text-ink-primary hover:border-emerald hover:bg-emerald/14 hover:text-emerald dark:bg-elevated dark:text-ink-primary rounded-[9px] border border-white/16 px-3.5 py-2 font-mono text-[0.84rem] font-bold transition-all dark:border-white/16"
              >
                {delta > 0 ? `+${delta}` : `−${Math.abs(delta)}`}
              </button>
            ))}
          </div>
        </div>

        {/* BPM Slider */}
        <div className="flex items-center gap-3.5">
          <span className="text-ink-muted dark:text-ink-muted min-w-[34px] font-mono text-[0.74rem]">
            {BPM_MIN}
          </span>
          <input
            type="range"
            min={BPM_MIN}
            max={BPM_MAX}
            value={bpm}
            aria-label="Tempo BPM slider"
            onChange={(e) => onSetBpm(Number(e.target.value))}
            className="bpm-slider h-1.5 flex-1 cursor-pointer"
          />
          <span className="text-ink-muted dark:text-ink-muted min-w-[34px] text-right font-mono text-[0.74rem]">
            {BPM_MAX}
          </span>
        </div>

        {/* Beat Indicator Pads */}
        <div
          className="grid gap-2.5"
          style={{ gridTemplateColumns: `repeat(${beats}, minmax(0, 1fr))` }}
          aria-label="Beat Indicator"
        >
          {beatIndexes.map((idx) => {
            const active = isRunning && activeBeatIndex === idx;
            const isAccent = active && idx === 0 && accentBeat1;

            return (
              <div
                key={idx}
                className={`flex h-[54px] items-center justify-center rounded-md border font-mono text-[0.95rem] font-bold transition-all duration-75 ${
                  isAccent
                    ? 'border-amber-bright from-amber/28 to-amber/10 text-amber-bright -translate-y-px bg-gradient-to-br shadow-[0_0_20px_rgba(245,158,11,0.28)]'
                    : active
                      ? 'border-emerald from-emerald/28 to-emerald/10 text-ink-primary -translate-y-px bg-gradient-to-br shadow-[0_0_18px_rgba(16,185,129,0.26)]'
                      : 'bg-recessed text-ink-muted dark:bg-recessed dark:text-ink-muted border-white/8 dark:border-white/8'
                }`}
              >
                {idx + 1}
              </div>
            );
          })}
        </div>
      </section>

      {/* Tempo Presets Deck */}
      <section
        className="bg-surface dark:bg-surface flex flex-col gap-3.5 rounded-lg border border-white/8 px-6 py-5 dark:border-white/8"
        aria-label="Tempo Presets"
      >
        <div>
          <div className="text-ink-primary dark:text-ink-primary text-[0.92rem] font-bold">
            Tempo Presets
          </div>
          <div className="text-ink-secondary dark:text-ink-secondary text-[0.8rem]">
            Jump to common practice speeds for scales, chord changes, and picking drills.
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5 lg:grid-cols-6">
          {TEMPO_PRESETS.map((preset) => {
            const active = bpm === preset.bpm;
            return (
              <button
                key={preset.name}
                type="button"
                onClick={() => onSetBpm(preset.bpm)}
                className={`flex flex-col items-center gap-1 rounded-md border px-2.5 py-3.5 transition-all hover:-translate-y-px ${
                  active
                    ? 'border-emerald from-emerald/20 to-emerald/7 text-ink-primary bg-gradient-to-br shadow-[0_0_14px_rgba(16,185,129,0.18)]'
                    : 'bg-recessed text-ink-secondary hover:bg-elevated dark:bg-recessed dark:text-ink-secondary border-white/8 hover:border-white/16 dark:border-white/8'
                }`}
              >
                <span
                  className={`font-mono text-[0.72rem] font-bold ${
                    active ? 'text-emerald' : 'text-ink-muted'
                  }`}
                >
                  {preset.name}
                </span>
                <span className="text-ink-primary dark:text-ink-primary text-[1.35rem] font-extrabold tracking-[-0.02em]">
                  {preset.bpm}
                </span>
                <span className="text-ink-muted dark:text-ink-muted font-mono text-[0.72rem]">
                  {preset.description}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};

export default MetronomeView;
