// STORE CATALOGS AGAINST THE CORPUS (Assemblage 12-11, A1). One row per
// retail store with a catalog: every row, shown to shoppers, tied to a corpus
// wine (with and without a brand), loose, and shown with no brand. Counts
// only, read only. Reader of GET /api/v1/admin/retail_locations/corpus_links
// (QuoteMe Pairme::StoreCorpusLinks).
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { getAdminStoreCorpusLinks, AdminStoreCorpusLinks } from '../../services/adminApi';

const COLUMNS: { key: keyof AdminStoreCorpusLinks; label: string }[] = [
  { key: 'products', label: 'Rows' },
  { key: 'shown', label: 'Shown' },
  { key: 'linked', label: 'Tied to a corpus wine' },
  { key: 'linked_brand', label: 'With a brand' },
  { key: 'linked_no_brand', label: 'No brand' },
  { key: 'loose', label: 'Loose' },
  { key: 'shown_no_brand', label: 'Shown, no brand' },
];

export function StoreCorpusCard() {
  const [rows, setRows] = useState<AdminStoreCorpusLinks[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    getAdminStoreCorpusLinks().then((res) => {
      if (!live) return;
      if (res.data) setRows(res.data.stores);
      else setError(res.error || 'Failed to load the store catalogs');
    });
    return () => { live = false; };
  }, []);

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5 mt-6" data-testid="store-corpus-card">
      <p className="text-sm font-semibold text-[#2A2A2A] mb-1">Store catalogs and the corpus</p>
      <p className="text-xs text-gray-500 mb-3">
        Loose rows are never shown to shoppers. &quot;Shown, no brand&quot; is the list still to tie to a producer.
      </p>
      {error && <p className="text-sm text-red-500" role="alert">{error}</p>}
      {!rows && !error && <p className="text-sm text-gray-400">Loading...</p>}
      {rows && rows.length === 0 && <p className="text-sm text-gray-500">No store has a catalog yet.</p>}
      {rows && rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-gray-500">
                <th className="py-1 pr-3 font-medium">Store</th>
                {COLUMNS.map((c) => <th key={c.key} className="py-1 pr-3 font-medium text-right">{c.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-gray-100">
                  <td className="py-1 pr-3">
                    <Link to={`/qm-admin/retail-locations/${r.id}`} className="hover:underline">{r.name}</Link>
                  </td>
                  {COLUMNS.map((c) => (
                    <td key={c.key} className="py-1 pr-3 text-right tabular-nums">{Number(r[c.key]).toLocaleString()}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
