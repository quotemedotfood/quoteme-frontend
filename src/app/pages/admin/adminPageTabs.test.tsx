// The pages that now share a sidebar item show their tab row, and the
// Dashboard's cards point at the new addresses (Moose 2026-12-21).
//   T1 Users: New, Chef and No distributor keep their own page and get the row
//   T2 Retail: Stores (with the store corpus card), Map and Sticker codes
//   T3 MEPs: the list and the intros
//   T5 Drinks: the list and the Data summary
//   T6 Producers: producers (wine and liquor), companies, and duplicates
//   T7 Catalog rules: ingestion rules, word lists, catalogs, and exclusions
//   T8 Review queue: food, wine and liquor, bottle photos, and asked for
//   T4 Dashboard links go straight to a page, never through a redirect
//
// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { ReactElement } from 'react';

vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ user: { role: 'quoteme_admin', first_name: 'M' } }) }));
vi.mock('../../services/adminApi', async (orig) => {
  const real = await orig<Record<string, unknown>>();
  const quiet = Object.fromEntries(Object.entries(real).map(([k, v]) => [k, typeof v === 'function' ? vi.fn().mockResolvedValue({ error: 'off' }) : v]));
  return {
    ...quiet,
    getAdminStats: vi.fn().mockResolvedValue({ data: { pending_quotes: 1, flagged_users: 2, new_signups_week: 3, unassociated_reps: 4 } }),
  };
});

import { AdminPageTabs, USER_TABS, RETAIL_TABS, MEP_TABS, DRINK_TABS, PRODUCER_TABS, CATALOG_RULE_TABS, REVIEW_TABS, type AdminPageTab } from '../../components/admin/AdminPageTabs';
import { getAdminBrandDuplicateCount } from '../../services/adminApi';
import { ADMIN_MOVED } from '../../components/admin/qmAdminNav';
import { QMAdminUsers } from './QMAdminUsers';
import { QMAdminSignups } from './QMAdminSignups';
import { QMAdminChefs } from './QMAdminChefs';
import { QMAdminUnassociatedReps } from './QMAdminUnassociatedReps';
import { QMAdminRetailLocations } from './QMAdminRetailLocations';
import { QMAdminRetailMap } from './QMAdminRetailMap';
import { QMAdminStickerCodes } from './QMAdminStickerCodes';
import { QMAdminMeps } from './QMAdminMeps';
import { QMAdminMepIntroQueue } from './QMAdminMepIntroQueue';
import { QMAdminBeverages } from './QMAdminBeverages';
import { QMAdminDataSummary } from './QMAdminDataSummary';
import { QMAdminWineProducers } from './QMAdminWineProducers';
import { QMAdminBrands } from './QMAdminBrands';
import { QMAdminProducerDuplicates } from './QMAdminProducerDuplicates';
import { QMAdminBrandRules } from './QMAdminBrandRules';
import { QMAdminDistributorExclusions } from './QMAdminDistributorExclusions';
import { CatalogsPage, WordListsPage } from './QMAdminMatchingEngine';
import { QMAdminKnowledgeGapFiller } from './QMAdminKnowledgeGapFiller';
import { QMAdminWineMatches } from './QMAdminWineMatches';
import { QMAdminBottleListPhotos } from './QMAdminBottleListPhotos';
import { QMAdminWineAsks } from './QMAdminWineAsks';
import { QMAdminDashboard } from './QMAdminDashboard';

afterEach(cleanup);

