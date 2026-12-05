import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { FaSearch, FaShoppingCart, FaHeart, FaUser, FaBars, FaTimes, FaMagic } from 'react-icons/fa';
import { useAuth } from '../context/AuthContext';
import { useShop } from '../context/ShopContext';
import ThemeToggle from './ThemeToggle';
import { Logo } from './ui';

export default function Navbar({ promo }) {
  const { user, logout } = useAuth();
  const { count, wishlist } = useShop();
  const [q, setQ] = useState('');
  const [aiMode, setAiMode] = useState(false);
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const nav = useNavigate();
  const search = (e) => {
    e.preventDefault();
    const trimmed = q.trim();
    if (aiMode && trimmed) nav(`/products?ai=1&q=${encodeURIComponent(trimmed)}`);
    else nav(`/products?q=${encodeURIComponent(q)}`);
    setOpen(false);
  };
  const link = ({ isActive }) => `text-sm font-medium transition-colors ${isActive ? 'text-brand-600 dark:text-violetAccent-500' : 'text-slate-600 hover:text-brand-600 dark:text-slate-300 dark:hover:text-violetAccent-500'}`;
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur transition-colors duration-300 dark:border-dark-border dark:bg-dark-surface/95">
      {promo && <div className="bg-brand-600 py-1.5 text-center text-xs font-medium text-white dark:bg-violetAccent-600">{promo}</div>}
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 lg:gap-4">
        <button className="shrink-0 md:hidden" onClick={() => setOpen(!open)} aria-label="Menu">{open ? <FaTimes /> : <FaBars />}</button>
        <Link to="/" className="shrink-0"><Logo /></Link>
        <nav className="ml-2 hidden shrink-0 gap-4 md:flex lg:ml-6 lg:gap-6">
          <NavLink to="/" end className={link}>Home</NavLink><NavLink to="/products" className={link}>Shop</NavLink>
          <NavLink to="/about" className={link}>About</NavLink><NavLink to="/contact" className={link}>Contact</NavLink>
        </nav>
        <form onSubmit={search} className="ml-auto hidden min-w-0 max-w-md flex-1 md:flex">
          <button
            type="button"
            onClick={() => setAiMode((v) => !v)}
            aria-pressed={aiMode}
            title={aiMode ? 'AI Search enabled — click to switch to normal search' : 'Enable AI Intent Search'}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-l-lg border border-r-0 px-3 text-xs font-semibold transition ${aiMode ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-slate-50 text-slate-600 hover:bg-slate-100'}`}
          >
            <FaMagic className="text-[11px]" />
            <span>AI</span>
          </button>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={aiMode ? 'Ask AI: e.g. Wireless earbuds under ₹1500…' : 'Search products…'}
            className="input rounded-none"
          />
          <button className="btn-primary rounded-l-none" aria-label="Search"><FaSearch /></button>
        </form>
        <div className="ml-auto flex shrink-0 items-center gap-4 md:ml-0">
          <ThemeToggle />
          <Link to="/wishlist" className="relative text-lg text-slate-600 transition-colors hover:text-brand-600 dark:text-slate-300 dark:hover:text-violetAccent-500" aria-label="Wishlist"><FaHeart />{wishlist.length > 0 && <span className="absolute -right-2 -top-2 rounded-full bg-red-500 px-1.5 text-[10px] text-white">{wishlist.length}</span>}</Link>
          <Link to="/cart" className="relative text-lg text-slate-600 transition-colors hover:text-brand-600 dark:text-slate-300 dark:hover:text-violetAccent-500" aria-label="Cart"><FaShoppingCart />{count > 0 && <span className="absolute -right-2 -top-2 rounded-full bg-brand-600 px-1.5 text-[10px] text-white dark:bg-violetAccent-600">{count}</span>}</Link>
          {user ? (
            <div className="relative">
              <button onClick={() => setMenu(!menu)} className="flex items-center gap-1 text-sm font-medium text-slate-700 dark:text-slate-200"><FaUser /> <span className="hidden sm:inline">{user.name.split(' ')[0]}</span></button>
              {menu && (
                <div className="absolute right-0 z-50 mt-2 w-48 rounded-lg border border-slate-200 bg-white py-1 text-sm shadow-lg dark:border-dark-border dark:bg-dark-card dark:text-slate-200" onClick={() => setMenu(false)}>
                  {user.role === 'admin' && <Link className="block px-4 py-2 hover:bg-slate-50 dark:hover:bg-dark-surface" to="/admin">Admin Panel</Link>}
                  <Link className="block px-4 py-2 hover:bg-slate-50 dark:hover:bg-dark-surface" to="/dashboard">Dashboard</Link>
                  <Link className="block px-4 py-2 hover:bg-slate-50 dark:hover:bg-dark-surface" to="/orders">My Orders</Link>
                  <Link className="block px-4 py-2 hover:bg-slate-50 dark:hover:bg-dark-surface" to="/profile">My Profile</Link>
                  <button className="block w-full px-4 py-2 text-left text-red-600 hover:bg-slate-50 dark:text-red-400 dark:hover:bg-dark-surface" onClick={async () => { await logout(); nav('/'); }}>Logout</button>
                </div>
              )}
            </div>
          ) : <Link to="/login" className="btn-primary !py-1.5">Login</Link>}
        </div>
      </div>
      {open && (
        <div className="border-t px-4 pb-4 md:hidden">
          <form onSubmit={search} className="my-3 flex">
            <button
              type="button"
              onClick={() => setAiMode((v) => !v)}
              aria-pressed={aiMode}
              aria-label="Toggle AI Search"
              className={`inline-flex shrink-0 items-center gap-1 rounded-l-lg border border-r-0 px-2.5 text-xs font-semibold transition ${aiMode ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-slate-50 text-slate-600'}`}
            >
              <FaMagic className="text-[11px]" />
              <span>AI</span>
            </button>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={aiMode ? 'Ask AI: e.g. Gaming laptop under ₹60000…' : 'Search…'}
              className="input rounded-none"
            />
            <button className="btn-primary rounded-l-none" aria-label="Search"><FaSearch /></button>
          </form>
          <div className="flex flex-col gap-3" onClick={() => setOpen(false)}><NavLink to="/" className={link}>Home</NavLink><NavLink to="/products" className={link}>Shop</NavLink><NavLink to="/about" className={link}>About</NavLink><NavLink to="/contact" className={link}>Contact</NavLink></div>
        </div>
      )}
    </header>
  );
}
