import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BPM_MAX, BPM_MIN, type SubdivisionValue } from '../data/presets';
import {
  KEY_SEQUENCE_PRESETS,
  PATTERN_CATEGORIES,
  PATTERN_DIRECTION_OPTIONS,
  SCALE_PLAYBACK_ORDER_OPTIONS,
  SCALE_SEQUENCE_PATTERN_OPTIONS,
  SPIDER_PRESETS,
  createRoutineId,
  estimateRoutineDurationSec,
  generateDefaultStepTitle,
  getScaleAccidentalStyle,
  normalizeFingerPattern,
  type PatternCategory,
  type PatternDirection,
  type PracticeRoutine,
  type RoutineStep,
  type ScalePlaybackOrder,
  type ScaleSequencePattern,
} from '../engine/patterns';
import { PITCH_CLASSES, formatPitchClass, type AccidentalStyle } from '../engine/theory';

export interface RoutineEditorModalProps {
  readonly open: boolean;
  readonly initialRoutine: PracticeRoutine | null;
  readonly accidentalStyle: AccidentalStyle;
  readonly subdivision: SubdivisionValue;
  readonly beatsPerBar: number;
  readonly countInEnabled?: boolean;
  readonly onSave: (routine: PracticeRoutine) => void;
  readonly onClose: () => void;
}

interface EditableStep extends RoutineStep {
  readonly customTitle: boolean;
}

const QUICK_BPM_CHIPS: readonly number[] = [80, 110, 144, 176, 220];
const REPEAT_OPTIONS: readonly number[] = [1, 2, 3, 4];
const START_FRET_OPTIONS: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9];

function clampBpm(val: number): number {
  return Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(val)));
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return rem === 0 ? `${mins}m` : `${mins}m ${rem}s`;
}

function createStepForCategory(category: PatternCategory): EditableStep {
  const id = createRoutineId('step');
  if (category === 'spider') {
    const fingerPattern = [1, 4, 2, 3];
    return {
      id,
      title: generateDefaultStepTitle('spider', [], fingerPattern),
      category: 'spider',
      roots: [],
      fingerPattern,
      startFret: 1,
      direction: 'asc-desc',
      repeats: 1,
      customTitle: false,
    };
  }
  const roots =
    category === 'major-caged'
      ? [7, 9, 11, 0, 2, 4]
      : category === 'minor-pentatonic'
        ? [9, 7, 4]
        : [0];
  return {
    id,
    title: generateDefaultStepTitle(category, roots),
    category,
    roots,
    direction: 'asc-desc',
    playbackOrder: 'linear',
    repeats: 1,
    customTitle: false,
  };
}

