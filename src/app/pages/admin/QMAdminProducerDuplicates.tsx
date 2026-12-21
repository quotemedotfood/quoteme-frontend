// The Duplicates tab of the QM admin Producers page (Moose 2026-12-21; it was a
// tab on Brands). The list, the merge and the undo are _brandDuplicatesTab.
import type { ReactNode } from 'react';
import { ADMIN_PAGE_FRAME, ADMIN_PAGE_FRAME_STYLE } from '../../components/admin/adminPageFrame';
import { BrandDuplicatesTab } from './_brandDuplicatesTab';

export function QMAdminProducerDuplicates({ tabs }: { tabs?: ReactNode } = {}) {
  return (
    <div className={ADMIN_PAGE_FRAME} style={ADMIN_PAGE_FRAME_STYLE}>
      <h1 className="text-2xl font-bold text-[#2A2A2A] mb-6" style={{ fontFamily: "'Playfair Display', serif" }}>
        Producers
      </h1>

      {tabs}

      <BrandDuplicatesTab />
    </div>
  );
}
