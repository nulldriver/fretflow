import React from 'react';
import { ALL_FRET_NUMBERS, QUIZ_TYPE_OPTIONS, type QuizType } from '../data/presets';
import {
  PITCH_CLASSES,
  formatNote,
  formatPitchClass,
  ordinal,
  type AccidentalStyle,
  type NoteFilter,
} from '../engine/theory';
import type { QuizQuestion, QuizStats } from '../hooks/useQuiz';

export interface TestDeckProps {
  readonly quizType: QuizType;
  readonly question: QuizQuestion | null;
  readonly stats: QuizStats;
  readonly noteFilter: NoteFilter;
  readonly accidentalStyle: AccidentalStyle;
  readonly includeOpen: boolean;
  readonly onChangeQuizType: (qtype: QuizType) => void;
  readonly onSubmitNote: (pc: number) => void;
  readonly onSubmitFret: (fret: number) => void;
  readonly onReplayTone: () => void;
  readonly onNextQuestion: () => void;
  readonly onResetStats: () => void;
}

export const TestDeck: React.FC<TestDeckProps> = ({
  quizType,
  question,
  stats,
  noteFilter,
  accidentalStyle,
  includeOpen,
  onChangeQuizType,
  onSubmitNote,
  onSubmitFret,
  onReplayTone,
  onNextQuestion,
  onResetStats,
}) => {
  const accuracyText =
    stats.total > 0 ? `${Math.round((stats.score / stats.total) * 100)}%` : '—';

  const naturals = PITCH_CLASSES.filter((p) => p.isNatural);
  const accidentals = PITCH_CLASSES.filter((p) => !p.isNatural);

  let badgeLabel = '?';
  let directionTag = 'Identify the Note';
  let heading = 'Select at least one string to begin.';
  let subHint = 'Click any string badge (1–6) on the fretboard above.';

  if (question) {
    const strDisplay = question.note.stringLabel.replace(/^\d+(st|nd|rd|th) · /, '');
    if (question.direction === 'fret-to-note') {
      badgeLabel = question.answered ? formatNote(question.note, accidentalStyle) : '?';
      directionTag = 'Identify the Note';
      heading = `What note is on the ${ordinal(question.note.stringNumber)} String (${strDisplay}) at ${
        question.note.fret === 0 ? 'Open' : `Fret ${question.note.fret}`
      }?`;
      subHint = 'Select the matching note below.';
    } else {
      const noteLabel = formatNote(question.note, accidentalStyle);
      badgeLabel = noteLabel;
      directionTag = 'Find the Fret';
      heading = `Where is ${noteLabel} on the ${ordinal(question.note.stringNumber)} String (${strDisplay})?`;
      subHint = 'Click the fret on the neck above or choose a fret number below.';
    }
  }

  return (
    <section
      className="rounded-lg border border-white/8 bg-surface p-5 dark:border-white/8 dark:bg-surface"
      aria-label="Test Mode"
    >
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3.5 border-b border-white/8 pb-3.5 dark:border-white/8">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-[0.73rem] font-semibold tracking-[0.02em] text-ink-muted dark:text-ink-muted">
            Prompt
          </span>
          <div
            className="inline-flex gap-0.5 rounded-sm border border-white/8 bg-recessed p-[3px] dark:border-white/8 dark:bg-recessed"
            role="group"
            aria-label="Quiz Prompt Type"
          >
            {QUIZ_TYPE_OPTIONS.map((opt) => {
              const active = quizType === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChangeQuizType(opt.value)}
                  className={`whitespace-nowrap rounded-[6px] px-2.5 py-1 text-[0.78rem] font-semibold transition-all ${
                    active
                      ? 'bg-elevated text-ink-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] dark:bg-elevated dark:text-ink-primary'
                      : 'bg-transparent text-ink-secondary hover:text-ink-primary dark:text-ink-secondary dark:hover:text-ink-primary'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-baseline gap-1.75 rounded-[9px] border border-white/8 bg-recessed px-3 py-1.5 dark:border-white/8 dark:bg-recessed">
            <span className="text-[0.7rem] font-semibold uppercase tracking-[0.05em] text-ink-muted dark:text-ink-muted">
              Score
            </span>
            <span className="font-mono text-[0.88rem] font-bold text-ink-primary dark:text-ink-primary">
              {stats.score} / {stats.total}
            </span>
          </div>
          <div className="flex items-baseline gap-1.75 rounded-[9px] border border-white/8 bg-recessed px-3 py-1.5 dark:border-white/8 dark:bg-recessed">
            <span className="text-[0.7rem] font-semibold uppercase tracking-[0.05em] text-ink-muted dark:text-ink-muted">
              Accuracy
            </span>
            <span className="font-mono text-[0.88rem] font-bold text-ink-primary dark:text-ink-primary">
              {accuracyText}
            </span>
          </div>
          <div className="flex items-baseline gap-1.75 rounded-[9px] border border-white/8 bg-recessed px-3 py-1.5 dark:border-white/8 dark:bg-recessed">
            <span className="text-[0.7rem] font-semibold uppercase tracking-[0.05em] text-ink-muted dark:text-ink-muted">
              Streak
            </span>
            <span className="font-mono text-[0.88rem] font-bold text-ink-primary dark:text-ink-primary">
              {stats.streak}
            </span>
          </div>
          <button
            type="button"
            onClick={onResetStats}
            className="rounded-sm bg-transparent px-3 py-1.75 text-[0.8rem] font-semibold text-ink-secondary transition-colors hover:bg-white/6 hover:text-ink-primary dark:text-ink-secondary dark:hover:text-ink-primary"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Quiz Arena */}
      <div className="mt-4 flex flex-col gap-3.5">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-white/8 bg-recessed px-4.5 py-4 dark:border-white/8 dark:bg-recessed">
          <div className="flex items-center gap-4">
            <div
              className={`grid h-[76px] w-[76px] shrink-0 place-items-center rounded-[16px] border-[1.5px] text-[1.8rem] font-extrabold tracking-[-0.03em] transition-all ${
                question?.answered
                  ? question.wasCorrect
                    ? 'border-emerald bg-emerald/20 text-emerald dark:border-emerald dark:text-emerald'
                    : 'border-coral bg-coral/20 text-coral dark:border-coral dark:text-coral'
                  : 'border-cyan bg-gradient-to-br from-cyan/20 to-cyan/6 text-ink-primary dark:border-cyan dark:text-ink-primary'
              }`}
            >
              {badgeLabel}
            </div>
            <div>
              <span className="text-[0.72rem] font-bold uppercase tracking-[0.08em] text-cyan dark:text-cyan">
                {directionTag}
              </span>
              <h2 className="my-1 text-[1.12rem] font-bold tracking-[-0.015em] text-ink-primary dark:text-ink-primary">
                {heading}
              </h2>
              <p className="m-0 text-[0.82rem] text-ink-secondary dark:text-ink-secondary">
                {subHint}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!question}
              onClick={onReplayTone}
              className="rounded-sm border border-white/16 bg-elevated px-3 py-1.75 text-[0.8rem] font-semibold text-ink-primary transition-all hover:border-white/28 hover:bg-hover dark:border-white/16 dark:bg-elevated dark:text-ink-primary dark:hover:bg-hover"
            >
              ♪ Hear Pitch
            </button>
            <button
              type="button"
              disabled={!question}
              onClick={onNextQuestion}
              className="rounded-sm bg-transparent px-3 py-1.75 text-[0.8rem] font-semibold text-ink-secondary transition-colors hover:bg-white/6 hover:text-ink-primary dark:text-ink-secondary dark:hover:text-ink-primary"
            >
              Skip →
            </button>
          </div>
        </div>

        {/* Feedback Banner */}
        {question?.answered && question.feedbackMessage && (
          <div
            role="status"
            className={`flex flex-wrap items-center justify-between gap-3 rounded-[10px] border px-4 py-2.5 text-[0.88rem] font-semibold ${
              question.wasCorrect
                ? 'border-emerald/42 bg-emerald/14 text-emerald dark:border-emerald/42 dark:bg-emerald/14 dark:text-emerald'
                : 'border-coral/42 bg-coral/14 text-coral dark:border-coral/42 dark:bg-coral/14 dark:text-coral'
            }`}
          >
            <span>{question.feedbackMessage}</span>
            <button
              type="button"
              onClick={onNextQuestion}
              className="rounded-sm border border-white/16 bg-elevated px-3 py-1.75 text-[0.8rem] font-semibold text-ink-primary transition-all hover:border-white/28 hover:bg-hover dark:border-white/16 dark:bg-elevated dark:text-ink-primary dark:hover:bg-hover"
            >
              Next →
            </button>
          </div>
        )}

        {/* Answer Pad: Notes */}
        {question?.direction === 'fret-to-note' && (
          <div className="flex flex-col gap-2">
            {[naturals, accidentals].map((row, rowIdx) => (
              <div key={rowIdx} className="flex flex-wrap gap-2">
                {row.map((pitch) => {
                  const disabledByFilter =
                    (noteFilter === 'naturals' && !pitch.isNatural) ||
                    (noteFilter === 'accidentals' && pitch.isNatural);
                  const isCorrectChoice = question.answered && pitch.pc === question.note.pc;
                  const isWrongChoice =
                    question.answered && !question.wasCorrect && pitch.pc === question.userGuess;

                  return (
                    <button
                      key={pitch.pc}
                      type="button"
                      disabled={disabledByFilter || question.answered}
                      onClick={() => onSubmitNote(pitch.pc)}
                      className={`min-w-[68px] rounded-[9px] border px-3.5 py-2.5 text-[0.92rem] font-bold transition-all ${
                        isCorrectChoice
                          ? 'border-emerald bg-emerald/22 text-ink-primary dark:border-emerald dark:bg-emerald/22'
                          : isWrongChoice
                            ? 'border-coral bg-coral/22 text-ink-primary dark:border-coral dark:bg-coral/22'
                            : pitch.isNatural
                              ? 'border-white/16 bg-elevated text-ink-primary hover:-translate-y-px hover:border-cyan hover:bg-hover dark:border-white/16 dark:bg-elevated dark:text-ink-primary'
                              : 'border-white/11 bg-surface text-ink-secondary hover:-translate-y-px hover:border-cyan hover:bg-hover hover:text-ink-primary dark:border-white/11 dark:bg-surface dark:text-ink-secondary'
                      }`}
                    >
                      {formatPitchClass(pitch.pc, accidentalStyle)}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        )}

        {/* Answer Pad: Frets */}
        {question?.direction === 'note-to-fret' && (
          <div className="flex flex-wrap gap-2">
            {ALL_FRET_NUMBERS.map((fret) => {
              const disabledByOpen = fret === 0 && !includeOpen;
              const isValidChoice = question.answered && question.validFrets.includes(fret);
              const isWrongChoice =
                question.answered && !question.wasCorrect && fret === question.userGuess;

              return (
                <button
                  key={fret}
                  type="button"
                  disabled={disabledByOpen || question.answered}
                  onClick={() => onSubmitFret(fret)}
                  className={`min-w-[68px] rounded-[9px] border px-3.5 py-2.5 text-[0.92rem] font-bold transition-all ${
                    isValidChoice
                      ? 'border-emerald bg-emerald/22 text-ink-primary dark:border-emerald dark:bg-emerald/22'
                      : isWrongChoice
                        ? 'border-coral bg-coral/22 text-ink-primary dark:border-coral dark:bg-coral/22'
                        : 'border-white/16 bg-elevated text-ink-primary hover:-translate-y-px hover:border-cyan hover:bg-hover dark:border-white/16 dark:bg-elevated dark:text-ink-primary'
                  }`}
                >
                  {fret === 0 ? 'Open (0)' : fret}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};

export default TestDeck;
