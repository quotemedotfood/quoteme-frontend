// Daily and weekly users on the Dashboard (Moose 2026-12-21).
//   U1 shows the two counts under their own labels
//   U2 says when no team account is left out, and how many are
//   U3 a failed read says so, and is never shown as zero
//   U4 says how many visits had no guest id, only when there are some
//   U5 the Dashboard shows the card even when its other counts fail
//
// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

const m = vi.hoisted(() => ({
  getAdminActiveUsers: vi.fn(), getAdminStats: vi.fn(), getAdminHealth: vi.fn(), getAdminHealthHistory: vi.fn(),
  getAdminTodayNumbers: vi.fn(), getAdminRetailMap: vi.fn(),
}));
vi.mock('../../services/adminApi', () => m);
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ user: { first_name: 'Pat' } }) }));

import { ActiveUsersCard } from './_activeUsersCard';
import { QMAdminDashboard } from './QMAdminDashboard';

afterEach(() => { cleanup(); vi.resetAllMocks(); });

const answer = (more = {}) => m.getAdminActiveUsers.mockResolvedValue({
  data: { today: '2026-12-21', week_from: '2026-12-15', time_zone: 'America/Denver', daily: 4, weekly: 19, visits_without_id: 0, team_ids_listed: 0, ...more },
});

describe('ActiveUsersCard', () => {
  it('U1 shows today and the last 7 days', async () => {
    answer();
    render(<ActiveUsersCard />);
    expect((await screen.findByLabelText('Today: 4')).textContent).toBe('4');
    expect(screen.getByLabelText('Last 7 days: 19').textContent).toBe('19');
  });

  it('U2 says whether the team is left out', async () => {
    answer();
    render(<ActiveUsersCard />);
    expect(await screen.findByText(/The team is still counted here/)).toBeTruthy();
    cleanup();
    answer({ team_ids_listed: 3 });
    render(<ActiveUsersCard />);
    expect(await screen.findByText(/Leaves out 3 team accounts\./)).toBeTruthy();
    expect(screen.queryByText(/still counted here/)).toBeNull();
  });

  it('U3 says when the read failed, with no number', async () => {
    m.getAdminActiveUsers.mockResolvedValue({ error: 'Forbidden' });
    render(<ActiveUsersCard />);
    expect(await screen.findByText('Forbidden')).toBeTruthy();
    expect(screen.queryByText('0')).toBeNull();
    expect(screen.queryByText('Today')).toBeNull();
  });

  it('U4 names the visits with no guest id only when there are some', async () => {
    answer({ visits_without_id: 2 });
    render(<ActiveUsersCard />);
    expect(await screen.findByText(/2 wine page visits this week with no guest id/)).toBeTruthy();
    cleanup();
    answer();
    render(<ActiveUsersCard />);
    await screen.findByLabelText('Today: 4');
    expect(screen.queryByText(/no guest id/)).toBeNull();
  });

  it('U5 is on the Dashboard, even when the other counts fail', async () => {
    answer();
    m.getAdminStats.mockResolvedValue({ error: 'Stats failed' });
    m.getAdminHealth.mockResolvedValue({ error: 'x' });
    m.getAdminHealthHistory.mockResolvedValue({ error: 'x' });
    m.getAdminTodayNumbers.mockResolvedValue({ error: 'x' });
    m.getAdminRetailMap.mockResolvedValue({ error: 'x' });
    render(<MemoryRouter><QMAdminDashboard /></MemoryRouter>);
    expect(await screen.findByText('Stats failed')).toBeTruthy();
    expect(await screen.findByLabelText('Today: 4')).toBeTruthy();
  });
});
