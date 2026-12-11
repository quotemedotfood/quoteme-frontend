// EVERY LINK A STORE HAS, IN ONE PLACE (Moose 2026-12-10, item 4: "all the
// URLs in one place: managers, customers, and staff"). Read only. The
// manager link, the shopper links (the store, each sticker, each scanned
// aisle-card spot), and a staff slot that stays empty until a staff link
// exists. Never the PIN: only whether the store has one.
import { useEffect, useState } from 'react';
import { getAdminStoreLinks, AdminStoreLinks } from '../../services/adminApi';

const PIN_STATE: Record<AdminStoreLinks['manager']['pin'], string> = {
  none: 'No staff PIN yet',
  standard: 'Standard PIN',
  own: "Store's own PIN",
};

function LinkRow({ label, url, note }: { label: string; url: string | null; note?: string }) {
  return (
    <li className="py-1 text-sm">
      <span className="text-gray-600">{label}</span>
      {note && <span className="text-xs text-gray-400"> ({note})</span>}
      {url ? (
        <a href={url} target="_blank" rel="noreferrer" className="block font-mono text-xs text-[#2A6F85] break-all">{url}</a>
      ) : (
        <span className="block text-xs text-gray-400">No link yet</span>
      )}
    </li>
  );
}

export function StoreLinksCard({ storeId, card, heading }: { storeId: string; card: string; heading: string }) {
  const [links, setLinks] = useState<AdminStoreLinks | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    getAdminStoreLinks(storeId).then((res) => {
      if (!live) return;
      if (res.data) setLinks(res.data);
      else setError(res.error || 'Could not load the links');
    });
    return () => { live = false; };
  }, [storeId]);

  return (
    <div className={card} data-testid="store-links">
      <p className={heading}>All links</p>
      {error && <p className="text-xs text-red-500" role="alert">{error}</p>}
      {!links && !error && <p className="text-sm text-gray-400">Loading…</p>}
      {links && (
        <div className="space-y-3">
          <div>
            <p className="text-xs font-medium text-gray-500">Managers</p>
            <ul data-testid="links-manager">
              <LinkRow label="Manager page" url={links.manager.url} note={PIN_STATE[links.manager.pin]} />
            </ul>
          </div>
          <div>
            <p className="text-xs font-medium text-gray-500">Shoppers</p>
            <ul data-testid="links-shopper">
              <LinkRow label="Store link" url={links.shopper.store_url} note={links.shopper.live ? 'live' : 'not live yet, answers nothing'} />
              {links.shopper.stickers.map((s) => (
                <LinkRow key={s.code} label={`Sticker: ${s.name || 'no name'}`} url={s.url} />
              ))}
              {links.shopper.spots.map((s) => (
                <LinkRow key={s.spot} label={`Aisle card: ${s.spot}`} url={s.url} />
              ))}
            </ul>
          </div>
          <div>
            <p className="text-xs font-medium text-gray-500">Staff</p>
            <ul data-testid="links-staff">
              {links.staff ? (
                <LinkRow label="Staff link" url={links.staff.url} />
              ) : (
                <li className="py-1 text-sm text-gray-400">No staff link yet</li>
              )}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
