// THE DUPLICATES TAB on the QM admin Producers page (Moose 2026-11-28; answers
// in #assemblage p1795932922611499). Producer brands that look like one
// producer filed twice. Moose picks the one to keep and which of the others
// to merge into it, or says they are not duplicates. Nothing is merged
// without a tap, and nothing is ranked: groups are listed by name.
//
// A merge moves wines by brand id (Beverages::ProducerMerge), never by name.
// Producers only; a company is never listed.
//
// Reader: GET /api/v1/admin/brand_duplicates. Writers: POST .../merge, .../undo,
// .../dismiss, .../undismiss (QuoteMe #1077). After each write the sidebar
// flag is told the new count.
import { useEffect, useState } from 'react';
import {
  getAdminBrandDuplicates,
  mergeAdminBrandDuplicates,
  undoAdminBrandMerge,
  dismissAdminBrandDuplicates,
  undismissAdminBrandDuplicates,
  AdminBrandDuplicates,
  AdminDuplicateGroup,
} from '../../services/adminApi';
import { announceBrandDuplicatesChanged } from '../../components/admin/BrandDuplicatesNavBadge';

const btn = 'text-sm px-3 py-1.5 rounded border disabled:opacity-40';
const primary = `${btn} bg-[#2A2A2A] text-white border-[#2A2A2A]`;
const plain = `${btn} bg-white text-gray-700 border-gray-200 hover:border-gray-400`;

