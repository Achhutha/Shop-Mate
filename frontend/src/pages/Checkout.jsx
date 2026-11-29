import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import api, { errMsg } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useShop } from '../context/ShopContext';
import { money } from '../utils/helpers';
import { Spinner, Empty } from '../components/ui';

const blank = { fullName: '', phone: '', line1: '', line2: '', city: '', state: '', pincode: '' };
const loadRzp = () => new Promise((res, rej) => {
  if (window.Razorpay) return res();
  const s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js';
  s.onload = res; s.onerror = () => rej(new Error('Could not load Razorpay')); document.body.appendChild(s);
});

export default function Checkout() {
  const { state } = useLocation();
  const nav = useNavigate();
  const { user } = useAuth();
  const { cart, clearCart } = useShop();
  const items = state?.buyNow ? [{ product: state.buyNow.product, qty: state.buyNow.qty }] : cart;
  const payload = items.map((i) => ({ product: i.product._id, qty: i.qty }));
  const [addrs, setAddrs] = useState([]);
  const [sel, setSel] = useState('new');
  const [form, setForm] = useState({ ...blank, fullName: user.name, phone: user.phone });
  const [saveAddr, setSaveAddr] = useState(true);
  const [code, setCode] = useState('');
  const [applied, setApplied] = useState('');
  const [sum, setSum] = useState(null);
  const [method, setMethod] = useState('COD');
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.get('/users/addresses').then((r) => { setAddrs(r.data.addresses); const d = r.data.addresses.find((a) => a.isDefault) || r.data.addresses[0]; if (d) setSel(d._id); }); }, []);
  const preview = (couponCode) => api.post('/orders/preview', { items: payload, couponCode: couponCode || undefined }).then((r) => { setSum(r.data); return true; })
    .catch((e) => { toast.error(errMsg(e)); return false; });
  useEffect(() => { if (items.length) preview(applied); }, [applied]); // eslint-disable-line
  if (!items.length) return <Empty><p>Nothing to check out.</p><Link to="/products" className="btn-primary mt-4">Shop now</Link></Empty>;

  const applyCoupon = async () => { if (!code.trim()) return; const ok = await preview(code.trim()); if (ok) { setApplied(code.trim()); toast.success('Coupon applied'); } };
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const place = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      let address = sel === 'new' ? form : addrs.find((a) => a._id === sel);
      if (sel === 'new' && saveAddr) { try { await api.post('/users/addresses', { ...form, label: 'Home', isDefault: addrs.length === 0 }); } catch { /* non-fatal */ } }
      const { data } = await api.post('/orders', { items: payload, couponCode: applied || undefined, address, paymentMethod: method });
      const done = () => { if (!state?.buyNow) clearCart(); nav(`/order-confirmation/${data.order._id}`, { replace: true }); };
      if (!data.razorpay) return done();
      await loadRzp();
      new window.Razorpay({
        key: data.razorpay.keyId, amount: data.razorpay.amount, currency: 'INR', name: 'Shopmate', order_id: data.razorpay.orderId,
        prefill: { name: user.name, email: user.email, contact: user.phone },
        handler: async (resp) => { try { await api.post(`/orders/${data.order._id}/verify-payment`, resp); done(); } catch (er) { toast.error(errMsg(er)); setBusy(false); } },
        modal: { ondismiss: async () => { await api.post(`/orders/${data.order._id}/cancel`).catch(() => {}); toast.info('Payment cancelled. Order not placed.'); setBusy(false); } },
      }).open();
      return;
    } catch (er) { toast.error(errMsg(er)); }
    setBusy(false);
  };

  return (
    <form onSubmit={place} className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-5">
        <h1 className="text-2xl font-bold">Checkout</h1>
        <section className="card p-5"><h2 className="mb-3 font-semibold">Shipping address &amp; contact</h2>
          {addrs.map((a) => (
            <label key={a._id} className="mb-2 flex cursor-pointer gap-3 rounded-lg border p-3 text-sm"><input type="radio" checked={sel === a._id} onChange={() => setSel(a._id)} />
              <span><b>{a.fullName}</b> · {a.phone}<br />{a.line1}, {a.line2 && a.line2 + ', '}{a.city}, {a.state} {a.pincode}</span></label>))}
          <label className="mb-2 flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm"><input type="radio" checked={sel === 'new'} onChange={() => setSel('new')} /> Use a new address</label>
          {sel === 'new' && (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <input className="input" placeholder="Full name" required value={form.fullName} onChange={set('fullName')} />
              <input className="input" placeholder="Phone" required value={form.phone} onChange={set('phone')} />
              <input className="input sm:col-span-2" placeholder="Address line 1" required value={form.line1} onChange={set('line1')} />
              <input className="input sm:col-span-2" placeholder="Address line 2 (optional)" value={form.line2} onChange={set('line2')} />
              <input className="input" placeholder="City" required value={form.city} onChange={set('city')} />
              <input className="input" placeholder="State" required value={form.state} onChange={set('state')} />
              <input className="input" placeholder="Pincode" required value={form.pincode} onChange={set('pincode')} />
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={saveAddr} onChange={(e) => setSaveAddr(e.target.checked)} /> Save this address</label>
            </div>)}
        </section>
        <section className="card p-5"><h2 className="mb-3 font-semibold">Payment method</h2>
          <label className="mb-2 flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm"><input type="radio" checked={method === 'COD'} onChange={() => setMethod('COD')} /> Cash on Delivery</label>
          <label className="flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm"><input type="radio" checked={method === 'Razorpay'} onChange={() => setMethod('Razorpay')} /> Pay online (UPI / Card / Netbanking via Razorpay)</label>
          <p className="mt-2 text-xs text-slate-400">Card details are handled by Razorpay and never stored on our servers.</p></section>
      </div>
      <aside className="card h-fit space-y-2 p-5 text-sm"><h2 className="text-lg font-bold">Order summary</h2>
        {items.map((i) => <div key={i.product._id} className="flex justify-between"><span className="pr-2">{i.product.name} × {i.qty}</span><span>{money(i.product.finalPrice * i.qty)}</span></div>)}
        <div className="flex gap-2 border-t pt-3"><input className="input" placeholder="Coupon code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} /><button type="button" className="btn-outline" onClick={applyCoupon}>Apply</button></div>
        {applied && <button type="button" className="text-xs text-red-500" onClick={() => { setApplied(''); setCode(''); }}>Remove coupon {applied}</button>}
        {sum ? <>
          <div className="flex justify-between"><span>Subtotal</span><span>{money(sum.subtotal)}</span></div>
          {sum.discount > 0 && <div className="flex justify-between text-green-600"><span>Coupon discount</span><span>−{money(sum.discount)}</span></div>}
          <div className="flex justify-between"><span>Shipping</span><span>{sum.shipping ? money(sum.shipping) : 'FREE'}</span></div>
          <div className="flex justify-between border-t pt-2 text-lg font-bold"><span>Payable</span><span>{money(sum.total)}</span></div></> : <Spinner className="py-4" />}
        <button className="btn-primary w-full" disabled={busy || !sum}>{busy ? 'Processing…' : method === 'COD' ? 'Place order' : 'Pay & place order'}</button>
      </aside>
    </form>
  );
}
