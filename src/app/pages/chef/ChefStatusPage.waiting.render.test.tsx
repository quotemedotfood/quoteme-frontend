// @vitest-environment jsdom
// The status page tells the chef how long this menu takes and only shows
// "Taking longer than usual" after the estimate's upper bound x 1.5 (at least
// 3 minutes), not a flat 60 s. The Naples menu (268 ingredients) took 6 min.
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, act, cleanup } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';

vi.mock('../../services/api', async () => {
  const actual = await vi.importActual<typeof import('../../services/api')>('../../services/api');
  return {
    ...actual,
    getGuestQuote: vi.fn(async () => ({ data: { id: 'q1', status: 'processing', processing_stage: 'extracting_dishes', lines: [] } })),
    getChefQuote: vi.fn(async () => ({ data: { id: 'q1', status: 'processing', processing_stage: 'extracting_dishes', lines: [] } })),
  };
});

import { ChefStatusPage } from './ChefStatusPage';
import { estimateFromIngredientCount } from '../../utils/quoteEstimate';

function renderAt(state: unknown) {
  return render(
    <MemoryRouter initialEntries={[{ pathname: '/chef/status/q1', state }]}>
      <Routes>
        <Route path="/chef/status/:id" element={<ChefStatusPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => { vi.useFakeTimers(); sessionStorage.clear(); localStorage.clear(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('ChefStatusPage waiting copy and stuck timer', () => {
  it('says how long a big menu takes and stays on the wait screen past 60 s', async () => {
    renderAt({ estimate: estimateFromIngredientCount(268) });
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(screen.getByText(/about 268 ingredients, so the quote takes about 5 to 8 minutes/)).toBeTruthy();
    expect(screen.queryByText(/30-60 seconds/)).toBeNull();

    await act(async () => { await vi.advanceTimersByTimeAsync(6 * 60_000); });
    expect(screen.queryByText('Taking longer than usual')).toBeNull();
    expect(screen.getByText(/Reading the dishes and ingredients/)).toBeTruthy();

    await act(async () => { await vi.advanceTimersByTimeAsync(6 * 60_000 + 1_000); });
    expect(screen.getByText('Taking longer than usual')).toBeTruthy();
  });

  it('with no estimate, says about 2 minutes and waits 3 minutes', async () => {
    renderAt(null);
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(screen.getByText('This usually takes about 2 minutes.')).toBeTruthy();
    await act(async () => { await vi.advanceTimersByTimeAsync(170_000); });
    expect(screen.queryByText('Taking longer than usual')).toBeNull();
    await act(async () => { await vi.advanceTimersByTimeAsync(11_000); });
    expect(screen.getByText('Taking longer than usual')).toBeTruthy();
  });
});
