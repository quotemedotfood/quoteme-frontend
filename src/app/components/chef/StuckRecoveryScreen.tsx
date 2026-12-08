// c144 — Stuck-state recovery UI (Screen 14 equivalent).
// Mounts inside ChefStatusPage when the stuck timer fires (estimate x 1.5, at least 3 min).
// Three escape paths per design-lock spec:
//   (a) Just email me the finished quote — email capture; the job emails the
//       read-only quote link (GuestQuoteMailer#quote_ready) when it lands
//   (b) Go back and try again (back to /chef/pull/entry, menu text preserved)
//   (c) Let me know when it's ready to adjust — browser notification from this
//       tab; the status page keeps polling and opens the quote when done
// Moose 2026-12-08: path (a) used to be a mailto to the quote's rep. On demo
// that rep is the seeded persona Marcus Rivera, so it is gone; the chef wants
// the quote sent to them, not their menu sent to someone else.
//
// Copy doctrine: calm, operational, never panicked.
// BANNED WORDS: AI, intelligent, automated, platform, ecosystem.
// Screen 14 spec was NOT found in repo — copy drafted from doctrine voice.
// FLAG: needs Twelve's review before commit to production copy.

import { useState } from 'react';
import { useNavigate } from 'react-router';
import { notifyGuestQuoteByEmail } from '../../services/api';
import { requestReadyNotice, type ReadyNoticeResult } from '../../utils/quoteReadyNotice';

// ─── Constants ───────────────────────────────────────────────────────────────

// localStorage key where menu text is persisted for recovery purposes.
// Written by ChefEntryPage (on change) and ChefStatusPage (on mount).
// ChefEntryPage reads this key to restore text when chef arrives via path (b).
export const MENU_DRAFT_KEY = 'quoteme_menu_draft';

// Canonical support address for the tertiary "Need help?" link.
const SUPPORT_EMAIL = 'support@quoteme.food';

const headlineStyle: React.CSSProperties = { fontFamily: "'Playfair Display', serif" };

// ─── Props ───────────────────────────────────────────────────────────────────

export interface StuckRecoveryScreenProps {
  /** Quote ID being polled — used for mailto subject line */
  quoteId?: string;
  /** Called when chef picks path (a) and submits an email for the finished quote */
  onWaitItOut?: (email: string) => void;
}

// ─── Component ───────────────────────────────────────────────────────────────

