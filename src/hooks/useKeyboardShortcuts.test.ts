import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { AppView } from '../data/presets';
import { useKeyboardShortcuts } from './useKeyboardShortcuts';

function fireKey(code: string) {
  const event = new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true });
  window.dispatchEvent(event);
}

function setup(activeView: AppView, dialogOpen = false) {
  const handlers = {
    onToggleLearn: vi.fn(),
    onStepLearn: vi.fn(),
    onNextQuiz: vi.fn(),
    onToggleTunerMic: vi.fn(),
    onToggleMetronome: vi.fn(),
    onToggleRoutine: vi.fn(),
    onNextRoutineStep: vi.fn(),
    onPrevRoutineStep: vi.fn(),
  };

  renderHook(() =>
    useKeyboardShortcuts({
      activeView,
      dialogOpen,
      testAnswered: false,
      ...handlers,
    }),
  );

  return handlers;
}

describe('useKeyboardShortcuts', () => {
  it('uses only M (not Space) to toggle the metronome on the Metronome view', () => {
    const handlers = setup('metronome');

    fireKey('Space');
    expect(handlers.onToggleMetronome).not.toHaveBeenCalled();

    fireKey('KeyM');
    expect(handlers.onToggleMetronome).toHaveBeenCalledTimes(1);
  });

  it('keeps Space for Learn mode and M for the global metronome', () => {
    const handlers = setup('learn');

    fireKey('Space');
    expect(handlers.onToggleLearn).toHaveBeenCalledTimes(1);
    expect(handlers.onToggleMetronome).not.toHaveBeenCalled();

    fireKey('KeyM');
    expect(handlers.onToggleMetronome).toHaveBeenCalledTimes(1);
  });

  it('binds Space, M, ArrowRight, and ArrowLeft on the Practice view unless a dialog is open', () => {
    const activeHandlers = setup('practice', false);

    fireKey('Space');
    expect(activeHandlers.onToggleRoutine).toHaveBeenCalledTimes(1);

    fireKey('KeyM');
    expect(activeHandlers.onToggleRoutine).toHaveBeenCalledTimes(2);
    expect(activeHandlers.onToggleMetronome).not.toHaveBeenCalled();

    fireKey('ArrowRight');
    expect(activeHandlers.onNextRoutineStep).toHaveBeenCalledTimes(1);

    fireKey('ArrowLeft');
    expect(activeHandlers.onPrevRoutineStep).toHaveBeenCalledTimes(1);

    const dialogHandlers = setup('practice', true);
    fireKey('Space');
    fireKey('KeyM');
    fireKey('ArrowRight');
    expect(dialogHandlers.onToggleRoutine).not.toHaveBeenCalled();
    expect(dialogHandlers.onNextRoutineStep).not.toHaveBeenCalled();
  });

  it('ignores Space events on focused role="button" elements or already-handled events', () => {
    const handlers = setup('practice');

    const cell = document.createElement('div');
    cell.setAttribute('role', 'button');
    document.body.appendChild(cell);

    cell.dispatchEvent(
      new KeyboardEvent('keydown', { code: 'Space', bubbles: true, cancelable: true }),
    );
    expect(handlers.onToggleRoutine).not.toHaveBeenCalled();

    const prevented = new KeyboardEvent('keydown', {
      code: 'Space',
      bubbles: true,
      cancelable: true,
    });
    prevented.preventDefault();
    window.dispatchEvent(prevented);
    expect(handlers.onToggleRoutine).not.toHaveBeenCalled();

    cell.remove();
  });

  it('ignores repeated Space keydown events while still preventing default scroll', () => {
    const handlers = setup('practice');

    const repeatEvent = new KeyboardEvent('keydown', {
      code: 'Space',
      repeat: true,
      bubbles: true,
      cancelable: true,
    });
    window.dispatchEvent(repeatEvent);
    expect(repeatEvent.defaultPrevented).toBe(true);
    expect(handlers.onToggleRoutine).not.toHaveBeenCalled();

    const freshEvent = new KeyboardEvent('keydown', {
      code: 'Space',
      repeat: false,
      bubbles: true,
      cancelable: true,
    });
    window.dispatchEvent(freshEvent);
    expect(handlers.onToggleRoutine).toHaveBeenCalledTimes(1);
  });
});
