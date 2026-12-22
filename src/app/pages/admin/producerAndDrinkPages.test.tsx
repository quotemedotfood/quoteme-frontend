// The producer page and the drink page (Moose 2026-12-22, QuoteMe #1427).
//   P1 products are read by brand id, never by name, and each opens its page
//   P2 every store that carries them, linked, with prices, sales, and out of stock
//   P3 a login is made on this producer, the list reloads, and a failed email is told
//   P4 a merged producer says into which, and takes no new login
//   P5 a store's catalog filed as a brand links to the store
//   P6 a slow answer for the last producer never shows on this one
//   P7 before the server sends stores, the page says so and does not show none
//   P8 Drinks opens filtered to this producer
//   B1 the drink page: producer, stores with a count, and the review link to this drink
//   B2 last paired: when, with what, where, and never a claim about unsaved ones
//   R1 the Review queue asks for one drink, and never shows another's items
//
// @vitest-environment jsdom
import { it, expect, vi, afterEach, beforeEach, describe } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route, Link } from 'react-router';

const m = vi.hoisted(() => ({
  getAdminBrand: vi.fn(), getAdminBeverages: vi.fn(), inviteAdminUser: vi.fn(),
  getAdminBeverage: vi.fn(), getWineMatchSubmissions: vi.fn(),
}));
vi.mock('../../services/adminApi', async (orig) => ({ ...(await orig<Record<string, unknown>>()), ...m }));

import { QMAdminBrandDetail } from './QMAdminBrandDetail';
import { QMAdminBeverageDetail } from './QMAdminBeverageDetail';
import { QMAdminWineMatches } from './QMAdminWineMatches';

const store = {
  id: 'st1', slug: 'tb', name: 'Total Bev', city: 'Westminster', state: 'CO', status: 'active', drinks: 1,
  items: [
    { product_id: 'p1', beverage_id: 'b1', name: 'Bubbles', size: '750 ml', out: false, shown_price_cents: 1299, sale: { shown_price_cents: 999, label: null } },
    { product_id: 'p2', beverage_id: 'b1', name: 'Bubbles', size: '187 ml', out: true, shown_price_cents: 400 },
  ],
};
const brand = (over = {}) => ({ data: {
  id: 'h2', name: '14 Hands', status: 'active', website: null, logo_url: null, category: null, created_at: '2026-10-01T12:00:00Z',
  stats: { products: 0, packages: 0, distributors: 0 }, users: [], catalogs: [], packages: [], distributors: [],
  kind: 'producer', aliases: ['Fourteen Hands'], country: 'USA', region: 'Washington', everywhere: false, wines: 12,
  merged_into: null, store_pages: [], stores: [store], ...over,
} });
const drink = { id: 'b1', name: 'Bubbles', brand: { id: 'h2', name: '14 Hands' }, kind: 'wine', color: 'sparkling', style: null, grapes: [], country: null, region: null, appellation: null, needs_review: true, restaurant_count: 2, distributor_count: 1, store_count: 5, created_at: '', updated_at: '' };
const show = (over = {}) => ({ data: {
  beverage: { ...drink, aliases: [], identity_key: 'k', pronunciation: null, tasting_note: null, details: {}, source_refs: [], created_via: null, created_at: '2026-10-01T12:00:00Z', updated_at: '2026-10-01T12:00:00Z' },
  restaurants: [], diner_photo_row_count: 0, distributors: [], pending_wine_matches: [], stores: [store],
  last_paired: [{ at: '2026-12-20T18:00:00Z', by: 'staff', place: { id: 'st1', name: 'Total Bev', kind: 'store' }, dishes: ['Steak', 'Oysters'] }], ...over,
} });

beforeEach(() => {
  m.getAdminBrand.mockResolvedValue(brand());
  m.getAdminBeverages.mockResolvedValue({ data: { rows: [drink], page: 1, per_page: 50, total_count: 1, total_pages: 1 } });
  m.getAdminBeverage.mockResolvedValue(show());
});
afterEach(() => { cleanup(); vi.resetAllMocks(); });

