// COPY SIGN-IN LINK on a distributor admin's or rep's row in QM admin (Moose
// 12-08), so Moose never waits on an emailed link. Pressing it mints a fresh
// 15-minute, one-time link (QuoteMe #1219) and shows it once, with a Copy
// button and a countdown. The link signs someone in as that person, so it is
// a key: it lives only in this component's state, is never logged or put in
// the URL or storage, and is dropped on Close, when it runs out, and when the
// row leaves the page. Minting expires that person's earlier unused links.
//
// WRITES: POST /api/v1/admin/sign_in_links (a rep_magic_links row, through
// Admin::SignInLinkMint). READS: only that response.
import { useEffect, useState } from 'react';
import { Button } from '../ui/button';
import { mintAdminSignInLink, type AdminSignInLink } from '../../services/adminApi';

/** "14:05" for the time left until expires_at, or null once it has run out. */
export function timeLeft(expiresAt: string, now: number): string | null {
  const ms = Date.parse(expiresAt) - now;
  if (!(ms > 0)) return null;
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const WHERE: Record<AdminSignInLink['kind'], string> = {
  estate_admin: 'Opens the Estate console sign-in',
  rep_tablet: 'Opens the rep tablet',
};

export function SignInLinkButton({ userId, name }: { userId: string; name: string }) {
  const [link, setLink] = useState<AdminSignInLink | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // Tick once a second while a link shows; drop it when it runs out.
  useEffect(() => {
    if (!link) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [link]);
  const left = link ? timeLeft(link.expires_at, now) : null;
  useEffect(() => {
    if (link && left === null) setLink(null);
  }, [link, left]);

  async function mint() {
    setBusy(true);
    setProblem(null);
    setCopied(false);
    try {
      const res = await mintAdminSignInLink(userId);
      if (res.data) {
        setNow(Date.now());
        setLink(res.data);
      } else {
        setProblem(res.error || 'Could not make a link.');
      }
    } catch {
      setProblem('Could not reach QuoteMe. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link.url);
      setCopied(true);
    } catch {
      setProblem('Copy failed. Select the link and copy it by hand.');
    }
  }

  function close() {
    setLink(null);
    setCopied(false);
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        variant="ghost"
        size="sm"
        className="text-xs text-[#7FAEC2] hover:text-[#6A9AB0] h-7"
        disabled={busy}
        onClick={mint}
        aria-label={`Copy sign-in link for ${name}`}
      >
        {busy ? 'Making link' : 'Copy sign-in link'}
      </Button>
      {link && left && (
        <div className="rounded border border-amber-200 bg-amber-50 p-2 text-xs max-w-xs" role="dialog" aria-label={`Sign-in link for ${name}`} data-testid="sign-in-link">
          <p className="text-amber-900">This link signs in as {name}. One use. Share it only with them.</p>
          <input readOnly value={link.url} className="mt-1 w-full rounded border border-gray-200 bg-white px-1 py-0.5 text-[11px]" aria-label="Sign-in link" onFocus={(e) => e.currentTarget.select()} />
          <p className="mt-1 text-gray-600">
            {WHERE[link.kind]}. Expires in <span data-testid="sign-in-link-left">{left}</span>.
            {link.rotated > 0 && ` ${link.rotated} older unused link${link.rotated === 1 ? '' : 's'} now expired.`}
          </p>
          <div className="mt-1 flex gap-2">
            <Button size="sm" className="h-6 text-xs bg-[#7FAEC2] hover:bg-[#6a9ab0] text-white" onClick={copy}>
              {copied ? 'Copied' : 'Copy'}
            </Button>
            <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={close}>Close</Button>
          </div>
        </div>
      )}
      {problem && <span role="alert" className="text-xs text-red-700">{problem}</span>}
    </div>
  );
}
