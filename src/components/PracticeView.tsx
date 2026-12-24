import React, { useEffect, useState } from 'react';
import {
  SUBDIVISION_OPTIONS,
  TIME_SIGNATURES,
  TIME_SIGNATURE_MAP,
  type FretboardWoodId,
  type SubdivisionValue,
  type TimeSignatureId,
} from '../data/presets';
import type { PracticeRoutine, RoutineSegment } from '../engine/patterns';
import type { AccidentalStyle, FretNote } from '../engine/theory';
import type { PracticeRoutineState } from '../hooks/usePracticeRoutine';
import { PracticeRoutinePanel } from './PracticeRoutinePanel';
import { RoutineEditorModal } from './RoutineEditorModal';

export interface PracticeViewProps {
  readonly bpm: number;
  readonly timeSignature: TimeSignatureId;
  readonly subdivision: SubdivisionValue;
  readonly accentBeat1: boolean;
  readonly countInEnabled: boolean;
  readonly guideToneEnabled: boolean;
  readonly accidentalStyle: AccidentalStyle;
  readonly fretboardWood: FretboardWoodId;
  readonly isRunning: boolean;
  readonly activeBeatIndex: number;
  readonly routines: readonly PracticeRoutine[];
  readonly activeRoutine: PracticeRoutine | null;
  readonly routineSegments: readonly RoutineSegment[];
  readonly currentRoutineSegment: RoutineSegment | null;
  readonly routineState: PracticeRoutineState;
  readonly routinePeekNotes: boolean;
  readonly onStepBpm: (delta: number) => void;
  readonly onChangeTimeSig: (sig: TimeSignatureId) => void;
  readonly onChangeSubdivision: (subdiv: SubdivisionValue) => void;
  readonly onToggleAccentBeat1: () => void;
  readonly onToggleCountIn: () => void;
  readonly onToggleGuideTone: () => void;
  readonly onToggleRoutinePeek: () => void;
  readonly onSelectRoutine: (routineId: string) => void;
  readonly onCreateRoutine: (routine: Omit<PracticeRoutine, 'id' | 'isBuiltIn'>) => void;
  readonly onUpdateRoutine: (routine: PracticeRoutine) => void;
  readonly onDuplicateRoutine: (routineId: string) => void;
  readonly onDeleteRoutine: (routineId: string) => void;
  readonly onRestoreDefaultRoutine: () => void;
  readonly onToggleRoutineRun: () => void;
  readonly onRestartRoutine: () => void;
  readonly onPrevRoutineSegment: () => void;
  readonly onNextRoutineSegment: () => void;
  readonly onSelectRoutineSegment: (segmentIndex: number) => void;
  readonly onSelectRoutineTempoRound: (roundIndex: number) => void;
  readonly onInspectRoutineFret: (note: FretNote) => void;
  readonly onRoutineEditorOpenChange: (open: boolean) => void;
}

