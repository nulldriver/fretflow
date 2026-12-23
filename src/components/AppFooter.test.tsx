import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AppFooter } from './AppFooter';

describe('AppFooter', () => {
  it('renders the release version link without a preview badge', () => {
    render(<AppFooter version="v2.1.0" branch="" commit="" />);

    const releaseLink = screen.getByRole('link', { name: 'StringHabit v2.1.0' });
    expect(releaseLink.getAttribute('href')).toBe(
      'https://github.com/nulldriver/stringhabit/releases/tag/v2.1.0',
    );
    expect(screen.queryByText('preview')).toBeNull();
  });

  it('normalizes versions without a leading v prefix', () => {
    render(<AppFooter version="2.0.0" branch="" commit="" />);

    expect(screen.getByRole('link', { name: 'StringHabit v2.0.0' })).toBeTruthy();
  });

  it('renders branch name and commit SHA link on preview builds', () => {
    render(<AppFooter version="v2.0.0" branch="feat/tuner-ui" commit="a31c6c7" />);

    expect(screen.getByRole('link', { name: 'StringHabit v2.0.0' })).toBeTruthy();
    expect(screen.getByText('preview')).toBeTruthy();
    expect(screen.getByText(/feat\/tuner-ui/)).toBeTruthy();

    const commitLink = screen.getByRole('link', { name: 'a31c6c7' });
    expect(commitLink.getAttribute('href')).toBe(
      'https://github.com/nulldriver/stringhabit/commit/a31c6c7',
    );
  });
});