const REASON_WORDS: Record<string, string> = {
  name: 'Same name once case, punctuation, and words like winery, vineyards, wines, and cellars are left out',
  outside_id: 'Same outside id from the same source',
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const dayOf = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

function Group({ group, onDone }: { group: AdminDuplicateGroup; onDone: (count: number) => void }) {
  const [keepId, setKeepId] = useState<string | null>(null);
  const [mergeIds, setMergeIds] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const keep = group.brands.find((b) => b.id === keepId) || null;
  const merging = group.brands.filter((b) => mergeIds.includes(b.id));
  const wines = merging.reduce((n, b) => n + b.wines, 0);

  function pickKeep(id: string) {
    setKeepId(id);
    // Everything else that can be merged is ticked; Moose unticks any that
    // are not the same producer.
    setMergeIds(group.brands.filter((b) => b.id !== id && b.holds.length === 0).map((b) => b.id));
    setConfirming(false);
    setError(null);
  }

  function toggle(id: string) {
    setMergeIds((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]));
    setConfirming(false);
  }

  async function run(call: () => Promise<{ data?: { count: number }; error?: string }>) {
    setBusy(true);
    setError(null);
    const res = await call();
    setBusy(false);
    if (res.data) onDone(res.data.count);
    else setError(res.error || 'That did not go through.');
  }

  const sorted = [...group.brands].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <li className="bg-white border border-gray-200 rounded-xl p-4 space-y-3" data-testid="duplicate-group">
      <p className="text-xs text-gray-500">{group.reasons.map((r) => REASON_WORDS[r] || r).join('. ')}</p>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-gray-500">
            <th className="py-1 pr-2 font-medium">Keep</th>
            <th className="py-1 pr-2 font-medium">Merge in</th>
            <th className="py-1 pr-2 font-medium">Producer</th>
            <th className="py-1 font-medium text-right">Wines</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((b) => (
            <tr key={b.id} className="border-t border-gray-100 align-top" data-testid="duplicate-brand">
              <td className="py-1.5 pr-2">
                <input
                  type="radio"
                  name={`keep-${group.ids.join('-')}`}
                  aria-label={`Keep ${b.name}`}
                  checked={keepId === b.id}
                  onChange={() => pickKeep(b.id)}
                />
              </td>
              <td className="py-1.5 pr-2">
                <input
                  type="checkbox"
                  aria-label={`Merge ${b.name}`}
                  disabled={!keepId || keepId === b.id || b.holds.length > 0}
                  checked={mergeIds.includes(b.id) && keepId !== b.id}
                  onChange={() => toggle(b.id)}
                />
              </td>
              <td className="py-1.5 pr-2">
                <p className="font-medium text-[#2A2A2A]">{b.name}</p>
                {b.aliases.length > 0 && <p className="text-xs text-gray-500">Also called {b.aliases.join(', ')}</p>}
                {b.holds.length > 0 && (
                  <p className="text-xs text-amber-700">Can be kept, not merged in: it also holds {b.holds.join(', ')}.</p>
                )}
              </td>
              <td className="py-1.5 text-right text-gray-800">{b.wines}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {confirming && keep ? (
        <div className="rounded border border-gray-200 bg-gray-50 p-3 space-y-2" data-testid="merge-confirm">
          <p className="text-sm text-gray-800">
            Move {plural(wines, 'wine', 'wines')} from {merging.map((b) => b.name).join(', ')} into {keep.name}?
            {' '}The merged {merging.length === 1 ? 'producer stays, marked inactive' : 'producers stay, marked inactive'}, and Undo puts it back.
          </p>
          <div className="flex gap-2">
            <button type="button" className={primary} disabled={busy} onClick={() => run(() => mergeAdminBrandDuplicates(keep.id, merging.map((b) => b.id)))}>
              {busy ? 'Merging…' : 'Merge'}
            </button>
            <button type="button" className={plain} disabled={busy} onClick={() => setConfirming(false)}>Cancel</button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={primary} disabled={!keep || merging.length === 0} onClick={() => setConfirming(true)}>
            Merge into the one kept
          </button>
          <button type="button" className={plain} disabled={busy} onClick={() => run(() => dismissAdminBrandDuplicates(group.ids))}>
            Not duplicates
          </button>
        </div>
      )}
      {error && <p className="text-xs text-red-500" role="alert">{error}</p>}
    </li>
  );
}

export function BrandDuplicatesTab() {
  const [data, setData] = useState<AdminBrandDuplicates | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function load() {
    const res = await getAdminBrandDuplicates();
    setLoading(false);
    if (res.data) {
      setData(res.data);
      setError(null);
      announceBrandDuplicatesChanged(res.data.count);
    } else {
      setError(res.error || 'Could not load the suggested duplicates.');
    }
  }

  useEffect(() => { load(); }, []);

  function done(count: number) {
    announceBrandDuplicatesChanged(count);
    load();
  }

  async function act(call: () => Promise<{ data?: { count: number }; error?: string }>) {
    setActionError(null);
    const res = await call();
    if (res.data) done(res.data.count);
    else setActionError(res.error || 'That did not go through.');
  }

  if (loading) return <p className="text-sm text-gray-400 py-8">Loading suggested duplicates…</p>;
  if (error) return <p className="text-sm text-red-500 py-8" role="alert">{error}</p>;
  if (!data) return null;

  // A to Z by each group's first name: listed, not ranked.
  const firstName = (g: AdminDuplicateGroup) => g.brands.map((b) => b.name).sort((x, y) => x.localeCompare(y))[0] || '';
  const groups = [...data.groups].sort((a, b) => firstName(a).localeCompare(firstName(b)));

  return (
    <div className="space-y-6">
      <p className="text-sm text-gray-600">
        Wine producers that may be one producer filed twice. Pick the one to keep and tick the ones to merge into it.
        A merge moves their wines to the one kept, by id. If they are different producers, tap Not duplicates.
      </p>

      {groups.length === 0 ? (
        <p className="text-sm text-gray-500" data-testid="duplicates-none">No possible duplicates to check.</p>
      ) : (
        <>
          <p className="text-xs text-gray-500">{plural(groups.length, 'group', 'groups')} to check</p>
          <ul className="space-y-3">
            {groups.map((g) => <Group key={g.ids.join('-')} group={g} onDone={done} />)}
          </ul>
        </>
      )}

      {actionError && <p className="text-xs text-red-500" role="alert">{actionError}</p>}

      {data.merged.length > 0 && (
        <section className="space-y-2" data-testid="duplicates-merged">
          <h2 className="text-xs font-medium text-gray-600 uppercase tracking-wide">Merged</h2>
          <ul className="bg-white border border-gray-200 rounded-xl divide-y divide-gray-100">
            {data.merged.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-2 px-4 py-2 text-sm">
                <span>
                  {m.name} into {m.keep_name ?? 'a producer no longer listed'}
                  <span className="text-gray-500"> · {dayOf(m.at)}</span>
                </span>
                <button type="button" className={plain} onClick={() => act(() => undoAdminBrandMerge(m.id))}>Undo</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {data.dismissed.length > 0 && (
        <section className="space-y-2" data-testid="duplicates-dismissed">
          <h2 className="text-xs font-medium text-gray-600 uppercase tracking-wide">Marked not duplicates</h2>
          <ul className="bg-white border border-gray-200 rounded-xl divide-y divide-gray-100">
            {data.dismissed.map((d) => (
              <li key={d.ids.join('-')} className="flex items-center justify-between gap-2 px-4 py-2 text-sm">
                <span>
                  {d.names.map((n) => n ?? 'a producer no longer listed').join(', ')}
                  <span className="text-gray-500"> · {dayOf(d.at)}</span>
                </span>
                <button type="button" className={plain} onClick={() => act(() => undismissAdminBrandDuplicates(d.ids))}>Suggest again</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
