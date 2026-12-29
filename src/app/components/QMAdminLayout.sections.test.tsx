// The QM admin sidebar as Moose approved it on 2026-12-21, and the promise
// that every old address still lands somewhere.
//
// GUARDS
//   S1 the sections, in order, with their pages
//   S2 QuoteMe quoting is folded; it opens by hand, and by itself on its pages
//   S3 Diagnose shows only when the server has diagnostics on
//   S4 one item lit at a time; a label opened from Food keeps Food lit
//   S5 only a QM admin gets the layout (carried from the Beverages test)
//   S6 every sidebar link and every tab is a real route, not a redirect or 404
//   S7 every address that worked before still works: a page, or a redirect to
//      a real page, with its query kept
//   S9 the old Brands address opens Producers, and ?tab=duplicates Duplicates
//   S8 the bare Matching address opens Rules, not Training Chat
//
// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, within, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route, matchRoutes, useLocation, type RouteObject } from 'react-router';

const h = vi.hoisted(() => ({
  user: { role: 'quoteme_admin' } as { role: string } | null,
  diagnostics: vi.fn(),
}));
vi.mock('../contexts/AuthContext', async (orig) => ({
  ...(await orig<object>()),
  useAuth: () => ({ user: h.user, isLoading: false, logout: vi.fn() }),
}));
vi.mock('../services/adminApi', async (orig) => ({
  ...(await orig<object>()),
  getAdminFeedbackAttentionCount: vi.fn().mockResolvedValue({ data: { attention_count: 0 } }),
  getAdminBrandDuplicateCount: vi.fn().mockResolvedValue({ data: { count: 0 } }),
  getDiagnosticsEnabled: h.diagnostics,
}));

import { QMAdminLayout } from './QMAdminLayout';
import { AdminMoved, BrandsMoved, MatchingMoved } from './admin/AdminMoved';
import { ADMIN_MOVED, ADMIN_NAV, brandsMovedTo, matchingMovedTo, MATCHING_TAB_MOVED, navItemActive } from './admin/qmAdminNav';
import { USER_TABS, RETAIL_TABS, MEP_TABS, DRINK_TABS, PRODUCER_TABS, CATALOG_RULE_TABS, REVIEW_TABS, QUOTING_RULE_TABS } from './admin/AdminPageTabs';
import { router } from '../routes';

afterEach(() => { cleanup(); h.user = { role: 'quoteme_admin' }; h.diagnostics.mockReset(); });

function renderAt(path: string, diagnostics = false) {
  h.diagnostics.mockResolvedValue({ data: { enabled: diagnostics } });
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/qm-admin" element={<QMAdminLayout />}>
          <Route path="*" element={<div data-testid="page" />} />
        </Route>
        <Route path="/auth" element={<div data-testid="auth-page" />} />
      </Routes>
    </MemoryRouter>,
  );
}
const section = (key: string) => screen.getByTestId(`qm-admin-nav-section-${key}`);
const labels = (key: string) => within(section(key)).queryAllByRole('link').map((a) => a.textContent);
const lit = () => ADMIN_NAV.flatMap((s) => within(section(s.key)).queryAllByRole('link'))
  .filter((a) => a.getAttribute('aria-current') === 'page').map((a) => a.textContent);

// The route a path lands on: its pattern, and whether that route redirects.
function landing(path: string) {
  const matches = matchRoutes(router.routes as RouteObject[], path) ?? [];
  const last = matches[matches.length - 1]?.route;
  const element = last?.element as { type?: unknown; props?: { to?: string } } | undefined;
  const redirects = !!element?.props?.to || last?.Component === MatchingMoved || last?.Component === BrandsMoved || element?.type === AdminMoved;
  return { pattern: last?.path, redirects };
}
const isRealPage = (path: string) => {
  const at = landing(path.split('?')[0]);
  return at.pattern !== '*' && at.pattern !== undefined && !at.redirects;
};

