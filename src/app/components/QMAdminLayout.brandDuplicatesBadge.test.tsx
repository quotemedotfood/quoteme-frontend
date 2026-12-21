// The QM admin sidebar's Producers item (Brands until 2026-12-21) carries a red count of suggested
// duplicate producer groups to check (Moose 2026-11-28). It updates when the
// Duplicates tab reports a change and hides at zero.
//
// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, act, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';

const m = vi.hoisted(() => ({ getAdminBrandDuplicateCount: vi.fn(), getAdminFeedbackAttentionCount: vi.fn() }));
vi.mock('../services/adminApi', () => m);
vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ user: { role: 'quoteme_admin' }, isLoading: false, logout: vi.fn() }),
}));

import { QMAdminLayout } from './QMAdminLayout';
import { announceBrandDuplicatesChanged } from './admin/BrandDuplicatesNavBadge';

afterEach(() => { cleanup(); vi.resetAllMocks(); });

function renderLayout() {
  render(
    <MemoryRouter initialEntries={['/qm-admin']}>
      <Routes>
        <Route path="/qm-admin" element={<QMAdminLayout />} />
      </Routes>
    </MemoryRouter>,
  );
}

const producersLink = () => screen.getAllByRole('link', { name: /^Producers/ }).find((a) => a.className.includes('gap-3'))!;

describe('QMAdminLayout: Producers duplicates flag', () => {
  it('shows the count on Producers and follows the tab', async () => {
    m.getAdminFeedbackAttentionCount.mockResolvedValue({ data: { attention_count: 0 } });
    m.getAdminBrandDuplicateCount.mockResolvedValue({ data: { count: 58 } });
    renderLayout();
    await waitFor(() => expect(producersLink().textContent).toContain('58'));
    expect(producersLink().getAttribute('href')).toBe('/qm-admin/producers');

    act(() => announceBrandDuplicatesChanged(57));
    await waitFor(() => expect(producersLink().textContent).toContain('57'));

    act(() => announceBrandDuplicatesChanged(0));
    await waitFor(() => expect(screen.queryAllByTestId('brand-duplicates-badge')).toHaveLength(0));
  });

  it('shows nothing when the count cannot be read', async () => {
    m.getAdminFeedbackAttentionCount.mockResolvedValue({ data: { attention_count: 0 } });
    m.getAdminBrandDuplicateCount.mockResolvedValue({ error: 'Forbidden' });
    renderLayout();
    await waitFor(() => expect(m.getAdminBrandDuplicateCount).toHaveBeenCalled());
    expect(screen.queryAllByTestId('brand-duplicates-badge')).toHaveLength(0);
  });
});
