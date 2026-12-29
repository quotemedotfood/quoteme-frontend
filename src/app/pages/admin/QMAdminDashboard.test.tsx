// The admin Dashboard (Moose 2026-12-21 and 12-22, the approved sheet).
//   D1 pairings, scans, and misses, today and the last 7 days, each under its own label
//   D2 a failed read says so, and is never shown as zero
//   D3 says the team is still counted only while no team account is left out
//   D4 the distributor cards are gone; new signups stays
//   D5 the small map: a pin per placed store, restaurant, and hotel, stage counts, and a link to the Map page
//   D6 places with no coordinates are counted, not dropped quietly
//   D8 scans at stores and at restaurants, each on its own, once the server sends them; until then the card says restaurants are not counted
//   D7 each card loads by itself: one failing never hides the others
//
// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, cleanup, within, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

const m = vi.hoisted(() => ({
  getAdminActiveUsers: vi.fn(), getAdminStats: vi.fn(), getAdminHealth: vi.fn(), getAdminHealthHistory: vi.fn(),
  getAdminTodayNumbers: vi.fn(), getAdminMap: vi.fn(),
}));
vi.mock('../../services/adminApi', () => m);
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ user: { first_name: 'Pat' } }) }));
const L = vi.hoisted(() => {
  const pins: [number, number][] = [];
  const group = { addTo: () => group, clearLayers: () => {} };
  return {
    pins,
    map: vi.fn((_el: unknown, _options: { scrollWheelZoom: boolean }) => ({ remove: () => {}, fitBounds: () => {} })),
    tileLayer: () => ({ addTo: () => {} }),
    layerGroup: () => group,
    circleMarker: (at: [number, number]) => {
      const pin: any = { bindTooltip: () => pin, on: () => pin, addTo: () => { pins.push(at); return pin; } };
      return pin;
    },
  };
});
vi.mock('leaflet', () => ({ default: L }));
vi.mock('leaflet/dist/leaflet.css', () => ({}));

import { QMAdminDashboard } from './QMAdminDashboard';

const place = (id: string, kind: string, stage: string, at: [number, number] | null) => ({
  id, kind, name: `Place ${id}`, city: null, stage, latitude: at && at[0], longitude: at && at[1], pairings_7d: 0, scans_7d: null,
});
const numbers = (n: number) => ({ pairings: n + 5, pairings_at_stores: n + 3, pairings_at_restaurants: 2, scans: n + 20, misses: n });

beforeEach(() => {
  m.getAdminTodayNumbers.mockResolvedValue({
    data: { today: '2026-12-22', week_from: '2026-12-16', time_zone: 'America/Denver', daily: numbers(1), weekly: numbers(40), team_ids_listed: 0 },
  });
  m.getAdminStats.mockResolvedValue({ data: { pending_quotes: 901, flagged_users: 902, new_signups_week: 7, unassociated_reps: 904 } });
  m.getAdminMap.mockResolvedValue({
    data: {
      places: [place('b', 'restaurant', 'target', [39.7, -104.9]), place('c', 'hotel', 'target', [38.8, -104.8]), place('a', 'store', 'paying', [39.8, -105]), place('d', 'store', 'onboarding', null)],
    },
  });
  m.getAdminActiveUsers.mockResolvedValue({ error: 'users off' });
  m.getAdminHealth.mockResolvedValue({ error: 'health off' });
  m.getAdminHealthHistory.mockResolvedValue({ error: 'x' });
});
afterEach(() => { cleanup(); vi.resetAllMocks(); L.pins.length = 0; });

const show = () => render(<MemoryRouter><QMAdminDashboard /></MemoryRouter>);

