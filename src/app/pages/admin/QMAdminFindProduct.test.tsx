// Find a product (Moose 2026-12-21, admin cleanup E). Made-up names and prices.
//
// GUARDS
//   P1 asks the server for the words typed, and keeps them in the address
//   P2 a link with ?q= opens on its answer
//   P3 every price says bottle or glass, a sale shows both prices, and a
//      distributor shows none, even if one is sent
//   P4 says when a word was read as another spelling
//   P5 says how many more a place carries, and when some were not read
//   P6 a slow answer never shows under a newer search
//   P7 a failed search says so and can be run again
//   P8 says plainly when nobody carries it
//   P9 every place's name opens its own admin page, by id
//
// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, within, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';

const find = vi.hoisted(() => vi.fn());
vi.mock('../../services/adminApi', async (orig) => ({ ...(await orig<object>()), findProduct: find }));
import { QMAdminFindProduct } from './QMAdminFindProduct';

afterEach(() => { cleanup(); find.mockReset(); });

const EMPTY = { read_as: {}, stores: [], restaurants: [], distributors: [], capped: false };
const FULL = {
  ...EMPTY,
  stores: [{
    id: 'store-1', slug: 'oak-street', name: 'Oak Street Wine', city: 'Denver', state: 'CO', count: 12,
    items: [
      { id: 's1', name: 'Example Rum 80', size: '750 ml', shown_price_cents: 2999 },
      { id: 's2', name: 'Example Rum 160', size: '1 L', shown_price_cents: 4000, sale: { shown_price_cents: 3500, label: null } },
    ],
  }],
  restaurants: [{
    id: 'rest-1', slug: 'the-elm', name: 'The Elm', city: null, state: null, count: 1,
    items: [{ id: 'r1', name: 'Example Red', vintage: '2021', glass_cents: 1400, bottle_cents: 5600 }],
  }],
  distributors: [{ id: 'd1', name: 'Example Imports', count: 1, items: [{ id: 'p1', name: 'Example Rum 80', size: '750 ml', shown_price_cents: 1111 }] }],
};

const Where = () => <p data-testid="at">{useLocation().pathname + useLocation().search}</p>;
const open = (at = '/qm-admin/find-a-product') => render(<MemoryRouter initialEntries={[at]}><QMAdminFindProduct /><Where /></MemoryRouter>);
const ask = (words: string) => {
  fireEvent.change(screen.getByLabelText('Wine or liquor'), { target: { value: words } });
  fireEvent.click(screen.getByRole('button', { name: 'Search' }));
};
const region = (name: string) => within(screen.getByRole('region', { name }));

describe('Find a product', () => {
  it('P1 asks for the words typed, once, and keeps them in the address', async () => {
    find.mockResolvedValue({ data: FULL });
    open();
    expect(find).not.toHaveBeenCalled();
    ask('  example rum ');
    expect((await screen.findByRole('status')).textContent).toBe('“example rum” is at 1 store, 1 restaurant, and 1 distributor.');
    expect(find.mock.calls).toEqual([['example rum']]);
    expect(screen.getByTestId('at').textContent).toBe('/qm-admin/find-a-product?q=example+rum');
  });

  it('P2 opens a shared link on its answer', async () => {
    find.mockResolvedValue({ data: FULL });
    open('/qm-admin/find-a-product?q=stroh');
    await screen.findByRole('status');
    expect(find.mock.calls).toEqual([['stroh']]);
    expect((screen.getByLabelText('Wine or liquor') as HTMLInputElement).value).toBe('stroh');
  });

  it('P3 says what each price is for, and shows no distributor price', async () => {
    find.mockResolvedValue({ data: FULL });
    open('/qm-admin/find-a-product?q=example');
    await screen.findByRole('status');
    expect(region('Stores').getAllByRole('listitem').map((n) => n.textContent)).toEqual([
      'Example Rum 80 · 750 ml · bottle $29.99', 'Example Rum 160 · 1 L · bottle $35 on sale, was $40',
    ]);
    expect(region('Restaurants').getByRole('listitem').textContent).toBe('Example Red · 2021 · glass $14 · bottle $56');
    expect(region('Distributors').getByRole('listitem').textContent).toBe('Example Rum 80 · 750 ml');
    expect(region('Distributors').getByRole('link', { name: 'Example Imports' }).getAttribute('href')).toBe('/qm-admin/distributors/d1');
  });

  it('P4 says when a word was read as another spelling', async () => {
    find.mockResolvedValue({ data: { ...FULL, read_as: { exmaple: ['example'] } } });
    open('/qm-admin/find-a-product?q=exmaple');
    expect(await screen.findByText('Nothing is spelled “exmaple”. Showing results for “example”.')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('Found at 1 store, 1 restaurant, and 1 distributor.');
  });

  it('P5 says how many more a place carries, and when some were not read', async () => {
    find.mockResolvedValue({ data: { ...FULL, capped: true } });
    open('/qm-admin/find-a-product?q=example');
    expect(await screen.findByText('and 10 more')).toBeTruthy();
    expect(region('Restaurants').queryByText(/more/)).toBeNull();
    expect(screen.getByText(/Too many matches to read them all/)).toBeTruthy();
  });

  it('P6 never shows a slow answer under a newer search', async () => {
    let slow: (v: unknown) => void = () => {};
    find.mockImplementationOnce(() => new Promise((r) => { slow = r; })).mockResolvedValueOnce({ data: EMPTY });
    open('/qm-admin/find-a-product?q=first');
    ask('second');
    expect((await screen.findByRole('status')).textContent).toMatch(/^“second” is at 0 stores/);
    slow({ data: FULL });
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getByRole('status').textContent).toMatch(/^“second” is at 0 stores/);
    expect(screen.queryByText(/Oak Street Wine/)).toBeNull();
  });

  it('P7 says when a search failed, and runs the same words again', async () => {
    find.mockResolvedValueOnce({ error: 'Server is down' }).mockResolvedValueOnce({ data: FULL });
    open('/qm-admin/find-a-product?q=example');
    expect((await screen.findByRole('alert')).textContent).toBe('Server is down');
    ask('example');
    await screen.findByRole('status');
    expect(screen.queryByRole('alert')).toBeNull();
    await waitFor(() => expect(find).toHaveBeenCalledTimes(2));
  });

  it('P8 says plainly when nobody carries it', async () => {
    find.mockResolvedValue({ data: EMPTY });
    open('/qm-admin/find-a-product?q=nothing');
    await screen.findByRole('status');
    for (const line of ['No live store carries it.', 'No live restaurant lists it.', 'No distributor sells it.']) expect(screen.getByText(line)).toBeTruthy();
  });

  it('P9 links each place to its own admin page', async () => {
    find.mockResolvedValue({ data: FULL });
    open('/qm-admin/find-a-product?q=example');
    await screen.findByRole('status');
    expect(screen.getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['Oak Street Wine', '/qm-admin/retail-locations/store-1'],
      ['The Elm', '/qm-admin/restaurants/rest-1'],
      ['Example Imports', '/qm-admin/distributors/d1'],
    ]);
  });
});
