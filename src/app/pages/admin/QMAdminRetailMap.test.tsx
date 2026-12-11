// QM admin Retail stores map (S2): every row in the list, pins only for rows
// with coordinates, colored by stage; filters by stage, region, tier,
// delivery, and target list; Do not contact shown; the list still works when
// the map can't load.
//
// @vitest-environment jsdom
import { it, expect, vi, afterEach, describe } from 'vitest';
import { render, screen, cleanup, fireEvent, within, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

const m = vi.hoisted(() => ({ getAdminRetailMap: vi.fn() }));
vi.mock('../../services/adminApi', () => m);
const g = vi.hoisted(() => ({ loadGoogleMapsScript: vi.fn() }));
vi.mock('../../hooks/useGooglePlaces', () => g);

import { QMAdminRetailMap, STAGE_COLORS } from './QMAdminRetailMap';

afterEach(() => { cleanup(); vi.resetAllMocks(); delete (globalThis as any).google; });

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
    g.loadGoogleMapsScript.mockRejectedValue(new Error('Missing VITE_GOOGLE_MAPS_API_KEY'));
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
    g.loadGoogleMapsScript.mockRejectedValue(new Error('no key'));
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

  it('puts a pin only on rows with coordinates, colored by stage', async () => {
    const made: { title: string; fillColor: string; setMap: ReturnType<typeof vi.fn> }[] = [];
    (globalThis as any).google = { maps: {
      Map: vi.fn(),
      SymbolPath: { CIRCLE: 0 },
      Marker: vi.fn(function (this: unknown, o: any) {
        const pin = { title: o.title, fillColor: o.icon.fillColor, setMap: vi.fn(), addListener: vi.fn() };
        made.push(pin);
        return pin;
      }),
    } };
    g.loadGoogleMapsScript.mockResolvedValue(undefined);
    show();
    await waitFor(() => expect(made.length).toBe(2));
    expect(made.map((p) => [p.title, p.fillColor])).toEqual([
      ['Total Bev (Customer)', STAGE_COLORS.Customer],
      ['Argonaut (Talking)', STAGE_COLORS.Talking],
    ]);

    fireEvent.change(screen.getByLabelText('Stage'), { target: { value: 'Customer' } });
    await waitFor(() => expect(made.length).toBe(3));
    expect(made[0].setMap).toHaveBeenCalledWith(null);
    expect(made[2].title).toBe('Total Bev (Customer)');
  });

  it('shows a refusal', async () => {
    m.getAdminRetailMap.mockResolvedValue({ error: 'Forbidden' });
    render(<MemoryRouter><QMAdminRetailMap /></MemoryRouter>);
    expect((await screen.findByRole('alert')).textContent).toBe('Forbidden');
  });
});
