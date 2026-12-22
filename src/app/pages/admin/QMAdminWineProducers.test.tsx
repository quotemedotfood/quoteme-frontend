// QM admin Wine producers: the list with wine counts, the Everywhere tick
// (sets and clears one row and moves the count), the filter, and a refused
// tick leaving the box as it was.
//
// @vitest-environment jsdom
import { it, expect, vi, afterEach, describe } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor, within } from '@testing-library/react';

const m = vi.hoisted(() => ({
  getAdminWineProducers: vi.fn(),
  setAdminWineProducerEverywhere: vi.fn(),
}));
vi.mock('../../services/adminApi', () => m);

import { MemoryRouter } from 'react-router';
import { QMAdminWineProducers as Page } from './QMAdminWineProducers';

const QMAdminWineProducers = () => <MemoryRouter><Page /></MemoryRouter>;

afterEach(() => { cleanup(); vi.resetAllMocks(); });

const row = (name: string, extra: Record<string, unknown> = {}) => ({
  id: `id-${name.toLowerCase()}`, name, status: 'active', everywhere: false, wines: 3, ...extra,
});
const page = (producers: unknown[], extra: Record<string, unknown> = {}) => ({
  data: { producers, total: producers.length, everywhere_total: 0, page: 1, per_page: 50, ...extra },
});

describe('QMAdminWineProducers', () => {
  it('lists producers with wine counts and the ticked total', async () => {
    m.getAdminWineProducers.mockResolvedValue(page([row('Barefoot', { wines: 40 }), row('Meiomi', { everywhere: true })], { everywhere_total: 1 }));
    render(<QMAdminWineProducers />);
    const table = await screen.findByTestId('wine-producers');
    const bf = within(table).getByText('Barefoot').closest('tr') as HTMLElement;
    expect(within(bf).getByText('40')).toBeTruthy();
    expect((screen.getByLabelText('Everywhere: Meiomi') as HTMLInputElement).checked).toBe(true);
    expect(screen.getByTestId('wine-producers-counts').textContent).toContain('1 ticked everywhere');
  });

  it('a tick saves that producer and moves the count', async () => {
    m.getAdminWineProducers.mockResolvedValue(page([row('Barefoot')]));
    m.setAdminWineProducerEverywhere.mockResolvedValue({ data: row('Barefoot', { everywhere: true }) });
    render(<QMAdminWineProducers />);
    const box = (await screen.findByLabelText('Everywhere: Barefoot')) as HTMLInputElement;
    fireEvent.click(box);
    await waitFor(() => expect((screen.getByLabelText('Everywhere: Barefoot') as HTMLInputElement).checked).toBe(true));
    expect(m.setAdminWineProducerEverywhere).toHaveBeenCalledWith('id-barefoot', true);
    expect(screen.getByTestId('wine-producers-counts').textContent).toContain('1 ticked everywhere');
  });

  it('a refused tick leaves the box as it was and says why', async () => {
    m.getAdminWineProducers.mockResolvedValue(page([row('Barefoot')]));
    m.setAdminWineProducerEverywhere.mockResolvedValue({ error: 'Wine producer not found' });
    render(<QMAdminWineProducers />);
    fireEvent.click(await screen.findByLabelText('Everywhere: Barefoot'));
    expect((await screen.findByRole('alert')).textContent).toContain('Wine producer not found');
    expect((screen.getByLabelText('Everywhere: Barefoot') as HTMLInputElement).checked).toBe(false);
  });

  it('the Everywhere filter asks for ticked producers only', async () => {
    m.getAdminWineProducers.mockResolvedValue(page([row('Barefoot')]));
    render(<QMAdminWineProducers />);
    await screen.findByTestId('wine-producers');
    // CHANGED 2026-12-22 (Moose: every column sorts or filters): held a row of buttons, and no sort sent.
    fireEvent.change(screen.getByLabelText('Filter by Everywhere'), { target: { value: 'yes' } });
    await waitFor(() => expect(m.getAdminWineProducers).toHaveBeenLastCalledWith({ q: '', everywhere: 'yes', page: 1, sort: 'name', dir: 'asc' }));
  });

  it('keeps the filter on screen when nothing matches it', async () => {
    m.getAdminWineProducers.mockResolvedValueOnce(page([row('Barefoot')])).mockResolvedValue(page([]));
    render(<QMAdminWineProducers />);
    await screen.findByTestId('wine-producers');
    fireEvent.change(screen.getByLabelText('Filter by Everywhere'), { target: { value: 'yes' } });
    await screen.findByText('No producers match.');
    expect(screen.getByLabelText('Filter by Everywhere')).toBeTruthy();
  });

  it('sorts by wines, most first, on the server, then turns round, and starts at page 1', async () => {
    m.getAdminWineProducers.mockResolvedValue(page([row('Barefoot')], { total: 120 }));
    render(<QMAdminWineProducers />);
    await screen.findByTestId('wine-producers');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(m.getAdminWineProducers).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 })));
    fireEvent.click(screen.getByRole('button', { name: 'Wines and liquors' }));
    await waitFor(() => expect(m.getAdminWineProducers).toHaveBeenLastCalledWith({ q: '', everywhere: 'all', page: 1, sort: 'wines', dir: 'desc' }));
    fireEvent.click(screen.getByRole('button', { name: 'Wines and liquors' }));
    await waitFor(() => expect(m.getAdminWineProducers).toHaveBeenLastCalledWith(expect.objectContaining({ sort: 'wines', dir: 'asc' })));
    expect(screen.getByRole('columnheader', { name: 'Wines and liquors' }).getAttribute('aria-sort')).toBe('ascending');
  });

  it('opens a producer page from its name', async () => {
    m.getAdminWineProducers.mockResolvedValue(page([row('Barefoot')]));
    render(<QMAdminWineProducers />);
    expect((await screen.findByRole('link', { name: 'Barefoot' })).getAttribute('href')).toBe('/qm-admin/brands/id-barefoot');
  });
});
