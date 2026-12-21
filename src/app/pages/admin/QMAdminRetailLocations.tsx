// QM admin Retail locations list (QuoteMe #902). A retail location is a
// store: a restaurant row marked retail, with no menu, tables, servers or
// food. Reads GET /api/v1/admin/retail_locations/stages (S6, Moose 12-14):
// stage tabs Prospect, Active, Paying, and All with counts, a page at a
// time, search on name or city, and region, tier, and delivery filters on
// Prospect. Writes POST /api/v1/admin/retail_locations. A new store needs a name,
// a city and a state, and starts as a prospect: it answers no shopper until
// someone marks it live on its own page.
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Search, Plus } from 'lucide-react';
import { Input } from '../../components/ui/input';
import { Button } from '../../components/ui/button';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '../../components/ui/table';
import {
  getAdminRetailLocationStages,
  createAdminRetailLocation,
  AdminRetailStagePage,
  RetailStage,
  RetailStageFilter,
  RETAIL_STAGE_FILTERS,
} from '../../services/adminApi';
import { ADMIN_PAGE_FRAME, ADMIN_PAGE_FRAME_STYLE } from '../../components/admin/adminPageFrame';

/** Live or Prospect, from restaurants.status ("active" is live). */
export function retailStatusLabel(status: string): string {
  if (status === 'active') return 'Live';
  if (status === 'prospect') return 'Prospect';
  return status;
}

export function RetailStatusPill({ status }: { status: string }) {
  return (
    <span
      className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${
        status === 'active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
      }`}
    >
      {retailStatusLabel(status)}
    </span>
  );
}

type Tab = RetailStage | 'all';
export const STAGE_TABS: { key: Tab; label: string }[] = [
  { key: 'prospect', label: 'Prospect' },
  { key: 'active', label: 'Active' },
  { key: 'paying', label: 'Paying' },
  { key: 'all', label: 'All' },
];
const STAGE_LABEL: Record<RetailStage, string> = { prospect: 'Prospect', active: 'Active', paying: 'Paying' };
const STAGE_STYLE: Record<RetailStage, string> = {
  prospect: 'bg-gray-100 text-gray-600',
  active: 'bg-blue-100 text-blue-700',
  paying: 'bg-green-100 text-green-700',
};
const FILTER_LABEL: Record<RetailStageFilter, string> = { region: 'Region', tier: 'Tier', delivery: 'Delivery' };

export function StageBadge({ stage }: { stage: RetailStage }) {
  return (
    <span data-testid="stage-badge" className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${STAGE_STYLE[stage]}`}>
      {STAGE_LABEL[stage]}
    </span>
  );
}

