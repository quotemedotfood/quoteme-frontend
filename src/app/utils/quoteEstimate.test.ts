import { describe, it, expect, beforeEach } from 'vitest';
import {
  estimateFromIngredientCount,
  stuckAfterMs,
  estimateSentence,
  countIngredientsInText,
  saveEstimate,
  loadEstimate,
  formatElapsed,
  batchProgressLabel,
  stageLabel,
  DEFAULT_ESTIMATE,
  DEFAULT_STUCK_AFTER_MS,
} from './quoteEstimate';

// sessionStorage for the node environment.
const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  (globalThis as unknown as { sessionStorage: Storage }).sessionStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
    clear: () => store.clear(),
    key: () => null,
    length: 0,
  } as Storage;
});

describe('estimateFromIngredientCount (the four brackets)', () => {
  it.each([
    [10, 'about 1 minute', 60_000],
    [29, 'about 1 minute', 60_000],
    [30, 'about 2 to 3 minutes', 180_000],
    [73, 'about 2 to 3 minutes', 180_000],
    [100, 'about 2 to 3 minutes', 180_000],
    [101, 'about 3 to 5 minutes', 300_000],
    [200, 'about 3 to 5 minutes', 300_000],
    [268, 'about 5 to 8 minutes', 480_000],
  ])('%i ingredients -> %s', (n, label, highMs) => {
    const e = estimateFromIngredientCount(n);
    expect(e.label).toBe(label);
    expect(e.highMs).toBe(highMs);
    expect(e.ingredientCount).toBe(n);
  });

  it('falls back to about 2 minutes when the count is unknown', () => {
    expect(estimateFromIngredientCount(0)).toEqual(DEFAULT_ESTIMATE);
    expect(estimateFromIngredientCount(null)).toEqual(DEFAULT_ESTIMATE);
    expect(DEFAULT_ESTIMATE.label).toBe('about 2 minutes');
  });
});

describe('stuckAfterMs', () => {
  it('is the upper bound x 1.5 for big menus (Naples: 12 minutes, not 60 s)', () => {
    expect(stuckAfterMs(estimateFromIngredientCount(268))).toBe(720_000);
    expect(stuckAfterMs(estimateFromIngredientCount(150))).toBe(450_000);
    expect(stuckAfterMs(estimateFromIngredientCount(73))).toBe(270_000);
  });

  it('never drops below 3 minutes', () => {
    expect(stuckAfterMs(estimateFromIngredientCount(10))).toBe(DEFAULT_STUCK_AFTER_MS);
    expect(stuckAfterMs(DEFAULT_ESTIMATE)).toBe(180_000);
    expect(stuckAfterMs(null)).toBe(180_000);
  });
});

describe('estimateSentence', () => {
  it('names the count and the time', () => {
    expect(estimateSentence(estimateFromIngredientCount(268)))
      .toBe('This menu has about 268 ingredients, so the quote takes about 5 to 8 minutes.');
  });
  it('has no count when unknown', () => {
    expect(estimateSentence(DEFAULT_ESTIMATE)).toBe('This usually takes about 2 minutes.');
  });
});

describe('countIngredientsInText', () => {
  it('counts comma-separated ingredients and skips headers', () => {
    const text = 'STARTERS\nHOMEMADE FOCACCIA\nWhipped ricotta, honey, candied pecans\nCAESAR SALAD\nReggiano, rustic croutons';
    expect(countIngredientsInText(text)).toBe(5);
  });
  it('is 0 for empty text', () => {
    expect(countIngredientsInText('')).toBe(0);
    expect(countIngredientsInText(null)).toBe(0);
  });
});

describe('estimate hand-off to the status page', () => {
  it('router state wins and is stored for a reload', () => {
    const e = estimateFromIngredientCount(150);
    expect(loadEstimate('q1', { estimate: e })).toEqual(e);
    expect(loadEstimate('q1', null)).toEqual(e);
  });
  it('reads the stored copy when there is no router state', () => {
    const e = estimateFromIngredientCount(40);
    saveEstimate('q2', e);
    expect(loadEstimate('q2', undefined)).toEqual(e);
  });
  it('falls back to the default for junk', () => {
    expect(loadEstimate('q3', { estimate: { label: 3 } })).toEqual(DEFAULT_ESTIMATE);
    store.set('quoteme_quote_estimate:q3', 'not json');
    expect(loadEstimate('q3', null)).toEqual(DEFAULT_ESTIMATE);
  });
});

describe('formatElapsed', () => {
  it.each([[0, '0:00'], [32_400, '0:32'], [307_000, '5:07'], [-5, '0:00']])('%i ms -> %s', (ms, out) => {
    expect(formatElapsed(ms)).toBe(out);
  });
});

describe('batchProgressLabel (optional processing_progress from the backend)', () => {
  it('renders batch N of M', () => {
    expect(batchProgressLabel({ done: 3, total: 11 })).toBe('Sorting ingredients: batch 3 of 11');
  });
  it('ignores absent or malformed progress', () => {
    expect(batchProgressLabel(undefined)).toBeNull();
    expect(batchProgressLabel(null)).toBeNull();
    expect(batchProgressLabel({ done: '3', total: 11 })).toBeNull();
    expect(batchProgressLabel({ done: 1, total: 0 })).toBeNull();
  });
  it('never shows done above total', () => {
    expect(batchProgressLabel({ done: 12, total: 11 })).toBe('Sorting ingredients: batch 11 of 11');
  });
});

describe('stageLabel', () => {
  it('maps the stages the job writes', () => {
    expect(stageLabel('extracting_dishes')).toBe('Reading the dishes and ingredients');
    expect(stageLabel('aligning_products')).toBe('Matching ingredients to products');
    expect(stageLabel('building_quote')).toBe('Building the quote lines');
    expect(stageLabel('complete')).toBeNull();
    expect(stageLabel(undefined)).toBeNull();
  });
});
