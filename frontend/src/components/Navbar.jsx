import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { FaSearch, FaHeart, FaUser, FaBars } from 'react-icons/fa';
import { Sparkles, ShoppingBag, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useShop } from '../context/ShopContext';
import ThemeToggle from './ThemeToggle';
import { Logo } from './ui';

export default function Navbar({ promo }) {
  const { user, logout } = useAuth();
  const { count, wishlist } = useShop();
  const [q, setQ] = useState('');
  const [aiMode, setAiMode] = useState(false);
  const [scanPulse, setScanPulse] = useState(false);
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const scanTimerRef = useRef(null);
  const nav = useNavigate();

  useEffect(() => {
    return () => {
      if (scanTimerRef.current) window.clearTimeout(scanTimerRef.current);
    };
  }, []);

  const search = (e) => {
    e.preventDefault();
    const trimmed = q.trim();
    if (aiMode && trimmed) {
      setScanPulse(true);
      if (scanTimerRef.current) window.clearTimeout(scanTimerRef.current);
      scanTimerRef.current = window.setTimeout(() => setScanPulse(false), 1300);
      nav(`/products?ai=1&q=${encodeURIComponent(trimmed)}`);
    } else {
      nav(`/products?q=${encodeURIComponent(q)}`);
    }
    setOpen(false);
  };
  const link = ({ isActive }) =>
    `text-sm font-medium transition-colors ${
      isActive
        ? 'text-cyan-300 drop-shadow-[0_0_8px_rgba(34,211,238,0.45)]'
        : 'text-violet-200 hover:text-cyan-200'
    }`;
  return (
    <header className="sticky top-0 z-40 border-b border-cyan-400/20 bg-[#080a1a]/90 shadow-[0_4px_24px_rgba(34,211,238,0.08)] backdrop-blur-md transition-colors duration-300">
      {promo && (
        <div className="bg-gradient-to-r from-violet-700/90 via-indigo-700/90 to-cyan-700/90 py-1.5 text-center text-xs font-medium text-cyan-100">
          {promo}
        </div>
      )}
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 lg:gap-4">
        <button className="shrink-0 text-cyan-200 md:hidden" onClick={() => setOpen(!open)} aria-label="Menu">
          {open ? <X className="h-5 w-5" /> : <FaBars />}
        </button>
        <Link to="/" className="shrink-0"><Logo light /></Link>
        <nav className="ml-2 hidden shrink-0 gap-4 md:flex lg:ml-6 lg:gap-6">
          <NavLink to="/" end className={link}>Home</NavLink>
          <NavLink to="/products" className={link}>Shop</NavLink>
          <NavLink to="/showroom" className={link}>Showroom</NavLink>
          <NavLink to="/contact" className={link}>Contact</NavLink>
        </nav>
        <form onSubmit={search} className="ml-auto hidden min-w-0 max-w-md flex-1 md:flex">
          <button
            type="button"
            onClick={() => setAiMode((v) => !v)}
            aria-pressed={aiMode}
            title={aiMode ? 'AI Search enabled — click to switch to normal search' : 'Enable AI Intent Search'}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-l-lg border border-r-0 px-3 text-xs font-semibold transition ${
              aiMode
                ? 'border-cyan-400/60 bg-gradient-to-r from-violet-600 to-cyan-600 text-cyan-100'
                : 'border-cyan-400/25 bg-slate-950/75 text-violet-200 hover:text-cyan-200'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>AI</span>
          </button>
          <div className="relative flex-1 overflow-hidden">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={aiMode ? 'Ask AI: e.g. Wireless earbuds under ₹1500…' : 'Search products…'}
              className="input rounded-none"
            />
            {(aiMode || scanPulse) && (
              <span
                aria-hidden="true"
                className="ai-scanline-beam pointer-events-none absolute inset-y-0 left-0 w-2/5 bg-gradient-to-r from-transparent via-cyan-400/35 to-violet-500/35"
              />
            )}
          </div>
          <button className="btn-primary rounded-l-none" aria-label="Search"><FaSearch /></button>
        </form>
        <div className="ml-auto flex shrink-0 items-center gap-4 md:ml-0">
          <ThemeToggle />
          <Link to="/wishlist" className="relative text-lg text-violet-200 transition-colors hover:text-pink-300" aria-label="Wishlist">
            <FaHeart />
            {wishlist.length > 0 && (
              <span className="absolute -right-2 -top-2 rounded-full border border-pink-300/40 bg-pink-600 px-1.5 text-[10px] text-pink-100">
                {wishlist.length}
              </span>
            )}
          </Link>
          <Link to="/cart" data-cart-target className="relative text-lg text-violet-200 transition-colors hover:text-cyan-200" aria-label="Cart">
            <ShoppingBag className="h-5 w-5" />
            {count > 0 && (
              <span className="absolute -right-2 -top-2 rounded-full border border-cyan-300/40 bg-cyan-600 px-1.5 text-[10px] text-cyan-100">
                {count}
              </span>
            )}
          </Link>
          {user ? (
            <div className="relative">
              <button onClick={() => setMenu(!menu)} className="flex items-center gap-1 text-sm font-medium text-cyan-200">
                <FaUser /> <span className="hidden sm:inline">{user.name.split(' ')[0]}</span>
              </button>
              {menu && (
                <div
                  className="absolute right-0 z-50 mt-2 w-48 rounded-xl border border-cyan-400/30 bg-[#0b0e1f]/95 py-1 text-sm text-cyan-100 shadow-xl backdrop-blur-md"
                  onClick={() => setMenu(false)}
                >
                  {user.role === 'admin' && <Link className="block px-4 py-2 hover:bg-cyan-500/10 hover:text-cyan-200" to="/admin">Admin Panel</Link>}
                  <Link className="block px-4 py-2 hover:bg-cyan-500/10 hover:text-cyan-200" to="/dashboard">Dashboard</Link>
                  <Link className="block px-4 py-2 hover:bg-cyan-500/10 hover:text-cyan-200" to="/orders">My Orders</Link>
                  <Link className="block px-4 py-2 hover:bg-cyan-500/10 hover:text-cyan-200" to="/profile">My Profile</Link>
                  <button className="block w-full px-4 py-2 text-left text-pink-300 hover:bg-pink-500/10" onClick={async () => { await logout(); nav('/'); }}>Logout</button>
                </div>
              )}
            </div>
          ) : <Link to="/login" className="btn-primary !py-1.5">Login</Link>}
        </div>
      </div>
      {open && (
        <div className="border-t border-cyan-400/20 px-4 pb-4 md:hidden">
          <form onSubmit={search} className="my-3 flex">
            <button
              type="button"
              onClick={() => setAiMode((v) => !v)}
              aria-pressed={aiMode}
              aria-label="Toggle AI Search"
              className={`inline-flex shrink-0 items-center gap-1 rounded-l-lg border border-r-0 px-2.5 text-xs font-semibold transition ${
                aiMode
                  ? 'border-cyan-400/60 bg-gradient-to-r from-violet-600 to-cyan-600 text-cyan-100'
                  : 'border-cyan-400/25 bg-slate-950/75 text-violet-200'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>AI</span>
            </button>
            <div className="relative flex-1 overflow-hidden">
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={aiMode ? 'Ask AI: e.g. Gaming laptop under ₹60000…' : 'Search…'}
                className="input rounded-none"
              />
              {(aiMode || scanPulse) && (
                <span
                  aria-hidden="true"
                  className="ai-scanline-beam pointer-events-none absolute inset-y-0 left-0 w-2/5 bg-gradient-to-r from-transparent via-cyan-400/35 to-violet-500/35"
                />
              )}
            </div>
            <button className="btn-primary rounded-l-none" aria-label="Search"><FaSearch /></button>
          </form>
          <div className="flex flex-col gap-3" onClick={() => setOpen(false)}>
            <NavLink to="/" className={link}>Home</NavLink>
            <NavLink to="/products" className={link}>Shop</NavLink>
            <NavLink to="/showroom" className={link}>Showroom</NavLink>
            <NavLink to="/contact" className={link}>Contact</NavLink>
          </div>
        </div>
      )}
    </header>
  );
}
