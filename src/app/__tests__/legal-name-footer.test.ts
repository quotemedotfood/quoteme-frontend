// LEGAL NAME ON quoteme.food (Moose 12-17, Twilio 30907).
//   LN1 the raw index.html names Find Better Food Inc, outside #root, so a
//       reviewer who does not run JavaScript still reads it
//   LN2 the line links the business privacy and terms pages
//   LN3 the line is not hidden
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const html = readFileSync(resolve(__dirname, '../../../index.html'), 'utf8');
const footer = html.match(/<footer id="legal-name"[\s\S]*?<\/footer>/)?.[0] ?? '';

describe('legal name footer on quoteme.food', () => {
  it('LN1 names Find Better Food Inc in the raw HTML, outside the app root', () => {
    expect(footer).toContain('QuoteMe and PairIt are products of Find Better Food Inc.');
    expect(html.indexOf('<footer id="legal-name"')).toBeGreaterThan(html.indexOf('<div id="root"></div>'));
  });

  it('LN2 links the business privacy and terms pages', () => {
    expect(footer).toContain('href="https://www.pairitwines.com/business/privacy"');
    expect(footer).toContain('href="https://www.pairitwines.com/business/terms"');
  });

  it('LN3 is not hidden', () => {
    expect(footer).not.toMatch(/display\s*:\s*none|visibility\s*:\s*hidden|\bhidden\b/);
  });
});
