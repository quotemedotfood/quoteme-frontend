// Copy sign-in link: mints for this person, shows the link once with a Copy
// button and a countdown, drops it on Close and when it runs out, and keeps
// it out of storage. Says so when the mint is refused.
//
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act, cleanup } from '@testing-library/react';

const mint = vi.fn();
vi.mock('../../services/adminApi', () => ({
  mintAdminSignInLink: (...args: unknown[]) => mint(...args),
}));

import { SignInLinkButton, timeLeft } from './SignInLinkButton';

const URL_ = 'https://estate.pairme.wine/sign-in?token=abc123';
const link = (msFromNow: number, extra: Record<string, unknown> = {}) => ({
  data: { url: URL_, expires_at: new Date(Date.now() + msFromNow).toISOString(), kind: 'estate_admin', rotated: 2, ...extra },
});

describe('SignInLinkButton', () => {
  beforeEach(() => {
    mint.mockReset();
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
  });
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it('mints for this person, shows the link once with a countdown, and copies it', async () => {
    mint.mockResolvedValue(link(15 * 60 * 1000));
    render(<SignInLinkButton userId="u1" name="Steph Office" />);
    expect(screen.queryByTestId('sign-in-link')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Copy sign-in link for Steph Office' }));
    const box = await screen.findByTestId('sign-in-link');
    expect(mint).toHaveBeenCalledWith('u1');
    expect((screen.getByLabelText('Sign-in link') as HTMLInputElement).value).toBe(URL_);
    expect(box.textContent).toContain('signs in as Steph Office');
    expect(box.textContent).toContain('Opens the Estate console sign-in');
    expect(box.textContent).toContain('2 older unused links now expired');
    expect(screen.getByTestId('sign-in-link-left').textContent).toMatch(/^1[45]:\d\d$/);

    fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
    await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalledWith(URL_));
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeTruthy();
    expect(JSON.stringify({ ...localStorage })).not.toContain('abc123');
    expect(JSON.stringify({ ...sessionStorage })).not.toContain('abc123');
  });

  it('drops the link on Close', async () => {
    mint.mockResolvedValue(link(15 * 60 * 1000));
    render(<SignInLinkButton userId="u1" name="Rep One" />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy sign-in link for Rep One' }));
    await screen.findByTestId('sign-in-link');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByTestId('sign-in-link')).toBeNull();
    expect(document.body.innerHTML).not.toContain('abc123');
  });

  it('drops the link when it runs out', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    mint.mockResolvedValue(link(3000, { kind: 'rep_tablet', rotated: 0 }));
    render(<SignInLinkButton userId="u2" name="Rep Two" />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy sign-in link for Rep Two' }));
    const box = await screen.findByTestId('sign-in-link');
    expect(box.textContent).toContain('Opens the rep tablet');
    expect(box.textContent).not.toContain('older unused');
    await act(async () => { vi.advanceTimersByTime(4000); });
    expect(screen.queryByTestId('sign-in-link')).toBeNull();
  });

  it('says why when the mint is refused, and shows no link', async () => {
    mint.mockResolvedValue({ error: 'That rep is turned off.' });
    render(<SignInLinkButton userId="u3" name="Old Rep" />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy sign-in link for Old Rep' }));
    expect((await screen.findByRole('alert')).textContent).toBe('That rep is turned off.');
    expect(screen.queryByTestId('sign-in-link')).toBeNull();
  });
});

describe('timeLeft', () => {
  it('counts minutes and seconds, and nothing once run out', () => {
    expect(timeLeft('2026-12-09T12:15:00Z', Date.parse('2026-12-09T12:00:00Z'))).toBe('15:00');
    expect(timeLeft('2026-12-09T12:15:00Z', Date.parse('2026-12-09T12:14:58.500Z'))).toBe('0:02');
    expect(timeLeft('2026-12-09T12:15:00Z', Date.parse('2026-12-09T12:15:00Z'))).toBeNull();
  });
});
