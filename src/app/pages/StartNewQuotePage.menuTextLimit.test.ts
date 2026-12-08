// The menu text box used to stop at 5,000 characters, and the browser cut a
// longer paste silently. The Naples menu reads to 11,576. Now 50,000, and a
// cut is reported with the number of characters dropped.
import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

vi.mock('../services/api', () => ({}));

describe('menu text limit', () => {
  it('keeps a long menu whole and reports any cut', async () => {
    const { clampMenuText, MENU_TEXT_LIMIT } = await import('./StartNewQuotePage');
    expect(MENU_TEXT_LIMIT).toBe(50_000);
    expect(clampMenuText('x'.repeat(11_576))).toEqual({ text: 'x'.repeat(11_576), cut: 0 });
    const r = clampMenuText('y'.repeat(50_010));
    expect(r.text.length).toBe(50_000);
    expect(r.cut).toBe(10);
  });

  it('no menu textarea keeps the old silent 5,000 cap', () => {
    const src = fs.readFileSync(path.join(__dirname, 'StartNewQuotePage.tsx'), 'utf-8');
    expect(src).not.toMatch(/maxLength=\{5000\}/);
    expect(src).not.toMatch(/\/ 5,000 characters/);
  });
});
