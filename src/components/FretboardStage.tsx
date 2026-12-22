import React, { useMemo } from 'react';
import { FRET_NUMBERS } from '../data/presets';
import {
  INLAY_DOUBLE_FRETS,
  INLAY_SINGLE_FRETS,
  MARKER_FRETS,
  STRINGS,
  STRINGS_LOW_TO_HIGH,
  formatNote,
  formatPitchClass,
  getMatchingFretsOnString,
  getNoteAt,
  ordinal,
  type AccidentalStyle,
  type FretNote,
  type NoteFilter,
} from '../engine/theory';
import type { LearnPhase } from '../hooks/useLearnDrill';
import type { QuizQuestion } from '../hooks/useQuiz';

export interface FretboardStageProps {
  readonly mode: 'learn' | 'test';
  readonly selectedStrings: readonly number[];
  readonly noteFilter: NoteFilter;
  readonly accidentalStyle: AccidentalStyle;
  readonly includeOpen: boolean;
  readonly peekNotes: boolean;
  readonly learnRunning: boolean;
  readonly learnPhase: LearnPhase;
  readonly learnActiveNote: FretNote | null;
  readonly quizQuestion: QuizQuestion | null;
  readonly pluckedStringNumber: number | null;
  readonly pluckSeq: number;
  readonly onToggleString: (stringNumber: number) => void;
  readonly onSelectAllStrings: () => void;
  readonly onFretClick: (note: FretNote) => void;
}

interface PuckVisual {
  readonly variant: 'peek' | 'flash' | 'mystery' | 'quiz-target' | 'correct' | 'wrong';
  readonly label: string;
}

function formatFocusBadge(selectedStrings: readonly number[]): string {
  if (selectedStrings.length === 0) return 'No strings selected';
  if (selectedStrings.length === STRINGS.length) return 'Focusing: All 6 Strings';
  if (selectedStrings.length === 1) {
    const str = STRINGS.find((s) => s.number === selectedStrings[0]);
    if (str)
      return `Focusing: ${ordinal(str.number)} · ${str.shortName === 'e' ? 'High e' : str.openNote === 'E' ? 'Low E' : str.openNote}`;
  }
  const ordered = STRINGS_LOW_TO_HIGH.filter((s) => selectedStrings.includes(s.number)).map(
    (s) => s.number,
  );
  return `Focusing: Strings ${ordered.join(', ')}`;
}

function passesFilter(note: FretNote, noteFilter: NoteFilter): boolean {
  if (noteFilter === 'naturals') return note.isNatural;
  if (noteFilter === 'accidentals') return !note.isNatural;
  if (noteFilter === 'markers') return MARKER_FRETS.has(note.fret);
  return true;
}

