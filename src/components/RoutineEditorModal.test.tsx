import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { RoutineEditorModal } from './RoutineEditorModal';

describe('RoutineEditorModal', () => {
  it('allows creating a routine with custom tempo rounds and exercises', () => {
    const onSave = vi.fn();
    const onClose = vi.fn();

    render(
      <RoutineEditorModal
        open={true}
        initialRoutine={null}
        accidentalStyle="sharp"
        subdivision={1}
        beatsPerBar={4}
        onSave={onSave}
        onClose={onClose}
      />,
    );

    const nameInput = screen.getByPlaceholderText('e.g. Morning Warmup');
    fireEvent.change(nameInput, { target: { value: 'Evening Shred' } });

    // Remove default 176 BPM level and add 150 BPM
    fireEvent.click(screen.getByRole('button', { name: 'Remove 176 BPM' }));
    const bpmInput = screen.getByLabelText('Custom BPM value');
    fireEvent.change(bpmInput, { target: { value: '150' } });
    fireEvent.click(screen.getByRole('button', { name: '+ Add BPM' }));

    // Add a 3NPS Scale exercise
    fireEvent.click(screen.getByRole('button', { name: '+ 3NPS Scale' }));

    // Save routine
    fireEvent.click(screen.getByRole('button', { name: 'Save Routine' }));

    expect(onSave).toHaveBeenCalledTimes(1);
    const saved = onSave.mock.calls[0][0];
    expect(saved.name).toBe('Evening Shred');
    expect(saved.tempoLevels).toEqual([110, 220, 150]);
    expect(saved.steps).toHaveLength(2);
    expect(saved.steps[0].category).toBe('spider');
    expect(saved.steps[0].direction).toBe('asc-desc');
    expect(saved.steps[1].category).toBe('major-3nps');
  });

  it('normalizes an out-of-range BPM input to the clamped value so Save Routine is not blocked', () => {
    const onSave = vi.fn();

    render(
      <RoutineEditorModal
        open={true}
        initialRoutine={null}
        accidentalStyle="sharp"
        subdivision={1}
        beatsPerBar={4}
        onSave={onSave}
        onClose={vi.fn()}
      />,
    );

    const nameInput = screen.getByPlaceholderText('e.g. Morning Warmup');
    fireEvent.change(nameInput, { target: { value: 'Max Tempo Test' } });

    const bpmInput = screen.getByLabelText('Custom BPM value') as HTMLInputElement;
    fireEvent.change(bpmInput, { target: { value: '300' } });
    fireEvent.click(screen.getByRole('button', { name: '+ Add BPM' }));

    expect(bpmInput.value).toBe('220');
    expect(bpmInput.checkValidity()).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Save Routine' }));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0].tempoLevels).toEqual([110, 176, 220, 220]);
  });

  it('includes count-in bars in the duration estimate when countInEnabled is true', () => {
    const withoutCountIn = render(
      <RoutineEditorModal
        open={true}
        initialRoutine={null}
        accidentalStyle="sharp"
        subdivision={1}
        beatsPerBar={4}
        countInEnabled={false}
        onSave={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    const baseSummary = withoutCountIn.container.textContent ?? '';
    withoutCountIn.unmount();

    const withCountIn = render(
      <RoutineEditorModal
        open={true}
        initialRoutine={null}
        accidentalStyle="sharp"
        subdivision={1}
        beatsPerBar={4}
        countInEnabled={true}
        onSave={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    const countInSummary = withCountIn.container.textContent ?? '';

    const extractSeconds = (text: string) => {
      const m = text.match(/~(?:(\d+)m(?:\s*(\d+)s)?|(\d+)s)/);
      expect(m).not.toBeNull();
      return Number(m![1] ?? 0) * 60 + Number(m![2] ?? m![3] ?? 0);
    };
    expect(extractSeconds(countInSummary)).toBeGreaterThan(extractSeconds(baseSummary));
  });

  it('defaults added Finger Warmup steps to Asc & Desc and preserves direction when converting to spider', () => {
    const onSave = vi.fn();

    render(
      <RoutineEditorModal
        open={true}
        initialRoutine={null}
        accidentalStyle="sharp"
        subdivision={1}
        beatsPerBar={4}
        onSave={onSave}
        onClose={vi.fn()}
      />,
    );

    const nameInput = screen.getByPlaceholderText('e.g. Morning Warmup');
    fireEvent.change(nameInput, { target: { value: 'Spider Default Test' } });

    fireEvent.click(screen.getByRole('button', { name: '+ Finger Warmup' }));
    fireEvent.click(screen.getByRole('button', { name: '+ 3NPS Scale' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Ascend' })[2]);
    fireEvent.change(screen.getByLabelText('Pattern type for exercise 3'), {
      target: { value: 'spider' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Save Routine' }));

    expect(onSave).toHaveBeenCalledTimes(1);
    const saved = onSave.mock.calls[0][0];
    expect(saved.steps).toHaveLength(3);
    expect(saved.steps[0].direction).toBe('asc-desc');
    expect(saved.steps[1].category).toBe('spider');
    expect(saved.steps[1].direction).toBe('asc-desc');
    expect(saved.steps[2].category).toBe('spider');
    expect(saved.steps[2].direction).toBe('asc');
  });

  it('toggles Linear and Sequenced playback order for scale steps only', () => {
    const onSave = vi.fn();

    render(
      <RoutineEditorModal
        open={true}
        initialRoutine={null}
        accidentalStyle="sharp"
        subdivision={1}
        beatsPerBar={4}
        onSave={onSave}
        onClose={vi.fn()}
      />,
    );

    const nameInput = screen.getByPlaceholderText('e.g. Morning Warmup');
    fireEvent.change(nameInput, { target: { value: 'Sequenced Scale Test' } });

    // Exercise 1 is a spider warmup -> no playback order toggle
    expect(screen.queryByRole('group', { name: 'Playback order for exercise 1' })).toBeNull();

    // Add a 3NPS scale step (Exercise 2)
    fireEvent.click(screen.getByRole('button', { name: '+ 3NPS Scale' }));
    const orderGroup = screen.getByRole('group', { name: 'Playback order for exercise 2' });
    expect(orderGroup).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Sequence pattern for exercise 2' })).toBeNull();

    const extractSeconds = (text: string) => {
      const m = text.match(/~(?:(\d+)m(?:\s*(\d+)s)?|(\d+)s)/);
      expect(m).not.toBeNull();
      return Number(m![1] ?? 0) * 60 + Number(m![2] ?? m![3] ?? 0);
    };
    const linearDuration = extractSeconds(document.body.textContent ?? '');

    // Switch to Sequenced -> sequence pattern selector appears and duration increases
    fireEvent.click(screen.getByRole('button', { name: 'Sequenced' }));
    const seqGroup = screen.getByRole('group', { name: 'Sequence pattern for exercise 2' });
    expect(seqGroup).toBeTruthy();
    expect(screen.getByRole('button', { name: '3s (1-2-3)' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(screen.getByRole('button', { name: '4s (1-2-3-4)' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Thirds (1-3)' }));
    expect(screen.getByRole('button', { name: 'Thirds (1-3)' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    const sequencedDuration = extractSeconds(document.body.textContent ?? '');
    expect(sequencedDuration).toBeGreaterThan(linearDuration);

    // Save sequenced step
    fireEvent.click(screen.getByRole('button', { name: 'Save Routine' }));
    expect(onSave).toHaveBeenCalledTimes(1);
    const savedSeq = onSave.mock.calls[0][0];
    expect(savedSeq.steps[0].playbackOrder).toBeUndefined();
    expect(savedSeq.steps[1].playbackOrder).toBe('sequenced');
    expect(savedSeq.steps[1].sequencePattern).toBe('thirds');

    // Toggle back to Linear -> sequence selector hides and sequencePattern is omitted on save
    fireEvent.click(screen.getByRole('button', { name: 'Linear' }));
    expect(screen.queryByRole('group', { name: 'Sequence pattern for exercise 2' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Save Routine' }));
    const savedLinear = onSave.mock.calls[1][0];
    expect(savedLinear.steps[1].playbackOrder).toBe('linear');
    expect(savedLinear.steps[1].sequencePattern).toBeUndefined();
  });
});
