// DAILY AND WEEKLY USERS on the Dashboard (Moose 2026-12-15; his definition,
// 2026-12-21: a user is anyone who gets to the wine page; they don't have to
// reach the presentation page). The team's own accounts are left out by id.
//
// Reader of GET /api/v1/admin/active_users (QuoteMe Pairme::ActiveUsers).
// Read only, counts only. It loads by itself, so a failure here never hides
// the rest of the Dashboard, and a failed read is never shown as zero.
import { useEffect, useState } from 'react';
import { getAdminActiveUsers, AdminActiveUsers } from '../../services/adminApi';

const FONT = { fontFamily: "'DM Sans', sans-serif" };

function Count({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-xs text-[#4F4F4F] font-medium">{label}</p>
      <p className="text-3xl font-bold text-[#2A2A2A]" aria-label={`${label}: ${value}`}>{value}</p>
    </div>
  );
}

export function ActiveUsersCard() {
  const [data, setData] = useState<AdminActiveUsers | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    getAdminActiveUsers().then((res) => {
      if (!live) return;
      if (res.data) setData(res.data);
      else setError(res.error || 'Could not load the user counts.');
    });
    return () => { live = false; };
  }, []);

  return (
    <section className="bg-white border border-gray-200 rounded-xl p-5 mt-4" style={FONT} aria-label="Users">
      <h2 className="text-sm font-bold text-[#2A2A2A]">Users</h2>
      <p className="text-xs text-[#4F4F4F] mb-3">
        People who reached the wine page, at a store or a restaurant. Each person counts once.
      </p>
      {error ? (
        <p className="text-sm text-red-500">{error}</p>
      ) : !data ? (
        <p className="text-sm text-gray-400">Loading users...</p>
      ) : (
        <>
          <div className="flex gap-10">
            <Count label="Today" value={data.daily} />
            <Count label="Last 7 days" value={data.weekly} />
          </div>
          <p className="text-xs text-[#4F4F4F] mt-3">
            {data.team_ids_listed > 0
              ? `Leaves out ${data.team_ids_listed} team ${data.team_ids_listed === 1 ? 'account' : 'accounts'}.`
              : 'The team is still counted here. No team accounts are on the leave-out list yet.'}
            {' '}Days are Denver time.
          </p>
          {data.visits_without_id > 0 && (
            <p className="text-xs text-[#4F4F4F] mt-1">
              Not counted: {data.visits_without_id} wine page {data.visits_without_id === 1 ? 'visit' : 'visits'} this week with no guest id.
            </p>
          )}
        </>
      )}
    </section>
  );
}
