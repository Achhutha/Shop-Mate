import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Tags,
  ClipboardList,
  Users,
  Ticket,
  Star,
  Settings,
  Menu,
  X,
  LogOut,
  Rocket,
  Sun,
  Moon,
  Activity,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import useFetch from '../hooks/useFetch';
import { Logo } from '../components/ui';
import { HomeActionButton, HOME_CLIP_SHAPES } from '../components/home/HomeActionButton';

const links = [
  ['/admin', 'Dashboard', LayoutDashboard, true],
  ['/admin/products', 'Products', Package, false],
  ['/admin/categories', 'Categories', Tags, false],
  ['/admin/orders', 'Orders', ClipboardList, false],
  ['/admin/users', 'Users', Users, false],
  ['/admin/coupons', 'Coupons', Ticket, false],
  ['/admin/reviews', 'Reviews', Star, false],
  ['/admin/settings', 'Store settings', Settings, false],
];

export default function AdminLayout() {
  const [open, setOpen] = useState(false);
  const { logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const nav = useNavigate();
  const { data: stats } = useFetch('/admin/stats');

  const pendingCount = stats?.pending ?? 0;
  const lowStockCount = stats?.lowStock?.length ?? 0;

  return (
    <div
      className={`relative flex min-h-screen transition-colors duration-300 ${
        isDark ? 'bg-[#060712] text-cyan-100' : 'bg-slate-100 text-indigo-950'
      }`}
    >
      {/* Subtle Command Showroom Aurora */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 opacity-70"
        style={{
          background: isDark
            ? 'radial-gradient(circle at 12% 18%, rgba(34,211,238,0.08), transparent 42%), radial-gradient(circle at 88% 22%, rgba(139,92,246,0.1), transparent 44%)'
            : 'radial-gradient(circle at 12% 18%, rgba(56,189,248,0.1), transparent 42%), radial-gradient(circle at 88% 22%, rgba(139,92,246,0.08), transparent 44%)',
        }}
      />

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r p-4 backdrop-blur-xl transition-transform duration-300 md:static md:translate-x-0 ${
          isDark
            ? 'border-cyan-400/20 bg-slate-950/90 text-violet-200'
            : 'border-indigo-200 bg-white/95 text-indigo-900'
        } ${open ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="mb-5 flex items-center justify-between px-1">
          <div>
            <Logo light={isDark} />
            <div className="mt-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-cyan-400">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              Command Center
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              style={{ clipPath: HOME_CLIP_SHAPES.chamferedHex }}
              className={`flex h-8 w-8 items-center justify-center border transition ${
                isDark
                  ? 'border-cyan-400/30 bg-slate-900 text-amber-300 hover:border-cyan-300'
                  : 'border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
              }`}
            >
              {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1 md:hidden"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Live Quick-Stat Pills */}
        <div className="mb-4 grid grid-cols-2 gap-2">
          <div
            style={{ clipPath: HOME_CLIP_SHAPES.skewTrigger }}
            className={`border px-2.5 py-1.5 text-[10px] font-bold ${
              isDark ? 'border-cyan-400/25 bg-cyan-500/10 text-cyan-200' : 'border-indigo-200 bg-indigo-50 text-indigo-800'
            }`}
          >
            <div className="flex items-center gap-1 opacity-80">
              <Activity className="h-3 w-3 text-cyan-400" /> PENDING
            </div>
            <div className="mt-0.5 text-sm font-extrabold">{pendingCount}</div>
          </div>
          <div
            style={{ clipPath: HOME_CLIP_SHAPES.skewTrigger }}
            className={`border px-2.5 py-1.5 text-[10px] font-bold ${
              isDark ? 'border-amber-400/25 bg-amber-500/10 text-amber-200' : 'border-amber-300 bg-amber-50 text-amber-800'
            }`}
          >
            <div className="flex items-center gap-1 opacity-80">
              <AlertTriangle className="h-3 w-3 text-amber-400" /> LOW STOCK
            </div>
            <div className="mt-0.5 text-sm font-extrabold">{lowStockCount}</div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1.5 overflow-y-auto" onClick={() => setOpen(false)}>
          {links.map(([to, label, Icon, end]) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              style={{ clipPath: HOME_CLIP_SHAPES.angledRight }}
              className={({ isActive }) =>
                `group relative flex items-center gap-3 px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider transition duration-300 ${
                  isActive
                    ? isDark
                      ? 'bg-gradient-to-r from-cyan-500/25 via-violet-500/20 to-transparent text-cyan-100 shadow-[inset_3px_0_0_#22d3ee]'
                      : 'bg-gradient-to-r from-indigo-500/20 via-cyan-500/15 to-transparent text-indigo-950 shadow-[inset_3px_0_0_#4f46e5]'
                    : isDark
                    ? 'text-violet-200/75 hover:bg-cyan-400/10 hover:text-cyan-200'
                    : 'text-indigo-800/75 hover:bg-indigo-100/70 hover:text-indigo-950'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`h-4 w-4 transition-transform duration-300 group-hover:scale-110 ${
                      isActive ? 'text-cyan-400' : ''
                    }`}
                  />
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Bottom Store & Session Triggers */}
        <div className="mt-6 space-y-2.5 border-t border-cyan-400/20 pt-4">
          <HomeActionButton to="/" fullWidth shape="angledRight" variant="cyan" size="xs" isDark={isDark}>
            <Rocket className="h-3.5 w-3.5" />
            <span>Launch Live Store</span>
          </HomeActionButton>

          <HomeActionButton
            type="button"
            fullWidth
            shape="angledLeft"
            variant="rose"
            size="xs"
            isDark={isDark}
            onClick={async () => {
              await logout();
              nav('/admin/login');
            }}
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Terminate Session</span>
          </HomeActionButton>
        </div>
      </aside>

      {open && <div className="fixed inset-0 z-30 bg-black/55 backdrop-blur-sm md:hidden" onClick={() => setOpen(false)} />}

      <div className="relative z-10 min-w-0 flex-1">
        {/* Mobile Header */}
        <div
          className={`flex items-center justify-between border-b px-4 py-3 md:hidden ${
            isDark ? 'border-cyan-400/20 bg-slate-950/90' : 'border-indigo-200 bg-white/95'
          }`}
        >
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setOpen(true)} aria-label="Menu">
              <Menu className="h-5 w-5" />
            </button>
            <Logo light={isDark} />
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="rounded-lg border border-cyan-400/30 p-1.5"
          >
            {isDark ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4 text-indigo-700" />}
          </button>
        </div>

        <div className="p-4 pb-28 sm:p-6 sm:pb-28">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
