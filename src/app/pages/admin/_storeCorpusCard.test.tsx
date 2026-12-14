// The dashboard's store catalog card (A1): one row per store, counts only,
// each in its own column, and a load failure said plainly.
//
// @vitest-environment jsdom
import { it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

const m = vi.hoisted(() => ({ getAdminStoreCorpusLinks: vi.fn() }));
vi.mock('../../services/adminApi', () => m);

import { StoreCorpusCard } from './_storeCorpusCard';

afterEach(() => { cleanup(); vi.clearAllMocks(); });

function show() {
  render(<MemoryRouter><StoreCorpusCard /></MemoryRouter>);
}

it('shows each store with its counts in the right columns', async () => {
  m.getAdminStoreCorpusLinks.mockResolvedValue({ data: { stores: [
    { id: 's1', name: 'Total Bev', status: 'active', products: 4269, shown: 2677, linked: 3566, linked_brand: 3505, linked_no_brand: 61, loose: 703, shown_no_brand: 7 },
  ] } });
  show();
  const link = await screen.findByRole('link', { name: 'Total Bev' });
  expect(link.getAttribute('href')).toBe('/qm-admin/retail-locations/s1');
  const cells = within(link.closest('tr') as HTMLElement).getAllByRole('cell').map((c) => c.textContent);
  expect(cells).toEqual(['Total Bev', '4,269', '2,677', '3,566', '3,505', '61', '703', '7']);
});

it('says when no store has a catalog, and says plainly when the load fails', async () => {
  m.getAdminStoreCorpusLinks.mockResolvedValueOnce({ data: { stores: [] } });
  show();
  await screen.findByText('No store has a catalog yet.');
  cleanup();

  m.getAdminStoreCorpusLinks.mockResolvedValueOnce({ error: 'HTTP 500' });
  show();
  expect((await screen.findByRole('alert')).textContent).toBe('HTTP 500');
});
