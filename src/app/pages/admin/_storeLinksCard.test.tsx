// The All links card (Moose 2026-12-10, item 4): the manager link with its
// PIN state, every shopper link, and an empty staff slot. Never a PIN.
//
// @vitest-environment jsdom
import { it, expect, vi, afterEach, describe } from 'vitest';
import { render, screen, cleanup, within } from '@testing-library/react';

const m = vi.hoisted(() => ({ getAdminStoreLinks: vi.fn() }));
vi.mock('../../services/adminApi', () => m);

import { StoreLinksCard } from './_storeLinksCard';

afterEach(() => { cleanup(); vi.resetAllMocks(); });

const WEB = 'https://app.pairme.wine';
const links = {
  manager: { url: `${WEB}/store/total-bev`, pin: 'standard' as const },
  shopper: {
    store_url: `${WEB}/q/total-bev`, live: true,
    stickers: [{ code: 'K7Q2', name: 'Aisle 7, left', url: `${WEB}/q/K7Q2` }],
    spots: [{ spot: 'front-door', url: `${WEB}/q/total-bev/front-door` }],
  },
  staff: null,
};

describe('StoreLinksCard', () => {
  it('shows the manager link, every shopper link, and an empty staff slot', async () => {
    m.getAdminStoreLinks.mockResolvedValue({ data: links });
    render(<StoreLinksCard storeId="s1" card="" heading="" />);
    const manager = await screen.findByTestId('links-manager');
    expect(within(manager).getByText(`${WEB}/store/total-bev`)).toBeTruthy();
    expect(within(manager).getByText('(Standard PIN)')).toBeTruthy();

    const shopper = screen.getByTestId('links-shopper');
    for (const url of [`${WEB}/q/total-bev`, `${WEB}/q/K7Q2`, `${WEB}/q/total-bev/front-door`]) {
      expect(within(shopper).getByText(url).getAttribute('href')).toBe(url);
    }
    expect(within(shopper).getByText('Sticker: Aisle 7, left')).toBeTruthy();
    expect(within(screen.getByTestId('links-staff')).getByText('No staff link yet')).toBeTruthy();
    expect(m.getAdminStoreLinks).toHaveBeenCalledWith('s1');
    expect(screen.getByTestId('store-links').textContent).not.toMatch(/1234/);
  });

  it('says when a store has no link yet', async () => {
    m.getAdminStoreLinks.mockResolvedValue({ data: { ...links, manager: { url: null, pin: 'none' },
      shopper: { store_url: null, live: false, stickers: [], spots: [] } } });
    render(<StoreLinksCard storeId="s1" card="" heading="" />);
    const manager = await screen.findByTestId('links-manager');
    expect(within(manager).getByText('No link yet')).toBeTruthy();
    expect(within(manager).getByText('(No staff PIN yet)')).toBeTruthy();
  });

  it('shows a refusal', async () => {
    m.getAdminStoreLinks.mockResolvedValue({ error: 'Not found' });
    render(<StoreLinksCard storeId="s1" card="" heading="" />);
    expect((await screen.findByRole('alert')).textContent).toBe('Not found');
  });
});
