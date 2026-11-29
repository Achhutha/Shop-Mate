import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { FaSearch, FaShoppingCart, FaHeart, FaUser, FaBars, FaTimes } from 'react-icons/fa';
import { useAuth } from '../context/AuthContext';
import { useShop } from '../context/ShopContext';
import { Logo } from './ui';

export default function Navbar({ promo }) {
  const { user, logout } = useAuth();
  const { count, wishlist } = useShop();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const nav = useNavigate();
  const search = (e) => { e.preventDefault(); nav(`/products?q=${encodeURIComponent(q)}`); setOpen(false); };
  const link = ({ isActive }) => `text-sm font-medium ${isActive ? 'text-brand-600' : 'text-slate-600 hover:text-brand-600'}`;
  return (
    <header className="sticky top-0 z-40 bg-white shadow-sm">
      {promo && <div className="bg-brand-600 py-1.5 text-center text-xs font-medium text-white">{promo}</div>}
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3">
        <button className="md:hidden" onClick={() => setOpen(!open)} aria-label="Menu">{open ? <FaTimes /> : <FaBars />}</button>
        <Link to="/"><Logo /></Link>
        <nav className="ml-6 hidden gap-6 md:flex">
          <NavLink to="/" end className={link}>Home</NavLink><NavLink to="/products" className={link}>Shop</NavLink>
          <NavLink to="/about" className={link}>About</NavLink><NavLink to="/contact" className={link}>Contact</NavLink>
        </nav>
        <form onSubmit={search} className="ml-auto hidden max-w-md flex-1 md:flex">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products…" className="input rounded-r-none" />
          <button className="btn-primary rounded-l-none" aria-label="Search"><FaSearch /></button>
        </form>
        <div className="ml-auto flex items-center gap-4 md:ml-0">
          <Link to="/wishlist" className="relative text-lg text-slate-600" aria-label="Wishlist"><FaHeart />{wishlist.length > 0 && <span className="absolute -right-2 -top-2 rounded-full bg-red-500 px-1.5 text-[10px] text-white">{wishlist.length}</span>}</Link>
          <Link to="/cart" className="relative text-lg text-slate-600" aria-label="Cart"><FaShoppingCart />{count > 0 && <span className="absolute -right-2 -top-2 rounded-full bg-brand-600 px-1.5 text-[10px] text-white">{count}</span>}</Link>
          {user ? (
            <div className="relative">
              <button onClick={() => setMenu(!menu)} className="flex items-center gap-1 text-sm font-medium"><FaUser /> <span className="hidden sm:inline">{user.name.split(' ')[0]}</span></button>
              {menu && (
                <div className="absolute right-0 mt-2 w-48 rounded-lg border bg-white py-1 text-sm shadow-lg" onClick={() => setMenu(false)}>
                  {user.role === 'admin' && <Link className="block px-4 py-2 hover:bg-slate-50" to="/admin">Admin Panel</Link>}
                  <Link className="block px-4 py-2 hover:bg-slate-50" to="/dashboard">Dashboard</Link>
                  <Link className="block px-4 py-2 hover:bg-slate-50" to="/orders">My Orders</Link>
                  <Link className="block px-4 py-2 hover:bg-slate-50" to="/profile">My Profile</Link>
                  <button className="block w-full px-4 py-2 text-left text-red-600 hover:bg-slate-50" onClick={async () => { await logout(); nav('/'); }}>Logout</button>
                </div>
              )}
            </div>
          ) : <Link to="/login" className="btn-primary !py-1.5">Login</Link>}
        </div>
      </div>
      {open && (
        <div className="border-t px-4 pb-4 md:hidden">
          <form onSubmit={search} className="my-3 flex"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" className="input rounded-r-none" /><button className="btn-primary rounded-l-none"><FaSearch /></button></form>
          <div className="flex flex-col gap-3" onClick={() => setOpen(false)}><NavLink to="/" className={link}>Home</NavLink><NavLink to="/products" className={link}>Shop</NavLink><NavLink to="/about" className={link}>About</NavLink><NavLink to="/contact" className={link}>Contact</NavLink></div>
        </div>
      )}
    </header>
  );
}
