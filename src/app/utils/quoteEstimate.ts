// How long a quote takes, from the menu's ingredient count.
//
// Brackets come from the four guest quotes the production logs still hold
// (Sous, 2026-12-08): 73 ingredients took 2 min 13 s, 89 took 2 min 33 s,
// 209 took 6 min 21 s, and 268 took 5 min 57 s (the last two were cut short
// by the classification output limit, so a full run is slower). Time grows by
// about 1.3 to 1.6 s per ingredient. Revisit these when batching lands.
//
// The count is the client-side parse that fills the "Extracted Ingredients"
// panel, so it is an estimate ("about N"), never a promise.

export interface QuoteEstimate {
  /** Ingredient count the estimate was made from; null when unknown. */
  ingredientCount: number | null;
  /** Plain copy, e.g. "about 2 to 3 minutes". */
  label: string;
  /** Upper bound in ms; drives the "taking longer than usual" timer. */
  highMs: number;
}

const MINUTE = 60_000;

export const DEFAULT_ESTIMATE: QuoteEstimate = {
  ingredientCount: null,
  label: 'about 2 minutes',
  highMs: 2 * MINUTE,
};

// Fallback when no estimate exists: 3 minutes before the stuck screen.
export const DEFAULT_STUCK_AFTER_MS = 180_000;

export function estimateFromIngredientCount(count: number | null | undefined): QuoteEstimate {
  if (count == null || !Number.isFinite(count) || count <= 0) return DEFAULT_ESTIMATE;
  const n = Math.round(count);
  if (n < 30) return { ingredientCount: n, label: 'about 1 minute', highMs: 1 * MINUTE };
  if (n <= 100) return { ingredientCount: n, label: 'about 2 to 3 minutes', highMs: 3 * MINUTE };
  if (n <= 200) return { ingredientCount: n, label: 'about 3 to 5 minutes', highMs: 5 * MINUTE };
  return { ingredientCount: n, label: 'about 5 to 8 minutes', highMs: 8 * MINUTE };
}

// The stuck screen waits for the estimate's upper bound plus half again, and
// never less than the 3 minute fallback.
export function stuckAfterMs(estimate: QuoteEstimate | null | undefined): number {
  if (!estimate || estimate.ingredientCount == null) return DEFAULT_STUCK_AFTER_MS;
  return Math.max(DEFAULT_STUCK_AFTER_MS, Math.round(estimate.highMs * 1.5));
}

// "This menu has about 268 ingredients, so the quote takes about 5 to 8 minutes."
export function estimateSentence(estimate: QuoteEstimate): string {
  if (estimate.ingredientCount == null) return `This usually takes ${estimate.label}.`;
  return `This menu has about ${estimate.ingredientCount} ingredients, so the quote takes ${estimate.label}.`;
}

// Same comma-and-line heuristic as StartNewQuotePage's parser, for pages that
// only hold raw text (chef entry pages).
export function countIngredientsInText(text: string | null | undefined): number {
  if (!text || !text.trim()) return 0;
  let count = 0;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const isHeader = line.length < 50 && !line.includes(',') &&
      (/^[A-Z]/.test(line) || /^\d+[.)]\s/.test(line) || line.endsWith(':'));
    if (isHeader) continue;
    const parts = line.includes(',') ? line.split(',') : [line];
    for (const part of parts) {
      const name = part.trim().replace(/^[-•*]\s*/, '');
      if (name.length > 1 && name.length < 80) count++;
    }
  }
  return count;
}

// ── Hand-off to the status page (router state, sessionStorage fallback) ──

const STORAGE_PREFIX = 'quoteme_quote_estimate:';

export function saveEstimate(quoteId: string, estimate: QuoteEstimate): void {
  try { sessionStorage.setItem(STORAGE_PREFIX + quoteId, JSON.stringify(estimate)); } catch { /* ignore */ }
}

function isEstimate(v: unknown): v is QuoteEstimate {
  if (!v || typeof v !== 'object') return false;
  const e = v as Record<string, unknown>;
  return typeof e.label === 'string' && typeof e.highMs === 'number' &&
    (e.ingredientCount === null || typeof e.ingredientCount === 'number');
}

// Router state wins; otherwise the stored copy (survives a reload mid-poll).
export function loadEstimate(quoteId: string | undefined, routerState: unknown): QuoteEstimate {
  const fromState = (routerState as { estimate?: unknown } | null)?.estimate;
  if (isEstimate(fromState)) {
    if (quoteId) saveEstimate(quoteId, fromState);
    return fromState;
  }
  if (quoteId) {
    try {
      const raw = sessionStorage.getItem(STORAGE_PREFIX + quoteId);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (isEstimate(parsed)) return parsed;
      }
    } catch { /* ignore */ }
  }
  return DEFAULT_ESTIMATE;
}

// "0:32", "5:07"
export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

// Optional batch progress the backend may send while sorting ingredients:
// processing_progress: { done, total }. Absent today; ignored when malformed.
export function batchProgressLabel(progress: unknown): string | null {
  if (!progress || typeof progress !== 'object') return null;
  const { done, total } = progress as { done?: unknown; total?: unknown };
  if (typeof done !== 'number' || typeof total !== 'number') return null;
  if (!Number.isFinite(done) || !Number.isFinite(total) || total <= 0 || done < 0) return null;
  return `Sorting ingredients: batch ${Math.min(done, total)} of ${total}`;
}

// Plain words for the server's processing_stage.
export function stageLabel(stage: string | null | undefined): string | null {
  switch (stage) {
    case 'extracting_dishes': return 'Reading the dishes and ingredients';
    case 'aligning_products': return 'Matching ingredients to products';
    case 'building_quote': return 'Building the quote lines';
    default: return null;
  }
}
