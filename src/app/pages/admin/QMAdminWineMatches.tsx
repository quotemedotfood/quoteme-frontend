import type { ReactNode } from 'react';
import { useState, useEffect, useCallback, Fragment } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ArrowDown, ArrowUp, Check, Shuffle, X, Search } from 'lucide-react';
import { Checkbox } from '../../components/ui/checkbox';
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
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from '../../components/ui/alert-dialog';
import {
  getWineMatchSubmissions,
  approveWineMatch,
  bulkApproveWineMatches,
  relinkWineMatch,
  rejectWineMatch,
  getAdminBeverages,
  type WineMatchSubmission,
  type WineMatchStatus,
  type AdminBeverageRow,
} from '../../services/adminApi';
import { AdminEmptyState } from './_adminEmptyState';
import { ADMIN_PAGE_FRAME, ADMIN_PAGE_FRAME_STYLE } from '../../components/admin/adminPageFrame';
import { colorLabel } from './_beverageLabels';
import { announceReviewQueueChanged } from '../../components/admin/ReviewQueueBadges';
import { MATCH_REASONS, reasonChips } from './_matchReasons';

// BEVERAGES > REVIEW MATCHES (Moose, 2026-10-27). The wine match queue:
// every row is a link Beverages::Resolver already made and flagged. Reader and
// writer of QuoteMe Api::V1::Admin::WineMatchSubmissionsController.
//   Approve: the link stands.
//   Relink:  the source row moves to the beverage picked here.
//   Reject:  the source row is unlinked; the submission is archived.
//   Approve selected: the ticked rows on this page, by id (Moose 2026-12-28).
//   A row the server skips stays, and the page says why.
// Drinks most stores carry come first. The table fits the screen: fixed
// columns that wrap, icon buttons, and short reasons.
// QM admins only (the layout and the server both enforce it).

const PER_PAGE_CHOICES = [25, 50, 100, 250];
const ICON_BUTTON = 'h-8 w-8 p-0';
const RELINK_SEARCH_DEBOUNCE_MS = 300;

// Moose 2026-12-22: filter by wine or liquor. The values are the server's
// beverage kinds; "spirit" is what the page calls liquor.
const KIND_FILTERS: Array<{ value: string; label: string }> = [
  { value: '', label: 'All drinks' },
  { value: 'wine', label: 'Wine' },
  { value: 'spirit', label: 'Liquor' },
  { value: 'beer', label: 'Beer' },
  { value: 'sake', label: 'Sake' },
  { value: 'cider', label: 'Cider' },
  { value: 'other', label: 'Other' },
];

const STATUS_TABS: Array<{ value: WineMatchStatus; label: string }> = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'archived', label: 'Rejected' },
];

