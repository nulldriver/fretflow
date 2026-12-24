import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { APP_TABS } from '../data/presets';
import { TopBar, type TopBarProps } from './TopBar';

function renderTopBar(overrides: Partial<TopBarProps> = {}) {
  const props: TopBarProps = {
    activeView: 'learn',
    soundEnabled: true,
    practiceRunning: false,
    metronomeRunning: false,
    tunerListening: false,
    onSelectView: vi.fn(),
    onToggleSound: vi.fn(),
    onOpenSettings: vi.fn(),
    ...overrides,
  };
  return render(<TopBar {...props} />);
}

describe('TopBar mode lights', () => {
  it('defines five mode tabs with Practice before Learn and unique dotClass values', () => {
    expect(APP_TABS.map((t) => t.id)).toEqual(['practice', 'learn', 'test', 'tuner', 'metronome']);
    expect(new Set(APP_TABS.map((t) => t.dotClass)).size).toBe(APP_TABS.length);
  });

  it('renders distinct indicator light color classes for all five modes', () => {
    renderTopBar();

    const practiceDot = screen.getByRole('tab', { name: 'Practice' }).querySelector('span');
    const learnDot = screen.getByRole('tab', { name: 'Learn' }).querySelector('span');
    const testDot = screen.getByRole('tab', { name: 'Test' }).querySelector('span');
    const tunerDot = screen.getByRole('tab', { name: 'Tuner' }).querySelector('span');
    const metronomeDot = screen.getByRole('tab', { name: 'Metronome' }).querySelector('span');

    expect(practiceDot?.classList.contains('bg-coral')).toBe(true);
    expect(learnDot?.classList.contains('bg-amber')).toBe(true);
    expect(testDot?.classList.contains('bg-cyan')).toBe(true);
    expect(tunerDot?.classList.contains('bg-violet')).toBe(true);
    expect(metronomeDot?.classList.contains('bg-emerald')).toBe(true);

    expect(tunerDot?.classList.contains('bg-cyan')).toBe(false);
    expect(testDot?.classList.contains('bg-violet')).toBe(false);

    const colorClasses = [practiceDot, learnDot, testDot, tunerDot, metronomeDot].map((dot) =>
      Array.from(dot?.classList ?? []).find((cls) => cls.startsWith('bg-')),
    );
    expect(new Set(colorClasses).size).toBe(5);
  });

  it('renders a Settings gear icon button instead of "?" and calls onOpenSettings', () => {
    const onOpenSettings = vi.fn();
    renderTopBar({ onOpenSettings });

    const settingsBtn = screen.getByRole('button', { name: 'Open Settings' });
    expect(settingsBtn.querySelector('svg')).not.toBeNull();
    expect(settingsBtn.textContent).not.toContain('?');

    fireEvent.click(settingsBtn);
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });

  it('renders an icon-only speaker button that shows a slash when muted', () => {
    const onToggleSound = vi.fn();
    const { unmount } = renderTopBar({ soundEnabled: true, onToggleSound });

    const soundOnBtn = screen.getByRole('button', { name: 'Sound On' });
    expect(soundOnBtn.getAttribute('aria-pressed')).toBe('true');
    expect(soundOnBtn.querySelector('svg')).not.toBeNull();
    expect(soundOnBtn.textContent).toBe('');
    expect(soundOnBtn.querySelector('line')).toBeNull();

    fireEvent.click(soundOnBtn);
    expect(onToggleSound).toHaveBeenCalledTimes(1);

    unmount();

    renderTopBar({ soundEnabled: false, onToggleSound });
    const mutedBtn = screen.getByRole('button', { name: 'Muted' });
    expect(mutedBtn.getAttribute('aria-pressed')).toBe('false');
    expect(mutedBtn.querySelector('svg')).not.toBeNull();
    expect(mutedBtn.textContent).toBe('');
    expect(mutedBtn.querySelector('line')).not.toBeNull();
  });
});
