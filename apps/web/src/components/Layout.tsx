import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BellRing,
  FileSpreadsheet,
  FolderKanban,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../auth/AuthContext.tsx';

export function Layout() {
  const { user, alertCount, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isPO = user?.role === 'program_officer';

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
    {
      to: '/applications',
      label: isPO ? 'Applications' : 'My Assignments',
      icon: FolderKanban,
    },
    ...(isPO
      ? [
          { to: '/rounds', label: 'Bulk Assign & Export', icon: FileSpreadsheet },
          {
            to: '/alerts',
            label: 'Overdue Alerts',
            icon: BellRing,
            badge: alertCount,
          },
        ]
      : []),
  ];

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-stone-900 text-stone-100">
      <div className="px-5 py-5 border-b border-stone-800 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-700 flex items-center justify-center text-white">
            <Landmark className="w-4 h-4" />
          </div>
          <div>
            <div className="font-display text-xl leading-none text-white">GrantFlow</div>
            <div className="text-[11px] text-stone-400 tracking-wide uppercase mt-0.5">
              Foundation Review
            </div>
          </div>
        </div>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden text-stone-400 hover:text-white p-1"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-emerald-800/80 text-white'
                    : 'text-stone-300 hover:bg-stone-800 hover:text-white'
                }`
              }
            >
              <span className="flex items-center gap-2.5">
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </span>
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span
                  data-testid="alerts-badge"
                  className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-xs font-semibold bg-rose-600 text-white font-mono-num"
                >
                  {item.badge}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-stone-800 space-y-3">
        <div className="bg-stone-800/70 rounded-lg p-3">
          <div className="text-sm font-medium text-white truncate">{user?.name}</div>
          <div className="text-xs text-stone-400 truncate">{user?.email}</div>
          <div className="mt-2 flex items-center justify-between">
            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-stone-700 text-stone-200">
              {isPO ? 'Program Officer' : 'Reviewer'}
            </span>
            {!isPO && typeof user?.activeAssignments === 'number' && (
              <span className="text-xs text-emerald-300 font-mono-num">
                {user.activeAssignments} / {user.maxAssignments} active
              </span>
            )}
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-stone-300 hover:text-white hover:bg-stone-800 border border-stone-700 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-stone-50">
      <aside className="hidden lg:block w-64 shrink-0 border-r border-stone-200">
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full shadow-xl">
            <SidebarContent />
          </div>
          <div className="flex-1 bg-black/40" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden bg-white border-b border-stone-200 px-4 py-3 flex items-center justify-between sticky top-0 z-30">
          <button
            onClick={() => setMobileOpen(true)}
            className="p-1.5 rounded-md text-stone-600 hover:bg-stone-100"
            aria-label="Open navigation"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-display text-xl text-stone-900">GrantFlow</span>
          {isPO && alertCount > 0 ? (
            <NavLink
              to="/alerts"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-600 text-white"
            >
              <BellRing className="w-3 h-3" />
              {alertCount}
            </NavLink>
          ) : (
            <div className="w-6" />
          )}
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
