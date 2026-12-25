import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from './App';

describe('App Practice defaults', () => {
  beforeEach(() => {
    localStorage.clear();
    window.location.hash = '';
    localStorage.setItem(
      'stringhabit_prefs_v1',
      JSON.stringify({ hasSeenWelcome: true, metroAccentBeat1: true }),
    );
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.open = false;
    };
  });

  it('defaults Accent Beat 1 off and Guide Tone on for the Practice screen', () => {
    render(<App initialView="practice" />);

    const accentBtn = screen.getByRole('button', { name: 'Accent Beat 1' });
    const countInBtn = screen.getByRole('button', { name: 'Count-in (1 Bar)' });
    const guideToneBtn = screen.getByRole('button', { name: 'Guide Tone' });

    expect(accentBtn.getAttribute('aria-pressed')).toBe('false');
    expect(countInBtn.getAttribute('aria-pressed')).toBe('true');
    expect(guideToneBtn.getAttribute('aria-pressed')).toBe('true');
  });

  it('toggles Accent Beat 1 and Guide Tone independently from Metronome', () => {
    render(<App initialView="practice" />);

    const practiceAccentBtn = screen.getByRole('button', { name: 'Accent Beat 1' });
    const guideToneBtn = screen.getByRole('button', { name: 'Guide Tone' });

    fireEvent.click(practiceAccentBtn);
    fireEvent.click(guideToneBtn);

    expect(practiceAccentBtn.getAttribute('aria-pressed')).toBe('true');
    expect(guideToneBtn.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(screen.getByRole('tab', { name: 'Metronome' }));

    const metroAccentBtn = screen.getByRole('button', { name: 'Accent Beat 1' });
    expect(metroAccentBtn.getAttribute('aria-pressed')).toBe('true');
  });

  it('keeps Metronome Accent Beat 1 on by default independently of Practice', () => {
    render(<App initialView="practice" />);

    expect(screen.getByRole('button', { name: 'Accent Beat 1' }).getAttribute('aria-pressed')).toBe(
      'false',
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Metronome' }));

    expect(screen.getByRole('button', { name: 'Accent Beat 1' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
  });
});
