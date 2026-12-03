// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const retry = vi.fn();
vi.mock('../../services/adminApi', () => ({
  retryAdminStripeCustomer: (...args: unknown[]) => retry(...args),
}));

import { StripeCustomerLine } from './StripeCustomerLine';

const line = (state: 'none' | 'waiting' | 'synced' | 'failed', extra: Record<string, unknown> = {}) => ({
  state,
  stripe_customer_id: null,
  synced_at: null,
  error: null,
  ...extra,
});

describe('StripeCustomerLine', () => {
  beforeEach(() => retry.mockReset());

  it('says the account is up to date, with its customer id, and offers no Retry', () => {
    render(<StripeCustomerLine accountType="hotel" accountId="h1" value={line('synced', { stripe_customer_id: 'cus_1' })} />);
    expect(screen.getByText('Up to date in Stripe')).toBeTruthy();
    expect(screen.getByText('cus_1')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it('shows the failure and its reason, and Retry asks again for this account', async () => {
    retry.mockResolvedValue({ data: { result: 'queued', stripe_customer: line('waiting') } });
    render(<StripeCustomerLine accountType="store" accountId="s1" value={line('failed', { error: 'APIConnectionError: down' })} />);
    expect(screen.getByText('Stripe failed')).toBeTruthy();
    expect(screen.getByText('APIConnectionError: down')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.getByText('Waiting for Stripe')).toBeTruthy());
    expect(retry).toHaveBeenCalledWith('store', 's1');
  });

  it('offers Create in Stripe on an account with no customer, and it asks for this account', async () => {
    retry.mockResolvedValue({ data: { result: 'queued', stripe_customer: line('waiting') } });
    render(<StripeCustomerLine accountType="restaurant" accountId="r1" value={line('none')} />);
    expect(screen.getByText('Not in Stripe yet')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Create in Stripe' }));
    await waitFor(() => expect(screen.getByText('Waiting for Stripe')).toBeTruthy());
    expect(retry).toHaveBeenCalledWith('restaurant', 'r1');
  });

  it('shows nothing when the payload has no Stripe line (a non-admin view)', () => {
    const { container } = render(<StripeCustomerLine accountType="group" accountId="g1" value={null} />);
    expect(container.innerHTML).toBe('');
  });
});