export function QMAdminRetailLocations({ tabs, footer }: { tabs?: ReactNode; footer?: ReactNode } = {}) {
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('prospect');
  const [result, setResult] = useState<AdminRetailStagePage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<Partial<Record<RetailStageFilter, string>>>({});
  const [page, setPage] = useState(1);
  const stores = result?.stores ?? [];
  // Filters belong to the Prospect tab (the store master's columns).
  const activeFilters = tab === 'prospect' ? filters : {};
  const filterKey = JSON.stringify(activeFilters);

  const [newName, setNewName] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newState, setNewState] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Search runs on the server (name or city), a moment after typing stops.
  useEffect(() => {
    let live = true;
    const t = setTimeout(async () => {
      setLoading(true);
      const res = await getAdminRetailLocationStages({ stage: tab, q: search, filters: activeFilters, page });
      if (!live) return;
      if (res.data) {
        setResult(res.data);
        setError(null);
      } else {
        setError(res.error || 'Failed to load');
      }
      setLoading(false);
    }, search ? 250 : 0);
    return () => {
      live = false;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, tab, filterKey, page]);

  function pickTab(next: Tab) {
    setTab(next);
    setPage(1);
  }

  function pickFilter(key: RetailStageFilter, value: string) {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  }

  const narrowed = !!search || tab !== 'all' || Object.values(activeFilters).some(Boolean);
  const pages = result ? Math.max(1, Math.ceil(result.total / result.per)) : 1;

  const canCreate = !!(newName.trim() && newCity.trim() && newState.trim());

  async function handleCreate() {
    if (!canCreate || creating) return;
    setCreating(true);
    setCreateError(null);
    const res = await createAdminRetailLocation({
      name: newName.trim(),
      city: newCity.trim(),
      state: newState.trim(),
    });
    setCreating(false);
    if (res.data) {
      navigate(`/qm-admin/retail-locations/${res.data.id}`);
    } else {
      setCreateError(res.error || 'Failed to create');
    }
  }

  return (
    <div className={ADMIN_PAGE_FRAME} style={ADMIN_PAGE_FRAME_STYLE}>
      <h1
        className="text-2xl font-bold text-[#2A2A2A] mb-6"
        style={{ fontFamily: "'Playfair Display', serif" }}
      >
        Retail
      </h1>

      {tabs}

      {/* New store: a name, a city and a state. The rest is on its page. */}
      <div className="flex flex-wrap items-center gap-2 mb-6">
        <Input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
          placeholder="New store name…"
          aria-label="New store name"
          className="max-w-xs"
        />
        <Input
          value={newCity}
          onChange={(e) => setNewCity(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
          placeholder="City"
          aria-label="City"
          className="max-w-[10rem]"
        />
        <Input
          value={newState}
          onChange={(e) => setNewState(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
          placeholder="State"
          aria-label="State"
          maxLength={2}
          className="max-w-[5rem]"
        />
        <Button
          onClick={handleCreate}
          disabled={creating || !canCreate}
          className="bg-[#A5CFDD] hover:bg-[#7FAEC2] text-white flex items-center gap-1.5"
        >
          <Plus size={15} />
          {creating ? 'Adding…' : 'New store'}
        </Button>
        {createError && <span role="alert" className="basis-full text-xs text-red-500">{createError}</span>}
      </div>

      {/* Stage tabs (S6), each with its count over every retail row. */}
      <div role="tablist" aria-label="Stages" className="flex flex-wrap gap-1 mb-4 border-b border-gray-200">
        {STAGE_TABS.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => pickTab(t.key)}
            className={`px-3 py-1.5 text-sm -mb-px border-b-2 ${
              tab === t.key ? 'border-[#7FAEC2] text-[#2A2A2A] font-medium' : 'border-transparent text-gray-500 hover:text-[#2A2A2A]'
            }`}
          >
            {t.label}
            <span data-testid={`tab-count-${t.key}`} className="ml-1.5 text-xs text-gray-400">
              {result ? result.counts[t.key].toLocaleString() : ''}
            </span>
          </button>
        ))}
      </div>

      {tab === 'prospect' && (
        <div className="flex flex-wrap items-center gap-2 mb-4">
          {RETAIL_STAGE_FILTERS.map((key) => (
            <select
              key={key}
              aria-label={FILTER_LABEL[key]}
              value={filters[key] ?? ''}
              onChange={(e) => pickFilter(key, e.target.value)}
              className="border border-gray-200 rounded-md px-2 py-1.5 text-sm bg-white"
            >
              <option value="">{`Any ${FILTER_LABEL[key].toLowerCase()}`}</option>
              {(result?.filters[key] ?? []).map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          ))}
        </div>
      )}

      <div className="flex items-center gap-3 mb-4">
        <div className="relative max-w-sm flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by name or city…"
            aria-label="Search retail locations"
            className="pl-9"
          />
        </div>
        <span className="text-xs text-gray-400">{(result?.total ?? 0).toLocaleString()} stores</span>
      </div>

      {loading && stores.length === 0 && <p className="text-sm text-gray-400 py-8">Loading…</p>}
      {error && <p className="text-sm text-red-500 py-8">{error}</p>}

      {!loading && !error && stores.length === 0 && (
        <div className="text-center py-16 text-gray-400">
          <p className="text-lg font-medium">{narrowed ? 'No stores match.' : 'No stores yet.'}</p>
          {!narrowed && <p className="text-sm mt-1">Add one above with its name, city and state.</p>}
        </div>
      )}

      {stores.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50">
                <TableHead>Name</TableHead>
                <TableHead>City</TableHead>
                <TableHead>State</TableHead>
                <TableHead>Group</TableHead>
                <TableHead>Stage</TableHead>
                <TableHead>Live</TableHead>
                <TableHead>Region</TableHead>
                <TableHead>Tier</TableHead>
                <TableHead>Delivery</TableHead>
                <TableHead>Catalog</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {stores.map((s) => (
                <TableRow key={s.id} className="hover:bg-gray-50">
                  <TableCell className="font-medium">
                    <Link to={`/qm-admin/retail-locations/${s.id}`} className="text-[#2A2A2A] hover:text-[#7FAEC2] hover:underline">
                      {s.name}
                    </Link>
                  </TableCell>
                  <TableCell className="text-sm text-gray-600">{s.city || '-'}</TableCell>
                  <TableCell className="text-sm text-gray-600">{s.state || '-'}</TableCell>
                  <TableCell className="text-sm text-gray-600">{s.restaurant_group?.name || '-'}</TableCell>
                  <TableCell><StageBadge stage={s.stage} /></TableCell>
                  <TableCell className="text-sm text-gray-600">{s.live ? 'Live' : '-'}</TableCell>
                  <TableCell className="text-sm text-gray-600">{s.region || '-'}</TableCell>
                  <TableCell className="text-sm text-gray-600">{s.tier || '-'}</TableCell>
                  <TableCell className="text-sm text-gray-600">{s.delivery || '-'}</TableCell>
                  <TableCell className="text-sm text-gray-600">{s.catalog_id ? 'Set' : 'None yet'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {pages > 1 && (
        <div className="flex items-center justify-end gap-3 mt-3 text-sm">
          <Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>
            Previous
          </Button>
          <span data-testid="page-of" className="text-gray-500">{`Page ${page} of ${pages}`}</span>
          <Button variant="outline" size="sm" disabled={page >= pages || loading} onClick={() => setPage((p) => p + 1)}>
            Next
          </Button>
        </div>
      )}

      {footer}
    </div>
  );
}
