import { Link } from 'react-router-dom';
import { FaFacebook, FaInstagram, FaTwitter } from 'react-icons/fa';
import { Logo } from './ui';

export default function Footer({ s }) {
  return (
    <footer className="mt-16 bg-slate-900 text-slate-300 transition-colors duration-300 dark:border-t dark:border-dark-border dark:bg-dark-surface">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div><Logo light /><p className="mt-3 text-sm">{s?.tagline}</p>
          <div className="mt-4 flex gap-3 text-xl"><FaFacebook /><FaInstagram /><FaTwitter /></div></div>
        <div><h4 className="mb-3 font-semibold text-white">Shop</h4><ul className="space-y-2 text-sm"><li><Link to="/products">All products</Link></li><li><Link to="/wishlist">Wishlist</Link></li><li><Link to="/cart">Cart</Link></li></ul></div>
        <div><h4 className="mb-3 font-semibold text-white">Account</h4><ul className="space-y-2 text-sm"><li><Link to="/profile">My profile</Link></li><li><Link to="/orders">My orders</Link></li><li><Link to="/login">Login</Link></li></ul></div>
        <div><h4 className="mb-3 font-semibold text-white">Contact</h4><ul className="space-y-2 text-sm"><li>{s?.email}</li><li>{s?.phone}</li><li>{s?.address}</li></ul></div>
      </div>
      <div className="border-t border-slate-800 py-4 text-center text-xs">© {new Date().getFullYear()} {s?.storeName || 'ShopMate'}. All rights reserved.</div>
    </footer>
  );
}
