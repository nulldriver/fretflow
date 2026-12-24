import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FRETBOARD_WOOD_OPTIONS, QUICK_GUIDE_ITEMS } from '../data/presets';
import { SettingsModal, type SettingsModalProps } from './SettingsModal';

function renderModal(overrides: Partial<SettingsModalProps> = {}) {
  const props: SettingsModalProps = {
    open: true,
    fretboardWood: 'rosewood',
    onChangeFretboardWood: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };
  return { ...render(<SettingsModal {...props} />), props };
}

describe('SettingsModal', () => {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.open = false;
    };
  });

  it('renders Settings heading with About StringHabit above Fretboard', () => {
    renderModal();

    expect(screen.getByRole('dialog', { name: 'Settings' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeTruthy();

    const aboutBtn = screen.getByRole('button', { name: 'About StringHabit' });
    const fretboardBtn = screen.getByRole('button', { name: 'Fretboard' });

    const relation = aboutBtn.compareDocumentPosition(fretboardBtn);
    expect(relation & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('expands and collapses the About StringHabit section', () => {
    renderModal({ defaultAboutOpen: false, defaultFretboardOpen: true });

    const aboutBtn = screen.getByRole('button', { name: 'About StringHabit' });
    const panel = document.getElementById(aboutBtn.getAttribute('aria-controls')!);
    expect(panel).not.toBeNull();
    expect(aboutBtn.getAttribute('aria-expanded')).toBe('false');
    expect(panel!.hidden).toBe(true);

    fireEvent.click(aboutBtn);
    expect(aboutBtn.getAttribute('aria-expanded')).toBe('true');
    expect(panel!.hidden).toBe(false);
    expect(screen.getByText(/Master guitar fretboard note locations/)).toBeTruthy();
    for (const item of QUICK_GUIDE_ITEMS) {
      expect(screen.getByText(`${item.title}:`)).toBeTruthy();
    }

    fireEvent.click(aboutBtn);
    expect(aboutBtn.getAttribute('aria-expanded')).toBe('false');
    expect(panel!.hidden).toBe(true);
  });

  it('expands and collapses the Fretboard section', () => {
    renderModal({ defaultAboutOpen: false, defaultFretboardOpen: true });

    const fretboardBtn = screen.getByRole('button', { name: 'Fretboard' });
    expect(fretboardBtn.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('group', { name: 'Fretboard Wood' })).toBeTruthy();

    fireEvent.click(fretboardBtn);
    expect(fretboardBtn.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('group', { name: 'Fretboard Wood' })).toBeNull();

    fireEvent.click(fretboardBtn);
    expect(fretboardBtn.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('group', { name: 'Fretboard Wood' })).toBeTruthy();
  });

  it('renders all 5 wood options, marks the active one, and emits changes', () => {
    const onChangeFretboardWood = vi.fn();
    renderModal({ fretboardWood: 'roasted-maple', onChangeFretboardWood });

    const group = screen.getByRole('group', { name: 'Fretboard Wood' });
    const buttons = within(group).getAllByRole('button');
    expect(buttons).toHaveLength(FRETBOARD_WOOD_OPTIONS.length);
    expect(buttons).toHaveLength(5);

    for (const option of FRETBOARD_WOOD_OPTIONS) {
      const btn = within(group).getByRole('button', { name: option.label });
      expect(btn.getAttribute('aria-pressed')).toBe(
        option.id === 'roasted-maple' ? 'true' : 'false',
      );
    }

    fireEvent.click(within(group).getByRole('button', { name: 'Maple' }));
    expect(onChangeFretboardWood).toHaveBeenCalledWith('maple');

    fireEvent.click(within(group).getByRole('button', { name: 'Ebony' }));
    expect(onChangeFretboardWood).toHaveBeenCalledWith('ebony');
  });

  it('calls onClose when clicking Done', () => {
    const onClose = vi.fn();
    renderModal({ onClose });

    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
