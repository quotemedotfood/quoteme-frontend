// THE RED COUNTS on the QM admin sidebar's Review queue item and on each of
// its tabs (Moose 2026-12-28). Reads GET /api/v1/admin/review_queue/counts
// (QuoteMe Api::V1::Admin::ReviewQueueCountsController), once for all of them
// at a time, on mount and again whenever a tab announces a decision.
//
// The sidebar shows needs_you, which leaves "Asked for, not carried" out:
// there is nothing to decide there. Up to 999 the number is exact; from 1,000
// it reads "1k+" (Moose: no huge number on the flag). Shows nothing at zero or
// on an error.
import { useEffect, useState } from 'react';
import { getReviewQueueCounts, type ReviewQueueCounts } from '../../services/adminApi';

const CHANGED_EVENT = 'qm-admin:review-queue-changed';

/** Tell the counts something was decided. */
export function announceReviewQueueChanged() {
  window.dispatchEvent(new CustomEvent(CHANGED_EVENT));
}

export function flagText(count: number): string {
  return count >= 1000 ? '1k+' : String(count);
}

// The sidebar and four tabs ask at the same moment: one request serves them.
let inFlight: Promise<ReviewQueueCounts | null> | null = null;
function readCounts(): Promise<ReviewQueueCounts | null> {
  if (!inFlight) {
    inFlight = (async () => {
      try {
        return (await getReviewQueueCounts()).data ?? null;
      } catch {
        return null;
      } finally {
        inFlight = null;
      }
    })();
  }
  return inFlight;
}

function flag(key: keyof ReviewQueueCounts, what: string) {
  return function ReviewQueueFlag() {
    const [count, setCount] = useState(0);

    useEffect(() => {
      let live = true;
      const load = () => {
        readCounts().then((counts) => {
          if (live && counts) setCount(counts[key]);
        });
      };
      load();
      window.addEventListener(CHANGED_EVENT, load);
      return () => {
        live = false;
        window.removeEventListener(CHANGED_EVENT, load);
      };
    }, []);

    if (!(count > 0)) return null;
    return (
      <span
        data-testid={`review-queue-flag-${key}`}
        aria-label={`${flagText(count)} ${what}`}
        title={`${flagText(count)} ${what}`}
        className="ml-auto min-w-[20px] h-5 px-1.5 rounded-full bg-[#DC2626] text-white text-[11px] font-semibold flex items-center justify-center"
      >
        {flagText(count)}
      </span>
    );
  };
}

export const ReviewQueueNavBadge = flag('needs_you', 'waiting for you');
export const FoodFlag = flag('food', 'foods waiting');
export const WineAndLiquorFlag = flag('wine_and_liquor', 'drinks at 3 or more stores waiting');
export const BottlePhotosFlag = flag('bottle_photos', 'sets of photos waiting');
export const AskedForFlag = flag('asked_for', 'wines asked for and not carried');
