import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { getNoteAt } from '../engine/theory';
import { FretboardStage, type FretboardStageProps } from './FretboardStage';

function renderStage(overrides: Partial<FretboardStageProps> = {}) {
  const props: FretboardStageProps = {
    mode: 'learn',
    selectedStrings: [6],
    noteFilter: 'all',
    accidentalStyle: 'sharp',
    fretboardWood: 'rosewood',
    peekNotes: false,
    learnRunning: false,
    learnPhase: 'idle',
    learnActiveNote: null,
    quizQuestion: null,
    pluckedStringNumber: null,
    pluckSeq: 0,
    onToggleString: vi.fn(),
    onSelectAllStrings: vi.fn(),
    onFretClick: vi.fn(),
    ...overrides,
  };
  return render(<FretboardStage {...props} />);
}

describe('FretboardStage CSS classes', () => {
  it('assigns separate string-wire and wound classes to strings 4–6', () => {
    const { container } = renderStage();
    const wires = container.querySelectorAll('.string-wire');
    expect(wires).toHaveLength(6);

    // STRINGS order is high e (1) through low E (6)
    for (const idx of [0, 1, 2]) {
      expect(wires[idx].classList.contains('string-wire')).toBe(true);
      expect(wires[idx].classList.contains('wound')).toBe(false);
    }

    for (const idx of [3, 4, 5]) {
      expect(wires[idx].classList.contains('string-wire')).toBe(true);
      expect(wires[idx].classList.contains('wound')).toBe(true);
      expect(wires[idx].className).not.toContain('string-wirewound');
    }
  });

  it('assigns separate fret-cell, open-fret-target, and clickable classes', () => {
    const idle = renderStage({ learnRunning: false });
    const openCell = idle.getByLabelText('6th string, open');
    const fret5Cell = idle.getByLabelText('6th string, fret 5');

    expect(openCell.classList.contains('fret-cell')).toBe(true);
    expect(openCell.classList.contains('open-fret-target')).toBe(true);
    expect(openCell.classList.contains('clickable')).toBe(true);

    expect(fret5Cell.classList.contains('fret-cell')).toBe(true);
    expect(fret5Cell.classList.contains('open-fret-target')).toBe(false);
    expect(fret5Cell.classList.contains('clickable')).toBe(true);

    idle.unmount();

    const running = renderStage({ learnRunning: true });
    const openRunning = running.getByLabelText('6th string, open');
    const fret5Running = running.getByLabelText('6th string, fret 5');

    expect(openRunning.classList.contains('fret-cell')).toBe(true);
    expect(openRunning.classList.contains('open-fret-target')).toBe(true);
    expect(openRunning.classList.contains('clickable')).toBe(false);

    expect(fret5Running.classList.contains('fret-cell')).toBe(true);
    expect(fret5Running.classList.contains('open-fret-target')).toBe(false);
    expect(fret5Running.classList.contains('clickable')).toBe(false);
  });

  it('assigns separate note-puck, visible, and variant classes on active pucks', () => {
    const activeNote = getNoteAt(6, 5);
    expect(activeNote).not.toBeNull();

    const revealed = renderStage({
      learnActiveNote: activeNote,
      learnPhase: 'revealed',
    });
    const activePuck = revealed.getByLabelText('6th string, fret 5').querySelector('.note-puck');
    const inactivePuck = revealed.getByLabelText('6th string, fret 1').querySelector('.note-puck');

    expect(activePuck).not.toBeNull();
    expect(activePuck!.classList.contains('note-puck')).toBe(true);
    expect(activePuck!.classList.contains('visible')).toBe(true);
    expect(activePuck!.classList.contains('flash')).toBe(true);
    expect(activePuck!.textContent).toBe('A');

    expect(inactivePuck).not.toBeNull();
    expect(inactivePuck!.classList.contains('note-puck')).toBe(true);
    expect(inactivePuck!.classList.contains('visible')).toBe(false);

    revealed.unmount();

    const mystery = renderStage({
      learnActiveNote: activeNote,
      learnPhase: 'mystery',
    });
    const mysteryPuck = mystery.getByLabelText('6th string, fret 5').querySelector('.note-puck');
    expect(mysteryPuck).not.toBeNull();
    expect(mysteryPuck!.classList.contains('note-puck')).toBe(true);
    expect(mysteryPuck!.classList.contains('visible')).toBe(true);
    expect(mysteryPuck!.classList.contains('mystery')).toBe(true);
    expect(mysteryPuck!.textContent).toBe('?');
  });

  it('assigns separate string-row, focused/dimmed, and plucked classes', () => {
    const focusedPlucked = renderStage({
      selectedStrings: [6],
      pluckedStringNumber: 6,
      pluckSeq: 1,
    });
    const rows = focusedPlucked.container.querySelectorAll('.string-row');
    expect(rows).toHaveLength(6);

    expect(rows[5].classList.contains('string-row')).toBe(true);
    expect(rows[5].classList.contains('fret-grid-template')).toBe(true);
    expect(rows[5].classList.contains('focused')).toBe(true);
    expect(rows[5].classList.contains('plucked')).toBe(true);

    expect(rows[0].classList.contains('string-row')).toBe(true);
    expect(rows[0].classList.contains('fret-grid-template')).toBe(true);
    expect(rows[0].classList.contains('dimmed')).toBe(true);
    expect(rows[0].classList.contains('plucked')).toBe(false);

    const dimmedPlucked = renderStage({
      selectedStrings: [6],
      pluckedStringNumber: 1,
      pluckSeq: 1,
    });
    const dimmedRows = dimmedPlucked.container.querySelectorAll('.string-row');
    expect(dimmedRows[0].classList.contains('string-row')).toBe(true);
    expect(dimmedRows[0].classList.contains('fret-grid-template')).toBe(true);
    expect(dimmedRows[0].classList.contains('dimmed')).toBe(true);
    expect(dimmedRows[0].classList.contains('plucked')).toBe(true);
  });
});

describe('FretboardStage wood styling', () => {
  it('applies data-wood matching fretboardWood and omits the inline wood selector', () => {
    for (const wood of ['rosewood', 'maple', 'ebony'] as const) {
      const { container, queryByRole, unmount } = renderStage({ fretboardWood: wood });
      expect(container.querySelector('.fretboard-wood')?.getAttribute('data-wood')).toBe(wood);
      expect(queryByRole('group', { name: 'Fretboard Wood' })).toBeNull();
      unmount();
    }
  });
});
