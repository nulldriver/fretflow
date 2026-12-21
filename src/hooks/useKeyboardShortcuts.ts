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
}: UseKeyboardShortcutsParams): void {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (dialogOpen) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'KeyM' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat) {
        e.preventDefault();
        onToggleMetronome();
        return;
      }

      if (e.code === 'KeyT' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat) {
        if (activeView === 'tuner') {
          e.preventDefault();
          onToggleTunerMic();
        }
        return;
      }

      const isButtonFocused = tag === 'BUTTON';

      if (activeView === 'learn') {
        if (e.code === 'Space' && !isButtonFocused) {
          e.preventDefault();
          onToggleLearn();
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
      } else if (activeView === 'metronome') {
        if (e.code === 'Space' && !isButtonFocused) {
          e.preventDefault();
          onToggleMetronome();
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
  ]);
}
