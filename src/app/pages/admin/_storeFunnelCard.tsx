// A STORE'S PAIRIT FUNNEL on its QM admin page (Moose 2026-11-28, approved
// 11-25; full pairing rule 12-07). The four rows Moose reads, with the
// percent kept from each row to the next: Scans, Told the meal, Reached the
// wines (a full pairing: the shopper can take the page to the shelf), and
// Saved the list (tapped Present, a bonus). Then bottles picked, the QR
// spots, a by-day table, and the five app steps once Cork sends them. A
// range (Today, 7 days, 30 days). Counts only, nothing ranked.
//
// Writers: the PairIt app, through POST /v1/events into pairme_events
// (scans, sessions, wines_shown, picks) and POST /v1/pairit/steps into
// pairit_step_counts (the steps; presented is Saved the list). Reader: this
// card, through GET /api/v1/admin/retail_locations/:id/funnel (QuoteMe #1060,
// #1231). Read only: nothing here writes.
import { useEffect, useState } from 'react';
import {
  getAdminRetailLocationFunnel,
  AdminStoreFunnel,
  FUNNEL_STEPS,
  FunnelStep,
  FunnelEvent,
} from '../../services/adminApi';

/** Moose's four rows (12-07), in the order a shopper reaches them. */
export const FUNNEL_ROWS = [
  { key: 'scans', label: 'Scans' },
  { key: 'told', label: 'Told the meal' },
  { key: 'wines', label: 'Reached the wines', note: 'Full pairing' },
  { key: 'saved', label: 'Saved the list' },
] as const;
type RowKey = typeof FUNNEL_ROWS[number]['key'];
type Counts = Record<RowKey, number>;

/** The four rows from one day (or the totals) of the answer. */
function rowCounts(events: Partial<Record<FunnelEvent, number>> | undefined, steps: Partial<Record<FunnelStep, number>> | undefined): Counts {
  return {
    scans: events?.scans ?? 0,
    told: events?.sessions ?? 0,
    wines: events?.wines_shown ?? 0,
    saved: steps?.presented ?? 0,
  };
}

export const STEP_LABELS: Record<FunnelStep, string> = {
  opened: 'Opened',
  started: 'Started',
  understood: 'Dishes read back',
  picks: 'Saw picks',
  presented: 'Presented',
};

const RANGES = [
  { key: 'today', label: 'Today', days: 1 },
  { key: '7', label: '7 days', days: 7 },
  { key: '30', label: '30 days', days: 30 },
] as const;
type RangeKey = typeof RANGES[number]['key'];

/** YYYY-MM-DD, n days before a YYYY-MM-DD. Plain date math, no time zone. */
export function daysBefore(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d - n));
  return t.toISOString().slice(0, 10);
}

/** The percent of the step before that reached this one, or null when the step before had none. */
export function kept(prev: number, next: number): number | null {
  if (prev <= 0) return null;
  return Math.round((next / prev) * 100);
}

