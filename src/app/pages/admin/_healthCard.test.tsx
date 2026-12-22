// Service health as a card on the Dashboard (Moose 2026-12-21).
//   H1 all ok: the overall line shows and the services stay folded
//   H2 one service down: the services open by themselves
//   H3 a failed check says so
//
// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

const m = vi.hoisted(() => ({ getAdminHealth: vi.fn(), getAdminHealthHistory: vi.fn() }));
vi.mock('../../services/adminApi', () => m);

import { HealthCard } from './_healthCard';

afterEach(() => { cleanup(); vi.resetAllMocks(); });

function answer(overall: string, status: string) {
  m.getAdminHealthHistory.mockResolvedValue({ error: 'none' });
  m.getAdminHealth.mockResolvedValue({
    data: { overall, services: { db: { name: 'Database', status, message: 'said so' } } },
  });
}
const details = () => screen.getByText('Each service').closest('details')!;

describe('HealthCard', () => {
  it('H1 keeps the services folded when all is well', async () => {
    answer('healthy', 'ok');
    render(<HealthCard />);
    expect(await screen.findByText('All Systems Operational')).toBeTruthy();
    expect(details().open).toBe(false);
  });

  it('H2 opens the services when one is down', async () => {
    answer('unhealthy', 'error');
    render(<HealthCard />);
    expect(await screen.findByText('Service Outage Detected')).toBeTruthy();
    expect(details().open).toBe(true);
  });

  it('H3 says when the check failed', async () => {
    m.getAdminHealth.mockResolvedValue({ error: 'Forbidden' });
    m.getAdminHealthHistory.mockResolvedValue({ error: 'Forbidden' });
    render(<HealthCard />);
    expect(await screen.findByText('Forbidden')).toBeTruthy();
  });
});
