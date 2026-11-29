import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FaTrash } from 'react-icons/fa';
import api from '../services/api';
import { imgUrl } from '../services/api';
import { useShop } from '../context/ShopContext';
import { useAuth } from '../context/AuthContext';
import { money } from '../utils/helpers';
import { Empty } from '../components/ui';

export default function Cart() {
  const { cart, setQty, removeFromCart } = useShop();
  const { user } = useAuth();
  const nav = useNavigate();
  const [sum, setSum] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!cart.length) { setSum(null); return; }
    api.post('/orders/preview', { items: cart.map((i) => ({ product: i.product._id, qty: i.qty })) })
      .then((r) => { setSum(r.data); setErr(''); }).catch((e) => { setSum(null); setErr(e.response?.data?.message || ''); });
  }, [cart]);
  if (!cart.length) return <Empty><p className="text-lg">Your cart is empty.</p><Link to="/products" className="btn-primary mt-4">Start shopping</Link></Empty>;
  const mrp = cart.reduce((s, i) => s + i.product.price * i.qty, 0);
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-3"><h1 className="text-2xl font-bold">Shopping cart</h1>
        {cart.map(({ product: p, qty }) => (
          <div key={p._id} className="card flex gap-4 p-3">
            <img src={imgUrl(p.images?.[0])} className="h-24 w-24 rounded-lg object-cover" alt="" />
            <div className="flex-1"><Link to={`/products/${p.slug}`} className="font-semibold hover:text-brand-600">{p.name}</Link>
              <div className="text-sm text-slate-500">{money(p.finalPrice)} each</div>
              <div className="mt-2 flex items-center gap-3">
                <div className="flex items-center rounded-lg border"><button className="px-3 py-1" onClick={() => setQty(p._id, qty - 1)}>−</button><span className="w-8 text-center text-sm">{qty}</span><button className="px-3 py-1" onClick={() => setQty(p._id, qty + 1)}>+</button></div>
                <button className="text-red-500" onClick={() => removeFromCart(p._id)} aria-label="Remove"><FaTrash /></button></div></div>
            <div className="font-bold">{money(p.finalPrice * qty)}</div>
          </div>))}
      </div>
      <aside className="card h-fit space-y-2 p-5 text-sm"><h2 className="text-lg font-bold">Order summary</h2>
        {err && <p className="rounded bg-red-50 p-2 text-red-700">{err}</p>}
        <div className="flex justify-between"><span>Subtotal (MRP)</span><span>{money(mrp)}</span></div>
        {sum && <>
          <div className="flex justify-between text-green-600"><span>Product discounts</span><span>−{money(mrp - sum.subtotal)}</span></div>
          <div className="flex justify-between"><span>Shipping</span><span>{sum.shipping ? money(sum.shipping) : 'FREE'}</span></div>
          <div className="flex justify-between border-t pt-2 text-lg font-bold"><span>Total</span><span>{money(sum.total)}</span></div></>}
        <p className="text-xs text-slate-400">Coupons can be applied at checkout.</p>
        <button className="btn-primary w-full" disabled={!sum} onClick={() => nav(user ? '/checkout' : '/login', { state: { from: '/checkout' } })}>{user ? 'Proceed to checkout' : 'Log in to checkout'}</button>
      </aside>
    </div>
  );
}
