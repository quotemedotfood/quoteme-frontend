// THE DUPLICATES TAB on the QM admin Producers page (Moose 2026-11-28; made
// quicker by Moose 2026-12-22). Producer brands that look like one producer
// filed twice, side by side on one tile each, listed A to Z.
//
//   Keep       one producer is picked already, and Moose can pick another
//              (his order, 2026-12-28): the more descriptive name, then the
//              plural over the singular, then the most wines. A tie on all
//              three picks nobody.
//   Merge      the joining arrows. It merges at once, with no confirm.
//   Not dupes  the broken chain. It acts at once too.
//   Undo       takes the tile's place, so a second click never lands on the
//              next tile. It is the only safety: when the server could not
//              put every wine back, the page says so.
//   Select     tick tiles, or all on this page, and one bar does the lot, one
//              group per call, with one Undo for the batch.
//   Refresh    scans again: the Undo lines left on the page go, and the
//              groups still to check start from the top. Every merge can
//              still be undone from the Merged list.
//
// A merge moves wines by brand id (Beverages::ProducerMerge), never by name.
// Producers only; a company is never listed.
//
// Reader: GET /api/v1/admin/brand_duplicates. Writers: POST .../merge, .../undo,
// .../dismiss, .../undismiss (QuoteMe #1077). After each write the sidebar
// flag is told the new count.
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Merge, RefreshCw, Search, Unlink } from 'lucide-react';
import {
  getAdminBrandDuplicates,
  mergeAdminBrandDuplicates,
  undoAdminBrandMerge,
  dismissAdminBrandDuplicates,
  undismissAdminBrandDuplicates,
  AdminBrandDuplicates,
  AdminDuplicateBrand,
  AdminDuplicateGroup,
} from '../../services/adminApi';
import { drinksByProducer } from './_carriedStores';
import { announceBrandDuplicatesChanged } from '../../components/admin/BrandDuplicatesNavBadge';

export const GROUPS_PER_PAGE = 25;

const plain = 'text-sm px-3 py-1.5 rounded border disabled:opacity-40 bg-white text-gray-700 border-gray-200 hover:border-gray-400';
const icon = 'inline-flex items-center justify-center w-10 h-10 rounded border border-gray-200 bg-white text-gray-700 hover:border-gray-400 disabled:opacity-40';