/** "Nov 21" for a YYYY-MM-DD, read as a calendar date. */
function dayLabel(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export function StoreFunnelCard({ storeId, card, heading }: { storeId: string; card: string; heading: string }) {
  const [range, setRange] = useState<RangeKey>('today');
  // The store's today. The first read sends no dates, and the server answers
  // the store's today as both from and to; the longer ranges count back from it.
  const [today, setToday] = useState<string | null>(null);
  const [funnel, setFunnel] = useState<AdminStoreFunnel | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    setLoading(true);
    setError(null);
    const span = RANGES.find((r) => r.key === range)!.days;
    const ask = today && span > 1
      ? getAdminRetailLocationFunnel(storeId, daysBefore(today, span - 1), today)
      : getAdminRetailLocationFunnel(storeId);
    ask.then((res) => {
      if (!live) return;
      setLoading(false);
      if (res.data) {
        setFunnel(res.data);
        if (!today) setToday(res.data.to);
      } else {
        setError(res.error || 'Could not load the funnel.');
      }
    });
    return () => { live = false; };
    // today is read inside, but only set from the first answer; asking again
    // when it lands would read the same range twice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId, range]);

  const sum = funnel ? funnel.totals : null;
  const rows = funnel ? rowCounts(funnel.events?.totals, funnel.totals) : null;
  const picks = funnel?.events?.totals.picks ?? 0;
  const stepsSent = sum ? FUNNEL_STEPS.some((s) => sum[s] > 0) : false;
  // Plain names, A to Z, the plain link last: listed, not ranked.
  const spots = funnel
    ? [...funnel.opened_by_spot].sort((a, b) =>
        a.spot === null ? 1 : b.spot === null ? -1 : a.spot.localeCompare(b.spot))
    : [];
  const stepDays = new Map((funnel?.by_day ?? []).map((d) => [d.date, d]));
  const days = funnel
    ? (funnel.events?.by_day ?? funnel.by_day.map((d) => ({ date: d.date, scans: 0, sessions: 0, wines_shown: 0, picks: 0 })))
        .map((e) => ({ date: e.date, counts: rowCounts(e, stepDays.get(e.date)) }))
        .filter((d) => FUNNEL_ROWS.some((r) => d.counts[r.key] > 0))
        .sort((a, b) => b.date.localeCompare(a.date))
    : [];

  return (
    <div className={card} data-testid="store-funnel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={heading}>Funnel</p>
        <div className="flex gap-1" role="group" aria-label="Range">
          {RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              aria-pressed={range === r.key}
              onClick={() => setRange(r.key)}
              className={`text-xs px-2 py-1 rounded border ${range === r.key ? 'bg-gray-800 text-white border-gray-800' : 'bg-white text-gray-700 border-gray-200'}`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>
      <p className="text-xs text-gray-500">
        How many shoppers reached each row of PairIt. Reaching the wines is a full pairing. Counts only, with no personal data.
      </p>

      {loading && !funnel ? (
        <p className="text-sm text-gray-500">Loading…</p>
      ) : error ? (
        <p className="text-xs text-red-500" role="alert">{error}</p>
      ) : sum && rows ? (
        <>
          <ol className="grid grid-cols-4 gap-2 text-center" data-testid="funnel-rows">
            {FUNNEL_ROWS.map((r, i) => {
              const pct = i > 0 ? kept(rows[FUNNEL_ROWS[i - 1].key], rows[r.key]) : null;
              return (
                <li key={r.key} className="rounded border border-gray-100 px-1 py-2" data-testid={`funnel-row-${r.key}`}>
                  <p className="text-lg font-semibold text-gray-900">{rows[r.key]}</p>
                  <p className="text-[11px] text-gray-600">{r.label}</p>
                  {'note' in r && <p className="text-[11px] font-medium text-[#7FAEC2]">{r.note}</p>}
                  {i > 0 && (
                    <p className="text-[11px] text-gray-500" data-testid={`funnel-kept-${r.key}`}>
                      {pct === null ? 'none before' : `${pct}% kept`}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
          <p className="text-xs text-gray-600" data-testid="funnel-picks">Bottles picked: {picks}</p>

          {spots.length > 0 && (
            <p className="text-xs text-gray-600" data-testid="funnel-spots">
              Opened from:{' '}
              {spots.map((sp) => `${sp.spot ?? 'the link, no QR spot'} ${sp.opened}`).join(', ')}
            </p>
          )}

          {days.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm" data-testid="funnel-days">
                <thead>
                  <tr className="text-left text-xs text-gray-500">
                    <th className="py-1 pr-2 font-medium">Day</th>
                    {FUNNEL_ROWS.map((r) => (
                      <th key={r.key} className="py-1 px-2 font-medium text-right">{r.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {days.map((d) => (
                    <tr key={d.date} className="border-t border-gray-100" data-testid="funnel-day">
                      <td className="py-1 pr-2 text-gray-800">{dayLabel(d.date)}</td>
                      {FUNNEL_ROWS.map((r) => (
                        <td key={r.key} className="py-1 px-2 text-right text-gray-800">{d.counts[r.key]}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-gray-500">No visits in this range.</p>
          )}

          <div className="border-t border-gray-100 pt-2" data-testid="funnel-steps">
            <p className="text-xs text-gray-500">
              App steps{stepsSent ? '' : ': none yet. These fill once the app sends its steps'}
            </p>
            {stepsSent && (
              <ol className="grid grid-cols-5 gap-2 text-center mt-1">
                {FUNNEL_STEPS.map((s) => (
                  <li key={s} className="text-xs text-gray-700" data-testid={`funnel-step-${s}`}>
                    <span className="font-semibold">{sum[s]}</span> {STEP_LABELS[s]}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
