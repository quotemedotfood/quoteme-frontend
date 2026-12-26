import type { ReactNode } from 'react';
import { useState, useEffect } from 'react';
import { Link } from 'react-router';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../../components/ui/table';
import { getWineAsks, type WineAsk, type WineAskOutcome, type WineAskSort, type WineAsksPage } from '../../services/adminApi';
import { AdminEmptyState } from './_adminEmptyState';
import { ADMIN_PAGE_FRAME, ADMIN_PAGE_FRAME_STYLE } from '../../components/admin/adminPageFrame';

// REVIEW QUEUE > ASKED FOR, NOT CARRIED (Moose 2026-12-18: "I want to know
// what people are asking for that we can't find"). One row per store and wine,
// with a count. Read only. WRITER of the rows: QuoteMe Pairme::WineAskLog.
// READER: this, through Api::V1::Admin::WineAsksController.

const PER_PAGE = 50;

const COLUMNS: Array<{ sort: WineAskSort; label: string }> = [
  { sort: 'wine', label: 'Asked for' },
  { sort: 'store', label: 'Store' },
  { sort: 'count', label: 'Times asked' },
  { sort: 'first_seen', label: 'First asked' },
  { sort: 'last_seen', label: 'Last asked' },
];

const OUTCOMES: Record<WineAskOutcome, string> = {
  not_carried: 'Not carried',
  producer_only: 'Has the producer, not this wine',
};

const SELECT = 'border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white text-[#4F4F4F]';

function formatDate(d: string | null): string {
  if (!d) return '-';
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function askedFor(a: WineAsk): string {
  return [a.asked.producer, a.asked.cuvee].filter(Boolean).join(' ') || 'A wine with no name';
}

export function QMAdminWineAsks({ tabs }: { tabs?: ReactNode } = {}) {
  const [data, setData] = useState<WineAsksPage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<WineAskSort>('count');
  const [dir, setDir] = useState<'asc' | 'desc'>('desc');
  const [outcome, setOutcome] = useState<WineAskOutcome | ''>('');
  const [storeId, setStoreId] = useState('');

  useEffect(() => {
    // An answer to an older question never replaces a newer one.
    let live = true;
    setLoading(true);
    getWineAsks({ page, per_page: PER_PAGE, sort, dir, outcome: outcome || undefined, store_id: storeId || undefined }).then((res) => {
      if (!live) return;
      if (res.data) { setData(res.data); setError(null); } else setError(res.error || 'Failed to load');
      setLoading(false);
    });
    return () => { live = false; };
  }, [page, sort, dir, outcome, storeId]);

  function sortBy(next: WineAskSort) {
    if (next === sort) setDir(dir === 'asc' ? 'desc' : 'asc');
    else { setSort(next); setDir(next === 'wine' || next === 'store' ? 'asc' : 'desc'); }
    setPage(1);
  }

  return (
    <div className={ADMIN_PAGE_FRAME} style={ADMIN_PAGE_FRAME_STYLE}>
      <h1 className="text-2xl font-bold text-[#2A2A2A] mb-6" style={{ fontFamily: "'Playfair Display', serif" }}>
        Review queue
      </h1>

      {tabs}

      <p className="text-sm text-gray-500 mb-6">
        Wines shoppers asked a store for on PairIt that the store does not carry. One row per store and wine.
      </p>

      <div className="flex flex-wrap items-center gap-3 mb-5">
        <select aria-label="Store" className={SELECT} value={storeId} onChange={(e) => { setStoreId(e.target.value); setPage(1); }}>
          <option value="">All stores</option>
          {(data?.stores ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select aria-label="What the store has" className={SELECT} value={outcome} onChange={(e) => { setOutcome(e.target.value as WineAskOutcome | ''); setPage(1); }}>
          <option value="">Any answer</option>
          {Object.entries(OUTCOMES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        {data && !error && <span className="text-xs text-gray-400 ml-auto">{data.total_count} asked for</span>}
      </div>

      {loading && <p className="text-sm text-gray-400 py-8">Loading...</p>}
      {!loading && error && <p className="text-sm text-red-500 py-8">{error}</p>}
      {!loading && !error && data?.rows.length === 0 && <AdminEmptyState label="asks" />}

      {!loading && !error && data && data.rows.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50">
                  {COLUMNS.map((c) => (
                    <TableHead key={c.sort} aria-sort={sort !== c.sort ? 'none' : dir === 'asc' ? 'ascending' : 'descending'}>
                      <button type="button" className="flex items-center gap-1" onClick={() => sortBy(c.sort)}>
                        {c.label}
                        {sort !== c.sort ? <ArrowUpDown size={14} className="text-gray-300" /> : dir === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
                      </button>
                    </TableHead>
                  ))}
                  <TableHead>What the store has</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.rows.map((a) => {
                  const more = [a.asked.grape, a.asked.place].filter(Boolean).join(', ');
                  return (
                    <TableRow key={a.id} data-testid={`wine-ask-${a.id}`}>
                      <TableCell>
                        {a.beverage ? (
                          <Link to={`/qm-admin/beverages/wines/${a.beverage.id}`} className="text-sm font-medium text-[#2A2A2A] hover:text-[#7FAEC2] hover:underline">
                            {askedFor(a)}
                          </Link>
                        ) : (
                          <span className="text-sm font-medium text-[#2A2A2A]">{askedFor(a)}</span>
                        )}
                        {more && <div className="text-xs text-gray-400">{more}</div>}
                      </TableCell>
                      <TableCell className="text-sm">
                        {a.store ? (
                          <Link to={`/qm-admin/retail-locations/${a.store.id}`} className="text-[#2A2A2A] hover:text-[#7FAEC2] hover:underline">{a.store.name}</Link>
                        ) : (
                          <span className="text-gray-400">Store no longer listed</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-[#2A2A2A]">{a.count}</TableCell>
                      <TableCell className="text-sm text-gray-500 whitespace-nowrap">{formatDate(a.first_seen)}</TableCell>
                      <TableCell className="text-sm text-gray-500 whitespace-nowrap">{formatDate(a.last_seen)}</TableCell>
                      <TableCell className="text-sm text-gray-600">{OUTCOMES[a.outcome as WineAskOutcome] ?? a.outcome}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {!loading && !error && data && data.total_pages > 1 && (
        <div className="flex items-center justify-end gap-2 mt-4">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
          <span className="text-xs text-gray-500">Page {data.page} of {data.total_pages}</span>
          <Button variant="outline" size="sm" disabled={page >= data.total_pages} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      )}
    </div>
  );
}