export function StuckRecoveryScreen({ quoteId, onWaitItOut }: StuckRecoveryScreenProps) {
  const navigate = useNavigate();
  const [notifyEmail, setNotifyEmail] = useState('');
  const [notifySent, setNotifySent] = useState(false);
  const [notifySubmitting, setNotifySubmitting] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [activePath, setActivePath] = useState<'a' | 'b' | 'c' | null>(null);
  const [noticeResult, setNoticeResult] = useState<ReadyNoticeResult | null>(null);

  // ── Path (b): go back and try again ────────────────────────────────────
  function handleTryAgain() {
    setActivePath('b');
    // Menu text is already in localStorage under MENU_DRAFT_KEY.
    // ChefPullEntryPage reads this key on mount to restore the textarea.
    navigate('/chef/pull/entry', {
      state: { restoreMenuDraft: true },
    });
  }

  // ── Path (c): ping me here when it's ready to adjust ───────────────────
  async function handleNotifyWhenReady() {
    setActivePath('c');
    if (!quoteId) return;
    setNoticeResult(await requestReadyNotice(quoteId));
  }

  // ── Path (a): just email me the finished quote ─────────────────────────
  // POST the address to the backend so the "we'll email you when ready"
  // promise is actually kept (the job — or the endpoint itself if the quote
  // already resolved — sends the email, race-safe and once-only). localStorage
  // is kept only as a client-side hint; it is no longer the only record.
  async function handleNotifySubmit(e: React.FormEvent) {
    e.preventDefault();
    setEmailError(null);

    const trimmed = notifyEmail.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setEmailError('Enter a valid email address.');
      return;
    }

    if (!quoteId) {
      setEmailError("We couldn't find this quote. Try going back and starting again.");
      return;
    }

    setNotifySubmitting(true);
    const result = await notifyGuestQuoteByEmail(quoteId, trimmed);
    setNotifySubmitting(false);

    if (result.error) {
      setEmailError(result.error || "Something went wrong. Please try again.");
      return;
    }

    // Local hint so a returning visitor knows we have their address.
    localStorage.setItem('quoteme_notify_email', trimmed);
    localStorage.setItem('quoteme_notify_quote_id', quoteId);

    setNotifySent(true);
    onWaitItOut?.(trimmed);
  }

  return (
    <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-sm flex flex-col gap-8">

        {/* Header */}
        <div className="text-center flex flex-col gap-3">
          {/* Neutral status icon — not an error, not a spinner */}
          <div className="w-12 h-12 rounded-full border-4 border-[#E0E0E0] flex items-center justify-center mx-auto">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#9E9E9E"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </div>

          <h1
            className="text-2xl font-bold text-[#2A2A2A]"
            style={headlineStyle}
          >
            Taking longer than usual
          </h1>
          <p className="text-[#4F4F4F] text-base leading-relaxed">
            We saved your menu. Pick how you'd like to handle this.
          </p>
        </div>

        {/* Escape path (a) — just email me the finished quote */}
        <div
          className={`border rounded-xl px-5 py-4 transition-colors ${
            activePath === 'a'
              ? 'border-[#E5A84B] bg-[#FFFBF5]'
              : 'border-[#E8E8E8]'
          }`}
        >
          <button
            type="button"
            className="w-full text-left"
            onClick={() => setActivePath(activePath === 'a' ? null : 'a')}
          >
            <p className="font-medium text-[#2A2A2A] text-sm mb-0.5">
              Just email me the finished quote
            </p>
            <p className="text-[#9E9E9E] text-xs leading-relaxed">
              I don't need to change anything. Close the tab; we'll email
              you the quote when it's done.
            </p>
          </button>

          {activePath === 'a' && (
            <div className="mt-4">
              {notifySent ? (
                <p className="text-sm text-[#4F4F4F]">
                  Got it. We'll email the finished quote to{' '}
                  <span className="font-medium">{notifyEmail}</span>.
                </p>
              ) : (
                <form onSubmit={handleNotifySubmit} className="flex flex-col gap-3">
                  <label className="text-xs font-medium text-[#4F4F4F]">
                    Your email
                  </label>
                  <input
                    type="email"
                    value={notifyEmail}
                    onChange={(e) => {
                      setNotifyEmail(e.target.value);
                      setEmailError(null);
                    }}
                    placeholder="chef@yourrestaurant.com"
                    autoComplete="email"
                    className="border border-[#E8E8E8] rounded-lg px-4 py-2.5 text-sm text-[#2B2B2B] placeholder-[#BDBDBD] focus:outline-none focus:ring-2 focus:ring-[#2B2B2B]/10 focus:border-[#E8E8E8]"
                  />
                  {emailError && (
                    <p className="text-xs text-red-500">{emailError}</p>
                  )}
                  <button
                    type="submit"
                    disabled={notifySubmitting}
                    className="w-full bg-[#F2993D] hover:bg-[#E8953A] text-white rounded-lg px-6 py-2.5 text-sm font-medium transition-colors disabled:opacity-60"
                  >
                    {notifySubmitting ? 'Saving…' : 'Email me the quote'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>

        {/* Escape path (b) — go back and try again */}
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={handleTryAgain}
            className={`w-full border rounded-xl px-5 py-4 text-left transition-colors ${
              activePath === 'b'
                ? 'border-[#E5A84B] bg-[#FFFBF5]'
                : 'border-[#E8E8E8] hover:border-[#E5A84B] hover:bg-[#FFFBF5]'
            }`}
          >
            <p className="font-medium text-[#2A2A2A] text-sm mb-0.5">
              Go back and try again
            </p>
            <p className="text-[#9E9E9E] text-xs leading-relaxed">
              Something went wrong, head back and try again.
            </p>
          </button>
        </div>

        {/* Escape path (c) — ping me in this tab when it's ready to adjust */}
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={handleNotifyWhenReady}
            className={`w-full border rounded-xl px-5 py-4 text-left transition-colors ${
              activePath === 'c'
                ? 'border-[#E5A84B] bg-[#FFFBF5]'
                : 'border-[#E8E8E8] hover:border-[#E5A84B] hover:bg-[#FFFBF5]'
            }`}
          >
            <p className="font-medium text-[#2A2A2A] text-sm mb-0.5">
              Let me know when it's ready to adjust
            </p>
            <p className="text-[#9E9E9E] text-xs leading-relaxed">
              Keep this tab open. It opens the quote as soon as it's done.
            </p>
          </button>
          {activePath === 'c' && noticeResult && (
            <p className="text-sm text-[#4F4F4F] px-1">
              {noticeResult === 'granted'
                ? "Done. We'll send a browser notification when it's ready, even if you switch tabs."
                : "Your browser won't show notifications, so keep this tab open. It opens the quote when it's done."}
            </p>
          )}
        </div>
        {/* Tertiary — quiet support fallback. Shown always so chef has an out. */}
        <p className="text-center text-xs text-[#9E9E9E]">
          Need help?{' '}
          <a
            href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('QuoteMe help')}`}
            className="text-[#4F4F4F] underline underline-offset-2 hover:text-[#2A2A2A]"
          >
            Email {SUPPORT_EMAIL}
          </a>
        </p>

      </div>
    </div>
  );
}
