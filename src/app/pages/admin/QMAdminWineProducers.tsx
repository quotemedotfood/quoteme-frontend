// QM admin Producers (Moose 2026-11-23, QuoteMe #1042; one page with
// Duplicates since 2026-12-21; Companies dropped 2026-12-22, it held stores).
// The producer rows of brands, wine and liquor, each a link to its page. Moose ticks "Everywhere" on a brand a shopper finds in any Colorado
// grocery or chain liquor store, and checks the list here. No rank: yes or no.
//
// Reads GET /api/v1/admin/wine_producers (?q, ?everywhere, ?page, ?sort, ?dir).
// Writes PATCH /api/v1/admin/wine_producers/:id { everywhere }.
import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { Input } from '../../components/ui/input';
import { Button } from '../../components/ui/button';
import {
  getAdminWineProducers,
  setAdminWineProducerEverywhere,
  AdminWineProducer,
  type AdminWineProducerSort,
} from '../../services/adminApi';
import { ADMIN_PAGE_FRAME, ADMIN_PAGE_FRAME_STYLE } from '../../components/admin/adminPageFrame';

type Show = 'all' | 'yes' | 'no';
const SHOW_LABELS: Record<Show, string> = { all: 'All', yes: 'Everywhere', no: 'Not everywhere' };

