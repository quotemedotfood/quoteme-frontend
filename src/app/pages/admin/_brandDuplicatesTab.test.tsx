// The Producers page's Duplicates tab (Moose 2026-11-28, made quicker 2026-12-22).
//   D1 groups A to Z, side by side, one picked to keep, a tie on everything picks nobody
//   D2 the merge icon merges at once, only what is ticked, and leaves Undo in its place
//   D3 a producer that holds more than wines is kept, never merged in
//   D4 Not duplicates acts at once, Undo puts it back, and a refusal is shown
//   D5 select all merges one group per call, skips ties, says so, and one Undo
//      puts the whole batch back, newest first
//   D6 a batch goes on past a group that fails, and names it
//   D7 Undo says when wines could not go back, and keeps Undo when it failed
//   D8 the magnifying glass opens Drinks on the shortest name in the group
//   D9 the lists of past merges and marks, and undoing one of two from there
//   D10 a read that fails says so
//   D11 select all takes only the page on screen
//   D12 the keeper: the more descriptive name, then plural, then the most wines (Moose 2026-12-28)
//   D13 Refresh scans again, clears the Undo lines, and starts from page 1
//   D14 a Refresh that fails keeps the page and its Undo lines
//
// @vitest-environment jsdom
import { it, expect, vi, afterEach, beforeEach, describe } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

const m = vi.hoisted(() => ({
  getAdminBrandDuplicates: vi.fn(),
  mergeAdminBrandDuplicates: vi.fn(),
  undoAdminBrandMerge: vi.fn(),
  dismissAdminBrandDuplicates: vi.fn(),
  undismissAdminBrandDuplicates: vi.fn(),
}));
vi.mock('../../services/adminApi', () => m);
const flag = vi.hoisted(() => ({ announceBrandDuplicatesChanged: vi.fn() }));
vi.mock('../../components/admin/BrandDuplicatesNavBadge', () => flag);

import { BrandDuplicatesTab, GROUPS_PER_PAGE, clearKeeper } from './_brandDuplicatesTab';

type B = { id: string; name: string; aliases: string[]; wines: number; holds: string[] };
type G = { ids: string[]; reasons: ('name' | 'outside_id')[]; brands: B[] };
const b = (id: string, name: string, wines = 0, holds: string[] = []): B => ({ id, name, aliases: [], wines, holds });
const group = (...brands: B[]): G => ({ ids: brands.map((x) => x.id), reasons: ['name'], brands });
const stags = group(b('s1', "Stags' Leap Winery", 4), b('s2', "Stag's Leap Wine Cellars", 9), b('s3', 'Stags Leap', 2));
const gary = group(b('g1', 'Gary Farrell Winery', 6), b('g2', 'Gary Farrell', 3));
const hands = group(b('h1', '14 Hands Winery', 30), b('h2', '14 Hands', 12));
// CHANGED 2026-12-28 (Moose): held Ravenswood and Ravenswood Winery, which the more descriptive name now settles.
const tie = group(b('t1', 'Ravenswood Winery', 5), b('t2', 'RAVENSWOOD WINERY', 5));

// A small stand-in server: a merge or a mark takes the group away, an undo brings it back.
let server: { groups: G[]; merged: Record<string, string>; dismissed: string[][] };
const count = () => live().length;
const live = () => server.groups.filter((g) => !g.ids.some((i) => server.merged[i]) && !server.dismissed.some((d) => d.join() === g.ids.join()));
const start = (...groups: G[]) => { server = { groups, merged: {}, dismissed: [] }; };

