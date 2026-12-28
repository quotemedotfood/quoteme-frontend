// The red counts on the Review queue and its tabs (Moose 2026-12-28).
//   B1 the sidebar shows what needs a person; each tab shows its own
//   B2 exact to 999, then "1k+"
//   B3 one request serves them all, and a decision reads again
//   B4 nothing at zero, and nothing when the count cannot be read
//
// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, act, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

const m = vi.hoisted(() => ({ getReviewQueueCounts: vi.fn() }));
vi.mock('../../services/adminApi', async (orig) => ({ ...(await orig<object>()), ...m }));
import { AdminPageTabs, REVIEW_TABS } from './AdminPageTabs';
import { ADMIN_NAV } from './qmAdminNav';
import { announceReviewQueueChanged, flagText } from './ReviewQueueBadges';

afterEach(() => { cleanup(); vi.resetAllMocks(); });

const Sidebar = ADMIN_NAV.flatMap((s) => s.items).find((i) => i.label === 'Review queue')!.badge!;
const counts = (over = {}) => ({ data: { food: 437, wine_and_liquor: 314, bottle_photos: 2, asked_for: 1, needs_you: 753, ...over } });
const show = () => render(<MemoryRouter><Sidebar /><AdminPageTabs tabs={REVIEW_TABS} label="Review queue" /></MemoryRouter>);
const flags = () => screen.queryAllByTestId(/^review-queue-flag-/).map((f) => [f.closest('a')?.getAttribute('href') ?? 'sidebar', f.textContent]);

describe('Review queue counts', () => {
  it('B1 puts each count where it belongs', async () => {
    m.getReviewQueueCounts.mockResolvedValue(counts());
    show();
    await waitFor(() => expect(flags()).toEqual([
      ['sidebar', '753'],
      ['/qm-admin/review-queue', '437'],
      ['/qm-admin/review-queue/wine-and-liquor', '314'],
      ['/qm-admin/review-queue/bottle-photos', '2'],
      ['/qm-admin/review-queue/asked-for', '1'],
    ]));
  });

  it('B2 is exact to 999, then 1k+', () => {
    expect([1, 999, 1000, 28881].map(flagText)).toEqual(['1', '999', '1k+', '1k+']);
  });

  it('B3 asks once for all five, and again after a decision', async () => {
    m.getReviewQueueCounts.mockResolvedValue(counts());
    show();
    await waitFor(() => expect(flags()).toHaveLength(5));
    expect(m.getReviewQueueCounts).toHaveBeenCalledTimes(1);
    m.getReviewQueueCounts.mockResolvedValue(counts({ food: 436, needs_you: 752 }));
    act(() => announceReviewQueueChanged());
    await waitFor(() => expect(flags()[0]).toEqual(['sidebar', '752']));
    expect(m.getReviewQueueCounts).toHaveBeenCalledTimes(2);
  });

  it('B4 shows nothing at zero or on an error', async () => {
    m.getReviewQueueCounts.mockResolvedValue(counts({ food: 0, wine_and_liquor: 0, asked_for: 0, needs_you: 2 }));
    show();
    await waitFor(() => expect(flags()).toEqual([['sidebar', '2'], ['/qm-admin/review-queue/bottle-photos', '2']]));
    cleanup();
    m.getReviewQueueCounts.mockResolvedValue({ error: 'Forbidden' });
    show();
    await waitFor(() => expect(m.getReviewQueueCounts).toHaveBeenCalledTimes(2));
    expect(flags()).toEqual([]);
  });
});
