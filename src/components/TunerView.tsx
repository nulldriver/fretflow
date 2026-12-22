import React, { useMemo, type RefObject } from 'react';
import {
  CHROMATIC_REFERENCE_NOTES,
  TUNER_MODE_OPTIONS,
  TUNING_PRESET_MAP,
  TUNING_PRESETS,
  type ChromaticReferenceNote,
  type TuningPresetId,
} from '../data/presets';
import type { AccidentalStyle, TunerMode } from '../engine/theory';
import type { TunerReadout } from '../hooks/useTuner';

export interface TunerViewProps {
  readonly preset: TuningPresetId;
  readonly mode: TunerMode;
  readonly accidentalStyle: AccidentalStyle;
  readonly isListening: boolean;
  readonly isStarting: boolean;
  readonly autoString: boolean;
  readonly lockedIndex: number | null;
  readonly tunedKeys: ReadonlySet<string>;
  readonly readout: TunerReadout;
  readonly needleRef: RefObject<HTMLDivElement | null>;
  readonly levelFillRef: RefObject<HTMLDivElement | null>;
  readonly onChangePreset: (preset: TuningPresetId) => void;
  readonly onChangeMode: (mode: TunerMode) => void;
  readonly onToggleMic: () => void;
  readonly onEnableAutoString: () => void;
  readonly onSelectStringCard: (index: number) => void;
  readonly onSelectChromaticCard: (note: ChromaticReferenceNote) => void;
}

