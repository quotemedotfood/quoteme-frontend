// The QM admin sidebar, as Moose approved it on 2026-12-21 (the "QM admin
// cleanup" sheet, tab Proposed sidebar): Home, Accounts, Corpus, Catalog
// rules, Loads, QuoteMe quoting (folded) and Team.
//
// Still listed on their own until their merge ships, so no page is ever
// unreachable: Gap Filler, Review matches and Bottle list photos (one Review
// queue), and the three pages under Catalog rules (one page).
import {
  LayoutDashboard, Users, Building2, UtensilsCrossed, Landmark, Tag, ShieldCheck, Layers,
  BrainCircuit, Target, Kanban, BookmarkCheck, FileUp, Wine, ListChecks, Hotel, Store,
  Handshake, MessageSquare, Camera, Carrot, Sparkles, Grape, FlaskConical, ListTree,
  SlidersHorizontal, MessagesSquare, Utensils, History, Stethoscope,
} from 'lucide-react';
import type { ComponentType } from 'react';
import { FeedbackNavBadge } from './FeedbackNavBadge';
import { BrandDuplicatesNavBadge } from './BrandDuplicatesNavBadge';

export type AdminNavItem = {
  icon: typeof LayoutDashboard;
  label: string;
  path: string;
  // An optional count shown on the item (Feedback's red number, Moose 11-12).
  badge?: ComponentType;
  // Other addresses that belong to this item, so it stays lit on them.
  also?: string[];
  // Shown only when the server has diagnostics switched on.
  needsDiagnostics?: boolean;
};

export type AdminNavSection = { key: string; label: string; folded?: boolean; items: AdminNavItem[] };

export const ADMIN_NAV: AdminNavSection[] = [
  {
    key: 'home',
    label: 'Home',
    items: [
      { icon: LayoutDashboard, label: 'Dashboard', path: '/qm-admin' },
      { icon: MessageSquare, label: 'Feedback', path: '/qm-admin/feedback', badge: FeedbackNavBadge },
    ],
  },
  {
    key: 'accounts',
    label: 'Accounts',
    items: [
      { icon: Users, label: 'Users', path: '/qm-admin/users' },
      { icon: Building2, label: 'Distributors', path: '/qm-admin/distributors' },
      { icon: UtensilsCrossed, label: 'Restaurants', path: '/qm-admin/restaurants' },
      { icon: Landmark, label: 'Groups', path: '/qm-admin/restaurant-groups' },
      { icon: Hotel, label: 'Hotels', path: '/qm-admin/hotels' },
      { icon: Store, label: 'Retail', path: '/qm-admin/retail-locations' },
      { icon: Handshake, label: 'MEPs', path: '/qm-admin/meps' },
    ],
  },
  {
    key: 'corpus',
    label: 'Corpus',
    items: [
      { icon: BrainCircuit, label: 'Gap Filler', path: '/qm-admin/knowledge-gap-filler' },
      { icon: ListChecks, label: 'Review matches', path: '/qm-admin/beverages/review-matches' },
      { icon: Camera, label: 'Bottle list photos', path: '/qm-admin/bottle-list-photos' },
      { icon: Wine, label: 'Drinks', path: '/qm-admin/beverages/wines', also: ['/qm-admin/beverages/data-summary'] },
      { icon: Carrot, label: 'Food', path: '/qm-admin/food', also: ['/qm-admin/cluster-labels'] },
      { icon: Tag, label: 'Producers', path: '/qm-admin/producers', badge: BrandDuplicatesNavBadge, also: ['/qm-admin/brands'] },
      { icon: Sparkles, label: 'Tasting profiles', path: '/qm-admin/tasting-profiles' },
      { icon: Grape, label: 'Kinds', path: '/qm-admin/kinds' },
      { icon: FlaskConical, label: 'Test a search', path: '/qm-admin/test-a-search' },
    ],
  },
  {
    key: 'catalog-rules',
    label: 'Catalog rules',
    items: [
      { icon: ShieldCheck, label: 'Ingestion Rules', path: '/qm-admin/brand-rules' },
      { icon: ListTree, label: 'Corpus Intelligence', path: '/qm-admin/catalog-rules/word-lists' },
      { icon: Layers, label: 'Catalogs', path: '/qm-admin/catalog-rules/catalogs' },
    ],
  },
  {
    key: 'loads',
    label: 'Loads',
    items: [{ icon: FileUp, label: 'Loads', path: '/qm-admin/restaurant-loads' }],
  },
  {
    key: 'quoting',
    label: 'QuoteMe quoting',
    folded: true,
    items: [
      { icon: SlidersHorizontal, label: 'Rules', path: '/qm-admin/quoting/rules', also: ['/qm-admin/quoting/synonyms'] },
      { icon: MessagesSquare, label: 'Training Chat', path: '/qm-admin/quoting/training' },
      { icon: Utensils, label: 'Menu Concepts', path: '/qm-admin/quoting/concepts' },
      { icon: History, label: 'Change Log', path: '/qm-admin/quoting/change-log' },
      { icon: Stethoscope, label: 'Diagnose', path: '/qm-admin/quoting/diagnose', needsDiagnostics: true },
      { icon: Target, label: 'Needs Your Call', path: '/qm-admin/needs-your-pick' },
      { icon: BookmarkCheck, label: 'Memory Learnings', path: '/qm-admin/memory-learnings' },
    ],
  },
  {
    key: 'team',
    label: 'Team',
    items: [{ icon: Kanban, label: 'Status Board', path: '/qm-admin/status-board' }],
  },
];

