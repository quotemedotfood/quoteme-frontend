// Browser notification for "Let me know when it's ready to adjust"
// (StuckRecoveryScreen path c). The status page keeps polling behind the
// stuck screen and opens the quote when it finishes; this only adds a ping so
// a chef who switched tabs knows to come back. Needs the tab to stay open:
// there is no service worker, so a closed tab gets nothing (path a emails).

const KEY_PREFIX = 'quoteme_ready_notice:';

export type ReadyNoticeResult = 'granted' | 'denied' | 'unsupported';

function notificationsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

// Records the request for this quote and asks the browser for permission.
// Must be called from a click: browsers ignore permission prompts otherwise.
export async function requestReadyNotice(quoteId: string): Promise<ReadyNoticeResult> {
  try { sessionStorage.setItem(KEY_PREFIX + quoteId, '1'); } catch { /* ignore */ }
  if (!notificationsSupported()) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  const answer = await Notification.requestPermission();
  return answer === 'granted' ? 'granted' : 'denied';
}

// Called by the status pages when the quote finishes. Fires once, only if the
// chef asked for it on this quote and the browser allowed it.
export function fireReadyNoticeIfRequested(quoteId: string | undefined): boolean {
  if (!quoteId) return false;
  let asked = false;
  try {
    asked = sessionStorage.getItem(KEY_PREFIX + quoteId) === '1';
    sessionStorage.removeItem(KEY_PREFIX + quoteId);
  } catch { /* ignore */ }
  if (!asked || !notificationsSupported() || Notification.permission !== 'granted') return false;
  try {
    const notice = new Notification('Your quote is ready', {
      body: 'Come back to review it and make any changes.',
      tag: `quoteme-ready-${quoteId}`,
    });
    notice.onclick = () => { window.focus(); notice.close(); };
    return true;
  } catch {
    return false;
  }
}
