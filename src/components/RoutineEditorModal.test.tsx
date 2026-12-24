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
    expect(saved.steps[1].category).toBe('major-3nps');
  });
});
