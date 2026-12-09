// A store's Funnel card: Moose's four rows (12-07) with the percent kept,
// Reached the wines marked as the full pairing, bottles picked, the 7 and 30
// day ranges asked from the store's today, the by-day table newest first,
// the app steps once sent, an older server with no events, an empty range,
// and a failed read. Read only.
//
// @vitest-environment jsdom
import { it, expect, vi, afterEach, describe } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';

const m = vi.hoisted(() => ({ getAdminRetailLocationFunnel: vi.fn() }));
vi.mock('../../services/adminApi', async (orig) => ({ ...(await orig<object>()), ...m }));

import { StoreFunnelCard, daysBefore, kept } from './_storeFunnelCard';

afterEach(() => { cleanup(); vi.resetAllMocks(); });

const STEPS = ['opened', 'started', 'understood', 'picks', 'presented'];
const EVENTS = ['scans', 'sessions', 'wines_shown', 'picks'];
const zeros = (keys: string[]) => Object.fromEntries(keys.map((k) => [k, 0]));
const sum = (days: Record<string, number | string>[], keys: string[]) =>
  Object.fromEntries(keys.map((k) => [k, days.reduce((n, d) => n + (d[k] as number), 0)]));
// The answer as Pairme::PairitSteps.funnel gives it (QuoteMe #1060, #1231):
// every day listed, zeros included, steps and events each with totals.
type Day = { date: string } & Record<string, number | string>;
const answer = (from: string, to: string, events: Day[], steps: Day[] = [], spots: unknown[] = []) => {
  const dates = [...new Set([...events, ...steps].map((d) => d.date))];
  const ev = dates.map((date) => ({ ...zeros(EVENTS), ...events.find((d) => d.date === date), date }));
  const st = dates.map((date) => ({ ...zeros(STEPS), ...steps.find((d) => d.date === date), date }));
  return { data: { from, to, time_zone: 'America/Denver', steps: STEPS, totals: sum(st, STEPS), by_day: st,
    opened_by_spot: spots, events: { totals: sum(ev, EVENTS), by_day: ev } } };
};
const text = (id: string) => screen.getByTestId(id).textContent;

