// Catalog rules (Moose 2026-12-21): the Catalogs picker and the exclusions
// drawer that moved here from Distributors.
//   P1 the picker lists the catalogs, and says so when they do not load
//   P2 a link from Ingestion rules keeps its brand and category
//   P3 choosing another catalog clears them
//   X1 the drawer saves to the distributor it was opened on
//   X2 a slow answer for one distributor never shows under another
//   X4 ticks left unsaved on one distributor do not carry over to the next
//   X3 a refused load says why and leaves nothing to save
//
// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { useState } from 'react';

const m = vi.hoisted(() => ({
  getDiagnosticsCatalogs: vi.fn(),
  getAdminCatalogStats: vi.fn(),
  getAdminCatalogProducts: vi.fn(),
  getAdminDistributors: vi.fn(),
  getAdminSubcategoryExclusions: vi.fn(),
  updateAdminSubcategoryExclusions: vi.fn(),
}));
vi.mock('../../services/adminApi', async (orig) => ({ ...(await orig<object>()), ...m }));
vi.mock('../../services/api', async (orig) => ({ ...(await orig<object>()), ...m }));
vi.mock('../../components/SubcategoryExclusionDrawer', () => ({
  // Like the real one, it holds unsaved ticks in its own state while closed.
  default: function Drawer(p: { isOpen: boolean; data: { tag: string } | null; onSave: (a: object) => void; onClose: () => void }) {
    const [ticks, setTicks] = useState(0);
    return p.isOpen ? (
      <div data-testid="drawer">
        <button onClick={() => setTicks(ticks + 1)}>tick</button>
        <span data-testid="ticks">{ticks}</span>
        <span data-testid="drawer-data">{p.data?.tag ?? 'none'}</span>
        <button onClick={() => p.onSave({ exclude: ['wine'] })}>save</button>
        <button onClick={p.onClose}>close</button>
      </div>
    ) : null;
  },
}));

import { CatalogsTab } from './QMAdminMatchingEngine';
import { QMAdminDistributorExclusions } from './QMAdminDistributorExclusions';

afterEach(() => { cleanup(); vi.resetAllMocks(); });

const cat = (id: string, name: string) => ({ id, distributor_name: name, product_count: 2, is_demo: false, created_at: '2026-01-01' });

function renderCatalogs(query = '') {
  m.getAdminCatalogStats.mockResolvedValue({ error: 'off' });
  m.getAdminCatalogProducts.mockResolvedValue({ error: 'off' });
  render(<MemoryRouter initialEntries={[`/qm-admin/catalog-rules/catalogs${query}`]}><CatalogsTab /></MemoryRouter>);
}
const picker = () => screen.getByRole('combobox', { name: 'Select Catalog' });
const lastProducts = () => m.getAdminCatalogProducts.mock.calls.at(-1)!;

describe('the Catalogs picker', () => {
  it('P1 lists the catalogs', async () => {
    m.getDiagnosticsCatalogs.mockResolvedValue({ data: { catalogs: [cat('c1', 'Altamira'), cat('c2', 'Fish Guys')] } });
    renderCatalogs();
    expect(await screen.findByRole('option', { name: /Altamira/ })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('P1 says when the list did not load', async () => {
    m.getDiagnosticsCatalogs.mockResolvedValue({ error: 'Diagnostics not available in this environment' });
    renderCatalogs();
    expect((await screen.findByRole('alert')).textContent).toContain('The catalog list did not load');
  });

  it('P2 and P3 keep a link\'s brand and category until a catalog is chosen', async () => {
    m.getDiagnosticsCatalogs.mockResolvedValue({ data: { catalogs: [cat('c1', 'Altamira'), cat('c2', 'Fish Guys')] } });
    renderCatalogs('?brand=Acme&category=dairy');
    await waitFor(() => expect(m.getAdminCatalogProducts).toHaveBeenCalled());
    await act(async () => {});
    expect(lastProducts()[0]).toBe('c1');
    expect(lastProducts()[3]).toEqual({ category: 'dairy', search: 'Acme', brand: 'Acme' });

    fireEvent.change(picker(), { target: { value: 'c2' } });
    await waitFor(() => expect(lastProducts()[0]).toBe('c2'));
    expect(lastProducts()[3]).toEqual({ category: undefined, search: undefined, brand: undefined });
  });
});

describe('Distributor exclusions', () => {
  const open = async (name: string) => fireEvent.click(await screen.findByRole('button', { name: `Subcategory exclusions for ${name}` }));
  const start = () => {
    m.getAdminDistributors.mockResolvedValue({ data: [{ id: 'd2', name: 'Fish Guys' }, { id: 'd1', name: 'Altamira' }] });
    render(<QMAdminDistributorExclusions />);
  };

  it('X1 saves to the distributor it was opened on', async () => {
    start();
    m.getAdminSubcategoryExclusions.mockResolvedValue({ data: { tag: 'fish' } });
    m.updateAdminSubcategoryExclusions.mockResolvedValue({ data: { tag: 'fish saved' } });
    await open('Fish Guys');
    await waitFor(() => expect(screen.getByTestId('drawer-data').textContent).toBe('fish'));
    fireEvent.click(screen.getByText('save'));
    await waitFor(() => expect(screen.getByTestId('drawer-data').textContent).toBe('fish saved'));
    expect(m.updateAdminSubcategoryExclusions).toHaveBeenCalledWith('d2', { exclude: ['wine'] });
  });

  it('X2 never shows one distributor\'s answer under another', async () => {
    start();
    let late: (v: unknown) => void = () => {};
    m.getAdminSubcategoryExclusions.mockImplementation((id: string) =>
      id === 'd2' ? new Promise((r) => { late = r; }) : Promise.resolve({ data: { tag: 'altamira' } }));
    await open('Fish Guys');
    fireEvent.click(screen.getByText('close'));
    await open('Altamira');
    await waitFor(() => expect(screen.getByTestId('drawer-data').textContent).toBe('altamira'));
    await act(async () => { late({ data: { tag: 'fish' } }); });
    expect(screen.getByTestId('drawer-data').textContent).toBe('altamira');
  });

  it('X4 drops unsaved ticks when another distributor opens', async () => {
    start();
    m.getAdminSubcategoryExclusions.mockResolvedValue({ data: { tag: 'any' } });
    await open('Fish Guys');
    fireEvent.click(screen.getByText('tick'));
    expect(screen.getByTestId('ticks').textContent).toBe('1');
    fireEvent.click(screen.getByText('close'));
    await open('Altamira');
    expect(screen.getByTestId('ticks').textContent).toBe('0');
  });

  it('X3 says why a load was refused, and closes', async () => {
    start();
    m.getAdminSubcategoryExclusions.mockResolvedValue({ error: 'Forbidden' });
    await open('Altamira');
    expect((await screen.findByRole('alert')).textContent).toContain('Altamira: Forbidden');
    expect(screen.queryByTestId('drawer')).toBeNull();
  });
});