beforeEach(() => {
  m.getAdminBrandDuplicates.mockImplementation(async () => ({ data: {
    groups: live(), count: count(),
    merged: Object.entries(server.merged).map(([id, keep]) => ({ id, name: nameOf(id), keep_id: keep, keep_name: nameOf(keep), at: '2026-12-22T18:00:00Z' })),
    dismissed: server.dismissed.map((ids) => ({ ids, names: ids.map(nameOf), at: '2026-12-22T18:00:00Z' })),
  } }));
  m.mergeAdminBrandDuplicates.mockImplementation(async (keep: string, ids: string[]) => { ids.forEach((i) => { server.merged[i] = keep; }); return { data: { merged: ids.length, keep_id: keep, count: count() } }; });
  m.undoAdminBrandMerge.mockImplementation(async (id: string) => { delete server.merged[id]; return { data: { producers: 1, wines_back: 3, wines_skipped: 0, folds_back: 0, folds_skipped: 0, count: count() } }; });
  m.dismissAdminBrandDuplicates.mockImplementation(async (ids: string[]) => { server.dismissed.push(ids); return { data: { dismissed: ids, count: count() } }; });
  m.undismissAdminBrandDuplicates.mockImplementation(async (ids: string[]) => { server.dismissed = server.dismissed.filter((d) => d.join() !== ids.join()); return { data: { undismissed: ids, count: count() } }; });
});
afterEach(() => { cleanup(); vi.resetAllMocks(); });

const nameOf = (id: string) => server.groups.flatMap((g) => g.brands).find((x) => x.id === id)?.name ?? id;
const open = async () => { render(<MemoryRouter><BrandDuplicatesTab /></MemoryRouter>); await screen.findByTestId('duplicates-bar'); };
const tiles = () => screen.queryAllByTestId('duplicate-group');
const tile = (name: string) => tiles().find((t) => t.textContent!.includes(name))!;
const press = (el: HTMLElement, name: string) => fireEvent.click(within(el).getByRole('button', { name }));
const checked = (el: HTMLElement, label: string) => (within(el).getByLabelText(label) as HTMLInputElement).checked;
const idle = () => waitFor(() => expect(screen.queryByText(/Working|Undoing/)).toBeNull());

