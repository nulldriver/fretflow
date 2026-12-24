import { useEffect } from 'react';
import type { AppView } from '../data/presets';

interface UseKeyboardShortcutsParams {
  readonly activeView: AppView;
  readonly dialogOpen: boolean;
  readonly testAnswered: boolean;
  readonly onToggleLearn: () => void;
  readonly onStepLearn: () => void;
  readonly onNextQuiz: () => void;
  readonly onToggleTunerMic: () => void;
  readonly onToggleMetronome: () => void;
  readonly onToggleRoutine?: () => void;
  readonly onNextRoutineStep?: () => void;
  readonly onPrevRoutineStep?: () => void;
}

export function useKeyboardShortcuts({
  activeView,
  dialogOpen,
  testAnswered,
  onToggleLearn,
  onStepLearn,
  onNextQuiz,
  onToggleTunerMic,
  onToggleMetronome,
  onToggleRoutine,
  onNextRoutineStep,
  onPrevRoutineStep,
}: UseKeyboardShortcutsParams): void {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (dialogOpen || e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'KeyM' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat) {
        e.preventDefault();
        if (activeView === 'practice' && onToggleRoutine) {
          onToggleRoutine();
        } else {
          onToggleMetronome();
        }
        return;
      }

      if (e.code === 'KeyT' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat) {
        if (activeView === 'tuner') {
          e.preventDefault();
          onToggleTunerMic();
        }
        return;
      }

      const isButtonFocused =
        tag === 'BUTTON' || (target instanceof Element && target.getAttribute('role') === 'button');

      if (activeView === 'learn') {
        if (e.code === 'Space' && !isButtonFocused) {
          e.preventDefault();
          if (!e.repeat) {
            onToggleLearn();
          }
        } else if (e.code === 'ArrowRight') {
          e.preventDefault();
          onStepLearn();
        }
      } else if (activeView === 'test' && testAnswered) {
        if (
          (e.code === 'Space' && !isButtonFocused) ||
          e.code === 'Enter' ||
          e.code === 'ArrowRight'
        ) {
          e.preventDefault();
          onNextQuiz();
        }
      } else if (activeView === 'practice') {
        if (e.code === 'Space' && !isButtonFocused && onToggleRoutine) {
          e.preventDefault();
          if (!e.repeat) {
            onToggleRoutine();
          }
        } else if (e.code === 'ArrowRight' && onNextRoutineStep) {
          e.preventDefault();
          onNextRoutineStep();
        } else if (e.code === 'ArrowLeft' && onPrevRoutineStep) {
          e.preventDefault();
          onPrevRoutineStep();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeView,
    dialogOpen,
    testAnswered,
    onToggleLearn,
    onStepLearn,
    onNextQuiz,
    onToggleTunerMic,
    onToggleMetronome,
    onToggleRoutine,
    onNextRoutineStep,
    onPrevRoutineStep,
  ]);
}
