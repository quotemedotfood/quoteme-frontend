// The "keep them informed" block on the quote status pages: how long this
// menu should take, how long it has been, what the server is doing now, and
// two ways to stop watching (a browser notification, or the finished quote by
// email).
import { useState } from 'react';
import { useElapsed } from '../../hooks/useElapsed';
import {
  batchProgressLabel,
  estimateSentence,
  formatElapsed,
  stageLabel,
  type QuoteEstimate,
} from '../../utils/quoteEstimate';
import { requestReadyNotice, type ReadyNoticeResult } from '../../utils/quoteReadyNotice';
import { notifyGuestQuoteByEmail } from '../../services/api';

export interface QuoteWaitDetailsProps {
  quoteId?: string;
  estimate: QuoteEstimate;
  /** Server processing_stage, when the payload has one. */
  stage?: string | null;
  /** Server processing_progress ({ done, total }), when the payload has one. */
  progress?: unknown;
  /** Offer the email option (guest quotes only; the endpoint is guest-scoped). */
  allowEmail?: boolean;
}

export function QuoteWaitDetails({ quoteId, estimate, stage, progress, allowEmail = true }: QuoteWaitDetailsProps) {
  const elapsed = useElapsed(true);
  const now = batchProgressLabel(progress) ?? stageLabel(stage);

  const [notice, setNotice] = useState<ReadyNoticeResult | null>(null);
  const [emailOpen, setEmailOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [emailState, setEmailState] = useState<'idle' | 'saving' | 'sent'>('idle');
  const [emailError, setEmailError] = useState<string | null>(null);

  async function handleNotify() {
    if (!quoteId) return;
    setNotice(await requestReadyNotice(quoteId));
  }

  async function handleEmail(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) { setEmailError('Enter a valid email address.'); return; }
    if (!quoteId) return;
    setEmailState('saving');
    const result = await notifyGuestQuoteByEmail(quoteId, trimmed);
    if (result.error) { setEmailState('idle'); setEmailError(result.error); return; }
    setEmailState('sent');
  }

  return (
    <div className="mt-8 flex flex-col gap-4 text-center" data-testid="quote-wait-details">
      <p className="text-[#4F4F4F] text-sm">{estimateSentence(estimate)}</p>
      <p className="text-xs text-[#9E9E9E]" aria-live="polite">
        {now ? <>{now} · </> : null}
        <span className="tabular-nums">{formatElapsed(elapsed)} so far</span>
      </p>

      <div className="flex flex-col gap-2 text-left">
        <button
          type="button"
          onClick={handleNotify}
          className="w-full border border-[#E8E8E8] hover:border-[#E5A84B] hover:bg-[#FFFBF5] rounded-xl px-4 py-3 text-sm text-[#2A2A2A] transition-colors"
        >
          Notify me in this browser when it's ready
        </button>
        {notice && (
          <p className="text-xs text-[#4F4F4F] px-1">
            {notice === 'granted'
              ? "Done. You can switch tabs; we'll send a notification when it's ready."
              : "Your browser won't show notifications, so keep this tab open. It opens the quote when it's done."}
          </p>
        )}

        {allowEmail && (
          emailState === 'sent' ? (
            <p className="text-xs text-[#4F4F4F] px-1">
              Got it. We'll email the finished quote to <span className="font-medium">{email.trim()}</span>. You can close this tab.
            </p>
          ) : emailOpen ? (
            <form onSubmit={handleEmail} className="flex flex-col gap-2">
              <input
                type="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setEmailError(null); }}
                placeholder="chef@yourrestaurant.com"
                autoComplete="email"
                className="border border-[#E8E8E8] rounded-lg px-4 py-2.5 text-sm"
              />
              {emailError && <p className="text-xs text-red-500">{emailError}</p>}
              <button
                type="submit"
                disabled={emailState === 'saving'}
                className="w-full bg-[#F2993D] hover:bg-[#E8953A] text-white rounded-lg px-6 py-2.5 text-sm font-medium disabled:opacity-60"
              >
                {emailState === 'saving' ? 'Saving…' : 'Email me the quote'}
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setEmailOpen(true)}
              className="w-full border border-[#E8E8E8] hover:border-[#E5A84B] hover:bg-[#FFFBF5] rounded-xl px-4 py-3 text-sm text-[#2A2A2A] transition-colors"
            >
              Just email me the finished quote
            </button>
          )
        )}
      </div>
    </div>
  );
}