type Tabbed = (p: { tabs?: ReactElement; footer?: ReactElement }) => ReactElement;
const CASES: Array<[string, string, AdminPageTab[], Tabbed]> = [
  ['T1', 'Users', USER_TABS, QMAdminUsers as Tabbed],
  ['T1', 'Users', USER_TABS, QMAdminSignups as Tabbed],
  ['T1', 'Users', USER_TABS, QMAdminChefs as Tabbed],
  ['T1', 'Users', USER_TABS, QMAdminUnassociatedReps as Tabbed],
  ['T2', 'Retail', RETAIL_TABS, QMAdminRetailLocations as Tabbed],
  ['T2', 'Retail', RETAIL_TABS, QMAdminRetailMap as Tabbed],
  ['T2', 'Retail', RETAIL_TABS, QMAdminStickerCodes as Tabbed],
  ['T3', 'MEPs', MEP_TABS, QMAdminMeps as Tabbed],
  ['T3', 'MEPs', MEP_TABS, QMAdminMepIntroQueue as Tabbed],
  ['T5', 'Drinks', DRINK_TABS, QMAdminBeverages as Tabbed],
  ['T5', 'Drinks', DRINK_TABS, QMAdminDataSummary as Tabbed],
  ['T6', 'Producers', PRODUCER_TABS, QMAdminWineProducers as Tabbed],
  ['T6', 'Producers', PRODUCER_TABS, QMAdminBrands as Tabbed],
  ['T6', 'Producers', PRODUCER_TABS, QMAdminProducerDuplicates as Tabbed],
  ['T7', 'Catalog rules', CATALOG_RULE_TABS, QMAdminBrandRules as Tabbed],
  ['T7', 'Catalog rules', CATALOG_RULE_TABS, WordListsPage as Tabbed],
  ['T7', 'Catalog rules', CATALOG_RULE_TABS, CatalogsPage as Tabbed],
  ['T7', 'Catalog rules', CATALOG_RULE_TABS, QMAdminDistributorExclusions as Tabbed],
  ['T8', 'Review queue', REVIEW_TABS, QMAdminKnowledgeGapFiller as Tabbed],
  ['T8', 'Review queue', REVIEW_TABS, QMAdminWineMatches as Tabbed],
  ['T8', 'Review queue', REVIEW_TABS, QMAdminBottleListPhotos as Tabbed],
  ['T8', 'Review queue', REVIEW_TABS, QMAdminWineAsks as Tabbed],
];

describe('admin pages that share a sidebar item', () => {
  it.each(CASES)('%s %s shows its title and tab row (%#)', (_g, title, tabs, Page) => {
    const order = CASES.filter((c) => c[1] === title).findIndex((c) => c[3] === Page);
    render(<MemoryRouter initialEntries={[tabs[order].to]}><Page tabs={<AdminPageTabs tabs={tabs} label={title} />} /></MemoryRouter>);
    expect(screen.getByRole('heading', { level: 1, name: title })).toBeTruthy();
    const nav = screen.getByRole('navigation', { name: title });
    const links = [...nav.querySelectorAll('a')];
    expect(links.map((a) => a.textContent)).toEqual(tabs.map((t) => t.label));
    expect(links.filter((a) => a.getAttribute('aria-current') === 'page').map((a) => a.textContent)).toEqual([tabs[order].label]);
  });

  it('T2 shows the store corpus card under the store list', () => {
    render(<MemoryRouter><QMAdminRetailLocations footer={<div data-testid="corpus" />} /></MemoryRouter>);
    expect(screen.getByTestId('corpus')).toBeTruthy();
  });

  it('T6 flags the Duplicates tab itself, and only that tab, with the count waiting', async () => {
    const count = vi.mocked(getAdminBrandDuplicateCount).mockResolvedValueOnce({ data: { count: 7 } });
    render(<MemoryRouter><AdminPageTabs tabs={PRODUCER_TABS} label="Producers" /></MemoryRouter>);
    const flags = await screen.findAllByTestId('brand-duplicates-badge');
    expect(flags.map((f) => [f.textContent, f.closest('a')!.getAttribute('href')])).toEqual([['7', '/qm-admin/producers/duplicates']]);
    count.mockResolvedValue({ error: 'off' });
  });

  it('T6 says wine and liquor on Producers', () => {
    render(<MemoryRouter><QMAdminWineProducers /></MemoryRouter>);
    expect(screen.getByText(/Every wine and liquor producer in our corpus/)).toBeTruthy();
  });

  it('T4 the Dashboard never links to an address that moved', async () => {
    render(<MemoryRouter><QMAdminDashboard /></MemoryRouter>);
    // CHANGED 2026-12-22: the distributor cards came off the Dashboard (Moose's
    // approved sheet, 12-21), so it waits for the signups line and the store map.
    await screen.findByText('New signups, last 7 days');
    const hrefs = screen.getAllByRole('link').map((a) => a.getAttribute('href')!.split('?')[0]);
    expect(hrefs).toEqual(expect.arrayContaining(['/qm-admin/users/new', '/qm-admin/retail-locations/map']));
    expect(hrefs.filter((x) => x.replace('/qm-admin/', '') in ADMIN_MOVED)).toEqual([]);
  });
});