export function QMAdminWineProducers({ tabs }: { tabs?: ReactNode } = {}) {
  const [rows, setRows] = useState<AdminWineProducer[]>([]);
  const [total, setTotal] = useState(0);
  const [everywhereTotal, setEverywhereTotal] = useState(0);
  const [perPage, setPerPage] = useState(50);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [show, setShow] = useState<Show>('all');
  const [sort, setSort] = useState<AdminWineProducerSort>('name');
  const [dir, setDir] = useState<'asc' | 'desc'>('asc');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const call = useRef(0);

  async function load(nextPage = page) {
    const mine = ++call.current;
    setLoading(true);
    const res = await getAdminWineProducers({ q, everywhere: show, page: nextPage, sort, dir });
    if (mine !== call.current) return; // a newer search answered first
    setLoading(false);
    if (res.data) {
      setRows(res.data.producers);
      setTotal(res.data.total);
      setEverywhereTotal(res.data.everywhere_total);
      setPerPage(res.data.per_page);
      setError(null);
    } else {
      setError(res.error || 'Failed to load');
    }
  }

  useEffect(() => {
    const t = setTimeout(() => { setPage(1); load(1); }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, show, sort, dir]);

  async function toggle(p: AdminWineProducer) {
    if (saving) return;
    setSaving(p.id);
    setRowError(null);
    const res = await setAdminWineProducerEverywhere(p.id, !p.everywhere);
    setSaving(null);
    if (res.data) {
      const next = res.data;
      setRows((rs) => rs.map((r) => (r.id === next.id ? next : r)));
      setEverywhereTotal((n) => n + (next.everywhere ? 1 : -1));
    } else {
      setRowError(`${p.name}: ${res.error || 'not saved'}`);
    }
  }

  // Sorted by the server, over every producer, not the 50 on screen. Wines
  // start with the most.
  function sortBy(field: AdminWineProducerSort) {
    if (field === sort) setDir(dir === 'asc' ? 'desc' : 'asc');
    else { setSort(field); setDir(field === 'wines' ? 'desc' : 'asc'); }
  }
  const sortHead = (field: AdminWineProducerSort, label: string, right = false) => {
    const Icon = sort !== field ? ArrowUpDown : dir === 'asc' ? ArrowUp : ArrowDown;
    return (
      <th
        aria-sort={sort !== field ? 'none' : dir === 'asc' ? 'ascending' : 'descending'}
        className={`px-4 py-2 font-medium text-gray-600 text-xs ${right ? 'text-right' : 'text-left'}`}
      >
        <button type="button" className="inline-flex items-center gap-1 text-xs font-medium hover:text-[#2A2A2A]" onClick={() => sortBy(field)}>
          {label} <Icon size={14} aria-hidden className={sort === field ? '' : 'text-gray-300'} />
        </button>
      </th>
    );
  };

  const pages = Math.max(1, Math.ceil(total / perPage));
  const go = (n: number) => { setPage(n); load(n); };

  return (
    <div className={ADMIN_PAGE_FRAME} style={ADMIN_PAGE_FRAME_STYLE}>
      <h1 className="text-2xl font-bold text-[#2A2A2A] mb-6" style={{ fontFamily: "'Playfair Display', serif" }}>
        Producers
      </h1>

      {tabs}

      <p className="text-sm text-gray-500 mb-6 max-w-2xl">
        Every wine and liquor producer in our corpus. Tick <strong>Everywhere</strong> on a brand a shopper finds in any Colorado grocery or chain liquor store. Open one to see its products, stores, and logins. Stores are on the Retail page.
      </p>

      <div className="flex flex-wrap items-center gap-2 mb-3">
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search producers…"
          aria-label="Search producers"
          className="max-w-xs"
        />
        <span className="text-xs text-gray-500 ml-auto" data-testid="wine-producers-counts">
          {total.toLocaleString()} shown · {everywhereTotal.toLocaleString()} ticked everywhere
        </span>
      </div>

      {rowError && <p role="alert" className="text-xs text-red-500 mb-2">{rowError}</p>}
      {error && <p className="text-sm text-red-500 py-4" role="alert">{error}</p>}
      {loading && rows.length === 0 && <p className="text-sm text-gray-400 py-8">Loading…</p>}
      {!loading && !error && rows.length === 0 && <p className="text-sm text-gray-400 py-8">No producers match.</p>}

      {(rows.length > 0 || show !== 'all') && !error && (
        <div className="bg-white border border-gray-200 rounded-lg overflow-x-auto max-w-3xl">
          <table className="w-full text-sm" data-testid="wine-producers">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-2 font-medium text-gray-600 text-xs">
                  <label className="flex items-center gap-2 text-xs font-medium">
                    Everywhere
                    <select
                      aria-label="Filter by Everywhere"
                      value={show}
                      onChange={(e) => setShow(e.target.value as Show)}
                      className="border border-gray-200 rounded-md px-2 py-1 text-xs font-normal bg-white"
                    >
                      {(Object.keys(SHOW_LABELS) as Show[]).map((k) => <option key={k} value={k}>{SHOW_LABELS[k]}</option>)}
                    </select>
                  </label>
                </th>
                {sortHead('name', 'Name')}
                {sortHead('wines', 'Wines and liquors', true)}
                <th className="text-left px-4 py-2 font-medium text-gray-600 text-xs">Id</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className="border-t border-gray-100">
                  <td className="px-4 py-2">
                    <input
                      type="checkbox"
                      checked={p.everywhere}
                      disabled={saving === p.id}
                      onChange={() => toggle(p)}
                      aria-label={`Everywhere: ${p.name}`}
                      className="h-4 w-4 accent-[#7FAEC2]"
                    />
                  </td>
                  <td className="px-4 py-2 font-medium">
                    <Link to={`/qm-admin/brands/${p.id}`} className="text-[#2A2A2A] hover:text-[#7FAEC2] hover:underline">{p.name}</Link>
                  </td>
                  <td className="px-4 py-2 text-right">{p.wines.toLocaleString()}</td>
                  <td className="px-4 py-2 font-mono text-xs text-gray-400">{p.id}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <div className="flex items-center gap-2 mt-3 text-xs text-gray-600">
          <Button size="sm" variant="outline" className="h-7 text-xs" disabled={page <= 1 || loading} onClick={() => go(page - 1)}>Previous</Button>
          <span>Page {page} of {pages}</span>
          <Button size="sm" variant="outline" className="h-7 text-xs" disabled={page >= pages || loading} onClick={() => go(page + 1)}>Next</Button>
        </div>
      )}
    </div>
  );
}