export const TunerView: React.FC<TunerViewProps> = ({
  preset,
  mode,
  accidentalStyle,
  isListening,
  isStarting,
  autoString,
  lockedIndex,
  tunedKeys,
  readout,
  needleRef,
  levelFillRef,
  onChangePreset,
  onChangeMode,
  onToggleMic,
  onEnableAutoString,
  onSelectStringCard,
  onSelectChromaticCard,
}) => {
  const isChromatic = mode === 'chromatic';
  const activePreset = TUNING_PRESET_MAP[preset];

  const ticks = useMemo(() => {
    const arr: Array<{ pct: number; kind: 'zero' | 'major' | 'minor' }> = [];
    for (let i = 0; i <= 20; i++) {
      arr.push({
        pct: 4 + i * 4.6,
        kind: i === 10 ? 'zero' : i % 5 === 0 ? 'major' : 'minor',
      });
    }
    return arr;
  }, []);

  const badgeClass =
    readout.tuneState === 'in-tune'
      ? 'border-emerald bg-gradient-to-br from-emerald/28 to-emerald/10 text-ink-primary shadow-[0_0_24px_rgba(16,185,129,0.25)]'
      : readout.tuneState === 'close'
        ? 'border-amber bg-gradient-to-br from-amber/22 to-amber/8 text-amber-bright'
        : readout.tuneState === 'off'
          ? 'border-coral bg-gradient-to-br from-coral/20 to-coral/7 text-ink-primary'
          : 'border-white/16 bg-elevated text-ink-secondary';

  const centsPillClass =
    readout.tuneState === 'in-tune'
      ? 'border-emerald/55 bg-emerald/18 text-emerald'
      : readout.tuneState === 'close'
        ? 'border-amber/44 bg-amber/15 text-amber-bright'
        : readout.tuneState === 'off'
          ? 'border-coral/44 bg-coral/15 text-coral'
          : 'border-white/8 bg-white/6 text-ink-secondary';

  const cueClass = (level: 'none' | 'warn' | 'far') =>
    level === 'far'
      ? 'border-coral/45 bg-coral/14 text-coral'
      : level === 'warn'
        ? 'border-amber/45 bg-amber/12 text-amber-bright'
        : 'border-white/8 bg-white/2 text-ink-muted';

  return (
    <div className="flex flex-col gap-4" aria-label="Dedicated Guitar Tuner">
      {/* Tuner Toolbar */}
      <section
        className="bg-surface dark:bg-surface flex flex-wrap items-center justify-between gap-x-5 gap-y-3 rounded-md border border-white/8 px-4 py-2.5 dark:border-white/8"
        aria-label="Tuner Settings"
      >
        <div
          className={`flex flex-wrap items-center gap-2.5 transition-opacity ${
            isChromatic ? 'pointer-events-none opacity-36' : ''
          }`}
          aria-disabled={isChromatic}
        >
          <span className="text-ink-muted dark:text-ink-muted text-[0.73rem] font-semibold tracking-[0.02em]">
            Tuning
          </span>
          <div
            className="bg-recessed dark:bg-recessed inline-flex flex-wrap gap-0.5 rounded-sm border border-white/8 p-[3px] dark:border-white/8"
            role="group"
            aria-label="Tuning Preset"
          >
            {TUNING_PRESETS.map((item) => {
              const active = preset === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangePreset(item.id)}
                  className={`rounded-[6px] px-2.5 py-1 text-[0.78rem] font-semibold whitespace-nowrap transition-all ${
                    active
                      ? 'bg-elevated text-ink-primary dark:bg-elevated dark:text-ink-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                      : 'text-ink-secondary hover:text-ink-primary dark:text-ink-secondary dark:hover:text-ink-primary bg-transparent'
                  }`}
                >
                  {item.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-ink-muted dark:text-ink-muted text-[0.73rem] font-semibold tracking-[0.02em]">
            Mode
          </span>
          <div
            className="bg-recessed dark:bg-recessed inline-flex gap-0.5 rounded-sm border border-white/8 p-[3px] dark:border-white/8"
            role="group"
            aria-label="Tuner Mode"
          >
            {TUNER_MODE_OPTIONS.map((opt) => {
              const active = mode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChangeMode(opt.value)}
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

          {!isChromatic && (
            <button
              type="button"
              aria-pressed={autoString}
              onClick={onEnableAutoString}
              className={`rounded-sm border px-[11px] py-[5px] text-[0.78rem] font-semibold transition-all ${
                autoString
                  ? 'border-violet/50 bg-violet/13 text-ink-primary dark:border-violet/50 dark:bg-violet/13 dark:text-ink-primary'
                  : 'bg-elevated text-ink-secondary hover:text-ink-primary dark:bg-elevated dark:text-ink-secondary border-white/8 hover:border-white/16 dark:border-white/8'
              }`}
            >
              Auto String
            </button>
          )}
        </div>
      </section>

      {/* Main Live Pitch Stage */}
      <section
        className={`bg-surface dark:bg-surface flex flex-col gap-6 rounded-lg border px-7 pt-7 pb-6.5 shadow-[0_14px_40px_rgba(0,0,0,0.32)] transition-all ${
          readout.tuneState === 'in-tune'
            ? 'border-emerald/55 shadow-[0_14px_40px_rgba(0,0,0,0.32),0_0_32px_rgba(16,185,129,0.12)]'
            : 'border-violet/25'
        }`}
        aria-label="Live Pitch Tuner"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3.5">
            <button
              type="button"
              aria-pressed={isListening}
              disabled={isStarting}
              onClick={onToggleMic}
              className={`inline-flex items-center gap-2.25 rounded-[10px] px-5 py-2.75 text-[0.92rem] font-bold transition-all ${
                isListening ? 'btn-running-stop' : 'btn-violet-primary'
              }`}
            >
              <span aria-hidden="true">{isListening ? '■' : '▶'}</span>
              <span>{isStarting ? 'Starting…' : isListening ? 'Stop Mic' : 'Start Mic'}</span>
              <kbd
                className={`rounded-[5px] px-1.5 py-0.5 font-mono text-[0.7rem] font-semibold ${
                  isListening ? 'bg-white/12' : 'bg-black/18'
                }`}
              >
                T
              </kbd>
            </button>

            <div className="flex min-w-[116px] flex-col gap-1" title="Microphone input level">
              <span className="text-ink-muted dark:text-ink-muted text-[0.68rem] font-bold tracking-[0.06em] uppercase">
                Mic Input
              </span>
              <div
                className="bg-recessed dark:bg-recessed h-1.5 overflow-hidden rounded-full border border-white/8 dark:border-white/8"
                aria-hidden="true"
              >
                <div
                  ref={levelFillRef}
                  className="from-violet to-emerald h-full w-0 rounded-full bg-gradient-to-r transition-[width] duration-75"
                />
              </div>
            </div>
          </div>

          <p
            role="status"
            aria-live="polite"
            className={`m-0 text-[0.84rem] ${
              readout.statusInTune
                ? 'text-emerald dark:text-emerald font-semibold'
                : 'text-ink-secondary dark:text-ink-secondary'
            }`}
          >
            {readout.statusText}
          </p>
        </div>

        {/* Gauge Card */}
        <div className="bg-recessed dark:bg-recessed flex flex-col gap-6 rounded-md border border-white/8 px-7 pt-6.5 pb-6 dark:border-white/8">
          <div className="flex flex-col items-center justify-between gap-5 md:flex-row">
            <span
              aria-hidden="true"
              className={`rounded-sm border px-3 py-1.5 font-mono text-[0.78rem] font-bold tracking-[0.05em] transition-all ${cueClass(
                readout.flatCue,
              )}`}
            >
              ♭ FLAT
            </span>

            <div className="flex items-center gap-5">
              <div
                className={`flex h-[84px] w-[84px] items-center justify-center gap-0.5 rounded-[18px] border text-[2.35rem] font-extrabold tracking-[-0.03em] transition-all ${badgeClass}`}
              >
                <span>{readout.noteName}</span>
                {readout.octave && (
                  <span className="font-mono text-[1.05rem] font-bold opacity-85">
                    {readout.octave}
                  </span>
                )}
              </div>

              <div className="flex flex-col items-start gap-1.5">
                <output
                  className={`rounded-full border px-3 py-1 font-mono text-[0.9rem] font-bold ${centsPillClass}`}
                >
                  {readout.centsText}
                </output>
                <span className="text-ink-muted dark:text-ink-muted font-mono text-[0.82rem]">
                  {readout.freqText}
                </span>
              </div>
            </div>

            <span
              aria-hidden="true"
              className={`rounded-sm border px-3 py-1.5 font-mono text-[0.78rem] font-bold tracking-[0.05em] transition-all ${cueClass(
                readout.sharpCue,
              )}`}
            >
              SHARP ♯
            </span>
          </div>

          <div className="flex flex-col gap-1.5" aria-hidden="true">
            <div className="text-ink-muted dark:text-ink-muted flex justify-between px-[2%] font-mono text-[0.72rem]">
              <span>−50¢</span>
              <span>−25¢</span>
              <span className="text-emerald font-bold">0¢</span>
              <span>+25¢</span>
              <span>+50¢</span>
            </div>
            <div className="bg-surface dark:bg-surface relative h-8 overflow-hidden rounded-[10px] border border-white/10 dark:border-white/10">
              <div className="border-emerald/42 bg-emerald/14 pointer-events-none absolute inset-y-0 left-[45%] w-[10%] border-x border-dashed" />
              <div className="pointer-events-none absolute inset-0">
                {ticks.map((tick, idx) => (
                  <span
                    key={idx}
                    className={['tuner-tick', tick.kind !== 'minor' && tick.kind]
                      .filter(Boolean)
                      .join(' ')}
                    style={{ '--tick-pct': `${tick.pct.toFixed(2)}%` } as React.CSSProperties}
                  />
                ))}
              </div>
              <div
                ref={needleRef}
                className="meter-needle"
                style={{ '--needle': '50%' } as React.CSSProperties}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Reference Deck */}
      <section
        className="bg-surface dark:bg-surface flex flex-col gap-3.5 rounded-lg border border-white/8 px-6 py-5 dark:border-white/8"
        aria-label="Guitar Strings and Reference Tones"
      >
        <div>
          <div className="text-ink-primary dark:text-ink-primary text-[0.92rem] font-bold">
            {isChromatic ? 'Chromatic Scale & Reference Tones' : 'Target String & Reference Pitch'}
          </div>
          <div className="text-ink-secondary dark:text-ink-secondary text-[0.8rem]">
            {isChromatic
              ? 'Detects any of the 12 notes automatically. Tap any note to hear its reference pitch.'
              : 'Tap a string to hear its tone and lock it as your tuning target. Tap again to return to Auto String.'}
          </div>
        </div>

        {!isChromatic ? (
          <div className="grid grid-cols-3 gap-2.5 lg:grid-cols-6">
            {activePreset.strings.map((s, idx) => {
              const isLocked = lockedIndex === idx;
              const isDetected =
                isListening && readout.matchedIndex === idx && lockedIndex === null;
              const isInTune =
                isListening && readout.matchedIndex === idx && readout.tuneState === 'in-tune';
              const isTuned = tunedKeys.has(`${preset}-${idx}`);

              return (
                <button
                  key={`${preset}-${s.stringNumber}`}
                  type="button"
                  onClick={() => onSelectStringCard(idx)}
                  className={`relative flex flex-col items-center gap-1.25 rounded-md border px-2.5 py-3.5 transition-all hover:-translate-y-px ${
                    isInTune
                      ? 'border-emerald from-emerald/22 to-emerald/8 text-ink-primary bg-gradient-to-br'
                      : isLocked
                        ? 'border-amber from-amber/18 to-amber/6 text-ink-primary bg-gradient-to-br shadow-[0_0_16px_rgba(245,158,11,0.16)]'
                        : isDetected
                          ? 'border-violet bg-violet/14 text-ink-primary shadow-[0_0_14px_rgba(167,139,250,0.2)]'
                          : 'bg-recessed text-ink-secondary hover:bg-elevated dark:bg-recessed dark:text-ink-secondary border-white/8 hover:border-white/16 dark:border-white/8'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`bg-emerald absolute top-2.25 right-2.25 h-[7px] w-[7px] rounded-full shadow-[0_0_8px_var(--color-emerald)] transition-opacity ${
                      isTuned ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                  <span
                    className={`font-mono text-[0.72rem] font-bold ${
                      isLocked ? 'text-amber-bright' : 'text-ink-muted'
                    }`}
                  >
                    {s.ordinal}
                  </span>
                  <span className="text-ink-primary dark:text-ink-primary text-[1.35rem] font-extrabold tracking-[-0.02em]">
                    {s.displayName}
                  </span>
                  <span className="text-ink-muted dark:text-ink-muted font-mono text-[0.72rem]">
                    {s.freq.toFixed(1)} Hz
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-6 gap-2 lg:grid-cols-12">
            {CHROMATIC_REFERENCE_NOTES.map((note) => {
              const label = accidentalStyle === 'flat' ? note.flat : note.sharp;
              const isDetected = isListening && readout.matchedChromaticPc === note.pc;
              const isInTune = isDetected && readout.tuneState === 'in-tune';

              return (
                <button
                  key={note.pc}
                  type="button"
                  onClick={() => onSelectChromaticCard(note)}
                  className={`flex flex-col items-center justify-center gap-1 rounded-md border px-1.5 py-3.5 transition-all hover:-translate-y-px ${
                    isInTune
                      ? 'border-emerald from-emerald/22 to-emerald/8 text-emerald bg-gradient-to-br'
                      : isDetected
                        ? 'border-violet bg-violet/15 text-ink-primary shadow-[0_0_14px_rgba(167,139,250,0.22)]'
                        : 'bg-recessed text-ink-secondary hover:bg-elevated dark:bg-recessed dark:text-ink-secondary border-white/8 hover:border-white/16 dark:border-white/8'
                  }`}
                >
                  <span className="text-ink-primary dark:text-ink-primary text-[1.15rem] font-extrabold tracking-[-0.02em]">
                    {label}
                  </span>
                  <span className="text-ink-muted dark:text-ink-muted font-mono text-[0.66rem]">
                    {note.freq.toFixed(0)} Hz
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

export default TunerView;
