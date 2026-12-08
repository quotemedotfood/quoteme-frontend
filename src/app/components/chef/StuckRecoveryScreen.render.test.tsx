// @vitest-environment jsdom
// StuckRecoveryScreen — Moose 2026-12-08: the first option used to be
// "Send <rep> the menu directly", a mailto to the quote's rep. On demo that
// rep is the seeded persona Marcus Rivera. The chef wants the quote sent to
// them, so the options are now:
//   (a) Just email me the finished quote (email capture, read-only quote link)
//   (b) Go back and try again
//   (c) Let me know when it's ready to adjust (browser notification, this tab)
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

const notifyMock = vi.fn();
vi.mock('../../services/api', async () => {
  const actual = await vi.importActual<typeof import('../../services/api')>('../../services/api');
  return { ...actual, notifyGuestQuoteByEmail: (...args: unknown[]) => notifyMock(...args) };
});

import { StuckRecoveryScreen } from './StuckRecoveryScreen';
import { fireReadyNoticeIfRequested } from '../../utils/quoteReadyNotice';

function renderScreen() {
  return render(
    <MemoryRouter>
      <StuckRecoveryScreen quoteId="q-1" />
    </MemoryRouter>,
  );
}

let notificationCtor: (title: string, opts?: NotificationOptions) => void;

function stubNotification(permission: NotificationPermission, answer: NotificationPermission = permission) {
  notificationCtor = vi.fn() as unknown as typeof notificationCtor;
  const Fake = function (this: unknown, title: string, opts?: NotificationOptions) {
    notificationCtor(title, opts);
    return { onclick: null, close: vi.fn() };
  } as unknown as typeof Notification;
  // Like a real browser, answering the prompt updates Notification.permission.
  const state = { permission };
  Object.defineProperty(Fake, 'permission', { get: () => state.permission });
  Object.assign(Fake, {
    requestPermission: vi.fn(async () => { state.permission = answer; return answer; }),
  });
  vi.stubGlobal('Notification', Fake);
}

beforeEach(() => {
  notifyMock.mockReset();
  sessionStorage.clear();
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('StuckRecoveryScreen options', () => {
  it('never names a rep or offers to send the menu to someone else', () => {
    renderScreen();
    expect(screen.queryByText(/the menu directly/i)).toBeNull();
    expect(screen.queryByText(/Marcus/)).toBeNull();
  });

  it('shows the three options in order', () => {
    renderScreen();
    const titles = screen.getAllByText(
      /^(Just email me the finished quote|Go back and try again|Let me know when it's ready to adjust)$/,
    ).map((el) => el.textContent);
    expect(titles).toEqual([
      'Just email me the finished quote',
      'Go back and try again',
      "Let me know when it's ready to adjust",
    ]);
  });

  it('path (a) saves the email for the finished quote', async () => {
    notifyMock.mockResolvedValue({ data: { status: 'ok' } });
    renderScreen();
    fireEvent.click(screen.getByText('Just email me the finished quote'));
    fireEvent.change(screen.getByPlaceholderText('chef@yourrestaurant.com'), {
      target: { value: 'chef@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Email me the quote' }));
    await waitFor(() => expect(notifyMock).toHaveBeenCalledWith('q-1', 'chef@example.com'));
    expect(await screen.findByText(/We'll email the finished quote to/)).toBeTruthy();
  });

  it('path (c) asks for notification permission and pings when the quote finishes', async () => {
    stubNotification('default', 'granted');
    renderScreen();
    fireEvent.click(screen.getByText("Let me know when it's ready to adjust"));
    expect(await screen.findByText(/send a browser notification/)).toBeTruthy();

    expect(fireReadyNoticeIfRequested('q-1')).toBe(true);
    expect(notificationCtor).toHaveBeenCalledWith('Your quote is ready', expect.any(Object));
    // Once only.
    expect(fireReadyNoticeIfRequested('q-1')).toBe(false);
  });

  it('path (c) tells the chef to keep the tab open when notifications are blocked', async () => {
    stubNotification('denied');
    renderScreen();
    fireEvent.click(screen.getByText("Let me know when it's ready to adjust"));
    expect(await screen.findByText(/keep this tab open/i, { selector: 'p.text-sm' })).toBeTruthy();
    expect(fireReadyNoticeIfRequested('q-1')).toBe(false);
  });

  it('a finished quote nobody asked to be pinged about fires nothing', () => {
    stubNotification('granted');
    expect(fireReadyNoticeIfRequested('q-1')).toBe(false);
    expect(notificationCtor).not.toHaveBeenCalled();
  });
});
