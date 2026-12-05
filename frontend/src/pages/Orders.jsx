import { Link, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FaCheckCircle } from 'react-icons/fa';
import api, { errMsg, imgUrl, onImgError } from '../services/api';
import useFetch from '../hooks/useFetch';
import { Spinner, ErrorBox, Empty } from '../components/ui';
import { money, dateFmt, STATUS_COLORS } from '../utils/helpers';

export const Badge = ({ v }) => <span className={`badge ${STATUS_COLORS[v] || 'bg-slate-100'}`}>{v}</span>;
const STEPS = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered'];

export function Orders() {
  const { data, loading, error } = useFetch('/orders/mine');
  if (loading) return <Spinner />;
  if (error) return <ErrorBox msg={error} />;
  if (!data.orders.length) return <Empty><p>You haven't placed any orders yet.</p><Link to="/products" className="btn-primary mt-4">Start shopping</Link></Empty>;
  return (
    <div><h1 className="mb-4 text-2xl font-bold">My orders</h1>
      <div className="space-y-3">{data.orders.map((o) => (
        <Link to={`/orders/${o._id}`} key={o._id} className="card flex flex-wrap items-center justify-between gap-3 p-4 hover:shadow-md">
          <div><div className="font-semibold">#{o._id.slice(-8).toUpperCase()}</div><div className="text-xs text-slate-500">{dateFmt(o.createdAt)} · {o.items.length} item(s)</div></div>
          <div className="flex -space-x-2">{o.items.slice(0, 3).map((i, k) => <img key={k} src={imgUrl(i.image)} onError={onImgError} className="h-10 w-10 rounded-full border-2 border-white bg-slate-50 object-cover" alt="" />)}</div>
          <div className="text-right"><div className="font-bold">{money(o.total)}</div><Badge v={o.status} /></div>
        </Link>))}</div></div>
  );
}

export function OrderDetails() {
  const { id } = useParams();
  const { data, loading, error, reload } = useFetch(`/orders/${id}`);
  if (loading) return <Spinner />;
  if (error) return <ErrorBox msg={error} />;
  const o = data.order;
  const cancel = async () => { if (!confirm('Cancel this order?')) return; try { await api.post(`/orders/${id}/cancel`); toast.success('Order cancelled'); reload(); } catch (e) { toast.error(errMsg(e)); } };
  const idx = STEPS.indexOf(o.status);
  const a = o.shippingAddress;
  return (
    <div className="space-y-5"><Link to="/orders" className="text-sm text-brand-600">← All orders</Link>
      <div className="flex flex-wrap items-center justify-between gap-2"><h1 className="text-2xl font-bold">Order #{o._id.slice(-8).toUpperCase()}</h1><Badge v={o.status} /></div>
      {o.status !== 'Cancelled' ? (
        <div className="card flex justify-between p-5">{STEPS.map((s, i) => (
          <div key={s} className="flex flex-1 flex-col items-center text-center text-xs"><div className={`mb-1 h-4 w-4 rounded-full ${i <= idx ? 'bg-brand-600' : 'bg-slate-200'}`} /><span className={i <= idx ? 'font-semibold' : 'text-slate-400'}>{s}</span></div>))}</div>
      ) : <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">This order was cancelled.{o.paymentStatus === 'Refund Pending' && ' Your refund is being processed.'}</div>}
      {o.trackingNote && <div className="card p-4 text-sm"><b>Shipping update:</b> {o.trackingNote}</div>}
      <div className="grid gap-5 md:grid-cols-[1fr_320px]">
        <div className="card divide-y">{o.items.map((i, k) => (
          <div key={k} className="flex items-center gap-3 p-3"><img src={imgUrl(i.image)} onError={onImgError} className="h-16 w-16 rounded-lg bg-slate-50 object-contain p-1" alt="" />
            <div className="flex-1 text-sm"><div className="font-semibold">{i.name}</div><div className="text-slate-500">{money(i.price)} × {i.qty}</div></div><div className="font-bold">{money(i.price * i.qty)}</div></div>))}</div>
        <div className="space-y-4">
          <div className="card space-y-1 p-4 text-sm"><div className="flex justify-between"><span>Subtotal</span><span>{money(o.subtotal)}</span></div>
            {o.discount > 0 && <div className="flex justify-between text-green-600"><span>Discount {o.coupon && `(${o.coupon})`}</span><span>−{money(o.discount)}</span></div>}
            <div className="flex justify-between"><span>Shipping</span><span>{o.shipping ? money(o.shipping) : 'FREE'}</span></div>
            <div className="flex justify-between border-t pt-2 font-bold"><span>Total</span><span>{money(o.total)}</span></div>
            <div className="flex justify-between pt-2"><span>Payment</span><span>{o.paymentMethod} · <Badge v={o.paymentStatus} /></span></div></div>
          <div className="card p-4 text-sm"><b>Ship to</b><br />{a.fullName} · {a.phone}<br />{a.line1}{a.line2 && `, ${a.line2}`}<br />{a.city}, {a.state} {a.pincode}</div>
          {['Pending', 'Confirmed'].includes(o.status) && <button className="btn-danger w-full" onClick={cancel}>Cancel order</button>}
        </div></div>
      {o.status === 'Delivered' && <p className="text-sm text-slate-500">Loved it? Open any product from this order to leave a review: {o.items.map((i) => <Link key={i.product} to={`/products/${i.product}`} className="mr-2 text-brand-600 underline">{i.name}</Link>)}</p>}
    </div>
  );
}

export function OrderConfirmation() {
  const { id } = useParams();
  const { data, loading } = useFetch(`/orders/${id}`);
  if (loading) return <Spinner />;
  const o = data?.order;
  return (
    <div className="mx-auto max-w-lg py-10 text-center"><FaCheckCircle className="mx-auto text-6xl text-green-500" />
      <h1 className="mt-4 text-2xl font-bold">Thank you! Your order is placed.</h1>
      {o && <p className="mt-2 text-slate-600">Order #{o._id.slice(-8).toUpperCase()} · {money(o.total)} · {o.paymentMethod === 'COD' ? 'Pay on delivery' : o.paymentStatus}</p>}
      <div className="mt-6 flex justify-center gap-3"><Link to={`/orders/${id}`} className="btn-primary">Track order</Link><Link to="/products" className="btn-outline">Continue shopping</Link></div></div>
  );
}
