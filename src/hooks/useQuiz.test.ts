import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { guitarAudio } from '../engine/audio';
import { useQuiz } from './useQuiz';

vi.mock('../engine/audio', () => ({
  guitarAudio: {
    pluck: vi.fn(),
    playWrongCue: vi.fn(),
  },
}));

const STRING_6 = [6];

describe('useQuiz', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('yields null question when inactive and creates a question when active', () => {
    const { result, rerender } = renderHook(
      ({ active }: { active: boolean }) =>
        useQuiz({
          selectedStrings: STRING_6,
          noteFilter: 'all',
          includeOpen: false,
          accidentalStyle: 'sharp',
          quizType: 'fret-to-note',
          active,
        }),
      { initialProps: { active: false } },
    );

    expect(result.current.question).toBeNull();

    rerender({ active: true });
    expect(result.current.question).not.toBeNull();
    expect(result.current.question?.direction).toBe('fret-to-note');
    expect(result.current.question?.answered).toBe(false);
  });

  it('scores fret-to-note answers, ignores duplicate submissions, and tracks streaks', () => {
    const { result } = renderHook(() =>
      useQuiz({
        selectedStrings: STRING_6,
        noteFilter: 'all',
        includeOpen: false,
        accidentalStyle: 'sharp',
        quizType: 'fret-to-note',
        active: true,
      }),
    );

    const firstTarget = result.current.question!.note.pc;
    act(() => {
      result.current.submitNoteAnswer(firstTarget);
    });

    expect(result.current.question?.answered).toBe(true);
    expect(result.current.question?.wasCorrect).toBe(true);
    expect(result.current.stats).toEqual({ score: 1, total: 1, streak: 1, bestStreak: 1 });
    expect(guitarAudio.pluck).toHaveBeenCalledTimes(1);

    // Duplicate submission should be ignored
    act(() => {
      result.current.submitNoteAnswer((firstTarget + 1) % 12);
    });
    expect(result.current.stats).toEqual({ score: 1, total: 1, streak: 1, bestStreak: 1 });
    expect(guitarAudio.playWrongCue).not.toHaveBeenCalled();

    // Advance and submit a wrong answer
    act(() => {
      result.current.nextQuestion();
    });
    expect(result.current.question?.answered).toBe(false);

    const secondTarget = result.current.question!.note.pc;
    act(() => {
      result.current.submitNoteAnswer((secondTarget + 1) % 12);
    });

    expect(result.current.question?.answered).toBe(true);
    expect(result.current.question?.wasCorrect).toBe(false);
    expect(result.current.stats).toEqual({ score: 1, total: 2, streak: 0, bestStreak: 1 });
    expect(guitarAudio.playWrongCue).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.resetStats();
    });
    expect(result.current.stats).toEqual({ score: 0, total: 0, streak: 0, bestStreak: 0 });
  });

  it('validates note-to-fret answers including octaves, wrong strings, and open-string filter', () => {
    const { result } = renderHook(() =>
      useQuiz({
        selectedStrings: STRING_6,
        noteFilter: 'all',
        includeOpen: true,
        accidentalStyle: 'sharp',
        quizType: 'note-to-fret',
        active: true,
      }),
    );

    const question = result.current.question!;
    // Clicking wrong string is ignored
    act(() => {
      result.current.submitFretAnswer(question.validFrets[0], 5);
    });
    expect(result.current.question?.answered).toBe(false);

    // Valid fret on matching string succeeds
    act(() => {
      result.current.submitFretAnswer(question.validFrets[question.validFrets.length - 1], 6);
    });
    expect(result.current.question?.answered).toBe(true);
    expect(result.current.question?.wasCorrect).toBe(true);
    expect(guitarAudio.pluck).toHaveBeenCalledTimes(1);

    // With includeOpen: false, fret 0 is ignored
    const closed = renderHook(() =>
      useQuiz({
        selectedStrings: STRING_6,
        noteFilter: 'all',
        includeOpen: false,
        accidentalStyle: 'sharp',
        quizType: 'note-to-fret',
        active: true,
      }),
    );
    act(() => {
      closed.result.current.submitFretAnswer(0, 6);
    });
    expect(closed.result.current.question?.answered).toBe(false);
  });
});