describe('StoreFunnelCard', () => {
  it("opens on the store's today with the four rows, the full pairing, and the percent kept", async () => {
    m.getAdminRetailLocationFunnel.mockResolvedValueOnce(answer('2026-11-28', '2026-11-28',
      [{ date: '2026-11-28', scans: 40, sessions: 30, wines_shown: 24, picks: 9 }],
      [{ date: '2026-11-28', presented: 6 }]));
    render(<StoreFunnelCard storeId="s1" card="" heading="" />);

    await screen.findByTestId('funnel-rows');
    expect(m.getAdminRetailLocationFunnel).toHaveBeenCalledWith('s1');
    expect(text('funnel-row-scans')).toContain('40');
    expect(text('funnel-row-scans')).not.toContain('kept');
    expect(text('funnel-row-told')).toContain('Told the meal');
    expect(text('funnel-kept-told')).toBe('75% kept');
    expect(text('funnel-row-wines')).toContain('Reached the wines');
    expect(text('funnel-row-wines')).toContain('Full pairing');
    expect(text('funnel-kept-wines')).toBe('80% kept');
    expect(text('funnel-row-saved')).toContain('Saved the list');
    expect(text('funnel-kept-saved')).toBe('25% kept');
    expect(text('funnel-row-saved')).not.toContain('Full pairing');
    expect(text('funnel-picks')).toBe('Bottles picked: 9');
    expect(screen.getAllByTestId('funnel-day')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Today' }).getAttribute('aria-pressed')).toBe('true');
  });

  it("asks 7 and 30 days back from the store's today, sums them, and lists days newest first", async () => {
    m.getAdminRetailLocationFunnel.mockResolvedValueOnce(answer('2026-11-28', '2026-11-28', [{ date: '2026-11-28' }]));
    render(<StoreFunnelCard storeId="s1" card="" heading="" />);
    expect(await screen.findByText('No visits in this range.')).toBeTruthy();
    expect(screen.queryByTestId('funnel-spots')).toBeNull();

    m.getAdminRetailLocationFunnel.mockResolvedValueOnce(answer('2026-11-22', '2026-11-28', [
      { date: '2026-11-23', scans: 5, sessions: 4 },
      { date: '2026-11-25' },
      { date: '2026-11-27', scans: 10, sessions: 2, wines_shown: 2 },
    ], [{ date: '2026-11-27', presented: 1 }]));
    fireEvent.click(screen.getByRole('button', { name: '7 days' }));
    await waitFor(() => expect(m.getAdminRetailLocationFunnel).toHaveBeenLastCalledWith('s1', '2026-11-22', '2026-11-28'));
    await waitFor(() => expect(text('funnel-row-scans')).toContain('15'));
    expect(text('funnel-kept-told')).toBe('40% kept');
    const rows = screen.getAllByTestId('funnel-day');
    expect(rows).toHaveLength(2); // the day with no visits is left out
    expect(rows[0].textContent).toBe('Nov 2710221');
    expect(rows[1].textContent).toBe('Nov 235400');

    m.getAdminRetailLocationFunnel.mockResolvedValueOnce(answer('2026-10-30', '2026-11-28', []));
    fireEvent.click(screen.getByRole('button', { name: '30 days' }));
    await waitFor(() => expect(m.getAdminRetailLocationFunnel).toHaveBeenLastCalledWith('s1', '2026-10-30', '2026-11-28'));
  });

  it('says the app steps fill later until the app sends them, then lists them', async () => {
    m.getAdminRetailLocationFunnel.mockResolvedValueOnce(answer('2026-11-28', '2026-11-28',
      [{ date: '2026-11-28', scans: 3 }]));
    render(<StoreFunnelCard storeId="s1" card="" heading="" />);
    expect((await screen.findByTestId('funnel-steps')).textContent).toContain('none yet');
    expect(screen.queryByTestId('funnel-step-opened')).toBeNull();
    cleanup();

    m.getAdminRetailLocationFunnel.mockResolvedValueOnce(answer('2026-11-28', '2026-11-28',
      [{ date: '2026-11-28', scans: 3 }], [{ date: '2026-11-28', opened: 3, understood: 2 }]));
    render(<StoreFunnelCard storeId="s1" card="" heading="" />);
    expect((await screen.findByTestId('funnel-step-opened')).textContent).toBe('3 Opened');
    expect(text('funnel-step-understood')).toBe('2 Dishes read back');
  });

  it('shows zeros, not a crash, from a server older than the event counts', async () => {
    const old = answer('2026-11-28', '2026-11-28', [], [{ date: '2026-11-28', presented: 2 }]);
    delete (old.data as Record<string, unknown>).events;
    m.getAdminRetailLocationFunnel.mockResolvedValueOnce(old);
    render(<StoreFunnelCard storeId="s1" card="" heading="" />);
    await screen.findByTestId('funnel-rows');
    expect(text('funnel-row-scans')).toContain('0');
    expect(text('funnel-row-saved')).toContain('2');
    expect(text('funnel-kept-told')).toBe('none before');
  });

  it('lists the QR spots by name, the plain link last, not ranked', async () => {
    m.getAdminRetailLocationFunnel.mockResolvedValueOnce(answer('2026-11-28', '2026-11-28',
      [{ date: '2026-11-28', scans: 12 }], [{ date: '2026-11-28', opened: 12 }],
      [{ spot: 'Wine aisle', opened: 7 }, { spot: null, opened: 3 }, { spot: 'Checkout', opened: 2 }]));
    render(<StoreFunnelCard storeId="s1" card="" heading="" />);
    expect((await screen.findByTestId('funnel-spots')).textContent)
      .toBe('Opened from: Checkout 2, Wine aisle 7, the link, no QR spot 3');
  });

  it('says so when the read fails', async () => {
    m.getAdminRetailLocationFunnel.mockResolvedValueOnce({ error: 'Retail location not found' });
    render(<StoreFunnelCard storeId="s1" card="" heading="" />);
    expect((await screen.findByRole('alert')).textContent).toContain('Retail location not found');
  });
});

describe('funnel math', () => {
  it('counts days back across a month', () => {
    expect(daysBefore('2026-12-03', 6)).toBe('2026-11-27');
    expect(daysBefore('2026-11-28', 29)).toBe('2026-10-30');
  });
  it('keeps whole percents and none from zero', () => {
    expect(kept(3, 1)).toBe(33);
    expect(kept(0, 0)).toBeNull();
  });
});
