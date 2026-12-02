// THE STRIPE LINE on an account page (Moose 12-02, Loose Ends row 117: QM
// admin writes to Stripe). Shows whether the account's Stripe customer holds
// what QM admin holds, and offers Retry when the last try failed. An account
// with no customer gets Create in Stripe (Moose 12-02: a customer comes from
// adding a real user or this button; most accounts are placeholders).
//
// READS: stripe_customer in the account's detail payload
// (Billing::StripeCustomers.state on the backend). WRITES: nothing itself;
// Create in Stripe and Retry call POST /api/v1/admin/stripe_customers/:type/:id/sync, which
// queues the sync again and answers the new line.
import { useEffect, useState } from 'react';
import { Button } from '../ui/button';
import {
  retryAdminStripeCustomer,
  type AdminStripeAccountType,
  type AdminStripeCustomer,
} from '../../services/adminApi';

const WORDS: Record<AdminStripeCustomer['state'], string> = {
  none: 'Not in Stripe yet',
  waiting: 'Waiting for Stripe',
  synced: 'Up to date in Stripe',
  failed: 'Stripe failed',
};

const TONE: Record<AdminStripeCustomer['state'], string> = {
  none: 'text-gray-500',
  waiting: 'text-gray-600',
  synced: 'text-green-700',
  failed: 'text-red-700',
};

export function StripeCustomerLine({
  accountType,
  accountId,
  value,
}: {
  accountType: AdminStripeAccountType;
  accountId: string;
  value: AdminStripeCustomer | null | undefined;
}) {
  const [line, setLine] = useState<AdminStripeCustomer | null>(value ?? null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => setLine(value ?? null), [value]);

  if (!line) return null;

  async function retry() {
    setBusy(true);
    setProblem(null);
    try {
      const res = await retryAdminStripeCustomer(accountType, accountId);
      if (res.data?.stripe_customer) setLine(res.data.stripe_customer);
      if (res.error) setProblem(res.error);
    } catch {
      setProblem('Could not reach QuoteMe. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm" data-testid="stripe-customer-line">
      <span className="text-xs font-medium text-gray-600 uppercase tracking-wide">Stripe</span>
      <span className={TONE[line.state]}>{WORDS[line.state]}</span>
      {line.stripe_customer_id && <span className="text-xs text-gray-400">{line.stripe_customer_id}</span>}
      {line.state === 'failed' && line.error && <span className="text-xs text-red-700">{line.error}</span>}
      {(line.state === 'failed' || line.state === 'none') && (
        <Button variant="ghost" size="sm" className="text-xs text-[#7FAEC2] h-7" disabled={busy} onClick={retry}>
          {busy ? 'Sending' : line.state === 'none' ? 'Create in Stripe' : 'Retry'}
        </Button>
      )}
      {problem && <span role="alert" className="text-xs text-red-700">{problem}</span>}
    </div>
  );
}
