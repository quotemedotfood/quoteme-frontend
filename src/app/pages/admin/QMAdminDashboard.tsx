import { useState, useEffect } from 'react';
import { Link } from 'react-router';
import { UserPlus } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { getAdminStats, AdminStats } from '../../services/adminApi';
import { ADMIN_PAGE_FRAME, ADMIN_PAGE_FRAME_STYLE } from '../../components/admin/adminPageFrame';
import { ActiveUsersCard } from './_activeUsersCard';
import { HealthCard } from './_healthCard';
import { StoreMapCard } from './_storeMapCard';
import { TodayNumbersCard } from './_todayNumbersCard';

export function QMAdminDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      const res = await getAdminStats();
      if (res.data) setStats(res.data);
      else setError(res.error || 'Failed to load stats');
      setLoading(false);
    }
    load();
  }, []);

  return (
    <div className={ADMIN_PAGE_FRAME} style={ADMIN_PAGE_FRAME_STYLE}>
      <h1
        className="text-2xl md:text-3xl font-bold text-[#2A2A2A] mb-1"
        style={{ fontFamily: "'Playfair Display', serif" }}
      >
        Welcome, {user?.first_name || 'Admin'}
      </h1>
      <p className="text-sm text-[#4F4F4F] mb-8" style={{ fontFamily: "'DM Sans', sans-serif" }}>
        QuoteMe Admin Dashboard
      </p>

      <div className="grid gap-4 lg:grid-cols-2 items-stretch">
        <TodayNumbersCard />
        <ActiveUsersCard />
      </div>

      {/* The distributor counts (unassigned quotes, flagged reps, and reps with
          no distributor) came off with the approved sheet, Moose 2026-12-21.
          Those people are on the Users tabs. */}
      <Link
        to="/qm-admin/users/new"
        className="mt-4 flex items-center gap-3 bg-white border border-gray-200 rounded-xl p-5 hover:shadow-md transition-shadow"
        style={{ fontFamily: "'DM Sans', sans-serif" }}
      >
        <UserPlus size={18} className="text-[#3D7D99]" />
        <span className="text-sm font-bold text-[#2A2A2A]">New signups, last 7 days</span>
        <span className="ml-auto text-sm">
          {loading ? <span className="text-gray-400">Loading...</span>
            : stats ? <span className="text-2xl font-bold text-[#2A2A2A]">{stats.new_signups_week}</span>
              : <span className="text-red-500">{error}</span>}
        </span>
      </Link>

      <StoreMapCard />

      <HealthCard />
    </div>
  );
}