describe('BrandDuplicatesTab', () => {
  // CHANGED 2026-12-22 (Moose): held "nothing is ticked and Merge is off until a producer is kept".
  it('D1 lists groups A to Z with one picked to keep, and nobody on a tie', async () => {
    start(stags, tie, gary);
    await open();
    expect(tiles().map((t) => within(t).getAllByTestId('duplicate-brand')[0].textContent)).toEqual([
      expect.stringContaining('Gary Farrell'), expect.stringContaining('Ravenswood'), expect.stringContaining("Stag's Leap Wine Cellars"),
    ]);
    expect(screen.getByText('3 groups to check')).toBeTruthy();
    expect(flag.announceBrandDuplicatesChanged).toHaveBeenCalledWith(3);
    expect(checked(tile('Gary'), 'Keep Gary Farrell Winery')).toBe(true);
    expect(checked(tile('Gary'), 'Merge Gary Farrell')).toBe(true);
    expect(tile('Gary').textContent).toContain('6 wines');
    expect(checked(tile('Ravenswood'), 'Keep Ravenswood Winery')).toBe(false);
    expect(checked(tile('Ravenswood'), 'Keep RAVENSWOOD WINERY')).toBe(false);
    expect((within(tile('Ravenswood')).getByRole('button', { name: 'Merge into the one kept' }) as HTMLButtonElement).disabled).toBe(true);
  });

  // CHANGED 2026-12-22 (Moose): held a "Move 4 wines from ... into ...?" confirm before the merge.
  it('D2 merges at once, only what is ticked, and Undo takes the tile\'s place', async () => {
    start(stags, gary);
    await open();
    fireEvent.click(within(tile('Stags')).getByLabelText('Keep Stags Leap'));
    // Stag's Leap Wine Cellars is a different winery: untick it.
    fireEvent.click(within(tile('Stags')).getByLabelText("Merge Stag's Leap Wine Cellars"));
    press(tile('Stags'), 'Merge into the one kept');
    const line = await screen.findByTestId('duplicate-done');
    expect(m.mergeAdminBrandDuplicates.mock.calls).toEqual([['s3', ['s1']]]);
    expect(line.textContent).toContain("Merged Stags' Leap Winery into Stags Leap.");
    expect(flag.announceBrandDuplicatesChanged).toHaveBeenLastCalledWith(1);
    await idle();
    press(line, 'Undo');
    await waitFor(() => expect(tiles()).toHaveLength(2));
    expect(m.undoAdminBrandMerge.mock.calls).toEqual([['s1']]);
    expect(screen.queryByTestId('duplicate-done')).toBeNull();
    expect(flag.announceBrandDuplicatesChanged).toHaveBeenLastCalledWith(2);
  });

  it('D3 lets a producer that holds more than wines be kept, never merged in', async () => {
    start(group(b('g1', 'Gary Farrell Winery', 6), b('g2', 'Gary Farrell', 3, ['catalogs'])));
    await open();
    const t = tiles()[0];
    expect(t.textContent).toContain('it also holds catalogs');
    expect((within(t).getByLabelText('Merge Gary Farrell') as HTMLInputElement).disabled).toBe(true);
    expect((within(t).getByRole('button', { name: 'Merge into the one kept' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(within(t).getByLabelText('Keep Gary Farrell'));
    expect(checked(t, 'Merge Gary Farrell Winery')).toBe(true);
  });

  it('D4 marks Not duplicates at once with Undo, and shows a refusal', async () => {
    start(stags);
    await open();
    m.dismissAdminBrandDuplicates.mockResolvedValueOnce({ error: 'Those producers are not one suggested group.' });
    press(tiles()[0], 'Not duplicates');
    expect((await screen.findByRole('alert')).textContent).toContain('not one suggested group');
    await idle();
    expect(tiles()).toHaveLength(1);
    press(tiles()[0], 'Not duplicates');
    const line = await screen.findByTestId('duplicate-done');
    expect(m.dismissAdminBrandDuplicates).toHaveBeenLastCalledWith(['s1', 's2', 's3']);
    await idle();
    press(line, 'Undo');
    await waitFor(() => expect(tiles()).toHaveLength(1));
    expect(m.undismissAdminBrandDuplicates).toHaveBeenCalledWith(['s1', 's2', 's3']);
  });

  it('D5 merges every selected group, skips a tie, and one Undo puts the batch back, newest first', async () => {
    start(stags, tie, gary, hands);
    await open();
    fireEvent.click(screen.getByLabelText('Select all on this page'));
    expect(screen.getByText('4 selected')).toBeTruthy();
    press(screen.getByTestId('duplicates-bar'), 'Merge selected');
    const said = await screen.findByTestId('duplicates-result');
    await idle();
    expect(said.textContent).toContain('Merged 3 groups. Skipped 1');
    expect(m.mergeAdminBrandDuplicates.mock.calls).toEqual([['h1', ['h2']], ['g1', ['g2']], ['s2', ['s1', 's3']]]);
    expect(tiles()).toHaveLength(1);
    press(screen.getByTestId('duplicates-bar'), 'Undo all');
    await waitFor(() => expect(tiles()).toHaveLength(4));
    expect(m.undoAdminBrandMerge.mock.calls.map((c) => c[0])).toEqual(['s3', 's1', 'g2', 'h2']);
    await idle();
    expect(server.merged).toEqual({});
    expect(screen.queryAllByTestId('duplicate-done')).toHaveLength(0);
    expect(screen.getByTestId('duplicates-result').textContent).toContain('Put back 3 groups.');
  });

  it('D5b marks every selected group Not duplicates, ties too', async () => {
    start(tie, gary);
    await open();
    fireEvent.click(screen.getByLabelText('Select all on this page'));
    press(screen.getByTestId('duplicates-bar'), 'Not duplicates, selected');
    await waitFor(() => expect(screen.getByTestId('duplicates-result').textContent).toContain('Marked 2 groups not duplicates.'));
    await idle();
    press(screen.getByTestId('duplicates-bar'), 'Undo all');
    await waitFor(() => expect(tiles()).toHaveLength(2));
    expect(server.dismissed).toEqual([]);
  });

  it('D6 goes on past a group that fails, and names it', async () => {
    start(gary, hands);
    await open();
    m.mergeAdminBrandDuplicates.mockResolvedValueOnce({ error: 'Those producers are not suggested together.' });
    fireEvent.click(screen.getByLabelText('Select all on this page'));
    press(screen.getByTestId('duplicates-bar'), 'Merge selected');
    await waitFor(() => expect(screen.getByTestId('duplicates-result').textContent).toContain('Merged 1 group.'));
    expect(screen.getByRole('alert').textContent).toContain('14 Hands: Those producers are not suggested together.');
    await idle();
    expect(tile('14 Hands')).toBeTruthy();
  });

  it('D7 says when wines could not go back, and keeps Undo when it failed', async () => {
    start(gary);
    await open();
    press(tiles()[0], 'Merge into the one kept');
    await screen.findByTestId('duplicate-done');
    await idle();
    m.undoAdminBrandMerge.mockResolvedValueOnce({ error: 'Server error' });
    press(screen.getByTestId('duplicate-done'), 'Undo');
    expect((await screen.findByRole('alert')).textContent).toContain('Server error');
    await idle();
    m.undoAdminBrandMerge.mockImplementationOnce(async (id: string) => { delete server.merged[id]; return { data: { producers: 1, wines_back: 1, wines_skipped: 1, folds_back: 0, folds_skipped: 1, count: 1 } }; });
    press(screen.getByTestId('duplicate-done'), 'Undo');
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('2 wines could not be put back.'));
  });

  it('D8 opens Drinks on the shortest name in the group', async () => {
    start(hands);
    await open();
    expect(within(tiles()[0]).getByRole('link', { name: '14 Hands Winery' }).getAttribute('href')).toBe('/qm-admin/brands/h1');
    expect(within(tiles()[0]).getByRole('link', { name: 'See these wines in Drinks' }).getAttribute('href')).toBe('/qm-admin/beverages/wines?producer=14%20Hands');
  });

  it('D9 lists past merges and marks, and undoing one of two leaves the tile its other', async () => {
    start(stags, gary);
    server.dismissed = [gary.ids];
    await open();
    expect(screen.getByTestId('duplicates-dismissed').textContent).toContain('Gary Farrell Winery, Gary Farrell');
    press(screen.getByTestId('duplicates-dismissed'), 'Suggest again');
    await waitFor(() => expect(tiles()).toHaveLength(2));
    await idle();
    press(tile('Stags'), 'Merge into the one kept');
    await screen.findByTestId('duplicate-done');
    await idle();
    const row = within(screen.getByTestId('duplicates-merged')).getByText(/Stags' Leap Winery into Stag's Leap Wine Cellars/).closest('li')!;
    press(row, 'Undo');
    await waitFor(() => expect(m.undoAdminBrandMerge.mock.calls).toEqual([['s1']]));
    await idle();
    press(screen.getByTestId('duplicate-done'), 'Undo');
    await waitFor(() => expect(m.undoAdminBrandMerge.mock.calls).toEqual([['s1'], ['s3']]));
  });

  it('D10 says so when the read fails', async () => {
    m.getAdminBrandDuplicates.mockResolvedValueOnce({ error: 'Forbidden' });
    render(<MemoryRouter><BrandDuplicatesTab /></MemoryRouter>);
    expect((await screen.findByRole('alert')).textContent).toContain('Forbidden');
  });

  it('D11 selects only the page on screen', async () => {
    const many = Array.from({ length: GROUPS_PER_PAGE + 2 }, (_, i) => {
      const n = String(i).padStart(2, '0');
      return group(b(`a${n}`, `Maker ${n}`, 1), b(`b${n}`, `Maker ${n} Winery`, 2));
    });
    start(...many);
    await open();
    expect(tiles()).toHaveLength(GROUPS_PER_PAGE);
    fireEvent.click(screen.getByLabelText('Select all on this page'));
    expect(screen.getByText(`${GROUPS_PER_PAGE} selected`)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(tiles()).toHaveLength(2);
    expect(screen.queryByText(/ selected$/)).toBeNull();
    // Coming back does not bring the old ticks back either.
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(tiles()).toHaveLength(GROUPS_PER_PAGE);
    expect(screen.queryByText(/ selected$/)).toBeNull();
  });

  describe('D12 which one is kept', () => {
    const kept = (...brands: B[]) => clearKeeper(group(...brands))?.name ?? null;

    it.each([
      ['Daou Vineyards', 'Daou'], ['Cobb Wines', 'Cobb'], ['Colorado Cellars', 'Colorado'],
      ['Dancing Crow Vineyards', 'Dancing Crow'], ['Klein Cellars', 'Klein'], ['Chimney Rock Winery', 'Chimney Rock'],
    ])('the more descriptive name, whatever the wine counts: %s over %s', (longer, shorter) => {
      expect(kept(b('1', shorter, 28), b('2', longer, 1))).toBe(longer);
      expect(kept(b('2', longer, 1), b('1', shorter, 28))).toBe(longer);
    });

    it('then the plural over the singular, whatever the wine counts', () => {
      expect(kept(b('1', 'Beaulieu Vineyard', 40), b('2', 'Beaulieu Vineyards', 2))).toBe('Beaulieu Vineyards');
      expect(kept(b('1', 'Ridge Winery', 40), b('2', 'Ridge Wineries', 2))).toBe('Ridge Wineries');
      // The name with more words still comes first.
      expect(kept(b('1', 'Beaulieu Vineyards', 2), b('2', 'Beaulieu Vineyard Winery', 1))).toBe('Beaulieu Vineyard Winery');
    });

    it('then the most wines, when neither name says more', () => {
      expect(kept(b('1', 'Gary Farrell Vineyards', 3), b('2', 'Gary Farrell Winery', 6))).toBe('Gary Farrell Winery');
      expect(kept(b('1', 'Elijah Craig', 3), b('2', 'ELIJAH CRAIG', 6))).toBe('ELIJAH CRAIG');
      expect(kept(b('1', 'Elijah Craig', 3), b('2', 'Elijah Craig', 3))).toBeNull();
    });

    it('does not count punctuation, "and", or a vintage in front as more descriptive', () => {
      expect(kept(b('1', 'J. Lohr', 9), b('2', 'J Lohr', 2))).toBe('J. Lohr');
      expect(kept(b('1', 'Smith Hook', 9), b('2', 'Smith & Hook', 2))).toBe('Smith Hook');
      expect(kept(b('1', 'Smith Hook', 9), b('2', 'Smith and Hook', 2))).toBe('Smith Hook');
      expect(kept(b('1', 'Dom Pérignon', 16), b('2', '2015 Dom Perignon', 2))).toBe('Dom Pérignon');
    });
  });

  it('D13 Refresh scans again, clears the Undo lines, and starts from page 1', async () => {
    const many = Array.from({ length: GROUPS_PER_PAGE + 1 }, (_, i) => {
      const n = String(i).padStart(2, '0');
      return group(b(`a${n}`, `Maker ${n}`, 1), b(`b${n}`, `Maker ${n} Winery`, 2));
    });
    start(...many);
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    press(tiles()[0], 'Merge into the one kept');
    await screen.findByTestId('duplicate-done');
    await idle();
    // Another person adds a producer meanwhile.
    server.groups.push(gary);
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(tile('Gary Farrell')).toBeTruthy());
    expect(screen.queryByTestId('duplicate-done')).toBeNull();
    expect(screen.getByText('Page 1 of 2')).toBeTruthy();
    expect(flag.announceBrandDuplicatesChanged).toHaveBeenLastCalledWith(GROUPS_PER_PAGE + 1);
    // The merge can still be undone, from the list below.
    press(screen.getByTestId('duplicates-merged'), 'Undo');
    await waitFor(() => expect(m.undoAdminBrandMerge).toHaveBeenCalledWith(`a${GROUPS_PER_PAGE}`));
  });

  it('D13a Refresh brings back a group whose merge was undone somewhere else', async () => {
    start(gary, hands);
    await open();
    press(tile('Gary'), 'Merge into the one kept');
    await screen.findByTestId('duplicate-done');
    await idle();
    server.merged = {};
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(tiles()).toHaveLength(2));
    expect(screen.queryByTestId('duplicate-done')).toBeNull();
  });

  it('D13b Refresh is there when nothing is left to check', async () => {
    start();
    render(<MemoryRouter><BrandDuplicatesTab /></MemoryRouter>);
    await screen.findByTestId('duplicates-none');
    server.groups = [gary];
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(tiles()).toHaveLength(1));
  });

  it('D14 a Refresh that fails keeps the page and its Undo lines', async () => {
    start(gary, hands);
    await open();
    press(tile('Gary'), 'Merge into the one kept');
    await screen.findByTestId('duplicate-done');
    await idle();
    m.getAdminBrandDuplicates.mockResolvedValueOnce({ error: 'Server error' });
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Server error');
    expect(screen.getByTestId('duplicate-done')).toBeTruthy();
    expect(tiles()).toHaveLength(1);
  });
});