describe('QMAdminDashboard', () => {
  it('D1 shows pairings, scans, and misses for today and the last 7 days', async () => {
    show();
    await screen.findByLabelText('Pairings today: 6');
    const seen = [...screen.getByRole('region', { name: "Today's numbers" }).querySelectorAll('td')].map((c) => [c.getAttribute('aria-label'), c.textContent]);
    expect(seen).toEqual([
      ['Pairings today: 6', '6'], ['Pairings last 7 days: 45', '45'],
      ['Scans today: 21', '21'], ['Scans last 7 days: 60', '60'],
      ['Misses today: 1', '1'], ['Misses last 7 days: 40', '40'],
    ]);
    expect(screen.getByText(/43 at stores, 2 at restaurants/)).toBeTruthy();
  });

  it('D8 says how many scans were at stores and at restaurants, and says so when the server does not send them', async () => {
    show();
    expect(await screen.findByText(/Restaurant scans are not counted yet/)).toBeTruthy();
    cleanup();
    const { data } = await m.getAdminTodayNumbers();
    m.getAdminTodayNumbers.mockResolvedValue({ data: { ...data, weekly: { ...data.weekly, scans_at_stores: 60, scans_at_restaurants: 0 } } });
    show();
    expect(await screen.findByText(/60 at stores, 0 at restaurants/)).toBeTruthy();
    expect(screen.queryByText(/not counted yet/)).toBeNull();
  });

  it('D2 says when the numbers did not load, with no number', async () => {
    m.getAdminTodayNumbers.mockResolvedValue({ error: 'Numbers failed' });
    show();
    const card = screen.getByRole('region', { name: "Today's numbers" });
    expect(await within(card).findByText('Numbers failed')).toBeTruthy();
    expect(card.textContent).not.toMatch(/\d/);
  });

  it('D3 says the team is counted only while nobody is left out', async () => {
    show();
    expect(await screen.findByText(/The team is still counted\./)).toBeTruthy();
    cleanup();
    const { data } = await m.getAdminTodayNumbers();
    m.getAdminTodayNumbers.mockResolvedValue({ data: { ...data, team_ids_listed: 3 } });
    show();
    expect(await screen.findByText(/These count times, not people\./)).toBeTruthy();
    expect(screen.queryByText(/The team is still counted\./)).toBeNull();
  });

  it('D4 keeps new signups and drops the distributor cards', async () => {
    show();
    const signups = (await screen.findByText('7')).closest('a')!;
    expect(signups.getAttribute('href')).toBe('/qm-admin/users/new');
    expect(document.body.textContent).not.toMatch(/90[124]|Unassigned Quotes|Flagged Reps|Unassociated Reps/);
  });

  // CHANGED 2026-12-29: held stores only, with Target, Talking, and Customer, linking to Retail > Map
  // (Moose 12-26 and 12-29: every kind of place, his six stages, and the Map page).
  it('D5 shows a small map with a pin per placed store, restaurant, and hotel, and links to the full one', async () => {
    show();
    const card = screen.getByRole('region', { name: 'Map' });
    await waitFor(() => expect(L.pins).toEqual([[39.7, -104.9], [38.8, -104.8], [39.8, -105]]));
    expect(L.map.mock.calls[0][1].scrollWheelZoom).toBe(false);
    expect(within(card).getByRole('link', { name: 'Open the full map' }).getAttribute('href')).toBe('/qm-admin/map');
    ['Target: 2', 'Onboarding: 1', 'Paired: 0', 'Paying: 1', 'Active: 0', 'Out for now: 0'].forEach((line) => expect(within(card).getByText(line)).toBeTruthy());
  });

  it('D6 says how many places are not on the map, only when there are some', async () => {
    show();
    expect(await screen.findByText('Not on the map yet: 1')).toBeTruthy();
    cleanup();
    m.getAdminMap.mockResolvedValue({ data: { places: [place('a', 'store', 'paying', [39.8, -105])] } });
    show();
    await screen.findByText('Paying: 1');
    expect(screen.queryByText(/Not on the map yet/)).toBeNull();
  });

  it('D7 keeps every other card when one fails', async () => {
    m.getAdminMap.mockResolvedValue({ error: 'Map failed' });
    m.getAdminStats.mockResolvedValue({ error: 'Stats failed' });
    show();
    for (const line of ['Map failed', 'Stats failed', 'users off', 'health off']) expect(await screen.findByText(line)).toBeTruthy();
    expect(await screen.findByLabelText('Pairings today: 6')).toBeTruthy();
  });
});