describe('QMAdminLayout: the approved sidebar', () => {
  it('S1 shows the sections in order, with their pages', () => {
    renderAt('/qm-admin');
    expect(ADMIN_NAV.map((s) => s.label)).toEqual(
      ['Home', 'Accounts', 'Corpus', 'Catalog rules', 'Loads', 'QuoteMe quoting', 'Team'],
    );
    // CHANGED 2026-12-29: held the list without Map (Moose 12-26: a Map page in the sidebar).
    expect(labels('home')).toEqual(['Dashboard', 'Map', 'Feedback']);
    expect(labels('accounts')).toEqual(['Users', 'Distributors', 'Restaurants', 'Groups', 'Hotels', 'Retail', 'MEPs']);
    // CHANGED 2026-12-21: Find a product is built, first in Corpus as on the approved sheet. Held the list without it.
    expect(labels('corpus')).toEqual(['Find a product', 'Review queue', 'Drinks', 'Food', 'Producers', 'Tasting profiles', 'Kinds', 'Test a search']);
    expect(labels('catalog-rules')).toEqual(['Catalog rules']);
    expect(labels('team')).toEqual(['Status Board']);
    for (const gone of ['Signups', 'Unassociated', 'Chefs', 'Sticker codes', 'Matching', 'Cluster Labels', 'Brands', 'Wine producers', 'Data summary', 'Command', 'Health']) {
      expect(screen.queryByRole('link', { name: gone })).toBeNull();
    }
  });

  it('S2 folds QuoteMe quoting, and opens it by hand', () => {
    renderAt('/qm-admin/users');
    expect(labels('quoting')).toEqual([]);
    const toggle = within(section('quoting')).getByRole('button', { name: 'QuoteMe quoting' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(h.diagnostics).not.toHaveBeenCalled();
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(labels('quoting')).toEqual(['Rules', 'Training Chat', 'Menu Concepts', 'Change Log', 'Needs Your Call', 'Memory Learnings']);
    fireEvent.click(toggle);
    expect(labels('quoting')).toEqual([]);
  });

  it('S2 opens QuoteMe quoting by itself on one of its pages', () => {
    renderAt('/qm-admin/memory-learnings');
    expect(labels('quoting')).toContain('Memory Learnings');
    expect(lit()).toEqual(['Memory Learnings']);
  });

  it('S3 shows Diagnose only when the server has diagnostics on', async () => {
    renderAt('/qm-admin/quoting/rules', true);
    await waitFor(() => expect(labels('quoting')).toContain('Diagnose'));
    cleanup();
    h.diagnostics.mockClear();
    renderAt('/qm-admin/quoting/rules', false);
    await waitFor(() => expect(h.diagnostics).toHaveBeenCalled());
    expect(labels('quoting')).not.toContain('Diagnose');
  });

  it.each([
    ['/qm-admin', 'Dashboard'],
    ['/qm-admin/users/no-distributor', 'Users'],
    ['/qm-admin/restaurants/r1', 'Restaurants'],
    ['/qm-admin/restaurant-groups', 'Groups'],
    ['/qm-admin/map', 'Map'],
    ['/qm-admin/retail-locations/map', 'Retail'],
    ['/qm-admin/cluster-labels', 'Food'],
    ['/qm-admin/quoting/synonyms', 'Rules'],
    ['/qm-admin/beverages/data-summary', 'Drinks'],
    ['/qm-admin/catalog-rules/catalogs', 'Catalog rules'],
    ['/qm-admin/review-queue/wine-and-liquor', 'Review queue'],
    ['/qm-admin/producers/duplicates', 'Producers'],
    ['/qm-admin/brands/b1', 'Producers'],
  ])('S4 lights one item: %s is %s', (path, label) => {
    renderAt(path);
    expect(lit()).toEqual([label]);
  });

  it('S4 does not light an item for a longer name that starts the same', () => {
    expect(navItemActive({ path: '/qm-admin/food' }, '/qm-admin/food/')).toBe(true);
    expect(navItemActive({ path: '/qm-admin/food' }, '/qm-admin/food/f1')).toBe(true);
    expect(navItemActive({ path: '/qm-admin/food' }, '/qm-admin/food-safety')).toBe(false);
  });

  it('S5 sends anyone but a QM admin to /auth', () => {
    h.user = { role: 'restaurant_admin' };
    renderAt('/qm-admin/beverages/wines');
    expect(screen.getByTestId('auth-page')).toBeTruthy();
    expect(screen.queryByTestId('page')).toBeNull();
  });
});

// Every /qm-admin address in the router before the 2026-12-21 cleanup.
const OLD_ADDRESSES = [
  '', 'signups', 'users', 'users/u1', 'distributors', 'distributors/d1', 'unassociated-reps', 'restaurants',
  'restaurants/r1', 'restaurants/r1/crawl-truth', 'restaurant-groups', 'hotels', 'hotels/h1', 'feedback', 'meps',
  'meps/m1/people', 'mep-intros', 'retail-locations', 'retail-locations/map', 'retail-locations/s1', 'sticker-codes',
  'restaurant-loads', 'restaurant-loads/b1', 'bottle-list-photos', 'matching-engine', 'brands', 'brands/b1',
  'wine-producers', 'brand-rules', 'cluster-labels', 'knowledge-gaps', 'knowledge-gap-filler', 'needs-your-pick',
  'memory-learnings', 'chefs', 'product-pipeline', 'beverages', 'beverages/wines', 'beverages/wines/w1',
  'beverages/review-matches', 'data-summary', 'conference-command', 'health', 'sentry-test',
];

describe('QM admin addresses', () => {
  it('S6 every sidebar link and tab is a real page', () => {
    const targets = [
      ...ADMIN_NAV.flatMap((s) => s.items.map((i) => i.path)),
      ...[USER_TABS, RETAIL_TABS, MEP_TABS, DRINK_TABS, PRODUCER_TABS, CATALOG_RULE_TABS, REVIEW_TABS, QUOTING_RULE_TABS].flat().map((t) => t.to),
    ].filter((p) => p !== '/qm-admin');
    expect(targets.filter((p) => !isRealPage(p))).toEqual([]);
    // The control: an address nobody made is the 404.
    expect(isRealPage('/qm-admin/definitely-not-a-route')).toBe(false);
  });

  it('S7 every old address still lands', () => {
    const lost = OLD_ADDRESSES.filter((p) => landing(`/qm-admin/${p}`).pattern === '*');
    expect(lost).toEqual([]);
    const targets = [...Object.values(ADMIN_MOVED), ...Object.values(MATCHING_TAB_MOVED)].filter((p) => p !== '/qm-admin');
    expect(targets.filter((p) => !isRealPage(p))).toEqual([]);
  });

  it('S7 keeps the query through a redirect', () => {
    const Where = () => { const l = useLocation(); return <p data-testid="at">{l.pathname + l.search}</p>; };
    render(
      <MemoryRouter initialEntries={['/qm-admin/signups?flagged=true']}>
        <Routes>
          <Route path="/qm-admin/signups" element={<AdminMoved to={ADMIN_MOVED.signups} />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByTestId('at').textContent).toBe('/qm-admin/users/new?flagged=true');
    expect(matchingMovedTo('?tab=corpus_lookup&food=ribs&store=total-bev-westminster'))
      .toBe('/qm-admin/test-a-search?food=ribs&store=total-bev-westminster');
    expect(matchingMovedTo('?tab=catalogs&brand=Acme&category=dairy')).toBe('/qm-admin/catalog-rules/catalogs?brand=Acme&category=dairy');
  });

  // CHANGED 2026-12-22 (Moose dropped the Companies tab): held '/qm-admin/producers/companies'.
  it('S9 sends the old Brands and Companies addresses to Producers, and its Duplicates link to Duplicates', () => {
    expect(ADMIN_MOVED['producers/companies']).toBe('/qm-admin/producers');
    expect(PRODUCER_TABS.map((t) => t.label)).toEqual(['Producers', 'Duplicates']);
    expect(brandsMovedTo('')).toBe('/qm-admin/producers');
    expect(brandsMovedTo('?tab=duplicates')).toBe('/qm-admin/producers/duplicates');
  });

  it('S8 opens the old Matching address on Rules, not Training Chat', () => {
    expect(matchingMovedTo('')).toBe('/qm-admin/quoting/rules');
    expect(matchingMovedTo('?tab=toString')).toBe('/qm-admin/quoting/rules');
  });
});
