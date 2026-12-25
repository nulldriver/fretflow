import React, { useMemo } from 'react';
import {
  BPM_STEPPERS,
  TIME_SIGNATURE_MAP,
  type FretboardWoodId,
  type TimeSignatureId,
} from '../data/presets';
import {
  estimateRoutineDurationSec,
  getSequencePatternShortLabel,
  type PracticeRoutine,
  type RoutineSegment,
} from '../engine/patterns';
import {
  formatPitchClass,
  getTempoMarking,
  ordinal,
  type AccidentalStyle,
  type FretNote,
} from '../engine/theory';
import type { PracticeRoutineState } from '../hooks/usePracticeRoutine';
import { RoutineFretboard } from './RoutineFretboard';

export interface PracticeRoutinePanelProps {
  readonly routines: readonly PracticeRoutine[];
  readonly activeRoutine: PracticeRoutine | null;
  readonly segments: readonly RoutineSegment[];
  readonly currentSegment: RoutineSegment | null;
  readonly routineState: PracticeRoutineState;
  readonly bpm: number;
  readonly timeSignature: TimeSignatureId;
  readonly accentBeat1: boolean;
  readonly metronomeRunning: boolean;
  readonly activeBeatIndex: number;
  readonly accidentalStyle: AccidentalStyle;
  readonly fretboardWood: FretboardWoodId;
  readonly peekNotes: boolean;
  readonly subdivision: number;
  readonly countInEnabled?: boolean;
  readonly onSelectRoutine: (routineId: string) => void;
  readonly onNewRoutine: () => void;
  readonly onEditRoutine: (routine: PracticeRoutine) => void;
  readonly onDuplicateRoutine: (routineId: string) => void;
  readonly onDeleteRoutine: (routineId: string) => void;
  readonly onRestoreDefault: () => void;
  readonly onToggleRun: () => void;
  readonly onRestart: () => void;
  readonly onPrevSegment: () => void;
  readonly onNextSegment: () => void;
  readonly onSelectSegment: (segmentIndex: number) => void;
  readonly onSelectTempoRound: (roundIndex: number) => void;
  readonly onStepBpm: (delta: number) => void;
  readonly onTogglePeek: () => void;
  readonly onInspectFret: (note: FretNote) => void;
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return rem === 0 ? `${mins}m` : `${mins}m ${rem}s`;
}

