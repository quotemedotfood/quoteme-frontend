// The tab row under an admin page's title, for pages that share one sidebar
// item (Users, Retail, MEPs, quoting Rules). Each tab is its own address, so
// a tab can be linked, reloaded and reached with Back.
import { NavLink } from 'react-router';

export type AdminPageTab = { label: string; to: string };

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
            `px-4 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
              isActive
                ? 'border-[#7FAEC2] text-[#7FAEC2]'
                : 'border-transparent text-[#4F4F4F] hover:text-[#2A2A2A]'
            }`
          }
        >
          {t.label}
        </NavLink>
      ))}
    </nav>
  );
}
