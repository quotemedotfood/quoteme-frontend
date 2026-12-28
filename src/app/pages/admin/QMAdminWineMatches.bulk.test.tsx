// REVIEW QUEUE, WINE AND LIQUOR, redesigned (Moose 2026-12-28).
//   W1 opens on the drinks most stores carry, and Stores and Submitted sort
//   W2 one reason, "only this reason" on unless it is turned off
//   W3 25, 50, 100, or 250 rows a page
//   W4 Select all ticks this page only, and Approve selected sends those ids
//   W5 a skipped row is named, and a failure approves nothing and says so
//   W6 a new page or filter drops the ticks
//   W7 icon actions with their names on hover, and short reasons with the
//      whole sentence on hover
//   W8 the table cannot scroll sideways
//   W9 a decided tab has no boxes
//   W10 deciding the last row on a page reads the next ones
//
// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, cleanup, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

const PROPOSED = "producer and wine name proposed from the store's item name";
const row = (id: string, over: Record<string, unknown> = {}) => ({
  id, status: 'pending', submitted_at: '2026-12-01T00:00:00Z', reviewed_at: null, reviewed_by_user_id: null, review_notes: null,
  source_data: { source_table: 'products', source_id: `p-${id}`, reasons: [PROPOSED, 'no colour'], raw: { product_name: `MADE UP ${id}` } },
  reason_codes: ['producer', 'color'], store_count: 4, resolved_data: null,
  beverage: { id: `bev-${id}`, name: `Drink ${id}`, kind: 'wine', color: 'red', brand: { id: 'b', name: 'Maker' } },
  ...over,
});
const m = vi.hoisted(() => ({ getWineMatchSubmissions: vi.fn(), bulkApproveWineMatches: vi.fn(), approveWineMatch: vi.fn() }));
vi.mock('../../services/adminApi', async (orig) => ({ ...(await orig<object>()), ...m }));
import { QMAdminWineMatches } from './QMAdminWineMatches';

const page = (ids: string[], total = ids.length) => ({ data: { rows: ids.map((i) => row(i)), page: 1, per_page: 50, total_count: total, total_pages: Math.max(1, Math.ceil(total / 50)) } });
beforeEach(() => { m.getWineMatchSubmissions.mockResolvedValue(page(['a', 'b'], 120)); });
afterEach(() => { cleanup(); vi.resetAllMocks(); });

async function open() {
  render(<MemoryRouter><QMAdminWineMatches /></MemoryRouter>);
  await screen.findByTestId('wine-match-row-a');
}
const asked = () => m.getWineMatchSubmissions.mock.calls.at(-1)![0];
const pick = (id: string) => screen.getByTestId(`wine-match-pick-${id}`);
const ticked = (id: string) => pick(id).getAttribute('data-state') === 'checked';
const bulk = () => screen.getByTestId('wine-match-bulk-approve') as HTMLButtonElement;

