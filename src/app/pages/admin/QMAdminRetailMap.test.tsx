// QM admin Retail stores map (S2): every row in the list, pins only for rows
// with coordinates, colored by stage; filters by stage, region, tier,
// delivery, and target list; Do not contact shown; the list still works when
// the map can't load. The map is Leaflet with OpenStreetMap tiles (Moose
// 12-15), mocked here: jsdom draws no tiles.
//
// @vitest-environment jsdom
import { it, expect, vi, afterEach, describe } from 'vitest';
import { render, screen, cleanup, fireEvent, within, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

const m = vi.hoisted(() => ({ getAdminRetailMap: vi.fn() }));
vi.mock('../../services/adminApi', () => m);
type Pin = { title: string; fillColor: string; latlng: [number, number]; group: unknown };
const L = vi.hoisted(() => {
  const state = { pins: [] as Pin[], cleared: 0, tiles: [] as { url: string; attribution: string }[] };
  const group = { addTo: vi.fn(() => group), clearLayers: vi.fn(() => { state.cleared += 1; }) };
  const map = vi.fn(() => ({ remove: vi.fn() }));
  return {
    state, group, map,
    tileLayer: vi.fn((url: string, o: { attribution: string }) => { state.tiles.push({ url, attribution: o.attribution }); return { addTo: vi.fn() }; }),
    layerGroup: vi.fn(() => group),
    circleMarker: vi.fn((latlng: [number, number], o: { fillColor: string }) => {
      const pin: any = { title: '', fillColor: o.fillColor, latlng, group: null };
      const api: any = {
        bindTooltip: (t: string) => { pin.title = t; return api; },
        on: () => api,
        addTo: (g: unknown) => { pin.group = g; state.pins.push(pin); return api; },
      };
      return api;
    }),
  };
});
vi.mock('leaflet', () => ({ default: L }));
vi.mock('leaflet/dist/leaflet.css', () => ({}));

import { QMAdminRetailMap, STAGE_COLORS, OSM_TILES } from './QMAdminRetailMap';

afterEach(() => { cleanup(); vi.clearAllMocks(); L.state.pins = []; L.state.cleared = 0; L.state.tiles = []; });
const mapFails = (message: string) => L.map.mockImplementationOnce(() => { throw new Error(message); });

const row = (extra: Record<string, unknown>) => ({
  id: 'x', name: 'X', city: 'Denver', latitude: null, longitude: null, status: 'target', stage: 'Target',
  do_not_contact: false, license_number: null, region: null, tier: null, delivery: null, target_list: null,
  license_expired: false, ...extra,
});
const stores = [
  row({ id: 'a', name: 'Total Bev', latitude: 39.86, longitude: -105.05, status: 'active', stage: 'Customer', region: 'Metro', tier: 'A' }),
  row({ id: 'b', name: 'Argonaut', latitude: 39.73, longitude: -104.98, status: 'prospect', stage: 'Talking', region: 'Metro', tier: 'B' }),
  row({ id: 'c', name: 'Mountain Liquor', region: 'Mountains', tier: 'A', do_not_contact: true }),
];

function show() {
  m.getAdminRetailMap.mockResolvedValue({ data: { counts: { stores: 3, placed: 2, not_placed: 1 }, stores } });
  render(<MemoryRouter><QMAdminRetailMap /></MemoryRouter>);
}

const names = () => within(screen.getByTestId('map-list')).getAllByRole('link').map((a) => a.textContent);

describe('QMAdminRetailMap', () => {
  it('lists every row, with no-coordinate rows in the list only, and Do not contact shown', async () => {
    mapFails('no container size');
    show();
    await screen.findByTestId('map-list');
    expect(names()).toEqual(['Total Bev', 'Argonaut', 'Mountain Liquor']);
    expect(screen.getByTestId('map-counts').textContent).toBe('3 shown: 2 on the map, 1 in the list only (no coordinates yet)');
    const mountain = screen.getByText('Mountain Liquor').closest('tr')!;
    expect(within(mountain).getByText('Do not contact')).toBeTruthy();
    expect(within(mountain).getByText('List only')).toBeTruthy();
    expect((await screen.findByTestId('map-unavailable')).textContent).toMatch(/still in the list/);
  });

  it('filters by stage, region, and tier together', async () => {
    mapFails('no container size');
    show();
    await screen.findByTestId('map-list');
    fireEvent.change(screen.getByLabelText('Region'), { target: { value: 'Metro' } });
    expect(names()).toEqual(['Total Bev', 'Argonaut']);
    fireEvent.change(screen.getByLabelText('Stage'), { target: { value: 'Talking' } });
    expect(names()).toEqual(['Argonaut']);
    fireEvent.change(screen.getByLabelText('Stage'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Tier'), { target: { value: 'A' } });
    expect(names()).toEqual(['Total Bev']);
  });

  // Spec change (Moose 12-15): the map is Leaflet, not Google. The same
  // property is checked: a pin only for rows with coordinates, colored by
  // stage, and a filter redraws the pins.
  it('puts a pin only on rows with coordinates, colored by stage, on OpenStreetMap tiles', async () => {
    show();
    await waitFor(() => expect(L.state.pins.length).toBe(2));
    expect(L.state.pins.map((p) => [p.title, p.fillColor, p.latlng])).toEqual([
      ['Total Bev (Customer)', STAGE_COLORS.Customer, [39.86, -105.05]],
      ['Argonaut (Talking)', STAGE_COLORS.Talking, [39.73, -104.98]],
    ]);
    expect(L.state.pins.every((p) => p.group === L.group)).toBe(true);
    expect(L.state.tiles).toEqual([{ url: OSM_TILES, attribution: expect.stringContaining('OpenStreetMap') }]);
    expect(screen.queryByTestId('map-unavailable')).toBeNull();

    const cleared = L.state.cleared;
    fireEvent.change(screen.getByLabelText('Stage'), { target: { value: 'Customer' } });
    await waitFor(() => expect(L.state.pins.length).toBe(3));
    expect(L.state.cleared).toBe(cleared + 1);
    expect(L.state.pins[2].title).toBe('Total Bev (Customer)');
  });

  it('shows a refusal', async () => {
    m.getAdminRetailMap.mockResolvedValue({ error: 'Forbidden' });
    render(<MemoryRouter><QMAdminRetailMap /></MemoryRouter>);
    expect((await screen.findByRole('alert')).textContent).toBe('Forbidden');
  });
});