export const PracticeRoutinePanel: React.FC<PracticeRoutinePanelProps> = ({
  routines,
  activeRoutine,
  segments,
  currentSegment,
  routineState,
  bpm,
  timeSignature,
  accentBeat1,
  metronomeRunning,
  activeBeatIndex,
  accidentalStyle,
  fretboardWood,
  peekNotes,
  subdivision,
  countInEnabled = false,
  onSelectRoutine,
  onNewRoutine,
  onEditRoutine,
  onDuplicateRoutine,
  onDeleteRoutine,
  onRestoreDefault,
  onToggleRun,
  onRestart,
  onPrevSegment,
  onNextSegment,
  onSelectSegment,
  onSelectTempoRound,
  onStepBpm,
  onTogglePeek,
  onInspectFret,
}) => {
  const beats = TIME_SIGNATURE_MAP[timeSignature].beats;
  const beatIndexes = Array.from({ length: beats }, (_, i) => i);
  const isRunning = routineState.phase === 'playing' || routineState.phase === 'count-in';
  const tempoMarking = getTempoMarking(bpm);

  const groupedSteps = useMemo(() => {
    const map = new Map<
      string,
      {
        stepId: string;
        stepIndex: number;
        stepTitle: string;
        notes?: string;
        segments: RoutineSegment[];
      }
    >();
    for (const seg of segments) {
      const existing = map.get(seg.stepId);
      if (existing) {
        existing.segments.push(seg);
      } else {
        map.set(seg.stepId, {
          stepId: seg.stepId,
          stepIndex: seg.stepIndex,
          stepTitle: seg.stepTitle,
          notes: seg.notes,
          segments: [seg],
        });
      }
    }
    return Array.from(map.values());
  }, [segments]);

  const estimatedSec = useMemo(
    () =>
      activeRoutine
        ? estimateRoutineDurationSec(activeRoutine, subdivision, countInEnabled ? 1 : 0, beats)
        : 0,
    [activeRoutine, subdivision, countInEnabled, beats],
  );

  const seqLength = currentSegment?.sequence.length ?? 0;
  const currentNoteNumber =
    routineState.phase === 'playing' && routineState.noteIndex >= 0
      ? routineState.noteIndex + 1
      : 0;
  const progressPct = seqLength > 0 ? Math.min(100, (currentNoteNumber / seqLength) * 100) : 0;
  const startingNote = currentSegment?.sequence[0] ?? null;

  if (!activeRoutine) {
    return (
      <section className="bg-surface flex flex-col items-center gap-4 rounded-lg border border-white/10 p-8 text-center">
        <h2 className="text-ink-primary m-0 text-[1.1rem] font-bold">No Practice Routines Yet</h2>
        <p className="text-ink-secondary m-0 max-w-[420px] text-[0.86rem]">
          Create a custom routine with your scales, finger warmups, and tempo rounds, or restore the
          built-in Morning Warmup template.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onNewRoutine}
            className="btn-emerald-primary rounded-[10px] px-4.5 py-2.5 text-[0.88rem] font-bold"
          >
            + New Routine
          </button>
          <button
            type="button"
            onClick={onRestoreDefault}
            className="bg-elevated text-ink-primary hover:bg-hover rounded-[10px] border border-white/16 px-4 py-2.5 text-[0.88rem] font-semibold"
          >
            Restore Morning Warmup
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-4" aria-label="Practice Routine Player">
      {/* Routine Selector & Actions Bar */}
      <section
        className="bg-surface dark:bg-surface flex flex-wrap items-center justify-between gap-3 rounded-md border border-white/8 px-4 py-3 dark:border-white/8"
        aria-label="Saved Routines"
      >
        <div className="flex flex-wrap items-center gap-2">
          {routines.map((routine) => {
            const active = routine.id === activeRoutine.id;
            return (
              <button
                key={routine.id}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectRoutine(routine.id)}
                className={`flex items-center gap-2 rounded-sm border px-3 py-1.5 text-[0.82rem] font-semibold transition-all ${
                  active
                    ? 'border-emerald/55 bg-emerald/15 text-emerald'
                    : 'bg-elevated text-ink-secondary hover:text-ink-primary border-white/10 hover:border-white/20'
                }`}
              >
                <span>{routine.name}</span>
                <span className="font-mono text-[0.7rem] opacity-80">
                  {routine.tempoLevels.join('→')}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={onNewRoutine}
            className="bg-recessed text-ink-secondary hover:border-emerald/55 hover:text-emerald rounded-sm border border-dashed border-white/20 px-3 py-1.5 text-[0.8rem] font-semibold transition-all"
          >
            + New Routine
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-ink-muted mr-1 font-mono text-[0.72rem]">
            {groupedSteps.length} steps · ~{formatDuration(estimatedSec)}
          </span>
          <button
            type="button"
            onClick={() => onEditRoutine(activeRoutine)}
            className="bg-elevated text-ink-primary hover:bg-hover rounded-[7px] border border-white/12 px-2.5 py-1 text-[0.76rem] font-semibold"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => onDuplicateRoutine(activeRoutine.id)}
            className="bg-elevated text-ink-secondary hover:text-ink-primary rounded-[7px] border border-white/12 px-2.5 py-1 text-[0.76rem] font-semibold"
          >
            Duplicate
          </button>
          <button
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  `Delete "${activeRoutine.name}"? You can restore Morning Warmup anytime.`,
                )
              ) {
                onDeleteRoutine(activeRoutine.id);
              }
            }}
            className="bg-elevated text-coral/85 hover:text-coral rounded-[7px] border border-white/12 px-2.5 py-1 text-[0.76rem] font-semibold"
          >
            Delete
          </button>
        </div>
      </section>

      {/* Main Transport, Tempo Rounds & Active Note Stage */}
      <section
        className={`bg-surface dark:bg-surface flex flex-col gap-4 rounded-lg border px-6 py-5 shadow-[0_14px_40px_rgba(0,0,0,0.32)] transition-all ${
          isRunning
            ? 'border-emerald/55 shadow-[0_14px_40px_rgba(0,0,0,0.32),0_0_32px_rgba(16,185,129,0.12)]'
            : 'border-emerald/25'
        }`}
        aria-label="Routine Playback Controls"
      >
        {/* Top Row: Transport & Tempo Rounds */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={isRunning}
              onClick={onToggleRun}
              className={`inline-flex items-center gap-2 rounded-[10px] px-5 py-2.5 text-[0.9rem] font-bold transition-all ${
                isRunning ? 'btn-running-stop' : 'btn-emerald-primary'
              }`}
            >
              <span aria-hidden="true">{isRunning ? '■' : '▶'}</span>
              <span>
                {isRunning
                  ? 'Stop'
                  : routineState.phase === 'completed'
                    ? 'Run Again'
                    : 'Start Routine'}
              </span>
              <kbd
                className={`rounded-[5px] px-1.5 py-0.5 font-mono text-[0.68rem] font-semibold ${
                  isRunning ? 'bg-white/12' : 'bg-black/18'
                }`}
              >
                Space
              </kbd>
            </button>

            <button
              type="button"
              disabled={routineState.segmentIndex === 0 && routineState.tempoRoundIndex === 0}
              onClick={onPrevSegment}
              className="bg-elevated text-ink-primary hover:bg-hover rounded-[9px] border border-white/14 px-3 py-2.5 text-[0.82rem] font-semibold"
            >
              ← Prev
            </button>
            <button
              type="button"
              disabled={
                routineState.segmentIndex >= segments.length - 1 &&
                routineState.tempoRoundIndex >= activeRoutine.tempoLevels.length - 1
              }
              onClick={onNextSegment}
              className="bg-elevated text-ink-primary hover:bg-hover rounded-[9px] border border-white/14 px-3 py-2.5 text-[0.82rem] font-semibold"
            >
              Next →
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="bg-elevated text-ink-secondary hover:text-ink-primary rounded-[9px] border border-white/12 px-3 py-2.5 text-[0.82rem] font-semibold"
            >
              Restart
            </button>
          </div>

          {/* Tempo Rounds Stepper */}
          <div className="flex flex-wrap items-center gap-2" aria-label="Tempo Rounds">
            <span className="text-ink-muted text-[0.73rem] font-semibold">
              Round {routineState.tempoRoundIndex + 1} / {activeRoutine.tempoLevels.length}:
            </span>
            {activeRoutine.tempoLevels.map((levelBpm, idx) => {
              const isCurrent = idx === routineState.tempoRoundIndex;
              const isDone =
                routineState.phase === 'completed' || idx < routineState.tempoRoundIndex;
              return (
                <button
                  key={`${levelBpm}-${idx}`}
                  type="button"
                  aria-pressed={isCurrent}
                  onClick={() => onSelectTempoRound(idx)}
                  className={`inline-flex items-center gap-1 rounded-[8px] border px-2.5 py-1.5 font-mono text-[0.78rem] font-bold transition-all ${
                    isCurrent
                      ? 'border-emerald bg-emerald/18 text-emerald shadow-[0_0_12px_rgba(16,185,129,0.2)]'
                      : isDone
                        ? 'border-emerald/30 bg-emerald/8 text-emerald/80'
                        : 'bg-recessed text-ink-secondary hover:text-ink-primary border-white/10'
                  }`}
                >
                  {isDone && !isCurrent && <span aria-hidden="true">✓</span>}
                  <span>{levelBpm} BPM</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Middle Row: Active Note Readout + Live BPM + Compact Beat Pads */}
        <div className="grid grid-cols-1 items-center gap-4 lg:grid-cols-[minmax(280px,1.2fr)_minmax(220px,0.8fr)_minmax(220px,1fr)]">
          {/* Active Note / Status Readout */}
          <div className="bg-recessed flex items-center gap-3.5 rounded-md border border-white/8 px-4 py-3">
            <div
              className={`grid h-14 w-14 shrink-0 place-items-center rounded-[12px] border font-mono text-[1.28rem] font-extrabold ${
                routineState.phase === 'count-in'
                  ? 'border-cyan bg-cyan/18 text-ink-primary'
                  : routineState.phase === 'playing' && routineState.activeNote
                    ? routineState.activeNote.isRoot
                      ? 'border-amber bg-amber/20 text-amber-bright'
                      : 'border-emerald bg-emerald/20 text-emerald'
                    : routineState.phase === 'completed'
                      ? 'border-emerald bg-emerald/22 text-emerald'
                      : 'bg-elevated text-ink-muted border-white/12'
              }`}
            >
              {routineState.phase === 'count-in'
                ? routineState.countInBeat || '…'
                : routineState.phase === 'playing' && routineState.activeNote
                  ? routineState.activeNote.label
                  : routineState.phase === 'completed'
                    ? '✓'
                    : '—'}
            </div>

            <div className="min-w-0 flex-1">
              <div
                role="status"
                aria-live="polite"
                className="text-ink-primary truncate text-[0.94rem] font-bold"
              >
                {routineState.phase === 'count-in'
                  ? `Count-in · Beat ${routineState.countInBeat || 1} / ${beats}`
                  : routineState.phase === 'playing' && routineState.activeNote
                    ? `${ordinal(routineState.activeNote.stringNumber)} String · ${
                        routineState.activeNote.fret === 0
                          ? 'Open'
                          : `Fret ${routineState.activeNote.fret}`
                      }`
                    : routineState.phase === 'completed'
                      ? 'Routine Complete!'
                      : (currentSegment?.keyLabel ?? 'Ready')}
              </div>
              <div className="text-ink-secondary mt-0.5 text-[0.78rem]">
                {routineState.phase === 'count-in' && startingNote
                  ? `Get ready on ${ordinal(startingNote.stringNumber)} string, ${
                      startingNote.fret === 0 ? 'open' : `fret ${startingNote.fret}`
                    }.`
                  : routineState.phase === 'playing'
                    ? `Note ${currentNoteNumber} / ${seqLength}`
                    : routineState.phase === 'completed'
                      ? `Finished all ${activeRoutine.tempoLevels.length} tempo rounds.`
                      : 'Press Start Routine or Space to begin with the metronome.'}
              </div>
              <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/8">
                <div
                  className={`h-full rounded-full transition-all duration-100 ${
                    routineState.phase === 'count-in' ? 'bg-cyan' : 'bg-emerald'
                  }`}
                  style={{ width: `${routineState.phase === 'completed' ? 100 : progressPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Live BPM Readout + Fine Steppers */}
          <div className="bg-recessed flex flex-col gap-2 rounded-md border border-white/8 px-4 py-3">
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-1.5">
                <span className="text-ink-primary font-mono text-[1.7rem] leading-none font-extrabold">
                  {bpm}
                </span>
                <span className="text-emerald font-mono text-[0.72rem] font-bold">BPM</span>
              </div>
              <span className="text-ink-secondary text-[0.74rem] font-semibold">
                {tempoMarking} · {timeSignature}
              </span>
            </div>
            <div className="flex items-center gap-1" role="group" aria-label="Fine adjust BPM">
              {BPM_STEPPERS.map((delta) => (
                <button
                  key={delta}
                  type="button"
                  onClick={() => onStepBpm(delta)}
                  className="bg-elevated text-ink-secondary hover:border-emerald hover:text-emerald flex-1 rounded-[6px] border border-white/10 py-1 font-mono text-[0.72rem] font-bold"
                >
                  {delta > 0 ? `+${delta}` : `−${Math.abs(delta)}`}
                </button>
              ))}
            </div>
          </div>

          {/* Beat Indicator Pads */}
          <div
            className="grid gap-1.5"
            style={{ gridTemplateColumns: `repeat(${beats}, minmax(0, 1fr))` }}
            aria-label="Routine Beat Indicator"
          >
            {beatIndexes.map((idx) => {
              const active = metronomeRunning && activeBeatIndex === idx;
              const isAccent = active && idx === 0 && accentBeat1;
              return (
                <div
                  key={idx}
                  className={`flex h-12 items-center justify-center rounded-sm border font-mono text-[0.88rem] font-bold transition-all duration-75 ${
                    isAccent
                      ? 'border-amber-bright from-amber/28 to-amber/10 text-amber-bright bg-gradient-to-br shadow-[0_0_16px_rgba(245,158,11,0.28)]'
                      : active
                        ? 'border-emerald from-emerald/28 to-emerald/10 text-ink-primary bg-gradient-to-br shadow-[0_0_14px_rgba(16,185,129,0.26)]'
                        : 'bg-recessed text-ink-muted border-white/8'
                  }`}
                >
                  {idx + 1}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Beat-Synced Routine Fretboard */}
      <RoutineFretboard
        segment={currentSegment}
        phase={routineState.phase}
        activeNote={routineState.activeNote}
        inspectedNote={routineState.inspectedNote}
        accidentalStyle={accidentalStyle}
        fretboardWood={fretboardWood}
        peekNotes={peekNotes}
        pluckedStringNumber={routineState.pluckedStringNumber}
        pluckSeq={routineState.pluckSeq}
        onTogglePeek={onTogglePeek}
        onFretClick={onInspectFret}
      />

      {/* Routine Queue / Exercise Checklist */}
      <section
        className="bg-surface dark:bg-surface flex flex-col gap-3 rounded-lg border border-white/8 px-5 py-4.5 dark:border-white/8"
        aria-label="Routine Exercises"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-ink-primary m-0 text-[0.92rem] font-bold">{activeRoutine.name}</h3>
            {activeRoutine.description && (
              <p className="text-ink-secondary m-0 mt-0.5 text-[0.78rem]">
                {activeRoutine.description}
              </p>
            )}
          </div>
          <span className="text-ink-muted font-mono text-[0.74rem]">
            Step {(currentSegment?.stepIndex ?? 0) + 1} of {groupedSteps.length}
          </span>
        </div>

        <div className="flex flex-col gap-2">
          {groupedSteps.map((group) => {
            const firstSegIdx = group.segments[0].segmentIndex;
            const lastSegIdx = group.segments[group.segments.length - 1].segmentIndex;
            const isCurrentStep =
              routineState.segmentIndex >= firstSegIdx && routineState.segmentIndex <= lastSegIdx;
            const isStepDone =
              routineState.phase === 'completed' || routineState.segmentIndex > lastSegIdx;

            return (
              <div
                key={group.stepId}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-md border px-3.5 py-2.5 transition-all ${
                  isCurrentStep
                    ? 'border-emerald/50 bg-emerald/8'
                    : isStepDone
                      ? 'bg-recessed/70 border-white/8 opacity-80'
                      : 'bg-recessed border-white/8'
                }`}
              >
                <div className="flex min-w-0 flex-1 items-start gap-2.5">
                  <span
                    className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] border font-mono text-[0.72rem] font-bold ${
                      isCurrentStep
                        ? 'border-emerald bg-emerald text-canvas'
                        : isStepDone
                          ? 'border-emerald/40 bg-emerald/15 text-emerald'
                          : 'bg-elevated text-ink-secondary border-white/12'
                    }`}
                  >
                    {isStepDone ? '✓' : group.stepIndex + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectSegment(firstSegIdx)}
                        className="text-ink-primary hover:text-emerald text-left text-[0.86rem] font-bold transition-colors"
                      >
                        {group.stepTitle}
                      </button>
                      {group.segments[0]?.playbackOrder === 'sequenced' && (
                        <span className="border-cyan/40 bg-cyan/14 text-cyan rounded-full border px-2 py-0.5 font-mono text-[0.68rem] font-semibold">
                          Seq · {getSequencePatternShortLabel(group.segments[0].sequencePattern)}
                        </span>
                      )}
                    </div>
                    {group.notes && (
                      <p className="text-ink-secondary m-0 mt-0.5 text-[0.75rem]">{group.notes}</p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {group.segments.length > 1 ? (
                    group.segments.map((seg) => {
                      const isSegActive = routineState.segmentIndex === seg.segmentIndex;
                      const isSegDone =
                        routineState.phase === 'completed' ||
                        routineState.segmentIndex > seg.segmentIndex;
                      const chipLabel =
                        seg.rootPc !== null
                          ? formatPitchClass(seg.rootPc, seg.accidentalStyle)
                          : seg.keyLabel;

                      return (
                        <button
                          key={seg.segmentIndex}
                          type="button"
                          aria-pressed={isSegActive}
                          onClick={() => onSelectSegment(seg.segmentIndex)}
                          className={`rounded-[6px] border px-2 py-0.5 font-mono text-[0.74rem] font-bold transition-all ${
                            isSegActive
                              ? 'border-amber bg-amber/20 text-amber-bright'
                              : isSegDone
                                ? 'border-emerald/35 bg-emerald/12 text-emerald'
                                : 'bg-elevated text-ink-secondary hover:text-ink-primary border-white/12'
                          }`}
                        >
                          {chipLabel}
                        </button>
                      );
                    })
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSelectSegment(firstSegIdx)}
                      className="bg-elevated text-ink-secondary hover:text-emerald rounded-[6px] border border-white/12 px-2.5 py-0.5 font-mono text-[0.72rem] font-semibold"
                    >
                      Frets {group.segments[0].minFret}–{group.segments[0].maxFret}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};

export default PracticeRoutinePanel;
