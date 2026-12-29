// TODAY'S NUMBERS on the Dashboard: pairings, scans, and misses (Moose
// 2026-12-21, the approved admin cleanup sheet), beside the users card.
//
// Reader of GET /api/v1/admin/today_numbers (QuoteMe Pairme::TodayNumbers).
// Read only, counts only. It loads by itself, so a failure here never hides
// the rest of the Dashboard, and a failed read is never shown as zero.
import { useEffect, useState } from 'react';
import { getAdminTodayNumbers, AdminNumbers, AdminTodayNumbers } from '../../services/adminApi';

const FONT = { fontFamily: "'DM Sans', sans-serif" };

const ROWS: { key: keyof AdminNumbers; label: string; about: (week: AdminNumbers) => string }[] = [
  {
    key: 'pairings', label: 'Pairings',
    about: (w) => `Reached the wine page. Last 7 days: ${w.pairings_at_stores} at stores, ${w.pairings_at_restaurants} at restaurants.`,
  },
  {
    key: 'scans', label: 'Scans',
    // A server without the two parts counts store cards only, so the card says so.
    about: (w) => (w.scans_at_restaurants == null
      ? 'Opened a store card\u2019s link. Restaurant scans are not counted yet.'
      : `Opened a store card\u2019s link or a restaurant\u2019s page. Last 7 days: ${w.scans_at_stores} at stores, ${w.scans_at_restaurants} at restaurants.`),
  },
  { key: 'misses', label: 'Misses', about: () => 'Asked for a wine by name that the store does not carry.' },
];

export function TodayNumbersCard() {
  const [data, setData] = useState<AdminTodayNumbers | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    getAdminTodayNumbers().then((res) => {
      if (!live) return;
      if (res.data) setData(res.data);
      else setError(res.error || 'Could not load today\u2019s numbers.');
    });
    return () => { live = false; };
  }, []);

  return (
    <section className="bg-white border border-gray-200 rounded-xl p-5" style={FONT} aria-label="Today's numbers">
      <h2 className="text-sm font-bold text-[#2A2A2A] mb-3">Pairings, scans, and misses</h2>
      {error ? (
        <p className="text-sm text-red-500">{error}</p>
      ) : !data ? (
        <p className="text-sm text-gray-400">Loading numbers...</p>
      ) : (
        <>
          <table className="w-full text-left">
            <thead>
              <tr className="text-xs text-[#4F4F4F]">
                <th className="font-medium pb-1"><span className="sr-only">What</span></th>
                <th className="font-medium pb-1 text-right w-16">Today</th>
                <th className="font-medium pb-1 text-right w-24">Last 7 days</th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map(({ key, label, about }) => (
                <tr key={key} className="border-t border-gray-100 align-top">
                  <th scope="row" className="py-2 pr-2 font-normal">
                    <span className="block text-sm font-medium text-[#2A2A2A]">{label}</span>
                    <span className="block text-xs text-[#4F4F4F]">{about(data.weekly)}</span>
                  </th>
                  <td className="py-2 text-right text-2xl font-bold text-[#2A2A2A]" aria-label={`${label} today: ${data.daily[key]}`}>{data.daily[key]}</td>
                  <td className="py-2 text-right text-2xl font-bold text-[#2A2A2A]" aria-label={`${label} last 7 days: ${data.weekly[key]}`}>{data.weekly[key]}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-[#4F4F4F] mt-2">
            These count times, not people. {data.team_ids_listed === 0 && 'The team is still counted. '}Days are Denver time.
          </p>
        </>
      )}
    </section>
  );
}
