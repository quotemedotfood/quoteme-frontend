// THE PAIRING COUNTER (Moose 12-15, Norcina; QuoteMe #1308): while pairing
// runs, the row says what it is reading, then "Paired 20 of 60 dishes" with
// a bar, the last step's time, and the time left. After 11 minutes with no
// step it says it may be stuck, stops polling, and offers Check again. Once
// done it says whether every dish got 3 by the glass and 3 bottles.
//
// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';

const m = vi.hoisted(() => ({
  uploadRestaurantMenuFiles: vi.fn(),
  getRestaurantMenuUpload: vi.fn(),
}));
vi.mock('../../services/adminApi', () => m);

import { MenuUploadSection, describeUpload, stepTime } from './_menuUploadSection';

afterEach(() => { cleanup(); vi.clearAllMocks(); });

const base = { menu_id: 'm1', error: null, error_code: null } as const;
const STEP_AT = '2026-12-16T06:30:00Z';
const progress = (extra: Record<string, unknown> = {}) => ({
  step: 'pairing', wines: 40, dishes_total: 60, dishes_paired: 20, step_at: STEP_AT,
  seconds_since_step: 120, stuck: false, seconds_left: 840, ...extra,
});
const running = (extra: Record<string, unknown> = {}, pairing: Record<string, unknown> = { state: 'started', queue: 'running' }) => ({
  ...base, kind: 'wine_list' as const, status: 'read' as const, pairing, pairing_progress: progress(extra),
});

describe('describeUpload with the counter', () => {
  it('counts the dishes, says the last step and the time left, and keeps polling', () => {
    const d = describeUpload(running() as any);
    expect(d.message).toBe(`Wine list received. Paired 20 of 60 dishes. Last step ${stepTime(STEP_AT)}. About 14 min left.`);
    expect(d).toMatchObject({ phase: 'pairing', terminal: false, bar: { done: 20, total: 60 } });
  });

  it('says what it is reading before the pairing starts, also when the row has no pairing state yet', () => {
    expect(describeUpload(running({ step: 'reading_list', wines: null, dishes_total: null, dishes_paired: 0, seconds_left: null }) as any).message)
      .toBe(`Wine list received. Reading the wine list. Last step ${stepTime(STEP_AT)}.`);
    const menu = describeUpload(running({ step: 'reading_menu', dishes_total: null, dishes_paired: 0, seconds_left: null }, { state: 'pending' }) as any);
    expect(menu.message).toBe(`Wine list received. 40 wines read. Reading the menu. Last step ${stepTime(STEP_AT)}.`);
    expect(menu.bar).toBeUndefined();
  });

  it('says it may be stuck, and stops polling', () => {
    const d = describeUpload(running({ stuck: true, seconds_since_step: 720 }) as any);
    expect(d.message).toBe(`Wine list received. No progress for 12 minutes, so pairing may be stuck. Last step ${stepTime(STEP_AT)}.`);
    expect(d).toMatchObject({ phase: 'stalled', terminal: true });
  });

  it('says done with 3 and 3 each only when every dish has them', () => {
    const done = (short: Record<string, number>) => describeUpload({
      ...base, kind: 'menu', status: 'read', pairing: { state: 'done', dishes: 60, wines: 40 },
      pairing_short: { dishes_unpaired: 0, dishes_short_glass: 0, dishes_short_bottle: 0, ...short },
    } as any).message;
    expect(done({})).toBe('Menu received. Done: 60 dishes, 3 by the glass and 3 bottles each.');
    expect(done({ dishes_short_bottle: 1 })).toBe('Menu received. Done: 60 dishes. 1 is short on bottles.');
    expect(done({ dishes_unpaired: 2, dishes_short_glass: 3 })).toBe('Menu received. Done: 60 dishes. 2 are not paired, 3 are short by the glass.');
  });
});

describe('the row', () => {
  function pick(files: File[]) {
    fireEvent.click(screen.getByTestId('add-menu-button'));
    fireEvent.click(screen.getByTestId('drawer-kind-wine_list'));
    fireEvent.click(screen.getByTestId('drawer-tab-files'));
    fireEvent.change(screen.getByTestId('drawer-files-input'), { target: { files } });
    fireEvent.click(screen.getByTestId('drawer-send'));
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
  }
  const row = () => screen.getByTestId('upload-item');

  it('shows the bar while pairing, Check again when stuck, and polls again on Check again', async () => {
    m.uploadRestaurantMenuFiles.mockResolvedValue({ data: { uploads: [{ filename: 'list.jpg', menu_id: 'm1', status: 'extracting' }] } });
    m.getRestaurantMenuUpload.mockResolvedValue({ data: running() });
    render(<MenuUploadSection restaurantId="r1" pollMs={1} />);
    pick([new File(['x'], 'list.jpg', { type: 'image/jpeg' })]);

    const bar = await screen.findByRole('progressbar');
    expect(bar.getAttribute('aria-valuenow')).toBe('20');
    expect(bar.getAttribute('aria-valuemax')).toBe('60');
    expect(row()).toHaveTextContent('Paired 20 of 60 dishes.');

    m.getRestaurantMenuUpload.mockResolvedValue({ data: running({ stuck: true, seconds_since_step: 720 }) });
    await waitFor(() => expect(row()).toHaveAttribute('data-phase', 'stalled'));
    expect(screen.queryByRole('progressbar')).toBeNull();
    const calls = m.getRestaurantMenuUpload.mock.calls.length;

    m.getRestaurantMenuUpload.mockResolvedValue({ data: running({ dishes_paired: 30 }) });
    fireEvent.click(screen.getByRole('button', { name: 'Check again list.jpg' }));
    await waitFor(() => expect(row()).toHaveTextContent('Paired 30 of 60 dishes.'));
    expect(m.getRestaurantMenuUpload.mock.calls.length).toBeGreaterThan(calls);
  });
});
