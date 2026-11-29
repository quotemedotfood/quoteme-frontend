// The Brands page's Duplicates tab: groups listed A to Z, nothing ticked
// until Moose picks the one to keep, a producer that holds more than wines
// can be kept but not merged in, a merge sends the ids picked after a
// confirm, Not duplicates sends the whole group, Undo and Suggest again,
// and the sidebar flag is told each new count.
//
// @vitest-environment jsdom
import { it, expect, vi, afterEach, describe } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor, within } from '@testing-library/react';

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

import { BrandDuplicatesTab } from './_brandDuplicatesTab';

afterEach(() => { cleanup(); vi.resetAllMocks(); });

const b = (id: string, name: string, wines = 0, holds: string[] = []) => ({ id, name, aliases: [], wines, holds });
const stags = { ids: ['s1', 's2', 's3'], reasons: ['name'], brands: [b('s1', "Stags' Leap Winery", 4), b('s2', "Stag's Leap Wine Cellars", 9), b('s3', 'Stags Leap', 2)] };
const gary = { ids: ['g1', 'g2'], reasons: ['name'], brands: [b('g1', 'Gary Farrell Winery', 6), b('g2', 'Gary Farrell', 3, ['catalogs'])] };
const answer = (over = {}) => ({ data: { groups: [stags, gary], merged: [], dismissed: [], count: 2, ...over } });

describe('BrandDuplicatesTab', () => {
  it('lists the groups A to Z and tells the sidebar flag the count', async () => {
    m.getAdminBrandDuplicates.mockResolvedValueOnce(answer());
    render(<BrandDuplicatesTab />);
    const groups = await screen.findAllByTestId('duplicate-group');
    expect(groups).toHaveLength(2);
    expect(groups[0].textContent).toContain('Gary Farrell');
    expect(groups[1].textContent).toContain('Stags Leap');
    expect(screen.getByText('2 groups to check')).toBeTruthy();
    expect(flag.announceBrandDuplicatesChanged).toHaveBeenCalledWith(2);
    // Nothing is ticked and Merge is off until a producer is kept.
    expect(within(groups[1]).getAllByRole('checkbox').every((c) => !(c as HTMLInputElement).checked)).toBe(true);
    expect((within(groups[1]).getByRole('button', { name: 'Merge into the one kept' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('merges only the producers ticked into the one kept, after a confirm', async () => {
    m.getAdminBrandDuplicates.mockResolvedValueOnce(answer());
    render(<BrandDuplicatesTab />);
    const g = (await screen.findAllByTestId('duplicate-group'))[1];

    fireEvent.click(within(g).getByLabelText('Keep Stags Leap'));
    // Stag's Leap Wine Cellars is a different winery: untick it.
    fireEvent.click(within(g).getByLabelText("Merge Stag's Leap Wine Cellars"));
    fireEvent.click(within(g).getByRole('button', { name: 'Merge into the one kept' }));
    expect(within(g).getByTestId('merge-confirm').textContent).toContain("Move 4 wines from Stags' Leap Winery into Stags Leap?");
    expect(m.mergeAdminBrandDuplicates).not.toHaveBeenCalled();

    m.mergeAdminBrandDuplicates.mockResolvedValueOnce({ data: { merged: 1, keep_id: 's3', count: 1 } });
    m.getAdminBrandDuplicates.mockResolvedValueOnce(answer({ groups: [gary], count: 1 }));
    fireEvent.click(within(g).getByRole('button', { name: 'Merge' }));
    await waitFor(() => expect(m.mergeAdminBrandDuplicates).toHaveBeenCalledWith('s3', ['s1']));
    await waitFor(() => expect(screen.getAllByTestId('duplicate-group')).toHaveLength(1));
    expect(flag.announceBrandDuplicatesChanged).toHaveBeenLastCalledWith(1);
  });

  it('lets a producer that holds more than wines be kept, never merged in', async () => {
    m.getAdminBrandDuplicates.mockResolvedValueOnce(answer());
    render(<BrandDuplicatesTab />);
    const g = (await screen.findAllByTestId('duplicate-group'))[0];
    expect(g.textContent).toContain('it also holds catalogs');

    fireEvent.click(within(g).getByLabelText('Keep Gary Farrell Winery'));
    expect((within(g).getByLabelText('Merge Gary Farrell') as HTMLInputElement).disabled).toBe(true);
    expect((within(g).getByRole('button', { name: 'Merge into the one kept' }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(within(g).getByLabelText('Keep Gary Farrell'));
    expect((within(g).getByLabelText('Merge Gary Farrell Winery') as HTMLInputElement).checked).toBe(true);
  });

  it('sends the whole group for Not duplicates, and shows a refusal', async () => {
    m.getAdminBrandDuplicates.mockResolvedValueOnce(answer());
    render(<BrandDuplicatesTab />);
    const g = (await screen.findAllByTestId('duplicate-group'))[1];
    m.dismissAdminBrandDuplicates.mockResolvedValueOnce({ error: 'Those producers are not one suggested group.' });
    fireEvent.click(within(g).getByRole('button', { name: 'Not duplicates' }));
    await waitFor(() => expect(m.dismissAdminBrandDuplicates).toHaveBeenCalledWith(['s1', 's2', 's3']));
    expect((await within(g).findByRole('alert')).textContent).toContain('not one suggested group');
  });

  it('lists merges with Undo and Not duplicates with Suggest again', async () => {
    m.getAdminBrandDuplicates.mockResolvedValueOnce(answer({
      groups: [], count: 0,
      merged: [{ id: 'g2', name: 'Gary Farrell', keep_id: 'g1', keep_name: 'Gary Farrell Winery', at: '2026-11-29T18:00:00Z' }],
      dismissed: [{ ids: ['s1', 's2'], names: ["Stags' Leap Winery", "Stag's Leap Wine Cellars"], at: '2026-11-29T18:00:00Z' }],
    }));
    render(<BrandDuplicatesTab />);
    expect(await screen.findByTestId('duplicates-none')).toBeTruthy();
    expect(screen.getByTestId('duplicates-merged').textContent).toContain('Gary Farrell into Gary Farrell Winery');

    m.undoAdminBrandMerge.mockResolvedValueOnce({ data: { producers: 1, count: 1 } });
    m.getAdminBrandDuplicates.mockResolvedValueOnce(answer({ groups: [gary], count: 1 }));
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(m.undoAdminBrandMerge).toHaveBeenCalledWith('g2'));
    await screen.findAllByTestId('duplicate-group');

    cleanup();
    m.getAdminBrandDuplicates.mockResolvedValueOnce(answer({
      groups: [], count: 0, dismissed: [{ ids: ['s1', 's2'], names: ['A', 'B'], at: '2026-11-29T18:00:00Z' }],
    }));
    render(<BrandDuplicatesTab />);
    m.undismissAdminBrandDuplicates.mockResolvedValueOnce({ data: { undismissed: ['s1', 's2'], count: 1 } });
    m.getAdminBrandDuplicates.mockResolvedValueOnce(answer({ count: 1 }));
    fireEvent.click(await screen.findByRole('button', { name: 'Suggest again' }));
    await waitFor(() => expect(m.undismissAdminBrandDuplicates).toHaveBeenCalledWith(['s1', 's2']));
  });

  it('says so when the read fails', async () => {
    m.getAdminBrandDuplicates.mockResolvedValueOnce({ error: 'Forbidden' });
    render(<BrandDuplicatesTab />);
    expect((await screen.findByRole('alert')).textContent).toContain('Forbidden');
  });
});
