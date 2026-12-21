import { Link, Outlet, useLocation, Navigate, useNavigate } from 'react-router';
import { ChevronDown, LogOut, Moon, Sun } from 'lucide-react';
import logoSquare from '/src/assets/e549e7d27b183e98e791f43494c715b8cc6ce7e9.png';
import { useAuth } from '../contexts/AuthContext';
import { isImpersonating } from '../utils/impersonate';
import { ADMIN_NAV, navItemActive, type AdminNavItem } from './admin/qmAdminNav';
import { getDiagnosticsEnabled } from '../services/adminApi';
import { useQmAdminTheme } from './admin/qmAdminTheme';
import { useEffect, useState } from 'react';

// Diagnose shows only when the server has diagnostics on. Asked when the
// quoting section is open, not on every admin page.
function useDiagnosticsEnabled(ask: boolean): boolean {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    if (!ask) return;
    let live = true;
    getDiagnosticsEnabled().then((res) => { if (live) setEnabled(!!res.data?.enabled); });
    return () => { live = false; };
  }, [ask]);
  return enabled;
}

export function QMAdminLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isLoading, logout } = useAuth();
  // Night mode: admin pages only, never while impersonating (those are the
  // distributor's own pages).
  const { theme, toggle: toggleTheme } = useQmAdminTheme(
    !isLoading && user?.role === 'quoteme_admin' && !isImpersonating(),
  );
  const themeLabel = theme === 'dark' ? 'Switch to day mode' : 'Switch to night mode';

  // A folded section opens by hand, and by itself when you are on one of its pages.
  const [unfolded, setUnfolded] = useState<Record<string, boolean>>({});
  const sections = ADMIN_NAV.map((section) => ({
    ...section,
    open: !section.folded
      || (unfolded[section.key] ?? section.items.some((item) => navItemActive(item, location.pathname))),
  }));
  const diagnostics = useDiagnosticsEnabled(
    !isLoading && user?.role === 'quoteme_admin' && sections.some((s) => s.folded && s.open),
  );
  const shown = (items: AdminNavItem[]) => items.filter((item) => !item.needsDiagnostics || diagnostics);
  const toggleSection = (key: string, open: boolean) => setUnfolded((prev) => ({ ...prev, [key]: !open }));

  function handleSignOut() {
    logout();
    navigate('/auth', { replace: true });
  }

  // B-178: Render a spinner while auth hydrates instead of returning null.
  // On a hard direct-URL navigation, the auth guard evaluates before the /me
  // round-trip resolves. Returning null causes a blank screen and, when the
  // request fails transiently, the subsequent render with user=null flashes a
  // redirect to /auth. The spinner holds the layout stable during hydration,
  // matching the RootLayout pattern from B-129.
  if (isLoading) {
    return (
      <div
        className="flex min-h-screen items-center justify-center"
        style={{ background: '#F9FAFB' }}
      >
        <div
          className="w-10 h-10 rounded-full border-4 border-[#E8E8E8] border-t-[#7FAEC2]"
          style={{ animation: 'spin 1s linear infinite' }}
        />
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }
  if (!user || user.role !== 'quoteme_admin') return <Navigate to="/auth" replace />;

  // P0: during an impersonated session, suppress the QM-admin outer rail entirely
  // so the impersonated distributor/rep sees only their own (inner) sidebar — the
  // admin chrome must not leak into what a live distributor like Fish Guys sees.
  const impersonating = isImpersonating();

  const isActive = (item: AdminNavItem) => navItemActive(item, location.pathname);

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Desktop Sidebar — suppressed during impersonation (P0) */}
      {!impersonating && (
      <div className="hidden md:flex w-56 bg-white border-r border-gray-200 flex-col h-screen flex-shrink-0">
        <div className="p-4 flex items-center gap-3 border-b border-gray-200">
          <img src={logoSquare} alt="QuoteME" className="w-10 h-10 object-contain" />
          <div>
            <div className="text-sm font-semibold text-[#2A2A2A]" style={{ fontFamily: "'DM Sans', sans-serif" }}>QuoteMe</div>
            <div className="text-xs text-[#7FAEC2] font-medium">Admin</div>
          </div>
        </div>

        <nav className="flex-1 py-4 overflow-y-auto">
          {sections.map((section) => (
            <div key={section.key} className="mb-3" data-testid={`qm-admin-nav-section-${section.key}`}>
              {section.folded ? (
                <button
                  type="button"
                  onClick={() => toggleSection(section.key, section.open)}
                  aria-expanded={section.open}
                  className="w-full flex items-center justify-between px-6 pb-1 text-[11px] font-semibold uppercase tracking-wide text-gray-500 hover:text-[#2A2A2A]"
                >
                  {section.label}
                  <ChevronDown size={14} aria-hidden="true" className={section.open ? '' : '-rotate-90'} />
                </button>
              ) : (
                <div className="px-6 pb-1 text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                  {section.label}
                </div>
              )}
              {section.open && shown(section.items).map((item) => {
                const Icon = item.icon;
                const active = isActive(item);
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    aria-current={active ? 'page' : undefined}
                    className={`flex items-center gap-3 px-4 py-2 mx-2 rounded-lg text-sm transition-colors ${
                      active
                        ? 'bg-[#7FAEC2]/10 text-[#7FAEC2] font-medium'
                        : 'text-[#4F4F4F] hover:bg-gray-50'
                    }`}
                  >
                    <Icon size={18} />
                    <span>{item.label}</span>
                    {item.badge && <item.badge />}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-gray-200 flex flex-col gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={themeLabel}
            title={themeLabel}
            data-testid="qm-admin-theme-toggle"
            className="flex items-center gap-2 text-xs text-[#4F4F4F] hover:text-[#F2993D] transition-colors"
          >
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
            {theme === 'dark' ? 'Day mode' : 'Night mode'}
          </button>
          <Link to="/dashboard" className="text-xs text-[#4F4F4F] hover:text-[#7FAEC2] transition-colors">
            ← Rep Dashboard
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex items-center gap-2 text-xs text-[#4F4F4F] hover:text-[#DC2626] transition-colors"
          >
            <LogOut size={14} />
            Sign out
          </button>
        </div>
      </div>
      )}

      {/* Mobile Top Nav — suppressed during impersonation (P0) */}
      {!impersonating && (
      <div className="md:hidden fixed top-0 left-0 right-0 z-50 bg-white border-b border-gray-200">
        <div className="flex items-center gap-2 px-3 py-2 overflow-x-auto">
          <img src={logoSquare} alt="QM" className="w-7 h-7 flex-shrink-0" />
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={themeLabel}
            title={themeLabel}
            className="flex-shrink-0 p-1.5 rounded-full text-[#4F4F4F] bg-gray-100"
          >
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </button>
          {sections.flatMap((section) => [
            ...(section.folded
              ? [
                  <button
                    key={section.key}
                    type="button"
                    onClick={() => toggleSection(section.key, section.open)}
                    aria-expanded={section.open}
                    className="flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium text-[#4F4F4F] border border-gray-300 inline-flex items-center gap-1"
                  >
                    {section.label}
                    <ChevronDown size={12} aria-hidden="true" className={section.open ? '' : '-rotate-90'} />
                  </button>,
                ]
              : []),
            ...(section.open ? shown(section.items) : []).map((item) => {
              const active = isActive(item);
              const Badge = item.badge;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  aria-current={active ? 'page' : undefined}
                  className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                    active ? 'bg-[#7FAEC2] text-white' : 'text-[#4F4F4F] bg-gray-100'
                  }`}
                >
                  <span className="inline-flex items-center gap-1">
                    {item.label}
                    {Badge && <Badge />}
                  </span>
                </Link>
              );
            }),
          ])}
        </div>
      </div>
      )}

      {/* Main Content */}
      <div className="flex-1 overflow-auto">
        <div className="pt-14 md:pt-0">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