describe('Wine and liquor, in bulk', () => {
  it('W1 opens on the drinks most stores carry, and sorts by either column', async () => {
    await open();
    expect(asked()).toMatchObject({ sort: 'stores', dir: 'desc', page: 1, per_page: 50 });
    fireEvent.click(screen.getByRole('button', { name: /^Stores/ }));
    await waitFor(() => expect(asked()).toMatchObject({ sort: 'stores', dir: 'asc' }));
    fireEvent.click(await screen.findByRole('button', { name: /^Submitted/ }));
    await waitFor(() => expect(asked()).toMatchObject({ sort: 'submitted', dir: 'asc' }));
    fireEvent.click(await screen.findByRole('button', { name: /^Submitted/ }));
    await waitFor(() => expect(asked()).toMatchObject({ sort: 'submitted', dir: 'desc' }));
    fireEvent.click(await screen.findByRole('button', { name: /^Stores/ }));
    await waitFor(() => expect(asked()).toMatchObject({ sort: 'stores', dir: 'desc' }));
  });

  it('W2 filters by one reason, and leaves out rows with another unless told not to', async () => {
    await open();
    expect(asked().reason).toBeUndefined();
    fireEvent.change(screen.getByLabelText('Why it was flagged'), { target: { value: 'producer' } });
    await waitFor(() => expect(asked()).toMatchObject({ reason: 'producer', only: true, page: 1 }));
    fireEvent.click(await screen.findByLabelText('Only this reason', { selector: 'button' }));
    await waitFor(() => expect(asked()).toMatchObject({ reason: 'producer', only: false }));
  });

  it('W3 offers 25, 50, 100, and 250 rows a page', async () => {
    await open();
    const size = screen.getByLabelText('Rows per page') as HTMLSelectElement;
    expect([...size.options].map((o) => o.value)).toEqual(['25', '50', '100', '250']);
    fireEvent.change(size, { target: { value: '250' } });
    await waitFor(() => expect(asked()).toMatchObject({ per_page: 250, page: 1 }));
  });

  it('W4 selects this page and approves exactly those ids', async () => {
    m.bulkApproveWineMatches.mockResolvedValue({ data: { approved: ['a', 'b'], skipped: [] } });
    await open();
    expect(bulk().disabled).toBe(true);
    fireEvent.click(screen.getByLabelText('Select all on this page'));
    expect(bulk().textContent).toContain('Approve 2 selected');
    fireEvent.click(pick('a'));
    expect(bulk().textContent).toContain('Approve 1 selected');
    m.getWineMatchSubmissions.mockResolvedValue(page(['c'], 119));
    fireEvent.click(bulk());
    await waitFor(() => expect(m.bulkApproveWineMatches).toHaveBeenCalledWith(['b']));
    await screen.findByTestId('wine-match-row-c');
    expect(m.bulkApproveWineMatches).toHaveBeenCalledTimes(1);
  });

  it('W5 says what was skipped, and what failed', async () => {
    await open();
    m.bulkApproveWineMatches.mockResolvedValueOnce({ error: 'Pick 1 to 250 matches' });
    fireEvent.click(pick('a'));
    fireEvent.click(bulk());
    expect((await screen.findByRole('status')).textContent).toBe('Nothing was approved. Pick 1 to 250 matches');
    expect(ticked('a')).toBe(true);
    m.bulkApproveWineMatches.mockResolvedValueOnce({ data: { approved: [], skipped: [{ id: 'a', reason: 'already decided' }] } });
    fireEvent.click(bulk());
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Approved 0. Skipped 1: already decided.'));
  });

  it('W6 drops the ticks when the rows change', async () => {
    await open();
    fireEvent.click(pick('a'));
    expect(ticked('a')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(asked()).toMatchObject({ page: 2 }));
    await waitFor(() => expect(ticked('a')).toBe(false));
    expect(bulk().disabled).toBe(true);
  });

  it('W7 names each icon on hover, and each short reason in full', async () => {
    await open();
    for (const [id, name] of [['approve', 'Approve'], ['relink', 'Relink'], ['reject', 'Reject']]) {
      const button = screen.getByTestId(`wine-match-${id}-a`);
      expect([button.textContent, button.getAttribute('title')]).toEqual(['', name]);
    }
    const line = screen.getByTestId('wine-match-row-a');
    expect([...line.querySelectorAll('li')].map((li) => [li.textContent, li.title])).toEqual([['+ Producer', PROPOSED], ['+ Color', 'no colour']]);
    expect(line.textContent).toContain('4');
  });

  it('W8 keeps the table inside the page', async () => {
    await open();
    const table = screen.getByRole('table');
    expect(table.className).toContain('table-fixed');
    expect(table.className).toContain('[&_td]:whitespace-normal');
  });

  it('W9 has no boxes on a decided tab', async () => {
    await open();
    fireEvent.click(screen.getByTestId('wine-match-tab-approved'));
    await waitFor(() => expect(asked()).toMatchObject({ status: 'approved' }));
    await waitFor(() => expect(screen.queryByTestId('wine-match-pick-a')).toBeNull());
    expect(screen.queryByTestId('wine-match-bulk-approve')).toBeNull();
    expect(screen.queryByLabelText('Select all on this page')).toBeNull();
  });

  it('W10 reads the next rows when the last one on the page is decided', async () => {
    m.getWineMatchSubmissions.mockResolvedValue(page(['a'], 51));
    m.approveWineMatch.mockResolvedValue({ data: {} });
    await open();
    m.getWineMatchSubmissions.mockResolvedValue(page(['next'], 50));
    fireEvent.click(screen.getByTestId('wine-match-approve-a'));
    expect(await screen.findByTestId('wine-match-row-next')).toBeTruthy();
  });
});