const at = (path: string) => render(
  <MemoryRouter initialEntries={[path]}>
    <Link to="/qm-admin/brands/other">go other</Link>
    <Routes>
      <Route path="/qm-admin/brands/:id" element={<QMAdminBrandDetail />} />
      <Route path="/qm-admin/beverages/wines/:id" element={<QMAdminBeverageDetail />} />
      <Route path="/qm-admin/review-queue/wine-and-liquor" element={<QMAdminWineMatches />} />
    </Routes>
  </MemoryRouter>,
);
const href = (el: HTMLElement, name: string) => within(el).getAllByRole('link', { name })[0].getAttribute('href');

describe('the producer page', () => {
  it('P1 lists its drinks by brand id, each linked, and sorts on the server', async () => {
    at('/qm-admin/brands/h2');
    const row = await screen.findByTestId('producer-product');
    expect(m.getAdminBeverages).toHaveBeenLastCalledWith({ brand_id: 'h2', page: 1, per_page: 50, sort: 'name', dir: 'asc' });
    expect(href(row, 'Bubbles')).toBe('/qm-admin/beverages/wines/b1');
    expect([...row.children].map((c) => c.textContent)).toEqual(['Bubbles', 'Wine', 'Sparkling', '5', '1', '2', 'Needs review']);
    fireEvent.click(within(screen.getByTestId('producer-products')).getByRole('button', { name: 'Restaurants' }));
    await waitFor(() => expect(m.getAdminBeverages).toHaveBeenLastCalledWith(expect.objectContaining({ sort: 'restaurant_count' })));
  });

  it('P2 lists every store that carries them, with prices, a sale, and out of stock', async () => {
    at('/qm-admin/brands/h2');
    const row = await screen.findByTestId('carried-store');
    expect(href(row, 'Total Bev')).toBe('/qm-admin/retail-locations/st1');
    expect(row.textContent).toContain('Westminster, CO');
    expect(row.textContent).toContain('750 ml · $9.99 on sale, was $12.99');
    expect(row.textContent).toContain('187 ml · $4 · out of stock');
  });

  it('P3 adds a login to this producer, reloads the list, and says when the email failed', async () => {
    at('/qm-admin/brands/h2');
    fireEvent.click(await screen.findByRole('button', { name: 'Add a user' }));
    const form = screen.getByTestId('add-login');
    expect(form.textContent).toContain('not merged into another producer');
    fireEvent.change(within(form).getByLabelText('First name'), { target: { value: 'Ana' } });
    fireEvent.change(within(form).getByLabelText('Email'), { target: { value: ' ana@example.com ' } });
    m.inviteAdminUser.mockResolvedValueOnce({ data: { id: 'u1', warning: 'User created, but password reset email could not be sent.' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Add and send the email' }));
    expect((await within(form).findByRole('status')).textContent).toContain('could not be sent');
    expect(m.inviteAdminUser).toHaveBeenCalledWith({ role: 'brand', brand_id: 'h2', email: 'ana@example.com', first_name: 'Ana', last_name: '' });
    await waitFor(() => expect(m.getAdminBrand).toHaveBeenCalledTimes(2));
  });

  it('P4 says what it was merged into, and takes no new login', async () => {
    m.getAdminBrand.mockResolvedValue(brand({ status: 'inactive', merged_into: { id: 'h1', name: '14 Hands Winery' } }));
    at('/qm-admin/brands/h2');
    expect(href(await screen.findByTestId('merged-into'), '14 Hands Winery')).toBe('/qm-admin/brands/h1');
    expect(screen.queryByRole('button', { name: 'Add a user' })).toBeNull();
  });

  it('P5 links a store catalog filed as a brand to its store, with no producer sections', async () => {
    m.getAdminBrand.mockResolvedValue(brand({ kind: 'company', store_pages: [{ id: 'aj', name: 'AppleJack' }] }));
    at('/qm-admin/brands/h2');
    expect(href(await screen.findByTestId('store-pages'), 'AppleJack')).toBe('/qm-admin/retail-locations/aj');
    expect(screen.queryByTestId('producer-products')).toBeNull();
  });

  it('P6 never shows a slow answer for the last producer on this one', async () => {
    let slow: (v: unknown) => void = () => {};
    m.getAdminBrand.mockImplementation((id: string) => (id === 'h2' ? new Promise((r) => { slow = r; }) : Promise.resolve(brand({ id: 'other', name: 'Other Maker' }))));
    at('/qm-admin/brands/h2');
    fireEvent.click(screen.getByText('go other'));
    await screen.findByRole('heading', { level: 1, name: /Other Maker/ });
    slow(brand());
    await new Promise((r) => { setTimeout(r, 20); });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Other Maker');
  });

  it('P7 says the store list is not here yet, never that there are none', async () => {
    m.getAdminBrand.mockResolvedValue(brand({ stores: undefined }));
    at('/qm-admin/brands/h2');
    expect((await screen.findByTestId('carried-stores')).textContent).toContain('not available yet');
  });

  it('P8 opens Drinks filtered to this producer', async () => {
    at('/qm-admin/brands/h2');
    expect((await screen.findByRole('link', { name: 'See these wines in Drinks' })).getAttribute('href')).toBe('/qm-admin/beverages/wines?producer=14%20Hands');
  });
});

describe('the drink page', () => {
  it('B1 links its producer and its review item, and counts and lists its stores', async () => {
    at('/qm-admin/beverages/wines/b1');
    expect((await screen.findByTestId('beverage-producer')).getAttribute('href')).toBe('/qm-admin/brands/h2');
    expect(screen.getByTestId('needs-review-badge').closest('a')!.getAttribute('href')).toBe('/qm-admin/review-queue/wine-and-liquor?drink=b1');
    expect(screen.getByTestId('stores-card').textContent).toBe('1Stores carrying it');
    expect(href(screen.getByTestId('carried-store'), 'Total Bev')).toBe('/qm-admin/retail-locations/st1');
  });

  it('B2 says when it was last paired, with what, and where', async () => {
    at('/qm-admin/beverages/wines/b1');
    const box = await screen.findByTestId('last-paired');
    expect(box.textContent).toContain('Dec 20, 2026 with Steak, Oysters at Total Bev, on the staff tablet');
    expect(href(box, 'Total Bev')).toBe('/qm-admin/retail-locations/st1');
    expect(box.textContent).toContain('Saved pairings only');
    cleanup();
    m.getAdminBeverage.mockResolvedValue(show({ last_paired: undefined }));
    at('/qm-admin/beverages/wines/b1');
    expect((await screen.findByTestId('last-paired')).textContent).toContain('Not available yet');
  });
});

describe('the Review queue on one drink', () => {
  const item = (id: string, bev: string) => ({ id, status: 'pending', submitted_at: '2026-12-01T00:00:00Z', source_data: { beverage_id: bev, reasons: [], raw: { wine_name: `row ${id}` } }, beverage: { id: bev, name: `Drink ${bev}`, brand: null, color: null } });
  it('R1 asks for that drink only, and never shows another drink\'s items', async () => {
    m.getWineMatchSubmissions.mockResolvedValue({ data: { rows: [item('m1', 'b1'), item('m2', 'zz')], page: 1, per_page: 50, total_count: 2, total_pages: 1 } });
    at('/qm-admin/review-queue/wine-and-liquor?drink=b1');
    await screen.findByTestId('wine-match-row-m1');
    expect(m.getWineMatchSubmissions).toHaveBeenCalledWith(expect.objectContaining({ beverage_id: 'b1' }));
    expect(screen.queryByTestId('wine-match-row-m2')).toBeNull();
    fireEvent.click(screen.getByRole('link', { name: 'Show everything waiting' }));
    await screen.findByTestId('wine-match-row-m2');
  });
});
