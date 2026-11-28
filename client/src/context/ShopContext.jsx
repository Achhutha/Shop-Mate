import { createContext, useContext, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import api from '../services/api';
import { useAuth } from './AuthContext';

const Ctx = createContext();
export const useShop = () => useContext(Ctx);
const guest = () => { try { return JSON.parse(localStorage.getItem('guestCart') || '[]'); } catch { return []; } };
const slim = (items) => items.map((i) => ({ product: i.product._id, qty: i.qty }));

export function ShopProvider({ children }) {
  const { user } = useAuth();
  const [cart, setCart] = useState(guest);
  const [wishlist, setWishlist] = useState([]);

  useEffect(() => {
    if (!user) { setCart(guest()); setWishlist([]); return; }
    (async () => {
      const server = (await api.get('/users/cart')).data.items;
      const local = guest();
      const map = new Map(server.map((i) => [i.product._id, i]));
      for (const l of local) {
        const ex = map.get(l.product._id);
        if (ex) ex.qty = Math.max(ex.qty, l.qty); else map.set(l.product._id, l);
      }
      const merged = [...map.values()];
      setCart(merged);
      if (local.length) { localStorage.removeItem('guestCart'); await api.put('/users/cart', { items: slim(merged) }); }
      setWishlist((await api.get('/users/wishlist')).data.products);
    })().catch(() => {});
  }, [user?._id]); // eslint-disable-line

  const persist = (next) => {
    setCart(next);
    if (user) api.put('/users/cart', { items: slim(next) }).catch(() => {});
    else localStorage.setItem('guestCart', JSON.stringify(next));
  };
  const addToCart = (product, qty = 1) => {
    if (product.stock < 1) return toast.error('Out of stock');
    const ex = cart.find((i) => i.product._id === product._id);
    const want = (ex?.qty || 0) + qty;
    if (want > product.stock) toast.warn(`Only ${product.stock} in stock`);
    const q = Math.min(want, product.stock);
    persist(ex ? cart.map((i) => (i.product._id === product._id ? { ...i, qty: q, product } : i)) : [...cart, { product, qty: q }]);
    toast.success('Added to cart');
  };
  const setQty = (id, qty) => persist(cart.map((i) => (i.product._id === id ? { ...i, qty: Math.max(1, Math.min(qty, i.product.stock || 1)) } : i)));
  const removeFromCart = (id) => persist(cart.filter((i) => i.product._id !== id));
  const clearCart = () => { setCart([]); localStorage.removeItem('guestCart'); };
  const toggleWish = async (product) => {
    if (!user) return 'login';
    const { data } = await api.post(`/users/wishlist/${product._id}`);
    setWishlist((w) => (data.added ? [...w, product] : w.filter((p) => p._id !== product._id)));
    toast.success(data.added ? 'Added to wishlist' : 'Removed from wishlist');
  };
  const count = cart.reduce((s, i) => s + i.qty, 0);
  return (
    <Ctx.Provider value={{ cart, count, addToCart, setQty, removeFromCart, clearCart, wishlist, toggleWish, inWish: (id) => wishlist.some((p) => p._id === id) }}>
      {children}
    </Ctx.Provider>
  );
}
