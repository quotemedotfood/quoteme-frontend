// QM admin Map (Moose 12-26, filters 12-29). Leaflet is mocked: jsdom draws nothing.
//   MP1 a pin only for a place with coordinates, in its stage's color; the rest are counted
//   MP2 a pin and a list row open the place's own admin page, by id and kind
//   MP3 Kind and Stage are multi-selects, together, on the pins and the list
//   MP4 a busier place has a bigger pin; the size stops at 20
//   MP5 scans that are not counted say so, and are never shown as 0
//   MP6 the list is the busiest 100, and says how many there are
//   MP7 a name is plain text on its pin, never HTML
//   MP8 the map is framed once; a filter never moves it
//   MP9 each filter's numbers follow the other filter
//   MP10 a refusal says so; the list still works when the map cannot start
//   MP11 the pins share one canvas
//
// @vitest-environment jsdom
import { it, expect, vi, afterEach, describe } from 'vitest';
import { render, screen, cleanup, fireEvent, within, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import type { AdminMapPlace } from '../../services/adminApi';

const m = vi.hoisted(() => ({ getAdminMap: vi.fn(), getAdminRetailMap: vi.fn() }));
vi.mock('../../services/adminApi', () => m);
type Pin = { tip: HTMLElement; at: [number, number]; radius: number; fillColor: string; click: () => void };
const L = vi.hoisted(() => {
  const state = { pins: [] as Pin[] };
  const group = { addTo: () => group, clearLayers: () => { state.pins = []; } };
  const fitBounds = vi.fn();
  return {
    state, fitBounds,
    map: vi.fn((_el: unknown, _o: { preferCanvas?: boolean }) => ({ remove: () => {}, fitBounds })),
    tileLayer: () => ({ addTo: () => {} }),
    layerGroup: () => group,
    circleMarker: (at: [number, number], o: { radius: number; fillColor: string }) => {
      const pin = { at, radius: o.radius, fillColor: o.fillColor } as Pin;
      const api: any = {
        bindTooltip: (t: HTMLElement) => { pin.tip = t; return api; },
        on: (_e: string, fn: () => void) => { pin.click = fn; return api; },
        addTo: () => { state.pins.push(pin); return api; },
      };
      return api;
    },
  };
});
vi.mock('leaflet', () => ({ default: L }));
vi.mock('leaflet/dist/leaflet.css', () => ({}));

import { QMAdminMap } from './QMAdminMap';
import { PLACE_STAGES } from './_placeMap';

afterEach(() => { cleanup(); vi.clearAllMocks(); L.state.pins = []; });

const place = (extra: Partial<AdminMapPlace>): AdminMapPlace => ({
  id: 'x', kind: 'store', name: 'X', city: 'Denver', latitude: 39.7, longitude: -105, stage: 'target', pairings_7d: 0, scans_7d: 0, ...extra,
});
const PLACES = [
  place({ id: 's1', name: 'Corner Wine', stage: 'active', pairings_7d: 40, scans_7d: 60 }),
  place({ id: 'r1', kind: 'restaurant', name: 'Bistro', stage: 'paired', pairings_7d: 9, scans_7d: null }),
  place({ id: 'r2', kind: 'restaurant', name: 'Taqueria', stage: 'target', scans_7d: null, latitude: null, longitude: null }),
  place({ id: 'h1', kind: 'hotel', name: 'Grand Hotel', stage: 'out_for_now' }),
];
const Where = () => <p data-testid="at">{useLocation().pathname}</p>;
async function show(places: AdminMapPlace[] = PLACES) {
  m.getAdminMap.mockResolvedValue({ data: { places } });
  render(<MemoryRouter initialEntries={['/qm-admin/map']}><QMAdminMap /><Where /></MemoryRouter>);
  await screen.findByTestId('map-counts');
}
const pinNames = () => L.state.pins.map((p) => p.tip.textContent!.split(' (')[0]).sort();
const listed = () => within(screen.getByTestId('map-list')).getAllByRole('link').map((a) => a.textContent);
const box = (name: string) => screen.getByRole('checkbox', { name });
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const color = (key: string) => PLACE_STAGES.find((s) => s.key === key)!.color;

describe('QMAdminMap', () => {
  it('MP1 pins only places with coordinates, colored by stage, and counts the rest', async () => {
    await show();
    await waitFor(() => expect(pinNames()).toEqual(['Bistro', 'Corner Wine', 'Grand Hotel']));
    const seen = Object.fromEntries(L.state.pins.map((p) => [p.tip.textContent!.split(' (')[0], p.fillColor]));
    expect(seen).toEqual({ Bistro: color('paired'), 'Corner Wine': color('active'), 'Grand Hotel': color('out_for_now') });
    expect(PLACE_STAGES.map((s) => s.label)).toEqual(['Target', 'Onboarding', 'Paired', 'Paying', 'Active', 'Out for now']);
    expect(new Set(PLACE_STAGES.map((s) => s.color)).size).toBe(6);
    expect(screen.getByTestId('map-counts').textContent).toBe('Showing 4 of 4 places: 3 on the map, 1 with no coordinates yet');
  });

  it.each([
    ['Corner Wine', '/qm-admin/retail-locations/s1'],
    ['Bistro', '/qm-admin/restaurants/r1'],
    ['Grand Hotel', '/qm-admin/hotels/h1'],
  ])('MP2 opens %s at its own page', async (name, path) => {
    await show();
    await waitFor(() => expect(L.state.pins.length).toBe(3));
    expect(screen.getByRole('link', { name }).getAttribute('href')).toBe(path);
    L.state.pins.find((p) => p.tip.textContent!.startsWith(name))!.click();
    await waitFor(() => expect(screen.getByTestId('at').textContent).toBe(path));
  });

  it('MP3 filters the pins and the list by kind and stage together', async () => {
    await show();
    fireEvent.click(box('Hotels'));
    await waitFor(() => expect(pinNames()).toEqual(['Bistro', 'Corner Wine']));
    expect(listed()).toEqual(['Corner Wine', 'Bistro', 'Taqueria']);
    press('Stage: clear');
    fireEvent.click(box('Target'));
    fireEvent.click(box('Active'));
    await waitFor(() => expect(pinNames()).toEqual(['Corner Wine']));
    expect(listed()).toEqual(['Corner Wine', 'Taqueria']);
    press('Kind: clear');
    expect(screen.queryByTestId('map-list')).toBeNull();
    expect(screen.getByText(/No places match/)).toBeTruthy();
    press('Kind: all');
    press('Stage: all');
    expect(listed()).toHaveLength(4);
  });

  it('MP4 sizes a pin by its pairings and scans, up to 20', async () => {
    await show([
      place({ id: 'a', name: 'Quiet' }), place({ id: 'b', name: 'Pairings', pairings_7d: 25 }),
      place({ id: 'c', name: 'Both', pairings_7d: 25, scans_7d: 24 }), place({ id: 'd', name: 'Huge', pairings_7d: 90000 }),
    ]);
    await waitFor(() => expect(L.state.pins.length).toBe(4));
    const size = Object.fromEntries(L.state.pins.map((p) => [p.tip.textContent!.split(' (')[0], p.radius]));
    expect(size).toEqual({ Quiet: 4, Pairings: 9, Both: 11, Huge: 20 });
  });

  it('MP5 says when scans are not counted, and shows a real 0 as 0', async () => {
    await show();
    const cells = (name: string) => [...screen.getByRole('link', { name }).closest('tr')!.querySelectorAll('td')].map((c) => c.textContent);
    expect(cells('Bistro').slice(4, 6)).toEqual(['9', 'Not counted']);
    expect(cells('Grand Hotel').slice(4, 6)).toEqual(['0', '0']);
    expect(screen.getByText(/Scans are not counted yet for: Restaurants\./)).toBeTruthy();
    await waitFor(() => expect(L.state.pins.map((p) => p.tip.textContent)).toContain('Bistro (Restaurant, Paired): 9 pairings in 7 days, scans not counted'));
    cleanup();
    await show([place({ id: 'r', kind: 'restaurant', scans_7d: 0 })]);
    expect(screen.queryByText(/not counted/i)).toBeNull();
  });

  it('MP6 lists the busiest 100 and says how many there are', async () => {
    await show(Array.from({ length: 130 }, (_, i) => place({ id: `p${i}`, name: `Place ${i}`, pairings_7d: i })));
    expect(listed()).toHaveLength(100);
    expect(listed()[0]).toBe('Place 129');
    expect(screen.getByText('Busiest first, the top 100 of 130')).toBeTruthy();
    await waitFor(() => expect(L.state.pins.length).toBe(130));
  });

  it('MP7 keeps a name as plain text on its pin', async () => {
    await show([place({ name: '<img src=x onerror=alert(1)>' })]);
    await waitFor(() => expect(L.state.pins.length).toBe(1));
    const tip = L.state.pins[0].tip;
    expect(tip).toBeInstanceOf(HTMLElement);
    expect(tip.children).toHaveLength(0);
    expect(tip.textContent).toContain('<img src=x');
  });

  it('MP8 frames every place once, and a filter leaves the map where it is', async () => {
    await show();
    await waitFor(() => expect(L.fitBounds).toHaveBeenCalledTimes(1));
    expect(L.fitBounds.mock.calls[0][0]).toHaveLength(3);
    fireEvent.click(box('Hotels'));
    await waitFor(() => expect(L.state.pins.length).toBe(2));
    expect(L.fitBounds).toHaveBeenCalledTimes(1);
  });

  it("MP9 counts each filter's options within the other filter", async () => {
    await show();
    const count = (name: string) => box(name).closest('label')!.textContent;
    expect([count('Retail'), count('Restaurants'), count('Hotels')]).toEqual(['Retail1', 'Restaurants2', 'Hotels1']);
    fireEvent.click(box('Target'));
    expect(count('Restaurants')).toBe('Restaurants1');
    expect(count('Target')).toBe('Target1');
    fireEvent.click(box('Restaurants'));
    expect([count('Target'), count('Active')]).toEqual(['Target0', 'Active1']);
  });

  it('MP10 shows a refusal, and keeps the list when the map cannot start', async () => {
    L.map.mockImplementationOnce(() => { throw new Error('no container size'); });
    await show();
    expect(screen.getByTestId('map-unavailable').textContent).toMatch(/still in the list below/);
    expect(listed()).toHaveLength(4);
    cleanup();
    m.getAdminMap.mockResolvedValue({ error: 'Forbidden' });
    render(<MemoryRouter><QMAdminMap /></MemoryRouter>);
    expect((await screen.findByRole('alert')).textContent).toBe('Forbidden');
    expect(screen.queryByText('Loading...')).toBeNull();
  });

  it('MP11 draws the pins on one canvas', async () => {
    await show();
    expect(L.map.mock.calls[0][1].preferCanvas).toBe(true);
  });
});
