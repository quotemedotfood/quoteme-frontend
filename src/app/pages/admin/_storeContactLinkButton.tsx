// THE STORE MANAGER'S LINK, BY EMAIL (Moose 2026-12-10, item 3: "a button
// next to each manager that emails them their URL"). One button on each
// store contact with an email. QuoteMe emails that contact the store's
// manager page link (Pairme::StoreLink.email!); the PIN is never in the
// email. After a send the button rests for 60 seconds, so one click can't
// send twice.
import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/ui/button';
import { emailAdminStoreLink, AdminStoreLinkEmailed } from '../../services/adminApi';
import { PIN_NOTE } from './_storeLinkCard';

export const RESEND_WAIT_MS = 60_000;

export function StoreContactLinkButton({ storeId, contactId }: { storeId: string; contactId: string }) {
  const [busy, setBusy] = useState(false);
  const [resting, setResting] = useState(false);
  const [sent, setSent] = useState<AdminStoreLinkEmailed | null>(null);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  async function send() {
    if (busy || resting) return;
    setBusy(true);
    setError(null);
    setSent(null);
    const res = await emailAdminStoreLink(storeId, contactId);
    setBusy(false);
    if (res.data) {
      setSent(res.data);
      setResting(true);
      timer.current = setTimeout(() => setResting(false), RESEND_WAIT_MS);
    } else {
      setError(res.error || 'The email did not go out');
    }
  }

  return (
    <div className="mt-1 space-y-1">
      <Button
        size="sm"
        variant="outline"
        className="text-xs h-7"
        disabled={busy || resting}
        onClick={send}
      >
        {busy ? 'Sending…' : 'Send manager link'}
      </Button>
      {sent && (
        <div className="text-xs text-gray-600" role="status">
          <p>Sent to {sent.first_name} by email.</p>
          <p>{PIN_NOTE[sent.pin]}</p>
        </div>
      )}
      {error && <p className="text-xs text-red-500" role="alert">{error}</p>}
    </div>
  );
}
