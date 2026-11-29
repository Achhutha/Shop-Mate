import { useState } from 'react';
import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom';
import { FaChartLine, FaBox, FaTags, FaUsers, FaClipboardList, FaTicketAlt, FaStar, FaCog, FaBars, FaSignOutAlt } from 'react-icons/fa';
import { useAuth } from '../context/AuthContext';
import { Logo } from '../components/ui';

const links = [['/admin', 'Dashboard', FaChartLine, true], ['/admin/products', 'Products', FaBox], ['/admin/categories', 'Categories', FaTags], ['/admin/orders', 'Orders', FaClipboardList],
  ['/admin/users', 'Users', FaUsers], ['/admin/coupons', 'Coupons', FaTicketAlt], ['/admin/reviews', 'Reviews', FaStar], ['/admin/settings', 'Store settings', FaCog]];

export default function AdminLayout() {
  const [open, setOpen] = useState(false);
  const { logout } = useAuth();
  const nav = useNavigate();
  return (
    <div className="flex min-h-screen">
      <aside className={`fixed inset-y-0 left-0 z-40 w-60 bg-slate-900 p-4 text-slate-300 transition-transform md:static md:translate-x-0 ${open ? '' : '-translate-x-full'}`}>
        <div className="mb-6 px-2"><Logo light /><div className="text-xs text-slate-500">Admin panel</div></div>
        <nav className="space-y-1" onClick={() => setOpen(false)}>{links.map(([to, label, Icon, end]) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2 text-sm ${isActive ? 'bg-brand-600 text-white' : 'hover:bg-slate-800'}`}><Icon /> {label}</NavLink>))}</nav>
        <div className="mt-8 space-y-1 border-t border-slate-800 pt-4 text-sm"><Link to="/" className="block px-3 py-2 hover:text-white">← View store</Link>
          <button className="flex w-full items-center gap-2 px-3 py-2 text-left hover:text-white" onClick={async () => { await logout(); nav('/admin/login'); }}><FaSignOutAlt /> Logout</button></div>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-black/40 md:hidden" onClick={() => setOpen(false)} />}
      <div className="min-w-0 flex-1"><div className="flex items-center gap-3 border-b bg-white px-4 py-3 md:hidden"><button onClick={() => setOpen(true)} aria-label="Menu"><FaBars /></button><Logo /></div>
        <div className="p-4 sm:p-6"><Outlet /></div></div>
    </div>
  );
}
