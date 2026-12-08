// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, act, cleanup } from '@testing-library/react';

const notifyMock = vi.fn();
vi.mock('../../services/api', async () => {
  const actual = await vi.importActual<typeof import('../../services/api')>('../../services/api');
  return { ...actual, notifyGuestQuoteByEmail: (...args: unknown[]) => notifyMock(...args) };
});

import { QuoteWaitDetails } from './QuoteWaitDetails';
import { estimateFromIngredientCount, DEFAULT_ESTIMATE } from '../../utils/quoteEstimate';
import { fireReadyNoticeIfRequested } from '../../utils/quoteReadyNotice';

function stubNotification(answer: NotificationPermission) {
  const state = { permission: 'default' as NotificationPermission };
  const Fake = function () { return { onclick: null, close: vi.fn() }; } as unknown as typeof Notification;
  Object.defineProperty(Fake, 'permission', { get: () => state.permission });
  Object.assign(Fake, { requestPermission: vi.fn(async () => { state.permission = answer; return answer; }) });
  vi.stubGlobal('Notification', Fake);
}

beforeEach(() => { notifyMock.mockReset(); sessionStorage.clear(); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('QuoteWaitDetails', () => {
  it('states how long this menu takes', () => {
    render(<QuoteWaitDetails quoteId="q" estimate={estimateFromIngredientCount(268)} />);
    expect(screen.getByText('This menu has about 268 ingredients, so the quote takes about 5 to 8 minutes.')).toBeTruthy();
  });

  it('falls back to about 2 minutes, never 30-60 seconds', () => {
    render(<QuoteWaitDetails quoteId="q" estimate={DEFAULT_ESTIMATE} />);
    expect(screen.getByText('This usually takes about 2 minutes.')).toBeTruthy();
    expect(screen.queryByText(/30-60 seconds/)).toBeNull();
  });

  it('shows the server step and elapsed time', () => {
    vi.useFakeTimers();
    render(<QuoteWaitDetails quoteId="q" estimate={DEFAULT_ESTIMATE} stage="aligning_products" />);
    act(() => { vi.advanceTimersByTime(65_000); });
    expect(screen.getByText(/Matching ingredients to products/)).toBeTruthy();
    expect(screen.getByText('1:05 so far')).toBeTruthy();
  });

  it('shows batch progress when the backend sends it, over the stage', () => {
    render(<QuoteWaitDetails quoteId="q" estimate={DEFAULT_ESTIMATE} stage="extracting_dishes" progress={{ done: 3, total: 11 }} />);
    expect(screen.getByText(/Sorting ingredients: batch 3 of 11/)).toBeTruthy();
    expect(screen.queryByText(/Reading the dishes and ingredients/)).toBeNull();
  });

  it('offers a browser notification up front and fires it on completion', async () => {
    stubNotification('granted');
    render(<QuoteWaitDetails quoteId="q9" estimate={DEFAULT_ESTIMATE} />);
    fireEvent.click(screen.getByText("Notify me in this browser when it's ready"));
    expect(await screen.findByText(/we'll send a notification/)).toBeTruthy();
    expect(fireReadyNoticeIfRequested('q9')).toBe(true);
  });

  it('offers the finished quote by email', async () => {
    notifyMock.mockResolvedValue({ data: { status: 'ok' } });
    render(<QuoteWaitDetails quoteId="q7" estimate={DEFAULT_ESTIMATE} />);
    fireEvent.click(screen.getByText('Just email me the finished quote'));
    fireEvent.change(screen.getByPlaceholderText('chef@yourrestaurant.com'), { target: { value: 'chef@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Email me the quote' }));
    await waitFor(() => expect(notifyMock).toHaveBeenCalledWith('q7', 'chef@example.com'));
    expect(await screen.findByText(/You can close this tab/)).toBeTruthy();
  });

  it('hides the email option where the endpoint does not apply (pull quotes)', () => {
    render(<QuoteWaitDetails quoteId="q" estimate={DEFAULT_ESTIMATE} allowEmail={false} />);
    expect(screen.queryByText('Just email me the finished quote')).toBeNull();
  });
});
