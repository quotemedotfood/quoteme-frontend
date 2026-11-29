// THE FLAG on the QM admin sidebar's Brands item (Moose 2026-11-28): how many
// suggested duplicate producer groups are waiting to be checked on the
// Brands page's Duplicates tab. Reads GET /api/v1/admin/brand_duplicates/count
// on mount and again whenever the tab announces a change, so it drops as soon
// as a group is merged or marked Not duplicates. Shows nothing at zero or on
// an error.
import { useEffect, useState } from 'react';
import { getAdminBrandDuplicateCount } from '../../services/adminApi';

export const BRAND_DUPLICATES_CHANGED_EVENT = 'qm-admin:brand-duplicates-changed';

/** Tell the flag the count changed. Pass the new count when it is known. */
export function announceBrandDuplicatesChanged(count?: number) {
  window.dispatchEvent(new CustomEvent(BRAND_DUPLICATES_CHANGED_EVENT, { detail: { count } }));
}

export function BrandDuplicatesNavBadge() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let live = true;
    async function load() {
      try {
        const res = await getAdminBrandDuplicateCount();
        if (live && res.data) setCount(res.data.count);
      } catch {
        // No flag when the count cannot be read.
      }
    }
    function onChanged(e: Event) {
      const known = (e as CustomEvent<{ count?: number }>).detail?.count;
      if (typeof known === 'number') setCount(known);
      else load();
    }
    load();
    window.addEventListener(BRAND_DUPLICATES_CHANGED_EVENT, onChanged);
    return () => {
      live = false;
      window.removeEventListener(BRAND_DUPLICATES_CHANGED_EVENT, onChanged);
    };
  }, []);

  if (count <= 0) return null;
  return (
    <span
      data-testid="brand-duplicates-badge"
      aria-label={`${count} possible duplicates to check`}
      className="ml-auto min-w-[20px] h-5 px-1.5 rounded-full bg-[#DC2626] text-white text-[11px] font-semibold flex items-center justify-center"
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}