const REASON_WORDS: Record<string, string> = {
  name: 'Same name once case, punctuation, and words like winery, vineyards, wines, and cellars are left out',
  outside_id: 'Same outside id from the same source',
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const dayOf = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

type Pick = { keepId: string | null; mergeIds: string[] };
/** One write that can be put back: the producers merged away, or the ids marked. */
type Step = { key: string; kind: 'merge' | 'dismiss'; ids: string[] };
type Done = { step: Step; words: string };
type Result = { words: string; steps: Step[]; problems: string[] };

export const groupKey = (g: AdminDuplicateGroup) => g.ids.join('-');
const byName = (g: AdminDuplicateGroup) => [...g.brands].sort((a, b) => a.name.localeCompare(b.name));
const firstName = (g: AdminDuplicateGroup) => byName(g)[0]?.name || '';

/** A name's words, without case, accents, punctuation, "and", or a vintage in front. */
function wordsOf(name: string): string[] {
  const words = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/['’.]/g, '').split(/[^a-z0-9]+/).filter((w) => w && w !== 'and');
  return words.length > 1 && /^(19|20)\d\d$/.test(words[0]) ? words.slice(1) : words;
}

const isPlural = (many: string, one: string) => many === `${one}s` || (one.endsWith('y') && many === `${one.slice(0, -1)}ies`);

/** The same name with one or more words in the plural: Beaulieu Vineyards over Beaulieu Vineyard. */
function pluralOf(a: string[], b: string[]): boolean {
  return a.length === b.length && a.some((w, i) => w !== b[i]) && a.every((w, i) => w === b[i] || isPlural(w, b[i]));
}

/** The one to keep: the most words in its name, then plural over singular, then the most wines. Null on a tie. */
export function clearKeeper(g: AdminDuplicateGroup): AdminDuplicateBrand | null {
  const named = g.brands.map((brand) => ({ brand, words: wordsOf(brand.name) }));
  const longest = Math.max(...named.map((n) => n.words.length));
  const full = named.filter((n) => n.words.length === longest);
  const best = full.filter((n) => !full.some((o) => pluralOf(o.words, n.words)));
  const most = Math.max(...best.map((n) => n.brand.wines));
  const top = best.filter((n) => n.brand.wines === most);
  return top.length === 1 ? top[0].brand : null;
}

/** Keeping one ticks every other producer that can be merged away. */
export function pickFor(g: AdminDuplicateGroup, keepId: string | null): Pick {
  return { keepId, mergeIds: keepId ? g.brands.filter((b) => b.id !== keepId && b.holds.length === 0).map((b) => b.id) : [] };
}

/** The shortest name in the group finds every member's wines in Drinks. */
export function drinksLink(g: AdminDuplicateGroup): string {
  return drinksByProducer(g.brands.map((b) => b.name.trim()).sort((a, b) => a.length - b.length || a.localeCompare(b))[0] || '');
}

function Tile({ group, pick, selected, busy, onPick, onSelect, onMerge, onDismiss }: {
  group: AdminDuplicateGroup;
  pick: Pick;
  selected: boolean;
  busy: boolean;
  onPick: (p: Pick) => void;
  onSelect: () => void;
  onMerge: () => void;
  onDismiss: () => void;
}) {
  const brands = byName(group);
  const names = brands.map((b) => b.name).join(', ');
  return (
    <li className="bg-white border border-gray-200 rounded-xl p-4" data-testid="duplicate-group">
      <div className="flex items-start gap-3">
        <input type="checkbox" className="mt-3 h-4 w-4 accent-[#7FAEC2]" aria-label={`Select ${names}`} checked={selected} disabled={busy} onChange={onSelect} />
        <div className="flex-1 min-w-0 space-y-2">
          <div className="grid gap-2 sm:grid-cols-2">
            {brands.map((b) => {
              const kept = pick.keepId === b.id;
              return (
                <div key={b.id} className={`rounded-lg border p-3 ${kept ? 'border-[#7FAEC2]' : 'border-gray-200'}`} data-testid="duplicate-brand">
                  <div className="flex items-start justify-between gap-2">
                    <Link to={`/qm-admin/brands/${b.id}`} className="font-medium text-sm text-[#2A2A2A] break-words min-w-0 hover:text-[#7FAEC2] hover:underline">{b.name}</Link>
                    <span className="text-sm text-gray-800 whitespace-nowrap">{plural(b.wines, 'wine', 'wines')}</span>
                  </div>
                  {b.aliases.length > 0 && <p className="text-xs text-gray-500">Also called {b.aliases.join(', ')}</p>}
                  {b.holds.length > 0 && (
                    <p className="text-xs text-amber-700">Can be kept, not merged in: it also holds {b.holds.join(', ')}.</p>
                  )}
                  <div className="flex flex-wrap gap-4 mt-2 text-xs text-gray-700">
                    <label className="flex items-center gap-1.5">
                      <input type="radio" name={`keep-${groupKey(group)}`} aria-label={`Keep ${b.name}`} checked={kept} disabled={busy} onChange={() => onPick(pickFor(group, b.id))} />
                      Keep
                    </label>
                    {!kept && (
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          aria-label={`Merge ${b.name}`}
                          disabled={busy || !pick.keepId || b.holds.length > 0}
                          checked={pick.mergeIds.includes(b.id)}
                          onChange={() => onPick({
                            ...pick,
                            mergeIds: pick.mergeIds.includes(b.id) ? pick.mergeIds.filter((i) => i !== b.id) : [...pick.mergeIds, b.id],
                          })}
                        />
                        Merge in
                      </label>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-gray-500">
            {group.reasons.map((r) => REASON_WORDS[r] || r).join('. ')}
            {!pick.keepId && '. Nothing sets one apart: pick the one to keep'}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-1.5 shrink-0">
          <Link to={drinksLink(group)} className={icon} title="See these wines in Drinks" aria-label="See these wines in Drinks"><Search size={18} aria-hidden /></Link>
          <button type="button" className={icon} title="Merge into the one kept" aria-label="Merge into the one kept" disabled={busy || !pick.keepId || pick.mergeIds.length === 0} onClick={onMerge}><Merge size={18} aria-hidden /></button>
          <button type="button" className={icon} title="Not duplicates" aria-label="Not duplicates" disabled={busy} onClick={onDismiss}><Unlink size={18} aria-hidden /></button>
        </div>
      </div>
    </li>
  );
}

export function BrandDuplicatesTab() {
  const [data, setData] = useState<AdminBrandDuplicates | null>(null);
  // Tiles on the page. One acted on stays, as its Undo line, until the page is left.
  const [tiles, setTiles] = useState<AdminDuplicateGroup[]>([]);
  const [picks, setPicks] = useState<Record<string, Pick>>({});
  const [done, setDone] = useState<Record<string, Done>>({});
  const [selected, setSelected] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load(doneNow: Record<string, Done>): Promise<boolean> {
    const res = await getAdminBrandDuplicates();
    setLoading(false);
    if (res.data) {
      const fresh = res.data;
      const live = new Set(fresh.groups.map(groupKey));
      setData(fresh);
      setTiles((was) => [...was.filter((g) => doneNow[groupKey(g)] && !live.has(groupKey(g))), ...fresh.groups]
        .sort((a, b) => firstName(a).localeCompare(firstName(b))));
      setSelected((s) => s.filter((k) => live.has(k)));
      setError(null);
      announceBrandDuplicatesChanged(fresh.count);
      return true;
    }
    setError(res.error || 'Could not load the suggested duplicates.');
    return false;
  }

  /** Scans again from the top. A scan that fails leaves the page, and its Undo lines, as they were. */
  async function refresh() {
    setBusy('Checking again…');
    if (await load({})) {
      setDone({});
      setResult(null);
      setSelected([]);
      setPage(1);
    }
    setBusy(null);
  }

  useEffect(() => { load({}); }, []);

  const pickOf = (g: AdminDuplicateGroup): Pick => picks[groupKey(g)] ?? pickFor(g, clearKeeper(g)?.id ?? null);
  const nameIn = (g: AdminDuplicateGroup, id: string | null) => g.brands.find((b) => b.id === id)?.name ?? '';

  /** One write per group, in order. A group that fails is named, and the rest go on. */
  async function act(kind: Step['kind'], groups: AdminDuplicateGroup[], batch: boolean, skipped = 0) {
    const next = { ...done };
    const steps: Step[] = [];
    const problems: string[] = [];
    setResult(null);
    for (const [i, g] of groups.entries()) {
      setBusy(groups.length > 1 ? `Working on ${i + 1} of ${groups.length}…` : 'Working…');
      const p = pickOf(g);
      const res = kind === 'merge' ? await mergeAdminBrandDuplicates(p.keepId!, p.mergeIds) : await dismissAdminBrandDuplicates(g.ids);
      if (!res.data) {
        problems.push(`${firstName(g)}: ${res.error || 'that did not go through.'}`);
        continue;
      }
      const step: Step = { key: groupKey(g), kind, ids: kind === 'merge' ? p.mergeIds : g.ids };
      steps.push(step);
      next[step.key] = {
        step,
        words: kind === 'merge'
          ? `Merged ${p.mergeIds.map((id) => nameIn(g, id)).join(', ')} into ${nameIn(g, p.keepId)}.`
          : `Not duplicates: ${byName(g).map((b) => b.name).join(', ')}.`,
      };
    }
    setDone(next);
    if (batch || problems.length > 0) {
      const count = plural(steps.length, 'group', 'groups');
      const words = !batch ? '' : `${kind === 'merge' ? `Merged ${count}.` : `Marked ${count} not duplicates.`}${skipped ? ` Skipped ${skipped}, with no clear one to keep or nothing to merge in.` : ''}`;
      setResult({ words, steps: batch ? steps : [], problems });
    }
    await load(next);
    setBusy(null);
  }

  /** Newest first. Whatever could not be put back stays offered, and is named. */
  async function undo(steps: Step[], from: Record<string, Done> = done) {
    const next = { ...from };
    const left: Step[] = [];
    const problems: string[] = [];
    let back = 0;
    setResult(null);
    for (const [i, step] of [...steps].reverse().entries()) {
      setBusy(steps.length > 1 ? `Undoing ${i + 1} of ${steps.length}…` : 'Undoing…');
      const failed: string[] = [];
      if (step.kind === 'dismiss') {
        const res = await undismissAdminBrandDuplicates(step.ids);
        if (!res.data) { failed.push(...step.ids); problems.push(res.error || 'That did not go through.'); }
      } else {
        for (const id of [...step.ids].reverse()) {
          const res = await undoAdminBrandMerge(id);
          if (!res.data) { failed.unshift(id); problems.push(res.error || 'That did not go through.'); continue; }
          const stuck = (res.data.wines_skipped ?? 0) + (res.data.folds_skipped ?? 0);
          if (stuck > 0) problems.push(`${plural(stuck, 'wine', 'wines')} could not be put back.`);
        }
      }
      if (failed.length > 0) {
        const rest = { ...step, ids: failed };
        left.unshift(rest);
        if (next[step.key]) next[step.key] = { ...next[step.key], step: rest };
      } else {
        back += 1;
        delete next[step.key];
      }
    }
    setDone(next);
    if (steps.length > 1 || problems.length > 0) {
      setResult({ words: back > 0 ? `Put back ${plural(back, 'group', 'groups')}.` : '', steps: left, problems });
    }
    await load(next);
    setBusy(null);
  }

  if (loading) return <p className="text-sm text-gray-400 py-8">Loading suggested duplicates…</p>;
  if (error && !data) return <p className="text-sm text-red-500 py-8" role="alert">{error}</p>;
  if (!data) return null;

  const pages = Math.max(1, Math.ceil(tiles.length / GROUPS_PER_PAGE));
  const at = Math.min(page, pages);
  const shown = tiles.slice((at - 1) * GROUPS_PER_PAGE, at * GROUPS_PER_PAGE);
  const open = shown.filter((g) => !done[groupKey(g)]);
  const chosen = open.filter((g) => selected.includes(groupKey(g)));
  const ready = chosen.filter((g) => pickOf(g).keepId && pickOf(g).mergeIds.length > 0);
  // A selection is only ever what is on screen.
  const go = (n: number) => { setPage(n); setSelected([]); };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="text-sm text-gray-600 flex-1 min-w-[240px]">
          Producers that may be one producer filed twice. The one with the more descriptive name is picked to keep, plural over singular,
          then the one with the most wines. You can pick another. A merge happens at once and moves the wines to the one kept, by id.
          Undo puts it back.
        </p>
        <button type="button" className={`${plain} inline-flex items-center gap-1.5`} disabled={busy !== null} onClick={refresh}>
          <RefreshCw size={16} aria-hidden /> Refresh
        </button>
      </div>

      {tiles.length === 0 ? (
        <p className="text-sm text-gray-500" data-testid="duplicates-none">No possible duplicates to check.</p>
      ) : (
        <>
          <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 bg-white border border-gray-200 rounded-xl px-4 py-2" data-testid="duplicates-bar">
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[#7FAEC2]"
                checked={open.length > 0 && chosen.length === open.length}
                disabled={busy !== null || open.length === 0}
                onChange={() => setSelected(chosen.length === open.length ? [] : open.map(groupKey))}
              />
              Select all on this page
            </label>
            <span className="text-xs text-gray-500">{chosen.length > 0 ? `${chosen.length} selected` : `${plural(data.groups.length, 'group', 'groups')} to check`}</span>
            {chosen.length > 0 && (
              <span className="flex gap-2 ml-auto">
                <button type="button" className={`${plain} inline-flex items-center gap-1.5`} disabled={busy !== null || ready.length === 0} onClick={() => act('merge', ready, true, chosen.length - ready.length)}>
                  <Merge size={16} aria-hidden /> Merge selected
                </button>
                <button type="button" className={`${plain} inline-flex items-center gap-1.5`} disabled={busy !== null} onClick={() => act('dismiss', chosen, true)}>
                  <Unlink size={16} aria-hidden /> Not duplicates, selected
                </button>
              </span>
            )}
            {busy && <span className="text-xs text-gray-500" role="status">{busy}</span>}
            {result?.words && (
              <span className="text-sm text-gray-800 flex items-center gap-2" role="status" data-testid="duplicates-result">
                {result.words}
                {result.steps.length > 0 && <button type="button" className={plain} disabled={busy !== null} onClick={() => undo(result.steps)}>Undo all</button>}
              </span>
            )}
          </div>
          <ul className="space-y-3">
            {shown.map((g) => {
              const key = groupKey(g);
              const d = done[key];
              if (d) {
                return (
                  <li key={key} className="flex items-center justify-between gap-3 bg-gray-50 border border-gray-200 rounded-xl p-4 text-sm text-gray-800" data-testid="duplicate-done">
                    <span>{d.words}</span>
                    <button type="button" className={plain} disabled={busy !== null} onClick={() => undo([d.step])}>Undo</button>
                  </li>
                );
              }
              return (
                <Tile
                  key={key}
                  group={g}
                  pick={pickOf(g)}
                  selected={selected.includes(key)}
                  busy={busy !== null}
                  onPick={(p) => setPicks((all) => ({ ...all, [key]: p }))}
                  onSelect={() => setSelected((s) => (s.includes(key) ? s.filter((k) => k !== key) : [...s, key]))}
                  onMerge={() => act('merge', [g], false)}
                  onDismiss={() => act('dismiss', [g], false)}
                />
              );
            })}
          </ul>
          {pages > 1 && (
            <div className="flex items-center gap-2 text-xs text-gray-600">
              <button type="button" className={plain} disabled={at <= 1 || busy !== null} onClick={() => go(at - 1)}>Previous</button>
              <span>Page {at} of {pages}</span>
              <button type="button" className={plain} disabled={at >= pages || busy !== null} onClick={() => go(at + 1)}>Next</button>
            </div>
          )}
        </>
      )}

      {result && result.problems.length > 0 && (
        <ul className="text-sm text-red-600" role="alert">{result.problems.map((p, i) => <li key={i}>{p}</li>)}</ul>
      )}
      {error && <p className="text-sm text-red-600" role="alert">{error}</p>}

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
                <button type="button" className={plain} disabled={busy !== null} onClick={() => undoListed('merge', [m.id])}>Undo</button>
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
                <button type="button" className={plain} disabled={busy !== null} onClick={() => undoListed('dismiss', d.ids)}>Suggest again</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );

  /** Undo from the lists below: the tile above, if it is still here, goes back too. */
  function undoListed(kind: Step['kind'], ids: string[]) {
    const tile = Object.values(done).find((d) => d.step.kind === kind && ids.every((id) => d.step.ids.includes(id)));
    if (tile && tile.step.ids.length > ids.length) {
      // One of several merged on that tile: the tile keeps Undo for the rest.
      const rest = { ...tile.step, ids: tile.step.ids.filter((id) => !ids.includes(id)) };
      return undo([{ key: `listed-${ids.join('-')}`, kind, ids }], { ...done, [rest.key]: { ...tile, step: rest } });
    }
    return undo([{ key: tile?.step.key ?? `listed-${ids.join('-')}`, kind, ids }]);
  }
}