export const FretboardStage: React.FC<FretboardStageProps> = ({
  mode,
  selectedStrings,
  noteFilter,
  accidentalStyle,
  includeOpen,
  peekNotes,
  learnRunning,
  learnPhase,
  learnActiveNote,
  quizQuestion,
  pluckedStringNumber,
  pluckSeq,
  onToggleString,
  onSelectAllStrings,
  onFretClick,
}) => {
  const isLearn = mode === 'learn';
  const selectedSet = useMemo(() => new Set(selectedStrings), [selectedStrings]);
  const allSelected = selectedStrings.length === STRINGS.length;
  const minFret = includeOpen ? 0 : 1;

  // Compute puck map once per render update
  const puckMap = useMemo(() => {
    const map = new Map<string, PuckVisual>();

    // 1. Optional Peek Reference Layer (Learn mode only)
    if (isLearn && peekNotes) {
      for (const str of STRINGS) {
        if (!selectedSet.has(str.number)) continue;
        for (let fret = minFret; fret <= 12; fret++) {
          const note = getNoteAt(str.number, fret);
          if (!note || !passesFilter(note, noteFilter)) continue;
          map.set(`${str.number}:${fret}`, {
            variant: 'peek',
            label: formatNote(note, accidentalStyle),
          });
        }
      }
    }

    // 2. Learn Mode Active Momentary Puck
    if (isLearn && learnActiveNote) {
      const key = `${learnActiveNote.stringNumber}:${learnActiveNote.fret}`;
      if (learnPhase === 'mystery') {
        map.set(key, { variant: 'mystery', label: '?' });
      } else if (learnPhase === 'revealed' || learnPhase === 'explore') {
        map.set(key, { variant: 'flash', label: formatNote(learnActiveNote, accidentalStyle) });
      }
    }

    // 3. Test Mode Active Quiz Pucks
    if (!isLearn && quizQuestion) {
      const q = quizQuestion;
      if (q.direction === 'fret-to-note') {
        const key = `${q.note.stringNumber}:${q.note.fret}`;
        if (!q.answered) {
          map.set(key, { variant: 'quiz-target', label: '?' });
        } else {
          map.set(key, { variant: 'correct', label: formatNote(q.note, accidentalStyle) });
          if (!q.wasCorrect && q.userGuess !== null) {
            const wrongFrets = getMatchingFretsOnString(
              q.note.stringNumber,
              q.userGuess,
              includeOpen,
            );
            for (const wf of wrongFrets) {
              if (wf === q.note.fret) continue;
              map.set(`${q.note.stringNumber}:${wf}`, {
                variant: 'wrong',
                label: formatPitchClass(q.userGuess, accidentalStyle),
              });
            }
          }
        }
      } else if (q.answered) {
        for (const vf of q.validFrets) {
          map.set(`${q.note.stringNumber}:${vf}`, {
            variant: 'correct',
            label: formatNote(q.note, accidentalStyle),
          });
        }
        if (!q.wasCorrect && q.userGuess !== null) {
          const wrongNote = getNoteAt(q.note.stringNumber, q.userGuess);
          if (wrongNote) {
            map.set(`${q.note.stringNumber}:${q.userGuess}`, {
              variant: 'wrong',
              label: formatNote(wrongNote, accidentalStyle),
            });
          }
        }
      }
    }

    return map;
  }, [
    isLearn,
    peekNotes,
    selectedSet,
    minFret,
    noteFilter,
    accidentalStyle,
    learnActiveNote,
    learnPhase,
    quizQuestion,
    includeOpen,
  ]);

  const stageHint = useMemo(() => {
    if (selectedStrings.length === 0) return 'Select one or more strings (1–6) to practice.';
    if (isLearn) {
      return learnRunning
        ? 'Watch the fretboard as each note flashes in shuffled order.'
        : 'Click string numbers (1–6) to select multiple strings, or click any fret to hear its note.';
    }
    if (quizQuestion && quizQuestion.direction === 'note-to-fret' && !quizQuestion.answered) {
      return `Click the matching fret on the ${quizQuestion.note.stringLabel} string (or choose a fret below).`;
    }
    return 'Identify the prompted note or fret to build instant fretboard recall.';
  }, [selectedStrings.length, isLearn, learnRunning, quizQuestion]);

  const renderCell = (stringNumber: number, fret: number, isOpen: boolean) => {
    const note = getNoteAt(stringNumber, fret);
    if (!note) return null;

    const canExplore = isLearn && !learnRunning;
    const canGuessFret =
      !isLearn &&
      Boolean(
        quizQuestion &&
        !quizQuestion.answered &&
        quizQuestion.direction === 'note-to-fret' &&
        quizQuestion.note.stringNumber === stringNumber &&
        fret >= minFret,
      );
    const clickable = canExplore || canGuessFret;
    const puck = puckMap.get(`${stringNumber}:${fret}`);

    return (
      <div
        key={`${stringNumber}-${fret}`}
        className={['fret-cell', isOpen && 'open-fret-target', clickable && 'clickable']
          .filter(Boolean)
          .join(' ')}
        role={clickable ? 'button' : undefined}
        tabIndex={clickable ? 0 : undefined}
        aria-label={`${ordinal(stringNumber)} string, ${fret === 0 ? 'open' : `fret ${fret}`}`}
        onClick={() => {
          if (clickable) onFretClick(note);
        }}
        onKeyDown={(e) => {
          if (clickable && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            onFretClick(note);
          }
        }}
      >
        <div className={['note-puck', puck && 'visible', puck?.variant].filter(Boolean).join(' ')}>
          {puck ? puck.label : ''}
        </div>
      </div>
    );
  };

  return (
    <section
      className="bg-surface dark:bg-surface flex flex-col gap-3.5 rounded-lg border border-white/8 px-5 pt-4.5 pb-5 shadow-[0_12px_36px_rgba(0,0,0,0.28)] dark:border-white/8"
      aria-label="6-String Guitar Fretboard"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="border-amber/36 bg-amber/14 text-amber-bright dark:border-amber/36 dark:bg-amber/14 dark:text-amber-bright inline-flex items-center gap-1.5 rounded-full border px-[11px] py-1 text-[0.78rem] font-semibold">
            {formatFocusBadge(selectedStrings)}
          </span>
          <span className="text-ink-secondary dark:text-ink-secondary text-[0.82rem]">
            {stageHint}
          </span>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <div className="flex min-w-[720px] flex-col gap-2 select-none">
          {/* Fret Numbers Header */}
          <div className="fret-grid-template text-ink-muted dark:text-ink-muted items-center font-mono text-[0.75rem]">
            <div className="flex items-center justify-between pr-4 pl-2.5">
              <button
                type="button"
                aria-pressed={allSelected}
                onClick={onSelectAllStrings}
                title="Select all 6 strings"
                className={`rounded-[6px] border px-[7px] py-0.5 font-sans text-[0.68rem] leading-[1.3] font-bold whitespace-nowrap transition-all ${
                  allSelected
                    ? 'border-amber-bright bg-amber text-canvas dark:border-amber-bright dark:bg-amber dark:text-canvas'
                    : 'bg-elevated text-ink-secondary hover:border-amber hover:text-ink-primary dark:bg-elevated dark:text-ink-secondary dark:hover:text-ink-primary border-white/16 dark:border-white/16'
                }`}
              >
                All 6
              </button>
              <span aria-hidden="true" className="text-[0.74rem]">
                0
              </span>
            </div>
            <div />
            {FRET_NUMBERS.map((fret) => (
              <div
                key={fret}
                className={`text-center ${
                  fret === 12
                    ? 'text-amber-bright dark:text-amber-bright font-bold'
                    : INLAY_SINGLE_FRETS.includes(fret)
                      ? 'text-ink-secondary dark:text-ink-secondary font-bold'
                      : 'font-medium'
                }`}
              >
                {fret}
              </div>
            ))}
          </div>

          {/* Rosewood Neck */}
          <div className="fretboard-wood">
            {/* Background Columns & Inlays */}
            <div
              className="fret-columns-layer fret-grid-template pointer-events-none absolute inset-0"
              aria-hidden="true"
            >
              <div className="open-zone-bg" />
              <div className="nut-bar" />
              {FRET_NUMBERS.map((fret) => (
                <div key={fret} className="fret-space-bg">
                  {INLAY_SINGLE_FRETS.includes(fret) && <span className="inlay-dot single" />}
                  {INLAY_DOUBLE_FRETS.includes(fret) && (
                    <>
                      <span className="inlay-dot double-top" />
                      <span className="inlay-dot double-bottom" />
                    </>
                  )}
                </div>
              ))}
            </div>

            {/* Strings & Interactive Fret Cells */}
            <div className="relative z-[2] flex flex-col">
              {STRINGS.map((str) => {
                const isFocused =
                  !isLearn && quizQuestion
                    ? quizQuestion.note.stringNumber === str.number
                    : selectedSet.has(str.number);
                const isBadgeActive = selectedSet.has(str.number);
                const isPlucked = pluckedStringNumber === str.number && pluckSeq > 0;

                return (
                  <div
                    key={isPlucked ? `${str.id}-${pluckSeq}` : str.id}
                    className={[
                      'string-row',
                      'fret-grid-template',
                      isFocused ? 'focused' : 'dimmed',
                      isPlucked && 'plucked',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    <div
                      className={['string-wire', str.wound && 'wound'].filter(Boolean).join(' ')}
                      style={{ '--string-thickness': `${str.thickness}px` } as React.CSSProperties}
                    />

                    <div className="relative z-[3] flex h-full items-center justify-between pr-1.5 pl-2.5">
                      <button
                        type="button"
                        aria-pressed={isBadgeActive}
                        title={`Toggle string ${str.number} (${str.label})`}
                        onClick={() => onToggleString(str.number)}
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-[6px] border font-mono text-[0.72rem] font-bold transition-all ${
                          isBadgeActive
                            ? 'border-amber-bright bg-amber text-canvas dark:border-amber-bright dark:bg-amber dark:text-canvas'
                            : 'bg-elevated text-ink-secondary hover:text-ink-primary dark:bg-elevated dark:text-ink-secondary dark:hover:text-ink-primary border-white/14 hover:border-white/28 dark:border-white/14'
                        }`}
                      >
                        {str.number}
                      </button>
                      {renderCell(str.number, 0, true)}
                    </div>

                    <div />

                    {FRET_NUMBERS.map((fret) => renderCell(str.number, fret, false))}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default FretboardStage;
