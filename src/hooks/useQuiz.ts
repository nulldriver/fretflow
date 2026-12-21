import { useCallback, useEffect, useRef, useState } from 'react';
import { guitarAudio } from '../engine/audio';
import {
  ShuffledDeck,
  buildNotePool,
  formatFretLabel,
  formatNote,
  formatPitchClass,
  getMatchingFretsOnString,
  getNoteAt,
  type AccidentalStyle,
  type FretNote,
  type NoteFilter,
} from '../engine/theory';
import type { QuizType } from '../data/presets';

export type QuizDirection = 'fret-to-note' | 'note-to-fret';

export interface QuizQuestion {
  readonly note: FretNote;
  readonly direction: QuizDirection;
  readonly validFrets: readonly number[];
  readonly answered: boolean;
  readonly wasCorrect: boolean;
  readonly userGuess: number | null;
  readonly feedbackMessage: string | null;
}

export interface QuizStats {
  readonly score: number;
  readonly total: number;
  readonly streak: number;
  readonly bestStreak: number;
}

interface UseQuizParams {
  readonly selectedStrings: readonly number[];
  readonly noteFilter: NoteFilter;
  readonly includeOpen: boolean;
  readonly accidentalStyle: AccidentalStyle;
  readonly quizType: QuizType;
  readonly active: boolean;
}

export function useQuiz({
  selectedStrings,
  noteFilter,
  includeOpen,
  accidentalStyle,
  quizType,
  active,
}: UseQuizParams) {
  const deckRef = useRef<ShuffledDeck<FretNote>>(new ShuffledDeck([]));
  const [question, setQuestion] = useState<QuizQuestion | null>(null);
  const [stats, setStats] = useState<QuizStats>({
    score: 0,
    total: 0,
    streak: 0,
    bestStreak: 0,
  });
  const [pluckedStringNumber, setPluckedStringNumber] = useState<number | null>(null);
  const [pluckSeq, setPluckSeq] = useState(0);

  const createQuestion = useCallback((): QuizQuestion | null => {
    const draw = deckRef.current.next();
    if (!draw) return null;
    const note = draw.item;
    const direction: QuizDirection =
      quizType === 'mixed'
        ? Math.random() < 0.5
          ? 'fret-to-note'
          : 'note-to-fret'
        : quizType;
    const validFrets = getMatchingFretsOnString(note.stringNumber, note.pc, includeOpen);
    return {
      note,
      direction,
      validFrets,
      answered: false,
      wasCorrect: false,
      userGuess: null,
      feedbackMessage: null,
    };
  }, [quizType, includeOpen]);

  // Rebuild deck whenever pool criteria change
  useEffect(() => {
    const pool = buildNotePool({ selectedStrings, noteFilter, includeOpen });
    deckRef.current.setItems(pool);
    if (active) {
      setQuestion(createQuestion());
    } else {
      setQuestion(null);
    }
  }, [selectedStrings, noteFilter, includeOpen, quizType, active, createQuestion]);

  const nextQuestion = useCallback(() => {
    setQuestion(createQuestion());
  }, [createQuestion]);

  const triggerPluck = useCallback((note: FretNote) => {
    guitarAudio.pluck(note.freq);
    setPluckedStringNumber(note.stringNumber);
    setPluckSeq((s) => s + 1);
  }, []);

  const replayTone = useCallback(() => {
    if (!question) return;
    triggerPluck(question.note);
  }, [question, triggerPluck]);

  const submitNoteAnswer = useCallback(
    (guessedPc: number) => {
      setQuestion((prev) => {
        if (!prev || prev.answered || prev.direction !== 'fret-to-note') return prev;
        const isCorrect = guessedPc === prev.note.pc;
        const trueLabel = formatNote(prev.note, accidentalStyle);
        const guessedLabel = formatPitchClass(guessedPc, accidentalStyle);

        if (isCorrect) {
          triggerPluck(prev.note);
        } else {
          guitarAudio.playWrongCue();
        }

        setStats((s) => {
          const streak = isCorrect ? s.streak + 1 : 0;
          return {
            score: isCorrect ? s.score + 1 : s.score,
            total: s.total + 1,
            streak,
            bestStreak: Math.max(s.bestStreak, streak),
          };
        });

        const msg = isCorrect
          ? `Correct! ${prev.note.stringLabel} · ${formatFretLabel(prev.note.fret)} is ${trueLabel}.`
          : `Not quite — you chose ${guessedLabel}, while ${prev.note.stringLabel} · ${formatFretLabel(prev.note.fret)} is ${trueLabel}.`;

        return {
          ...prev,
          answered: true,
          wasCorrect: isCorrect,
          userGuess: guessedPc,
          feedbackMessage: msg,
        };
      });
    },
    [accidentalStyle, triggerPluck]
  );

  const submitFretAnswer = useCallback(
    (guessedFret: number, clickedStringNumber?: number) => {
      setQuestion((prev) => {
        if (!prev || prev.answered || prev.direction !== 'note-to-fret') return prev;
        if (clickedStringNumber !== undefined && clickedStringNumber !== prev.note.stringNumber) {
          return prev;
        }
        const minFret = includeOpen ? 0 : 1;
        if (guessedFret < minFret || guessedFret > 12) return prev;

        const isCorrect = prev.validFrets.includes(guessedFret);
        const targetLabel = formatNote(prev.note, accidentalStyle);
        const pickedNote = getNoteAt(prev.note.stringNumber, guessedFret);

        if (isCorrect) {
          triggerPluck(pickedNote ?? prev.note);
        } else {
          guitarAudio.playWrongCue();
        }

        setStats((s) => {
          const streak = isCorrect ? s.streak + 1 : 0;
          return {
            score: isCorrect ? s.score + 1 : s.score,
            total: s.total + 1,
            streak,
            bestStreak: Math.max(s.bestStreak, streak),
          };
        });

        let msg: string;
        if (isCorrect) {
          const otherFret = prev.validFrets.find((f) => f !== guessedFret);
          const octaveNote =
            otherFret !== undefined ? ` (also at ${formatFretLabel(otherFret)})` : '';
          msg = `Correct! ${targetLabel} is at ${formatFretLabel(guessedFret)} on the ${prev.note.stringLabel} string${octaveNote}.`;
        } else {
          const actualAtGuess = pickedNote ? formatNote(pickedNote, accidentalStyle) : '?';
          const validDesc = prev.validFrets.map(formatFretLabel).join(' & ');
          msg = `Not quite — ${formatFretLabel(guessedFret)} is ${actualAtGuess}. ${targetLabel} is at ${validDesc}.`;
        }

        return {
          ...prev,
          answered: true,
          wasCorrect: isCorrect,
          userGuess: guessedFret,
          feedbackMessage: msg,
        };
      });
    },
    [accidentalStyle, includeOpen, triggerPluck]
  );

  const resetStats = useCallback(() => {
    setStats({ score: 0, total: 0, streak: 0, bestStreak: 0 });
  }, []);

  return {
    question,
    stats,
    pluckedStringNumber,
    pluckSeq,
    nextQuestion,
    replayTone,
    submitNoteAnswer,
    submitFretAnswer,
    resetStats,
  };
}
