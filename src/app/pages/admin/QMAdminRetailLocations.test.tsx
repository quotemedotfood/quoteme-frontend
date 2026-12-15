// The Retail list's stage tabs (S6, Moose 12-14): Prospect, Active, Paying,
// and All, each with its count; region, tier, and delivery filters on
// Prospect only; a page at a time; and a load failure said plainly.
//
// @vitest-environment jsdom
import { it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

const m = vi.hoisted(() => ({
  getAdminRetailLocationStages: vi.fn(),
  createAdminRetailLocation: vi.fn(),
  RETAIL_STAGE_FILTERS: ['region', 'tier', 'delivery'],
}));
vi.mock('../../services/adminApi', () => m);

import { QMAdminRetailLocations } from './QMAdminRetailLocations';

afterEach(() => { cleanup(); vi.resetAllMocks(); });

const row = (id: string, name: string, stage: string, extra: Record<string, unknown> = {}) => ({
  id, name, slug: null, address_line_1: null, address_line_2: null, city: 'Denver', state: 'CO', zip: null, phone: null,
  website: null, status: 'target', live: false, co_branded: true, catalog_id: null, restaurant_group: null, created_at: '',
  stage, region: 'Metro', tier: 'A', delivery: 'yes', ...extra,
});
const result = (extra: Record<string, unknown> = {}) => ({
  counts: { prospect: 1529, active: 3, paying: 1, all: 1533 },
  filters: { region: ['Metro', 'South'], tier: ['A', 'B'], delivery: ['no', 'yes'] },
  total: 1529, page: 1, per: 100,
  stores: [row('t1', 'Alpha Liquor', 'prospect')],
  ...extra,
});

function show() {
  render(<MemoryRouter><QMAdminRetailLocations /></MemoryRouter>);
}

it('opens on Prospect with every tab count, and a tab reads its own stage', async () => {
  m.getAdminRetailLocationStages.mockResolvedValue({ data: result() });
  show();
  await screen.findByText('Alpha Liquor');
  expect(m.getAdminRetailLocationStages).toHaveBeenLastCalledWith({ stage: 'prospect', q: '', filters: {}, page: 1 });
  expect(screen.getByTestId('tab-count-prospect').textContent).toBe('1,529');
  expect(screen.getByTestId('tab-count-active').textContent).toBe('3');
  expect(screen.getByTestId('tab-count-paying').textContent).toBe('1');
  expect(screen.getByTestId('tab-count-all').textContent).toBe('1,533');

  m.getAdminRetailLocationStages.mockResolvedValue({ data: result({ total: 1, stores: [row('p1', 'Total Bev', 'paying', { live: true })] }) });
  fireEvent.click(screen.getByRole('tab', { name: /Paying/ }));
  const paying = (await screen.findByText('Total Bev')).closest('tr') as HTMLElement;
  expect(m.getAdminRetailLocationStages).toHaveBeenLastCalledWith({ stage: 'paying', q: '', filters: {}, page: 1 });
  expect(within(paying).getByTestId('stage-badge').textContent).toBe('Paying');
  expect(screen.getByRole('tab', { name: /Paying/ }).getAttribute('aria-selected')).toBe('true');
});

it('filters Prospect by region, tier, and delivery, and drops the filters on other tabs', async () => {
  m.getAdminRetailLocationStages.mockResolvedValue({ data: result() });
  show();
  await screen.findByText('Alpha Liquor');
  fireEvent.change(screen.getByLabelText('Delivery'), { target: { value: 'yes' } });
  await waitFor(() => expect(m.getAdminRetailLocationStages).toHaveBeenLastCalledWith({ stage: 'prospect', q: '', filters: { delivery: 'yes' }, page: 1 }));
  fireEvent.change(screen.getByLabelText('Region'), { target: { value: 'South' } });
  await waitFor(() => expect(m.getAdminRetailLocationStages).toHaveBeenLastCalledWith({ stage: 'prospect', q: '', filters: { delivery: 'yes', region: 'South' }, page: 1 }));

  fireEvent.click(screen.getByRole('tab', { name: /All/ }));
  await waitFor(() => expect(m.getAdminRetailLocationStages).toHaveBeenLastCalledWith({ stage: 'all', q: '', filters: {}, page: 1 }));
  expect(screen.queryByLabelText('Delivery')).toBeNull();
});

it('pages the list, and says plainly when the load fails', async () => {
  m.getAdminRetailLocationStages.mockResolvedValue({ data: result() });
  show();
  await screen.findByText('Alpha Liquor');
  expect(screen.getByTestId('page-of').textContent).toBe('Page 1 of 16');
  m.getAdminRetailLocationStages.mockResolvedValue({ data: result({ page: 2, stores: [row('t2', 'Bravo Wines', 'prospect')] }) });
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  await screen.findByText('Bravo Wines');
  expect(m.getAdminRetailLocationStages).toHaveBeenLastCalledWith({ stage: 'prospect', q: '', filters: {}, page: 2 });
  expect(screen.getByTestId('page-of').textContent).toBe('Page 2 of 16');
  cleanup();

  m.getAdminRetailLocationStages.mockResolvedValue({ error: 'HTTP 500' });
  show();
  expect(await screen.findByText('HTTP 500')).toBeTruthy();
});
