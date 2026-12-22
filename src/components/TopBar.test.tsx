import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { APP_TABS } from '../data/presets';
import { TopBar, type TopBarProps } from './TopBar';

function renderTopBar(overrides: Partial<TopBarProps> = {}) {
  const props: TopBarProps = {
    activeView: 'learn',
    soundEnabled: true,
    metronomeRunning: false,
    tunerListening: false,
    onSelectView: vi.fn(),
    onToggleSound: vi.fn(),
    onOpenHelp: vi.fn(),
    ...overrides,
  };
  return render(<TopBar {...props} />);
}

describe('TopBar mode lights', () => {
  it('defines four mode tabs with unique dotClass values', () => {
    expect(APP_TABS.map((t) => t.id)).toEqual(['learn', 'test', 'tuner', 'metronome']);
    expect(new Set(APP_TABS.map((t) => t.dotClass)).size).toBe(APP_TABS.length);
  });

  it('renders distinct indicator light color classes for all four modes', () => {
    renderTopBar();

    const learnDot = screen.getByRole('tab', { name: 'Learn' }).querySelector('span');
    const testDot = screen.getByRole('tab', { name: 'Test' }).querySelector('span');
    const tunerDot = screen.getByRole('tab', { name: 'Tuner' }).querySelector('span');
    const metronomeDot = screen.getByRole('tab', { name: 'Metronome' }).querySelector('span');

    expect(learnDot?.classList.contains('bg-amber')).toBe(true);
    expect(testDot?.classList.contains('bg-cyan')).toBe(true);
    expect(tunerDot?.classList.contains('bg-violet')).toBe(true);
    expect(metronomeDot?.classList.contains('bg-emerald')).toBe(true);

    expect(tunerDot?.classList.contains('bg-cyan')).toBe(false);
    expect(testDot?.classList.contains('bg-violet')).toBe(false);

    const colorClasses = [learnDot, testDot, tunerDot, metronomeDot].map((dot) =>
      Array.from(dot?.classList ?? []).find((cls) => cls.startsWith('bg-')),
    );
    expect(new Set(colorClasses).size).toBe(4);
  });
});
