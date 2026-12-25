import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_MORNING_ROUTINE, compileRoutineSegments } from '../engine/patterns';
import { RoutineFretboard, type RoutineFretboardProps } from './RoutineFretboard';

const segments = compileRoutineSegments(DEFAULT_MORNING_ROUTINE);
const cIonianSegment = segments[segments.length - 1]; // Frets 8-13

function renderBoard(overrides: Partial<RoutineFretboardProps> = {}) {
  const props: RoutineFretboardProps = {
    segment: cIonianSegment,
    phase: 'idle',
    activeNote: null,
    inspectedNote: null,
    accidentalStyle: 'sharp',
    peekNotes: false,
    pluckedStringNumber: null,
    pluckSeq: 0,
    onTogglePeek: vi.fn(),
    onFretClick: vi.fn(),
    ...overrides,
  };
  return render(<RoutineFretboard {...props} />);
}

describe('RoutineFretboard', () => {
  it('renders frets 0–15 by default and auto-expands to 17 when segment exceeds fret 15', () => {
    const view = renderBoard();
    expect(screen.getByText('15')).toBeTruthy();
    expect(screen.queryByText('17')).toBeNull();
    view.unmount();

    const highSegment = { ...cIonianSegment, maxFret: 17 };
    renderBoard({ segment: highSegment });
    expect(screen.getByText('17')).toBeTruthy();
  });

  it('shows guide dots when Peek Notes is off and reveals note names when Peek Notes is on', () => {
    const off = renderBoard({ peekNotes: false });
    expect(off.container.querySelectorAll('.routine-guide-dot').length).toBeGreaterThan(0);
    expect(off.container.querySelectorAll('.note-puck.peek')).toHaveLength(0);

    const peekBtn = screen.getByRole('button', { name: 'Peek Notes' });
    expect(peekBtn.getAttribute('aria-pressed')).toBe('false');
    off.unmount();

    const on = renderBoard({ peekNotes: true });
    const peekingBtn = screen.getByRole('button', { name: 'Peeking Notes' });
    expect(peekingBtn.getAttribute('aria-pressed')).toBe('true');
    const cRootPuck = on.getByLabelText('6th string, fret 8').querySelector('.note-puck');
    expect(cRootPuck?.textContent).toBe('C');
    expect(cRootPuck?.classList.contains('peek')).toBe(true);
    expect(cRootPuck?.classList.contains('routine-root')).toBe(true);
    expect(cRootPuck?.className).not.toContain('note-puckvisible');
  });

  it('highlights the active beat note with proper separate classes and triggers pluck animation', () => {
    const activeNote = cIonianSegment.sequence[0]; // C on 6th string, fret 8 (root)
    const { container } = renderBoard({
      phase: 'playing',
      activeNote,
      pluckedStringNumber: activeNote.stringNumber,
      pluckSeq: 2,
    });

    const puck = screen.getByLabelText('6th string, fret 8').querySelector('.note-puck');
    expect(puck?.classList.contains('note-puck')).toBe(true);
    expect(puck?.classList.contains('visible')).toBe(true);
    expect(puck?.classList.contains('routine-active')).toBe(true);
    expect(puck?.classList.contains('routine-root')).toBe(true);
    expect(puck?.textContent).toBe('C');

    const rows = container.querySelectorAll('.string-row');
    expect(rows[5].classList.contains('focused')).toBe(true);
    expect(rows[5].classList.contains('plucked')).toBe(true);
    expect(rows[5].className).not.toContain('string-rowfocused');

    const woundWires = container.querySelectorAll('.string-wire.wound');
    expect(woundWires).toHaveLength(3);
  });

  it('invokes onTogglePeek when clicking Peek Notes button', () => {
    const onTogglePeek = vi.fn();
    renderBoard({ onTogglePeek });
    fireEvent.click(screen.getByRole('button', { name: 'Peek Notes' }));
    expect(onTogglePeek).toHaveBeenCalledTimes(1);
  });

  it('applies the selected fretboard wood color via data-wood attribute', () => {
    const { container, unmount } = renderBoard();
    expect(container.querySelector('.fretboard-wood')?.getAttribute('data-wood')).toBe('rosewood');
    unmount();

    const maple = renderBoard({ fretboardWood: 'maple' });
    expect(maple.container.querySelector('.fretboard-wood')?.getAttribute('data-wood')).toBe(
      'maple',
    );
  });

  it('keeps the fret cell mounted and focused while re-keying only the string wire on pluck', () => {
    const { container, rerender, getByLabelText } = render(
      <RoutineFretboard
        segment={cIonianSegment}
        phase="idle"
        activeNote={null}
        inspectedNote={null}
        accidentalStyle="sharp"
        peekNotes={false}
        pluckedStringNumber={null}
        pluckSeq={0}
        onTogglePeek={vi.fn()}
        onFretClick={vi.fn()}
      />,
    );

    const cellBefore = getByLabelText('6th string, fret 8');
    cellBefore.focus();
    expect(document.activeElement).toBe(cellBefore);
    const wireBefore = container.querySelectorAll('.string-wire')[5];

    rerender(
      <RoutineFretboard
        segment={cIonianSegment}
        phase="idle"
        activeNote={null}
        inspectedNote={null}
        accidentalStyle="sharp"
        peekNotes={false}
        pluckedStringNumber={6}
        pluckSeq={1}
        onTogglePeek={vi.fn()}
        onFretClick={vi.fn()}
      />,
    );

    const cellAfter = getByLabelText('6th string, fret 8');
    const wireAfter = container.querySelectorAll('.string-wire')[5];
    expect(cellAfter).toBe(cellBefore);
    expect(document.activeElement).toBe(cellBefore);
    expect(wireAfter).not.toBe(wireBefore);
  });

  it('shows a Sequenced badge when playbackOrder is sequenced and hides it for linear', () => {
    const linearView = renderBoard({
      segment: { ...cIonianSegment, playbackOrder: 'linear' },
    });
    expect(screen.queryByText(/Sequenced ·/)).toBeNull();
    linearView.unmount();

    renderBoard({
      segment: {
        ...cIonianSegment,
        playbackOrder: 'sequenced',
        sequencePattern: 'thirds',
      },
    });
    expect(screen.getByText('Sequenced · Thirds')).toBeTruthy();
  });
});