export const RoutineEditorModal: React.FC<RoutineEditorModalProps> = ({
  open,
  initialRoutine,
  accidentalStyle,
  subdivision,
  beatsPerBar,
  countInEnabled = false,
  onSave,
  onClose,
}) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [tempoLevels, setTempoLevels] = useState<number[]>([110, 176, 220]);
  const [bpmInput, setBpmInput] = useState('120');
  const [steps, setSteps] = useState<EditableStep[]>([]);

  useEffect(() => {
    if (!open) return;
    if (initialRoutine) {
      setName(initialRoutine.name);
      setDescription(initialRoutine.description ?? '');
      setTempoLevels([...initialRoutine.tempoLevels]);
      setSteps(
        initialRoutine.steps.map((step) => ({
          ...step,
          roots: [...step.roots],
          ...(step.fingerPattern ? { fingerPattern: [...step.fingerPattern] } : {}),
          customTitle: true,
        })),
      );
    } else {
      setName('');
      setDescription('');
      setTempoLevels([110, 176, 220]);
      setSteps([createStepForCategory('spider')]);
    }
    setBpmInput('120');
  }, [open, initialRoutine]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
    } else if (!open && dialog.open) {
      if (typeof dialog.close === 'function') {
        dialog.close();
      } else {
        dialog.removeAttribute('open');
      }
    }
  }, [open]);

  const draftRoutine = useMemo<PracticeRoutine>(() => {
    return {
      id: initialRoutine?.id ?? 'draft',
      name: name.trim() || 'Untitled Routine',
      ...(description.trim() ? { description: description.trim() } : {}),
      tempoLevels,
      steps: steps.map((s) => ({
        id: s.id,
        title: s.title.trim() || generateDefaultStepTitle(s.category, s.roots, s.fingerPattern),
        category: s.category,
        roots: s.category === 'spider' ? [] : s.roots,
        ...(s.category === 'spider'
          ? {
              fingerPattern: normalizeFingerPattern(s.fingerPattern),
              startFret: s.startFret ?? 1,
            }
          : {
              playbackOrder: s.playbackOrder ?? 'linear',
              ...((s.playbackOrder ?? 'linear') === 'sequenced'
                ? { sequencePattern: s.sequencePattern ?? 'groups-of-3' }
                : {}),
            }),
        direction: s.direction,
        repeats: s.repeats,
        ...(s.notes?.trim() ? { notes: s.notes.trim() } : {}),
      })),
    };
  }, [initialRoutine?.id, name, description, tempoLevels, steps]);

  const estimatedSec = useMemo(
    () =>
      estimateRoutineDurationSec(draftRoutine, subdivision, countInEnabled ? 1 : 0, beatsPerBar),
    [draftRoutine, subdivision, countInEnabled, beatsPerBar],
  );

  const canSave = name.trim().length > 0 && tempoLevels.length > 0 && steps.length > 0;

  const addTempoLevel = (rawValue: number, syncInput = false) => {
    if (!Number.isFinite(rawValue)) return;
    const clamped = clampBpm(rawValue);
    setTempoLevels((prev) => [...prev, clamped]);
    if (syncInput) {
      setBpmInput(String(clamped));
    }
  };

  const moveTempo = (index: number, delta: number) => {
    setTempoLevels((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
  };

  const removeTempo = (index: number) => {
    setTempoLevels((prev) => prev.filter((_, idx) => idx !== index));
  };

  const updateStep = (stepId: string, updater: (prev: EditableStep) => EditableStep) => {
    setSteps((prev) => prev.map((step) => (step.id === stepId ? updater(step) : step)));
  };

  const moveStep = (index: number, delta: number) => {
    setSteps((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
  };

  const duplicateStep = (index: number) => {
    setSteps((prev) => {
      const source = prev[index];
      if (!source) return prev;
      const copy: EditableStep = {
        ...source,
        id: createRoutineId('step'),
        roots: [...source.roots],
        ...(source.fingerPattern ? { fingerPattern: [...source.fingerPattern] } : {}),
      };
      return [...prev.slice(0, index + 1), copy, ...prev.slice(index + 1)];
    });
  };

  const removeStep = (index: number) => {
    setSteps((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    onSave({
      ...draftRoutine,
      id: initialRoutine?.id ?? createRoutineId('routine'),
      name: name.trim(),
      isBuiltIn: initialRoutine?.isBuiltIn,
    });
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      aria-label={initialRoutine ? 'Edit Practice Routine' : 'Create Practice Routine'}
      className="app-dialog bg-surface text-ink-primary dark:bg-surface dark:text-ink-primary m-auto max-h-[90vh] w-[min(48rem,calc(100%-2rem))] overflow-y-auto rounded-lg border border-white/16 p-0 shadow-[0_24px_60px_rgba(0,0,0,0.65)] dark:border-white/16"
    >
      <form onSubmit={handleSave} className="flex flex-col">
        {/* Header */}
        <div className="bg-surface/95 sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-white/10 px-6 py-4 backdrop-blur-md">
          <div>
            <h2 className="m-0 text-[1.15rem] font-bold">
              {initialRoutine ? 'Edit Practice Routine' : 'New Practice Routine'}
            </h2>
            <p className="text-ink-secondary m-0 mt-0.5 text-[0.8rem]">
              Choose your scales/patterns and ordered metronome tempo rounds.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close routine editor"
            className="bg-elevated text-ink-secondary hover:text-ink-primary rounded-sm border border-white/12 px-2.5 py-1 text-[0.85rem] font-bold"
          >
            ✕
          </button>
        </div>

        <div className="flex flex-col gap-5 px-6 py-5">
          {/* Name & Description */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-[1.2fr_1.5fr]">
            <label className="flex flex-col gap-1.5">
              <span className="text-ink-secondary text-[0.76rem] font-semibold">Routine Name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Morning Warmup"
                required
                className="bg-recessed text-ink-primary placeholder:text-ink-muted focus:border-emerald rounded-sm border border-white/14 px-3 py-2 text-[0.88rem] outline-none"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-ink-secondary text-[0.76rem] font-semibold">
                Description <span className="text-ink-muted font-normal">(optional)</span>
              </span>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short summary of this routine"
                className="bg-recessed text-ink-primary placeholder:text-ink-muted focus:border-emerald rounded-sm border border-white/14 px-3 py-2 text-[0.88rem] outline-none"
              />
            </label>
          </div>

          {/* Tempo Levels */}
          <section
            className="bg-recessed flex flex-col gap-3 rounded-md border border-white/8 p-4"
            aria-label="Tempo Levels"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-ink-primary m-0 text-[0.9rem] font-bold">
                  Metronome Tempo Levels (BPM Rounds)
                </h3>
                <p className="text-ink-secondary m-0 mt-0.5 text-[0.76rem]">
                  The routine plays all exercises at the first tempo, then repeats at each next BPM.
                </p>
              </div>
              <span className="text-emerald font-mono text-[0.74rem] font-bold">
                {tempoLevels.length} {tempoLevels.length === 1 ? 'round' : 'rounds'}
              </span>
            </div>

            {tempoLevels.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                {tempoLevels.map((bpm, idx) => (
                  <div
                    key={`${bpm}-${idx}`}
                    className="bg-elevated border-emerald/35 inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1.5"
                  >
                    <span className="text-emerald font-mono text-[0.82rem] font-bold">
                      {bpm} BPM
                    </span>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveTempo(idx, -1)}
                      aria-label={`Move ${bpm} BPM earlier`}
                      className="text-ink-secondary hover:text-ink-primary px-0.5 text-[0.72rem]"
                    >
                      ←
                    </button>
                    <button
                      type="button"
                      disabled={idx === tempoLevels.length - 1}
                      onClick={() => moveTempo(idx, 1)}
                      aria-label={`Move ${bpm} BPM later`}
                      className="text-ink-secondary hover:text-ink-primary px-0.5 text-[0.72rem]"
                    >
                      →
                    </button>
                    <button
                      type="button"
                      onClick={() => removeTempo(idx)}
                      aria-label={`Remove ${bpm} BPM`}
                      className="text-coral/80 hover:text-coral px-0.5 text-[0.75rem]"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-coral m-0 text-[0.8rem]">Add at least one tempo level.</p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5">
                <input
                  type="number"
                  min={BPM_MIN}
                  max={BPM_MAX}
                  value={bpmInput}
                  onChange={(e) => setBpmInput(e.target.value)}
                  onBlur={() => {
                    if (bpmInput.trim() === '') return;
                    const parsed = Number(bpmInput);
                    if (Number.isFinite(parsed)) {
                      setBpmInput(String(clampBpm(parsed)));
                    }
                  }}
                  aria-label="Custom BPM value"
                  className="bg-surface text-ink-primary focus:border-emerald w-[80px] rounded-sm border border-white/14 px-2.5 py-1.5 font-mono text-[0.82rem] outline-none"
                />
                <button
                  type="button"
                  onClick={() => addTempoLevel(Number(bpmInput), true)}
                  className="bg-elevated text-ink-primary hover:border-emerald hover:text-emerald rounded-sm border border-white/14 px-3 py-1.5 text-[0.78rem] font-semibold"
                >
                  + Add BPM
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {QUICK_BPM_CHIPS.map((quickBpm) => (
                  <button
                    key={quickBpm}
                    type="button"
                    onClick={() => addTempoLevel(quickBpm)}
                    className="bg-surface text-ink-secondary hover:border-emerald/55 hover:text-emerald rounded-[6px] border border-white/10 px-2 py-1 font-mono text-[0.74rem] font-semibold"
                  >
                    +{quickBpm}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Exercises / Steps */}
          <section className="flex flex-col gap-3" aria-label="Exercises and Patterns">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-ink-primary m-0 text-[0.9rem] font-bold">
                Exercises & Patterns ({steps.length})
              </h3>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSteps((prev) => [...prev, createStepForCategory('spider')])}
                  className="bg-elevated text-ink-secondary hover:border-emerald hover:text-emerald rounded-[7px] border border-white/12 px-2.5 py-1 text-[0.74rem] font-semibold"
                >
                  + Finger Warmup
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSteps((prev) => [...prev, createStepForCategory('major-caged')])
                  }
                  className="bg-elevated text-ink-secondary hover:border-emerald hover:text-emerald rounded-[7px] border border-white/12 px-2.5 py-1 text-[0.74rem] font-semibold"
                >
                  + Major Scale
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSteps((prev) => [...prev, createStepForCategory('minor-pentatonic')])
                  }
                  className="bg-elevated text-ink-secondary hover:border-emerald hover:text-emerald rounded-[7px] border border-white/12 px-2.5 py-1 text-[0.74rem] font-semibold"
                >
                  + Pentatonic
                </button>
                <button
                  type="button"
                  onClick={() => setSteps((prev) => [...prev, createStepForCategory('major-3nps')])}
                  className="bg-elevated text-ink-secondary hover:border-emerald hover:text-emerald rounded-[7px] border border-white/12 px-2.5 py-1 text-[0.74rem] font-semibold"
                >
                  + 3NPS Scale
                </button>
              </div>
            </div>

            {steps.length === 0 && (
              <p className="text-coral m-0 text-[0.8rem]">Add at least one exercise pattern.</p>
            )}

            <div className="flex flex-col gap-3">
              {steps.map((step, index) => {
                const isSpider = step.category === 'spider';
                const fingerPattern = normalizeFingerPattern(step.fingerPattern);

                return (
                  <div
                    key={step.id}
                    className="bg-recessed flex flex-col gap-3 rounded-md border border-white/10 p-4"
                  >
                    {/* Step Header Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="bg-emerald/16 text-emerald border-emerald/40 inline-flex h-6 w-6 items-center justify-center rounded-[6px] border font-mono text-[0.74rem] font-bold">
                          {index + 1}
                        </span>
                        <select
                          value={step.category}
                          aria-label={`Pattern type for exercise ${index + 1}`}
                          onChange={(e) => {
                            const nextCat = e.target.value as PatternCategory;
                            updateStep(step.id, (prev) => {
                              const nextRoots =
                                nextCat === 'spider'
                                  ? []
                                  : prev.roots.length > 0
                                    ? prev.roots
                                    : [0];
                              const nextFinger =
                                nextCat === 'spider'
                                  ? normalizeFingerPattern(prev.fingerPattern)
                                  : undefined;
                              return {
                                ...prev,
                                category: nextCat,
                                roots: nextRoots,
                                ...(nextFinger
                                  ? {
                                      fingerPattern: nextFinger,
                                      startFret: prev.startFret ?? 1,
                                      playbackOrder: undefined,
                                      sequencePattern: undefined,
                                    }
                                  : {
                                      fingerPattern: undefined,
                                      startFret: undefined,
                                      playbackOrder: prev.playbackOrder ?? 'linear',
                                    }),
                                title: prev.customTitle
                                  ? prev.title
                                  : generateDefaultStepTitle(nextCat, nextRoots, nextFinger),
                              };
                            });
                          }}
                          className="bg-elevated text-ink-primary focus:border-emerald rounded-sm border border-white/14 px-2.5 py-1.5 text-[0.8rem] font-semibold outline-none"
                        >
                          {PATTERN_CATEGORIES.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => moveStep(index, -1)}
                          aria-label={`Move exercise ${index + 1} up`}
                          className="bg-elevated text-ink-secondary hover:text-ink-primary rounded-[6px] border border-white/10 px-2 py-1 text-[0.74rem]"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={index === steps.length - 1}
                          onClick={() => moveStep(index, 1)}
                          aria-label={`Move exercise ${index + 1} down`}
                          className="bg-elevated text-ink-secondary hover:text-ink-primary rounded-[6px] border border-white/10 px-2 py-1 text-[0.74rem]"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicateStep(index)}
                          aria-label={`Duplicate exercise ${index + 1}`}
                          className="bg-elevated text-ink-secondary hover:text-ink-primary rounded-[6px] border border-white/10 px-2 py-1 text-[0.74rem]"
                        >
                          Copy
                        </button>
                        <button
                          type="button"
                          onClick={() => removeStep(index)}
                          aria-label={`Remove exercise ${index + 1}`}
                          className="bg-elevated text-coral/85 hover:text-coral rounded-[6px] border border-white/10 px-2 py-1 text-[0.74rem]"
                        >
                          Remove
                        </button>
                      </div>
                    </div>

                    {/* Title & Notes */}
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_1.4fr]">
                      <input
                        type="text"
                        value={step.title}
                        aria-label={`Title for exercise ${index + 1}`}
                        onChange={(e) =>
                          updateStep(step.id, (prev) => ({
                            ...prev,
                            title: e.target.value,
                            customTitle: true,
                          }))
                        }
                        placeholder="Exercise title"
                        className="bg-surface text-ink-primary placeholder:text-ink-muted focus:border-emerald rounded-sm border border-white/12 px-2.5 py-1.5 text-[0.82rem] outline-none"
                      />
                      <input
                        type="text"
                        value={step.notes ?? ''}
                        aria-label={`Notes for exercise ${index + 1}`}
                        onChange={(e) =>
                          updateStep(step.id, (prev) => ({ ...prev, notes: e.target.value }))
                        }
                        placeholder="Optional practice cue or notes"
                        className="bg-surface text-ink-primary placeholder:text-ink-muted focus:border-emerald rounded-sm border border-white/12 px-2.5 py-1.5 text-[0.82rem] outline-none"
                      />
                    </div>

                    {/* Spider Controls */}
                    {isSpider ? (
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-ink-muted text-[0.72rem] font-semibold">
                            Presets:
                          </span>
                          {SPIDER_PRESETS.map((preset) => {
                            const active = preset.pattern.every((n, i) => fingerPattern[i] === n);
                            return (
                              <button
                                key={preset.label}
                                type="button"
                                onClick={() =>
                                  updateStep(step.id, (prev) => ({
                                    ...prev,
                                    fingerPattern: [...preset.pattern],
                                    title: prev.customTitle
                                      ? prev.title
                                      : generateDefaultStepTitle('spider', [], preset.pattern),
                                  }))
                                }
                                className={`rounded-[6px] border px-2 py-1 font-mono text-[0.72rem] font-semibold ${
                                  active
                                    ? 'border-emerald bg-emerald/15 text-emerald'
                                    : 'bg-surface text-ink-secondary hover:text-ink-primary border-white/10'
                                }`}
                              >
                                {preset.label}
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex items-center gap-1">
                          <span className="text-ink-muted text-[0.72rem] font-semibold">
                            Fingers:
                          </span>
                          {fingerPattern.map((f, fIdx) => (
                            <select
                              key={fIdx}
                              value={f}
                              aria-label={`Finger ${fIdx + 1} for exercise ${index + 1}`}
                              onChange={(e) => {
                                const nextVal = Number(e.target.value);
                                updateStep(step.id, (prev) => {
                                  const nextPat = normalizeFingerPattern(prev.fingerPattern);
                                  nextPat[fIdx] = nextVal;
                                  return {
                                    ...prev,
                                    fingerPattern: nextPat,
                                    title: prev.customTitle
                                      ? prev.title
                                      : generateDefaultStepTitle('spider', [], nextPat),
                                  };
                                });
                              }}
                              className="bg-surface text-ink-primary rounded-[6px] border border-white/12 px-1.5 py-1 font-mono text-[0.74rem]"
                            >
                              {[1, 2, 3, 4].map((num) => (
                                <option key={num} value={num}>
                                  {num}
                                </option>
                              ))}
                            </select>
                          ))}
                        </div>

                        <label className="flex items-center gap-1.5">
                          <span className="text-ink-muted text-[0.72rem] font-semibold">
                            Start Fret:
                          </span>
                          <select
                            value={step.startFret ?? 1}
                            onChange={(e) =>
                              updateStep(step.id, (prev) => ({
                                ...prev,
                                startFret: Number(e.target.value),
                              }))
                            }
                            className="bg-surface text-ink-primary rounded-[6px] border border-white/12 px-2 py-1 font-mono text-[0.74rem]"
                          >
                            {START_FRET_OPTIONS.map((fret) => (
                              <option key={fret} value={fret}>
                                {fret}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                    ) : (
                      /* Scale Keys Picker */
                      <div className="flex flex-col gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-ink-muted text-[0.72rem] font-semibold">
                            Key Sequence:
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {step.roots.map((pc, rootIdx) => {
                              const acc = getScaleAccidentalStyle(
                                step.category,
                                pc,
                                accidentalStyle,
                              );
                              return (
                                <span
                                  key={`${pc}-${rootIdx}`}
                                  className="bg-amber/15 border-amber/40 text-amber-bright inline-flex items-center gap-1 rounded-[6px] border px-2 py-0.5 font-mono text-[0.74rem] font-bold"
                                >
                                  {formatPitchClass(pc, acc)}
                                  {step.roots.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateStep(step.id, (prev) => {
                                          const nextRoots = prev.roots.filter(
                                            (_, idx) => idx !== rootIdx,
                                          );
                                          return {
                                            ...prev,
                                            roots: nextRoots,
                                            title: prev.customTitle
                                              ? prev.title
                                              : generateDefaultStepTitle(prev.category, nextRoots),
                                          };
                                        })
                                      }
                                      aria-label={`Remove key ${formatPitchClass(pc, acc)}`}
                                      className="text-amber-bright/70 hover:text-amber-bright text-[0.75rem]"
                                    >
                                      ×
                                    </button>
                                  )}
                                </span>
                              );
                            })}
                          </div>
                          <div className="ml-auto flex flex-wrap gap-1">
                            {KEY_SEQUENCE_PRESETS.map((preset) => (
                              <button
                                key={preset.label}
                                type="button"
                                onClick={() =>
                                  updateStep(step.id, (prev) => ({
                                    ...prev,
                                    roots: [...preset.roots],
                                    title: prev.customTitle
                                      ? prev.title
                                      : generateDefaultStepTitle(prev.category, preset.roots),
                                  }))
                                }
                                className="bg-surface text-ink-secondary hover:border-amber/50 hover:text-amber-bright rounded-[6px] border border-white/10 px-2 py-0.5 text-[0.7rem] font-semibold"
                              >
                                {preset.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-6 gap-1 sm:grid-cols-12">
                          {PITCH_CLASSES.map((info) => {
                            const acc = getScaleAccidentalStyle(
                              step.category,
                              info.pc,
                              accidentalStyle,
                            );
                            const label = formatPitchClass(info.pc, acc);
                            const included = step.roots.includes(info.pc);
                            return (
                              <button
                                key={info.pc}
                                type="button"
                                onClick={() =>
                                  updateStep(step.id, (prev) => {
                                    const exists = prev.roots.includes(info.pc);
                                    let nextRoots: number[];
                                    if (exists && prev.roots.length > 1) {
                                      nextRoots = prev.roots.filter((r) => r !== info.pc);
                                    } else if (!exists) {
                                      nextRoots = [...prev.roots, info.pc];
                                    } else {
                                      return prev;
                                    }
                                    return {
                                      ...prev,
                                      roots: nextRoots,
                                      title: prev.customTitle
                                        ? prev.title
                                        : generateDefaultStepTitle(prev.category, nextRoots),
                                    };
                                  })
                                }
                                className={`rounded-[6px] border py-1 font-mono text-[0.72rem] font-bold transition-all ${
                                  included
                                    ? 'border-amber/60 bg-amber/18 text-amber-bright'
                                    : 'bg-surface text-ink-secondary hover:text-ink-primary border-white/10'
                                }`}
                              >
                                {label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Direction & Repeats */}
                    <div className="flex flex-wrap items-center gap-4 pt-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-ink-muted text-[0.72rem] font-semibold">
                          Direction:
                        </span>
                        <div className="bg-surface inline-flex gap-0.5 rounded-[7px] border border-white/10 p-0.5">
                          {PATTERN_DIRECTION_OPTIONS.map((opt) => {
                            const active = step.direction === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() =>
                                  updateStep(step.id, (prev) => ({
                                    ...prev,
                                    direction: opt.value as PatternDirection,
                                  }))
                                }
                                className={`rounded-[5px] px-2 py-0.5 text-[0.72rem] font-semibold ${
                                  active
                                    ? 'bg-elevated text-ink-primary'
                                    : 'text-ink-secondary hover:text-ink-primary'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className="text-ink-muted text-[0.72rem] font-semibold">
                          Repeats:
                        </span>
                        <div className="bg-surface inline-flex gap-0.5 rounded-[7px] border border-white/10 p-0.5">
                          {REPEAT_OPTIONS.map((rep) => {
                            const active = step.repeats === rep;
                            return (
                              <button
                                key={rep}
                                type="button"
                                onClick={() =>
                                  updateStep(step.id, (prev) => ({ ...prev, repeats: rep }))
                                }
                                className={`rounded-[5px] px-2 py-0.5 font-mono text-[0.72rem] font-semibold ${
                                  active
                                    ? 'bg-elevated text-ink-primary'
                                    : 'text-ink-secondary hover:text-ink-primary'
                                }`}
                              >
                                {rep}×
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {!isSpider && (
                        <div className="flex items-center gap-1.5">
                          <span className="text-ink-muted text-[0.72rem] font-semibold">
                            Order:
                          </span>
                          <div
                            className="bg-surface inline-flex gap-0.5 rounded-[7px] border border-white/10 p-0.5"
                            role="group"
                            aria-label={`Playback order for exercise ${index + 1}`}
                          >
                            {SCALE_PLAYBACK_ORDER_OPTIONS.map((opt) => {
                              const active = (step.playbackOrder ?? 'linear') === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() =>
                                    updateStep(step.id, (prev) => ({
                                      ...prev,
                                      playbackOrder: opt.value as ScalePlaybackOrder,
                                      ...(opt.value === 'sequenced'
                                        ? {
                                            sequencePattern: prev.sequencePattern ?? 'groups-of-3',
                                          }
                                        : {}),
                                    }))
                                  }
                                  className={`rounded-[5px] px-2 py-0.5 text-[0.72rem] font-semibold ${
                                    active
                                      ? 'bg-elevated text-ink-primary'
                                      : 'text-ink-secondary hover:text-ink-primary'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {!isSpider && (step.playbackOrder ?? 'linear') === 'sequenced' && (
                        <div className="flex items-center gap-1.5">
                          <span className="text-ink-muted text-[0.72rem] font-semibold">
                            Sequence:
                          </span>
                          <div
                            className="bg-surface inline-flex gap-0.5 rounded-[7px] border border-white/10 p-0.5"
                            role="group"
                            aria-label={`Sequence pattern for exercise ${index + 1}`}
                          >
                            {SCALE_SEQUENCE_PATTERN_OPTIONS.map((opt) => {
                              const active = (step.sequencePattern ?? 'groups-of-3') === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() =>
                                    updateStep(step.id, (prev) => ({
                                      ...prev,
                                      sequencePattern: opt.value as ScaleSequencePattern,
                                    }))
                                  }
                                  className={`rounded-[5px] px-2 py-0.5 text-[0.72rem] font-semibold ${
                                    active
                                      ? 'border-cyan/40 bg-cyan/18 text-cyan border'
                                      : 'text-ink-secondary hover:text-ink-primary'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="bg-surface/95 sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-6 py-4 backdrop-blur-md">
          <span className="text-ink-secondary text-[0.78rem]">
            {steps.length} {steps.length === 1 ? 'exercise' : 'exercises'} · {tempoLevels.length}{' '}
            {tempoLevels.length === 1 ? 'tempo round' : 'tempo rounds'} · ~
            {formatDuration(estimatedSec)}
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="bg-elevated text-ink-secondary hover:text-ink-primary rounded-[9px] border border-white/14 px-4 py-2 text-[0.86rem] font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSave}
              className="btn-emerald-primary rounded-[9px] px-5 py-2 text-[0.86rem] font-bold transition-all"
            >
              Save Routine
            </button>
          </div>
        </div>
      </form>
    </dialog>
  );
};

export default RoutineEditorModal;
