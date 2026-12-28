// The tab row under an admin page's title, for pages that share one sidebar
// item (Users, Retail, Review queue, MEPs, Drinks, Producers, Catalog
// rules, quoting Rules). Each tab is its own address, so
// a tab can be linked, reloaded and reached with Back.
import type { ComponentType } from 'react';
import { NavLink } from 'react-router';
import { BrandDuplicatesNavBadge } from './BrandDuplicatesNavBadge';
import { AskedForFlag, BottlePhotosFlag, FoodFlag, WineAndLiquorFlag } from './ReviewQueueBadges';

/** Flag: a red count on the tab itself; it draws nothing when nothing waits. */
export type AdminPageTab = { label: string; to: string; Flag?: ComponentType };

export const USER_TABS: AdminPageTab[] = [
  { label: 'All', to: '/qm-admin/users' },
  { label: 'New', to: '/qm-admin/users/new' },
  { label: 'Chef', to: '/qm-admin/users/chefs' },
  { label: 'No distributor', to: '/qm-admin/users/no-distributor' },
];

export const RETAIL_TABS: AdminPageTab[] = [
  { label: 'Stores', to: '/qm-admin/retail-locations' },
  { label: 'Map', to: '/qm-admin/retail-locations/map' },
  { label: 'Sticker codes', to: '/qm-admin/retail-locations/sticker-codes' },
];

export const MEP_TABS: AdminPageTab[] = [
  { label: 'MEPs', to: '/qm-admin/meps' },
  { label: 'Intros', to: '/qm-admin/meps/intros' },
];

// Everything waiting for a person, and what shoppers asked a store for that
// it does not have.
export const REVIEW_TABS: AdminPageTab[] = [
  { label: 'Food', to: '/qm-admin/review-queue', Flag: FoodFlag },
  { label: 'Wine and liquor', to: '/qm-admin/review-queue/wine-and-liquor', Flag: WineAndLiquorFlag },
  { label: 'Bottle photos', to: '/qm-admin/review-queue/bottle-photos', Flag: BottlePhotosFlag },
  { label: 'Asked for, not carried', to: '/qm-admin/review-queue/asked-for', Flag: AskedForFlag },
];

export const DRINK_TABS: AdminPageTab[] = [
  { label: 'Drinks', to: '/qm-admin/beverages/wines' },
  { label: 'Data summary', to: '/qm-admin/beverages/data-summary' },
];

// Producers are the makers of our wines and liquors. The Companies tab went
// 2026-12-22: it held stores' catalogs, and those stores are under Retail.
export const PRODUCER_TABS: AdminPageTab[] = [
  { label: 'Producers', to: '/qm-admin/producers' },
  { label: 'Duplicates', to: '/qm-admin/producers/duplicates', Flag: BrandDuplicatesNavBadge },
];

export const CATALOG_RULE_TABS: AdminPageTab[] = [
  { label: 'Ingestion rules', to: '/qm-admin/catalog-rules' },
  { label: 'Corpus Intelligence', to: '/qm-admin/catalog-rules/word-lists' },
  { label: 'Catalogs', to: '/qm-admin/catalog-rules/catalogs' },
  { label: 'Distributor exclusions', to: '/qm-admin/catalog-rules/distributor-exclusions' },
];

export const QUOTING_RULE_TABS: AdminPageTab[] = [
  { label: 'Rules', to: '/qm-admin/quoting/rules' },
  { label: 'Synonyms', to: '/qm-admin/quoting/synonyms' },
];

export function AdminPageTabs({ tabs, label }: { tabs: AdminPageTab[]; label: string }) {
  return (
    <nav aria-label={label} className="flex gap-1 border-b border-gray-200 mb-6 overflow-x-auto">
      {tabs.map((t) => (
        <NavLink
          key={t.to}
          to={t.to}
          end
          className={({ isActive }) =>
            `flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
              isActive
                ? 'border-[#7FAEC2] text-[#7FAEC2]'
                : 'border-transparent text-[#4F4F4F] hover:text-[#2A2A2A]'
            }`
          }
        >
          {t.label}
          {t.Flag && <t.Flag />}
        </NavLink>
      ))}
    </nav>
  );
}