function formatDate(d: string | null | undefined): string {
  if (!d) return '-';
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function text(v: unknown): string {
  return v == null ? '' : String(v).trim();
}

// What the flagged row said, in its own words. A list row carries producer,
// wine name and vintage; a catalog product carries its product name and item
// number.
export function sourceSummary(s: WineMatchSubmission): { line: string; detail: string } {
  const raw = s.source_data.raw || {};
  if (s.source_data.source_table === 'products') {
    return {
      line: text(raw.product_name) || text(raw.brand) || 'Catalog product',
      detail: ['Catalog', text(raw.item_number) && `item ${text(raw.item_number)}`, text(raw.unit_size)].filter(Boolean).join(', '),
    };
  }
  const line = [raw.producer, raw.wine_name, raw.vintage].map(text).filter(Boolean).join(' ');
  const where = raw.pairme_capture_id ? 'Diner photo' : 'Restaurant list';
  return {
    line: line || 'List row',
    detail: [where, text(raw.list_section), text(raw.color), text(raw.region)].filter(Boolean).join(', '),
  };
}

export function QMAdminWineMatches({ tabs }: { tabs?: ReactNode } = {}) {
  const [status, setStatus] = useState<WineMatchStatus>('pending');
  const [kind, setKind] = useState('');
  const [reason, setReason] = useState('');
  const [only, setOnly] = useState(true);
  const [perPage, setPerPage] = useState(50);
  const [sort, setSort] = useState<'stores' | 'submitted'>('stores');
  const [dir, setDir] = useState<'asc' | 'desc'>('desc');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkNote, setBulkNote] = useState<string | null>(null);
  // ?beverage=<id>: a drink's "Needs review" badge opens on its own matches.
  const [searchParams, setSearchParams] = useSearchParams();
  const beverageId = searchParams.get('beverage') || '';
  const [rows, setRows] = useState<WineMatchSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ page: 1, per_page: 50, total_count: 0, total_pages: 0 });
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rowError, setRowError] = useState<Record<string, string>>({});
  const [confirmReject, setConfirmReject] = useState<WineMatchSubmission | null>(null);

  // The relink picker: one open at a time.
  const [relinkFor, setRelinkFor] = useState<string | null>(null);
  const [relinkQuery, setRelinkQuery] = useState('');
  const [relinkResults, setRelinkResults] = useState<AdminBeverageRow[]>([]);
  const [relinkSearching, setRelinkSearching] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    // Only rows on screen can be ticked.
    setPicked(new Set());
    const res = await getWineMatchSubmissions({
      status, page, per_page: perPage, sort, dir,
      kind: kind || undefined, beverage_id: beverageId || undefined,
      reason: reason || undefined, only: reason ? only : undefined,
    });
    if (res.data) {
      setRows(res.data.rows);
      // The last page can empty as rows are decided.
      if (res.data.rows.length === 0 && page > 1) setPage(Math.min(page - 1, Math.max(1, res.data.total_pages)));
      setMeta({
        page: res.data.page,
        per_page: res.data.per_page,
        total_count: res.data.total_count,
        total_pages: res.data.total_pages,
      });
      setError(null);
    } else {
      setError(res.error || 'Failed to load');
    }
    setLoading(false);
  }, [status, page, perPage, sort, dir, kind, beverageId, reason, only]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!relinkFor || relinkQuery.trim().length < 2) {
      setRelinkResults([]);
      return;
    }
    let live = true;
    const timer = setTimeout(async () => {
      setRelinkSearching(true);
      const res = await getAdminBeverages({ page: 1, per_page: 10, q: relinkQuery.trim() });
      if (!live) return;
      setRelinkResults(res.data?.rows ?? []);
      setRelinkSearching(false);
    }, RELINK_SEARCH_DEBOUNCE_MS);
    return () => { live = false; clearTimeout(timer); };
  }, [relinkFor, relinkQuery]);

  // A decided row leaves the pending list; the count follows it.
  function settle(id: string) {
    setRows((prev) => prev.filter((r) => r.id !== id));
    setMeta((m) => ({ ...m, total_count: Math.max(0, m.total_count - 1) }));
    setRelinkFor((cur) => (cur === id ? null : cur));
    setPicked((prev) => { const next = new Set(prev); next.delete(id); return next; });
    announceReviewQueueChanged();
    // The last row on the page went and more wait: read the next ones.
    if (rows.length === 1 && meta.total_count > 1) load();
  }

  // Every filter, sort, and page size starts again at page 1.
  function change(apply: () => void) {
    apply();
    setPage(1);
    setRelinkFor(null);
    setBulkNote(null);
  }

  // A new column starts with the most stores, or the longest wait.
  function sortBy(column: 'stores' | 'submitted') {
    change(() => {
      if (sort === column) setDir(dir === 'desc' ? 'asc' : 'desc');
      else setDir(column === 'stores' ? 'desc' : 'asc');
      setSort(column);
    });
  }

  function togglePick(id: string) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  async function approvePicked() {
    const ids = rows.map((r) => r.id).filter((id) => picked.has(id));
    if (ids.length === 0) return;
    setBulkBusy(true);
    setBulkNote(null);
    const res = await bulkApproveWineMatches(ids);
    setBulkBusy(false);
    if (!res.data) {
      setBulkNote(`Nothing was approved. ${res.error || 'That did not go through.'}`);
      return;
    }
    const { approved, skipped } = res.data;
    const why = [...new Set(skipped.map((s) => s.reason))].join('; ');
    setBulkNote(`Approved ${approved.length}.${skipped.length > 0 ? ` Skipped ${skipped.length}: ${why}.` : ''}`);
    announceReviewQueueChanged();
    load();
  }

  async function act(id: string, call: () => ReturnType<typeof approveWineMatch>) {
    setBusyId(id);
    setRowError((prev) => { const next = { ...prev }; delete next[id]; return next; });
    const res = await call();
    setBusyId(null);
    if (res.data) settle(id);
    else setRowError((prev) => ({ ...prev, [id]: res.error || 'That did not go through' }));
  }

  function openRelink(s: WineMatchSubmission) {
    if (relinkFor === s.id) {
      setRelinkFor(null);
      return;
    }
    setRelinkFor(s.id);
    setRelinkQuery(s.beverage?.name || '');
    setRelinkResults([]);
  }

  const pendingView = status === 'pending';
  const allPicked = rows.length > 0 && rows.every((r) => picked.has(r.id));
  const columns = pendingView ? 7 : 6;

  return (
    <div className={ADMIN_PAGE_FRAME} style={ADMIN_PAGE_FRAME_STYLE}>
      <h1 className="text-2xl font-bold text-[#2A2A2A] mb-6" style={{ fontFamily: "'Playfair Display', serif" }}>
        Review queue
      </h1>

      {tabs}

      <p className="text-sm text-gray-500 mb-6">
        Links between a list row or catalog product and a beverage that were flagged when they were made.
        Approve keeps the link, Relink moves the row to another beverage, Reject unlinks it.
      </p>

      <div className="flex flex-wrap items-center gap-2 mb-5" role="tablist" aria-label="Status">
        {STATUS_TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            role="tab"
            aria-selected={status === t.value}
            data-testid={`wine-match-tab-${t.value}`}
            onClick={() => change(() => setStatus(t.value))}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
              status === t.value ? 'bg-[#7FAEC2] text-white' : 'text-[#4F4F4F] bg-gray-100 hover:bg-gray-200'
            }`}
          >
            {t.label}
          </button>
        ))}
        <select
          value={kind}
          onChange={(e) => change(() => setKind(e.target.value))}
          aria-label="Kind of drink"
          className="border border-gray-200 rounded-lg px-2 py-1 text-xs bg-white text-[#4F4F4F]"
        >
          {KIND_FILTERS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
        </select>
        <select
          value={reason}
          onChange={(e) => change(() => setReason(e.target.value))}
          aria-label="Why it was flagged"
          className="border border-gray-200 rounded-lg px-2 py-1 text-xs bg-white text-[#4F4F4F]"
        >
          <option value="">Any reason</option>
          {MATCH_REASONS.map((r) => <option key={r.code} value={r.code}>{r.label}</option>)}
        </select>
        {reason && (
          <label className="flex items-center gap-1.5 text-xs text-[#4F4F4F]">
            <Checkbox checked={only} onCheckedChange={(v) => change(() => setOnly(v === true))} aria-label="Only this reason" />
            Only this reason
          </label>
        )}
        <select
          value={perPage}
          onChange={(e) => change(() => setPerPage(Number(e.target.value)))}
          aria-label="Rows per page"
          className="border border-gray-200 rounded-lg px-2 py-1 text-xs bg-white text-[#4F4F4F]"
        >
          {PER_PAGE_CHOICES.map((n) => <option key={n} value={n}>{n} per page</option>)}
        </select>
        {beverageId && (
          <button
            type="button"
            onClick={() => change(() => setSearchParams({}))}
            className="px-3 py-1.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800 hover:bg-amber-200"
          >
            Only one drink. Show all
          </button>
        )}
        <span className="text-xs text-gray-400 ml-2" data-testid="wine-match-count">
          {meta.total_count} {pendingView ? 'waiting' : 'matches'}
        </span>
        {pendingView && (
          <Button
            size="sm"
            className="ml-auto text-xs"
            disabled={picked.size === 0 || bulkBusy || loading}
            data-testid="wine-match-bulk-approve"
            onClick={approvePicked}
          >
            <Check size={14} className="mr-1" />
            {bulkBusy ? 'Approving...' : picked.size > 0 ? `Approve ${picked.size} selected` : 'Approve selected'}
          </Button>
        )}
      </div>

      {bulkNote && <p role="status" className="text-sm text-[#4F4F4F] mb-4">{bulkNote}</p>}

      {loading && <p className="text-sm text-gray-400 py-8">Loading...</p>}
      {error && <p className="text-sm text-red-500 py-8">{error}</p>}
      {!loading && !error && rows.length === 0 && <AdminEmptyState label="matches" />}

      {!loading && !error && rows.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div>
            <Table className="table-fixed [&_td]:whitespace-normal [&_td]:break-words [&_th]:whitespace-normal">
              <TableHeader>
                <TableRow className="bg-gray-50">
                  {pendingView && (
                    <TableHead className="w-10">
                      <Checkbox
                        checked={allPicked}
                        onCheckedChange={() => setPicked(allPicked ? new Set() : new Set(rows.map((r) => r.id)))}
                        aria-label="Select all on this page"
                      />
                    </TableHead>
                  )}
                  <TableHead>The row said</TableHead>
                  <TableHead>Linked to</TableHead>
                  <TableHead className="w-20" aria-sort={sort !== 'stores' ? 'none' : dir === 'asc' ? 'ascending' : 'descending'}>
                    <button type="button" className="flex items-center gap-1" onClick={() => sortBy('stores')}>
                      Stores {sort === 'stores' && (dir === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />)}
                    </button>
                  </TableHead>
                  <TableHead className="w-[18%]">Why flagged</TableHead>
                  <TableHead className="hidden lg:table-cell w-28" aria-sort={sort !== 'submitted' ? 'none' : dir === 'asc' ? 'ascending' : 'descending'}>
                    <button
                      type="button"
                      className="flex items-center gap-1"
                      onClick={() => sortBy('submitted')}
                    >
                      Submitted {sort === 'submitted' && (dir === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />)}
                    </button>
                  </TableHead>
                  <TableHead className="w-28 text-right">{pendingView ? 'Actions' : 'Decision'}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((s) => {
                  const src = sourceSummary(s);
                  const reasons = reasonChips(s.source_data.reasons, s.reason_codes);
                  const busy = busyId === s.id || bulkBusy;
                  return (
                    <Fragment key={s.id}>
                      <TableRow className="hover:bg-gray-50" data-testid={`wine-match-row-${s.id}`}>
                        {pendingView && (
                          <TableCell>
                            <Checkbox
                              checked={picked.has(s.id)}
                              onCheckedChange={() => togglePick(s.id)}
                              aria-label={`Select ${src.line}`}
                              data-testid={`wine-match-pick-${s.id}`}
                            />
                          </TableCell>
                        )}
                        <TableCell>
                          <div className="text-sm text-[#2A2A2A]">{src.line}</div>
                          {src.detail && <div className="text-xs text-gray-400">{src.detail}</div>}
                        </TableCell>
                        <TableCell>
                          {s.beverage ? (
                            <>
                              <Link
                                to={`/qm-admin/beverages/wines/${s.beverage.id}`}
                                className="text-sm font-medium text-[#2A2A2A] hover:text-[#7FAEC2] hover:underline"
                              >
                                {s.beverage.name}
                              </Link>
                              <div className="text-xs text-gray-400">
                                {[s.beverage.brand?.name, s.beverage.color && colorLabel(s.beverage.color)].filter(Boolean).join(', ')}
                              </div>
                            </>
                          ) : (
                            <span className="text-sm text-gray-400">Not linked</span>
                          )}
                        </TableCell>
                        <TableCell className="text-sm text-gray-600">{s.store_count ?? '-'}</TableCell>
                        <TableCell className="text-sm text-gray-600">
                          {reasons.length > 0 ? (
                            <ul className="flex flex-wrap gap-1">
                              {reasons.map((r) => (
                                <li key={r.label} title={r.title} className="px-2 py-0.5 rounded-full bg-gray-100 text-xs">{r.label}</li>
                              ))}
                            </ul>
                          ) : (
                            <span className="text-gray-300">-</span>
                          )}
                        </TableCell>
                        <TableCell className="hidden lg:table-cell text-sm text-gray-500">{formatDate(s.submitted_at)}</TableCell>
                        <TableCell className="text-right">
                          {pendingView ? (
                            <div className="flex items-center justify-end">
                              <Button
                                variant="ghost"
                                size="sm"
                                className={`${ICON_BUTTON} text-green-700 hover:text-green-800`}
                                title="Approve"
                                disabled={busy}
                                aria-label={`Approve the link to ${s.beverage?.name || 'this beverage'}`}
                                data-testid={`wine-match-approve-${s.id}`}
                                onClick={() => act(s.id, () => approveWineMatch(s.id))}
                              >
                                <Check size={16} />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className={`${ICON_BUTTON} text-[#7FAEC2] hover:text-[#6A9AB0]`}
                                title="Relink"
                                disabled={busy}
                                aria-expanded={relinkFor === s.id}
                                aria-label={`Relink ${src.line} to another beverage`}
                                data-testid={`wine-match-relink-${s.id}`}
                                onClick={() => openRelink(s)}
                              >
                                <Shuffle size={16} />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className={`${ICON_BUTTON} text-red-600 hover:text-red-700`}
                                title="Reject"
                                disabled={busy}
                                aria-label={`Reject the link from ${src.line}`}
                                data-testid={`wine-match-reject-${s.id}`}
                                onClick={() => setConfirmReject(s)}
                              >
                                <X size={16} />
                              </Button>
                            </div>
                          ) : (
                            <div className="text-xs text-gray-500">
                              {s.status === 'archived' ? 'Rejected' : 'Approved'} {formatDate(s.reviewed_at)}
                              {s.source_data.relinked_from && <div>Relinked</div>}
                              {s.review_notes && <div className="text-gray-400">{s.review_notes}</div>}
                            </div>
                          )}
                          {rowError[s.id] && <div className="text-xs text-red-500 mt-1">{rowError[s.id]}</div>}
                        </TableCell>
                      </TableRow>
                      {relinkFor === s.id && (
                        <TableRow className="bg-gray-50" data-testid={`wine-match-relink-panel-${s.id}`}>
                          <TableCell colSpan={columns}>
                            <div className="flex flex-col gap-2 max-w-xl">
                              <label className="text-xs text-gray-500" htmlFor={`relink-q-${s.id}`}>
                                Move this row to which beverage?
                              </label>
                              <div className="relative">
                                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                <Input
                                  id={`relink-q-${s.id}`}
                                  value={relinkQuery}
                                  onChange={(e) => setRelinkQuery(e.target.value)}
                                  placeholder="Search name, producer, region..."
                                  className="pl-8"
                                  autoFocus
                                />
                              </div>
                              {relinkSearching && <p className="text-xs text-gray-400">Searching...</p>}
                              {!relinkSearching && relinkQuery.trim().length >= 2 && relinkResults.length === 0 && (
                                <p className="text-xs text-gray-400">No beverages found</p>
                              )}
                              <ul className="divide-y divide-gray-100 bg-white border border-gray-200 rounded-md">
                                {relinkResults
                                  .filter((b) => b.id !== s.beverage?.id)
                                  .map((b) => (
                                    <li key={b.id} className="flex items-center justify-between gap-3 px-3 py-2">
                                      <div>
                                        <div className="text-sm text-[#2A2A2A]">{b.name}</div>
                                        <div className="text-xs text-gray-400">
                                          {[b.brand?.name, b.color && colorLabel(b.color), b.region, b.country].filter(Boolean).join(', ')}
                                        </div>
                                      </div>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="text-xs"
                                        disabled={busy}
                                        data-testid={`wine-match-relink-to-${b.id}`}
                                        onClick={() => act(s.id, () => relinkWineMatch(s.id, b.id))}
                                      >
                                        Move here
                                      </Button>
                                    </li>
                                  ))}
                              </ul>
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {!loading && meta.total_pages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <span className="text-xs text-gray-400">
            Showing {(meta.page - 1) * meta.per_page + 1} to{' '}
            {Math.min(meta.page * meta.per_page, meta.total_count)} of {meta.total_count}
          </span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={meta.page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
              Previous
            </Button>
            <span className="text-xs text-gray-500">
              Page {meta.page} of {meta.total_pages}
            </span>
            <Button variant="outline" size="sm" disabled={meta.page >= meta.total_pages} onClick={() => setPage((p) => p + 1)}>
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Reject confirm. Reject unlinks the source row from the corpus; the
          row itself stays on its list or catalog. */}
      <AlertDialog open={!!confirmReject} onOpenChange={(open) => { if (!open) setConfirmReject(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Unlink {confirmReject ? sourceSummary(confirmReject).line : ''}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              The row stays where it is, with no link to{' '}
              {confirmReject?.beverage?.name || 'a beverage'}. This match moves to Rejected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700 focus:ring-red-600"
              data-testid="wine-match-reject-confirm"
              onClick={() => {
                const target = confirmReject;
                setConfirmReject(null);
                if (target) act(target.id, () => rejectWineMatch(target.id));
              }}
            >
              Reject
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