export function navItemActive(item: Pick<AdminNavItem, 'path' | 'also'>, pathname: string): boolean {
  const at = pathname.replace(/\/+$/, '') || '/';
  if (item.path === '/qm-admin') return at === '/qm-admin';
  return [item.path, ...(item.also ?? [])].some((p) => at === p || at.startsWith(`${p}/`));
}

// EVERY OLD ADDRESS STILL WORKS. Old path (under /qm-admin/) to its new home.
export const ADMIN_MOVED: Record<string, string> = {
  signups: '/qm-admin/users/new',
  chefs: '/qm-admin/users/chefs',
  'unassociated-reps': '/qm-admin/users/no-distributor',
  'sticker-codes': '/qm-admin/retail-locations/sticker-codes',
  'mep-intros': '/qm-admin/meps/intros',
  'product-pipeline': '/qm-admin/status-board',
  health: '/qm-admin',
  'wine-producers': '/qm-admin/producers',
  'data-summary': '/qm-admin/beverages/data-summary',
  // Retired (Moose 2026-12-21).
  'conference-command': '/qm-admin',
  'sentry-test': '/qm-admin',
};

// The Matching page's twelve tabs, by their old ?tab= key.
export const MATCHING_TAB_MOVED: Record<string, string> = {
  rules: '/qm-admin/quoting/rules',
  synonyms: '/qm-admin/quoting/synonyms',
  training: '/qm-admin/quoting/training',
  concepts: '/qm-admin/quoting/concepts',
  changelog: '/qm-admin/quoting/change-log',
  diagnose: '/qm-admin/quoting/diagnose',
  exclusions: '/qm-admin/catalog-rules/word-lists',
  catalogs: '/qm-admin/catalog-rules/catalogs',
  cluster_list: '/qm-admin/food',
  tasting_profiles: '/qm-admin/tasting-profiles',
  corpus_lookup: '/qm-admin/test-a-search',
  wine_kinds: '/qm-admin/kinds',
};

// Where an old Matching address goes, keeping the rest of its query (a shared
// Corpus Lookup link carries ?food= and ?store=, a Catalogs link ?brand=).
// No tab, or one we never had: Rules, no longer Training Chat.
export function matchingMovedTo(search: string): string {
  const params = new URLSearchParams(search);
  const tab = params.get('tab') || '';
  params.delete('tab');
  const known = Object.prototype.hasOwnProperty.call(MATCHING_TAB_MOVED, tab);
  const to = known ? MATCHING_TAB_MOVED[tab] : MATCHING_TAB_MOVED.rules;
  const rest = params.toString();
  return rest ? `${to}?${rest}` : to;
}

// The old Brands address: its Duplicates tab, or the companies it listed.
export function brandsMovedTo(search: string): string {
  const params = new URLSearchParams(search);
  const to = params.get('tab') === 'duplicates' ? '/qm-admin/producers/duplicates' : '/qm-admin/producers/companies';
  params.delete('tab');
  const rest = params.toString();
  return rest ? `${to}?${rest}` : to;
}
