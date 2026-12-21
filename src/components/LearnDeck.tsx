import React from 'react';
import { FLASH_PACE_PRESETS, RECALL_DELAY_PRESETS } from '../data/presets';
import { formatNote, ordinal, type AccidentalStyle } from '../engine/theory';
import type { LearnDrillState } from '../hooks/useLearnDrill';

export interface LearnDeckProps {
  readonly drill: LearnDrillState;
  readonly accidentalStyle: AccidentalStyle;
  readonly flashDurationMs: number;
  readonly recallMs: number;
  readonly onToggleRun: () => void;
  readonly onStepNext: () => void;
  readonly onChangeFlashPace: (ms: number) => void;
  readonly onChangeRecallDelay: (ms: number) => void;
}

export const LearnDeck: React.FC<LearnDeckProps> = ({
  drill,
  accidentalStyle,
  flashDurationMs,
  recallMs,
  onToggleRun,
  onStepNext,
  onChangeFlashPace,
  onChangeRecallDelay,
}) => {
  const { activeNote, phase, isRunning, round, indexInRound, totalInRound } = drill;
  const activePace =
    FLASH_PACE_PRESETS.find((p) => p.ms === flashDurationMs) ?? FLASH_PACE_PRESETS[3];
  const activeRecall =
    RECALL_DELAY_PRESETS.find((p) => p.ms === recallMs) ?? RECALL_DELAY_PRESETS[2];

  let badgeLabel = '—';
  let badgeClass =
    'border-white/16 bg-elevated text-ink-muted dark:border-white/16 dark:bg-elevated dark:text-ink-muted';
  let posTitle = 'Ready to practice';
  let posSub = 'Press Start Flash to drill notes on your selected string(s).';

  if (activeNote) {
    const fretText = activeNote.fret === 0 ? 'Open' : `Fret ${activeNote.fret}`;
    const strDisplay = activeNote.stringLabel.replace(/^\d+(st|nd|rd|th) · /, '');
    posTitle = `${ordinal(activeNote.stringNumber)} String (${strDisplay}) · ${fretText}`;

    const noteLabel = formatNote(activeNote, accidentalStyle);
    if (phase === 'mystery') {
      badgeLabel = '?';
      badgeClass =
        'border-cyan bg-gradient-to-br from-cyan/20 to-cyan/6 text-ink-primary dark:border-cyan dark:text-ink-primary';
      posSub = 'Name the note before it reveals…';
    } else if (phase === 'explore') {
      badgeLabel = noteLabel;
      badgeClass =
        'border-amber bg-gradient-to-br from-amber/20 to-amber/6 text-amber-bright dark:border-amber dark:text-amber-bright';
      posSub = `Inspected note: ${noteLabel}`;
    } else {
      badgeLabel = noteLabel;
      badgeClass =
        'border-amber bg-gradient-to-br from-amber/20 to-amber/6 text-amber-bright dark:border-amber dark:text-amber-bright';
      posSub = recallMs > 0 ? `Answer: ${noteLabel}` : `Note: ${noteLabel}`;
    }
  }

  return (
    <section
      className="bg-surface dark:bg-surface rounded-lg border border-white/8 p-5 dark:border-white/8"
      aria-label="Learn Mode"
    >
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-[minmax(300px,1fr)_minmax(380px,1.35fr)]">
        {/* Left: Active Drill Readout Card */}
        <div className="bg-recessed dark:bg-recessed flex flex-col justify-between gap-4 rounded-md border border-white/8 px-5 py-4.5 dark:border-white/8">
          <div className="flex items-center justify-between gap-2">
            <span className="text-amber-bright dark:text-amber-bright text-[0.72rem] font-bold tracking-[0.08em] uppercase">
              Active Drill
            </span>
            <span className="text-ink-secondary dark:text-ink-secondary rounded-full bg-white/6 px-2.5 py-0.75 font-mono text-[0.76rem] dark:bg-white/6">
              Round {round} · {indexInRound} / {totalInRound}
            </span>
          </div>

          <div className="flex items-center gap-4.5">
            <div
              className={`grid h-[76px] w-[76px] shrink-0 place-items-center rounded-[16px] border-[1.5px] text-[1.8rem] font-extrabold tracking-[-0.03em] transition-all ${badgeClass}`}
            >
              {badgeLabel}
            </div>
            <div>
              <div className="text-ink-primary dark:text-ink-primary text-[1.08rem] font-bold">
                {posTitle}
              </div>
              <div className="text-ink-secondary dark:text-ink-secondary mt-1 text-[0.84rem] leading-[1.4]">
                {posSub}
              </div>
            </div>
          </div>

          <div
            className="h-[5px] w-full overflow-hidden rounded-full bg-white/7 dark:bg-white/7"
            aria-hidden="true"
          >
            {drill.timerBarMs > 0 && (
              <div
                key={drill.timerBarKey}
                className={`flash-timer-drain h-full rounded-full ${
                  drill.timerBarColor === 'cyan'
                    ? 'from-cyan to-ink-primary bg-gradient-to-r'
                    : 'from-amber to-amber-bright bg-gradient-to-r'
                }`}
                style={{ animationDuration: `${drill.timerBarMs}ms` }}
              />
            )}
          </div>
        </div>

        {/* Right: Transport & Clean Preset Pills */}
        <div className="flex flex-col justify-between gap-4 py-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={totalInRound === 0}
              onClick={onToggleRun}
              className={`inline-flex items-center gap-2.5 rounded-[10px] px-5.5 py-3 text-[0.94rem] font-bold transition-all ${
                isRunning ? 'btn-running-stop' : 'btn-amber-primary'
              }`}
            >
              <span aria-hidden="true">{isRunning ? '■' : '▶'}</span>
              <span>{isRunning ? 'Pause' : 'Start Flash'}</span>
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
              disabled={totalInRound === 0}
              onClick={onStepNext}
              className="bg-elevated text-ink-primary hover:bg-hover dark:bg-elevated dark:text-ink-primary dark:hover:bg-hover inline-flex items-center gap-1.5 rounded-[10px] border border-white/16 px-4 py-2.75 text-[0.88rem] font-semibold transition-all hover:border-white/28 dark:border-white/16"
            >
              Next Note →
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-[1.25fr_1fr]">
            <div className="bg-recessed dark:bg-recessed flex flex-col gap-2.25 rounded-md border border-white/8 px-3.5 py-3 dark:border-white/8">
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-secondary dark:text-ink-secondary text-[0.78rem] font-semibold">
                  Flash Pace
                </span>
                <span className="text-amber-bright dark:text-amber-bright font-mono text-[0.74rem] font-semibold">
                  {activePace.readout}
                </span>
              </div>
              <div className="flex flex-wrap gap-1">
                {FLASH_PACE_PRESETS.map((preset) => {
                  const active = preset.ms === flashDurationMs;
                  return (
                    <button
                      key={preset.ms}
                      type="button"
                      onClick={() => onChangeFlashPace(preset.ms)}
                      className={`flex-1 rounded-[7px] border px-2 py-1.5 text-center text-[0.76rem] font-semibold transition-all ${
                        active
                          ? 'border-amber bg-amber/16 text-amber-bright dark:border-amber dark:bg-amber/16 dark:text-amber-bright'
                          : 'bg-elevated text-ink-secondary hover:text-ink-primary dark:bg-elevated dark:text-ink-secondary dark:hover:text-ink-primary border-white/8 hover:border-white/16 dark:border-white/8'
                      }`}
                    >
                      {preset.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-recessed dark:bg-recessed flex flex-col gap-2.25 rounded-md border border-white/8 px-3.5 py-3 dark:border-white/8">
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-secondary dark:text-ink-secondary text-[0.78rem] font-semibold">
                  Recall Delay (‘?’ First)
                </span>
                <span className="text-cyan dark:text-cyan font-mono text-[0.74rem] font-semibold">
                  {activeRecall.readout}
                </span>
              </div>
              <div className="flex flex-wrap gap-1">
                {RECALL_DELAY_PRESETS.map((preset) => {
                  const active = preset.ms === recallMs;
                  return (
                    <button
                      key={preset.ms}
                      type="button"
                      onClick={() => onChangeRecallDelay(preset.ms)}
                      className={`flex-1 rounded-[7px] border px-2 py-1.5 text-center text-[0.76rem] font-semibold transition-all ${
                        active
                          ? 'border-cyan bg-cyan/16 text-ink-primary dark:border-cyan dark:bg-cyan/16 dark:text-ink-primary'
                          : 'bg-elevated text-ink-secondary hover:text-ink-primary dark:bg-elevated dark:text-ink-secondary dark:hover:text-ink-primary border-white/8 hover:border-white/16 dark:border-white/8'
                      }`}
                    >
                      {preset.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default LearnDeck;