export const PracticeView: React.FC<PracticeViewProps> = ({
  bpm,
  timeSignature,
  subdivision,
  accentBeat1,
  countInEnabled,
  guideToneEnabled,
  accidentalStyle,
  fretboardWood,
  isRunning,
  activeBeatIndex,
  routines,
  activeRoutine,
  routineSegments,
  currentRoutineSegment,
  routineState,
  routinePeekNotes,
  onStepBpm,
  onChangeTimeSig,
  onChangeSubdivision,
  onToggleAccentBeat1,
  onToggleCountIn,
  onToggleGuideTone,
  onToggleRoutinePeek,
  onSelectRoutine,
  onCreateRoutine,
  onUpdateRoutine,
  onDuplicateRoutine,
  onDeleteRoutine,
  onRestoreDefaultRoutine,
  onToggleRoutineRun,
  onRestartRoutine,
  onPrevRoutineSegment,
  onNextRoutineSegment,
  onSelectRoutineSegment,
  onSelectRoutineTempoRound,
  onInspectRoutineFret,
  onRoutineEditorOpenChange,
}) => {
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingRoutine, setEditingRoutine] = useState<PracticeRoutine | null>(null);

  const beats = TIME_SIGNATURE_MAP[timeSignature].beats;

  useEffect(() => {
    return () => {
      onRoutineEditorOpenChange(false);
    };
  }, [onRoutineEditorOpenChange]);

  const openEditor = (routine: PracticeRoutine | null) => {
    setEditingRoutine(routine);
    setEditorOpen(true);
    onRoutineEditorOpenChange(true);
  };

  const closeEditor = () => {
    setEditorOpen(false);
    setEditingRoutine(null);
    onRoutineEditorOpenChange(false);
  };

  const handleSaveRoutine = (saved: PracticeRoutine) => {
    if (editingRoutine) {
      onUpdateRoutine(saved);
    } else {
      onCreateRoutine({
        name: saved.name,
        description: saved.description,
        tempoLevels: saved.tempoLevels,
        steps: saved.steps,
      });
    }
    closeEditor();
  };

  return (
    <div className="flex flex-col gap-4" aria-label="Practice Routines">
      {/* Practice Settings Toolbar */}
      <section
        className="bg-surface dark:bg-surface flex flex-wrap items-center justify-between gap-x-5 gap-y-3 rounded-md border border-white/8 px-4 py-2.5 dark:border-white/8"
        aria-label="Practice Settings"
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

          <span className="text-ink-muted dark:text-ink-muted ml-1 text-[0.73rem] font-semibold tracking-[0.02em]">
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

        <div className="flex flex-wrap items-center gap-2">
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
          <button
            type="button"
            aria-pressed={countInEnabled}
            onClick={onToggleCountIn}
            className={`rounded-sm border px-[11px] py-[5px] text-[0.78rem] font-semibold transition-all ${
              countInEnabled
                ? 'border-cyan/55 bg-cyan/15 text-ink-primary'
                : 'bg-elevated text-ink-secondary hover:text-ink-primary border-white/8 hover:border-white/16'
            }`}
          >
            Count-in (1 Bar)
          </button>
          <button
            type="button"
            aria-pressed={guideToneEnabled}
            onClick={onToggleGuideTone}
            className={`rounded-sm border px-[11px] py-[5px] text-[0.78rem] font-semibold transition-all ${
              guideToneEnabled
                ? 'border-amber/55 bg-amber/15 text-amber-bright'
                : 'bg-elevated text-ink-secondary hover:text-ink-primary border-white/8 hover:border-white/16'
            }`}
          >
            Guide Tone
          </button>
        </div>
      </section>

      <PracticeRoutinePanel
        routines={routines}
        activeRoutine={activeRoutine}
        segments={routineSegments}
        currentSegment={currentRoutineSegment}
        routineState={routineState}
        bpm={bpm}
        timeSignature={timeSignature}
        accentBeat1={accentBeat1}
        metronomeRunning={isRunning}
        activeBeatIndex={activeBeatIndex}
        accidentalStyle={accidentalStyle}
        fretboardWood={fretboardWood}
        peekNotes={routinePeekNotes}
        subdivision={subdivision}
        countInEnabled={countInEnabled}
        onSelectRoutine={onSelectRoutine}
        onNewRoutine={() => openEditor(null)}
        onEditRoutine={(routine) => openEditor(routine)}
        onDuplicateRoutine={onDuplicateRoutine}
        onDeleteRoutine={onDeleteRoutine}
        onRestoreDefault={onRestoreDefaultRoutine}
        onToggleRun={onToggleRoutineRun}
        onRestart={onRestartRoutine}
        onPrevSegment={onPrevRoutineSegment}
        onNextSegment={onNextRoutineSegment}
        onSelectSegment={onSelectRoutineSegment}
        onSelectTempoRound={onSelectRoutineTempoRound}
        onStepBpm={onStepBpm}
        onTogglePeek={onToggleRoutinePeek}
        onInspectFret={onInspectRoutineFret}
      />

      <RoutineEditorModal
        open={editorOpen}
        initialRoutine={editingRoutine}
        accidentalStyle={accidentalStyle}
        subdivision={subdivision}
        beatsPerBar={beats}
        countInEnabled={countInEnabled}
        onSave={handleSaveRoutine}
        onClose={closeEditor}
      />
    </div>
  );
};

export default PracticeView;
