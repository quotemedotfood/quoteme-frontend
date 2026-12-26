// REVIEW QUEUE > ASKED FOR, NOT CARRIED (Moose 2026-12-18), and the wine or
// liquor filter on the matches tab (Moose 2026-12-22).
//   K1 a row says the wine, the store, the count, and what the store has
//   K2 every column sorts, and a second press turns it round
//   K3 the store and answer filters ask the server, from page 1
//   K4 a store that is gone still shows its row; an error says so
//   K5 a slow older answer never replaces a newer one
//   M1 matches: the kind filter asks the server for wine or liquor
//   M2 matches: ?beverage= opens on one drink, and Show all clears it
//   M3 matches: Submitted turns round
//
// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, waitFor, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

const ROW = {
  id: 'a1', asked: { producer: 'Opus One', cuvee: 'Overture', grape: null, place: 'Napa' }, outcome: 'not_carried', count: 7,
  first_seen: '2026-12-20T18:00:00Z', last_seen: '2026-12-22T18:00:00Z',
  store: { id: 's1', name: 'Total Beverage' }, beverage: { id: 'b1', name: 'Overture', kind: 'wine', brand: null },
};
const page = (over = {}) => ({ data: { rows: [ROW], stores: [{ id: 's1', name: 'Total Beverage' }], page: 1, per_page: 50, total_count: 120, total_pages: 3, ...over } });

const { getWineAsks, getWineMatchSubmissions } = vi.hoisted(() => ({ getWineAsks: vi.fn(), getWineMatchSubmissions: vi.fn() }));
vi.mock('../../services/adminApi', async (orig) => ({ ...(await orig<Record<string, unknown>>()), getWineAsks, getWineMatchSubmissions }));

import { QMAdminWineAsks } from './QMAdminWineAsks';
import { QMAdminWineMatches } from './QMAdminWineMatches';

afterEach(() => { cleanup(); vi.clearAllMocks(); });

async function asks(answer: unknown = page()) {
  getWineAsks.mockResolvedValue(answer);
  render(<MemoryRouter><QMAdminWineAsks /></MemoryRouter>);
  await waitFor(() => expect(screen.queryByText('Loading...')).toBeNull());
}
const last = () => getWineAsks.mock.calls.at(-1)![0];

describe('Asked for, not carried', () => {
  it('K1 says the wine, the store, the count, and what the store has', async () => {
    await asks();
    const row = within(screen.getByTestId('wine-ask-a1'));
    expect(row.getByRole('link', { name: 'Opus One Overture' }).getAttribute('href')).toBe('/qm-admin/beverages/wines/b1');
    expect(row.getByRole('link', { name: 'Total Beverage' }).getAttribute('href')).toBe('/qm-admin/retail-locations/s1');
    for (const words of ['Napa', '7', 'Dec 20, 2026', 'Dec 22, 2026', 'Not carried']) expect(row.getByText(words)).toBeTruthy();
    expect(last()).toMatchObject({ sort: 'count', dir: 'desc', page: 1 });
  });

  it.each([
    ['Asked for', 'wine', 'asc'], ['Store', 'store', 'asc'], ['First asked', 'first_seen', 'desc'], ['Last asked', 'last_seen', 'desc'],
  ])('K2 %s sorts, and turns round', async (label, sort, dir) => {
    await asks();
    fireEvent.click(screen.getByRole('button', { name: label }));
    await waitFor(() => expect(last()).toMatchObject({ sort, dir }));
    fireEvent.click(await screen.findByRole('button', { name: label }));
    await waitFor(() => expect(last()).toMatchObject({ sort, dir: dir === 'asc' ? 'desc' : 'asc' }));
  });

  it('K3 filters by store and by answer, from page 1', async () => {
    await asks();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(last().page).toBe(2));
    fireEvent.change(screen.getByLabelText('Store'), { target: { value: 's1' } });
    await waitFor(() => expect(last()).toMatchObject({ store_id: 's1', page: 1 }));
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
    await waitFor(() => expect(last().page).toBe(2));
    fireEvent.change(screen.getByLabelText('What the store has'), { target: { value: 'producer_only' } });
    await waitFor(() => expect(last()).toMatchObject({ outcome: 'producer_only', store_id: 's1', page: 1 }));
  });

  it('K4 keeps the row of a store that is gone, and shows an error', async () => {
    await asks(page({ rows: [{ ...ROW, store: null }] }));
    expect(within(screen.getByTestId('wine-ask-a1')).getByText('Store no longer listed')).toBeTruthy();
    cleanup();
    await asks({ error: 'Server is away' });
    expect(screen.getByText('Server is away')).toBeTruthy();
    expect(screen.queryByText('No asks found')).toBeNull();
  });

  it('K5 a slow older answer never replaces a newer one', async () => {
    await asks();
    let slow!: (v: unknown) => void;
    getWineAsks.mockReturnValueOnce(new Promise((r) => { slow = r; }));
    fireEvent.change(screen.getByLabelText('Store'), { target: { value: 's1' } });
    getWineAsks.mockResolvedValueOnce(page({ rows: [{ ...ROW, id: 'new' }] }));
    fireEvent.change(screen.getByLabelText('What the store has'), { target: { value: 'not_carried' } });
    await screen.findByTestId('wine-ask-new');
    slow(page({ rows: [{ ...ROW, id: 'old' }] }));
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getByTestId('wine-ask-new')).toBeTruthy();
    expect(screen.queryByTestId('wine-ask-old')).toBeNull();
  });
});

describe('Wine and liquor matches: filters', () => {
  const match = { id: 'm1', status: 'pending', submitted_at: '2026-12-22T18:00:00Z', source_data: {}, beverage: null };
  const lastMatch = () => getWineMatchSubmissions.mock.calls.at(-1)![0];
  async function matches(at = '/') {
    getWineMatchSubmissions.mockResolvedValue({ data: { rows: [match], page: 1, per_page: 50, total_count: 1, total_pages: 1 } });
    render(<MemoryRouter initialEntries={[at]}><QMAdminWineMatches /></MemoryRouter>);
    await screen.findByTestId('wine-match-row-m1');
  }

  it('M1 asks for wine or liquor', async () => {
    await matches();
    expect(lastMatch().kind).toBeUndefined();
    fireEvent.change(screen.getByLabelText('Kind of drink'), { target: { value: 'spirit' } });
    await waitFor(() => expect(lastMatch().kind).toBe('spirit'));
    expect(screen.getByRole('option', { name: 'Liquor' }).getAttribute('value')).toBe('spirit');
  });

  it('M2 opens on one drink, and Show all clears it', async () => {
    await matches('/?beverage=b1');
    expect(lastMatch().beverage_id).toBe('b1');
    fireEvent.click(screen.getByRole('button', { name: /Show all/ }));
    await waitFor(() => expect(lastMatch().beverage_id).toBeUndefined());
    expect(screen.queryByRole('button', { name: /Show all/ })).toBeNull();
  });

  it('M3 turns Submitted round', async () => {
    await matches();
    expect(lastMatch().dir).toBe('desc');
    fireEvent.click(screen.getByRole('button', { name: 'Submitted' }));
    await waitFor(() => expect(lastMatch().dir).toBe('asc'));
  });
});
