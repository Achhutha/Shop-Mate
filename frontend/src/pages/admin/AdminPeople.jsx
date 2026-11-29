import { useState } from 'react';
import { toast } from 'react-toastify';
import api, { errMsg } from '../../services/api';
import useFetch from '../../hooks/useFetch';
import { useAuth } from '../../context/AuthContext';
import { Spinner } from '../../components/ui';
import { money, dateFmt } from '../../utils/helpers';
import { Badge } from '../Orders';

export function AdminUsers() {
  const [q, setQ] = useState('');
  const { data, loading, reload } = useFetch('/admin/users', { q });
  const { user: me } = useAuth();
  const [detail, setDetail] = useState(null);
  const [edit, setEdit] = useState(null);
  const act = async (fn) => { try { await fn(); reload(); } catch (e) { toast.error(errMsg(e)); } };
  const view = async (u) => setDetail((await api.get(`/admin/users/${u._id}`)).data);
  return (
    <div className="space-y-4"><h1 className="text-2xl font-bold">Users</h1>
      <input className="input max-w-sm" placeholder="Search name, email, phone…" value={q} onChange={(e) => setQ(e.target.value)} />
      {loading ? <Spinner /> : (
        <div className="card overflow-x-auto"><table className="w-full"><thead className="bg-slate-50"><tr>{['Name', 'Email', 'Phone', 'Joined', 'Status', ''].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody className="divide-y">{data.users.map((u) => (
            <tr key={u._id}><td className="td font-medium">{u.name} {u.role === 'admin' && <span className="badge bg-brand-100 text-brand-700">admin</span>}</td><td className="td">{u.email}</td><td className="td">{u.phone}</td><td className="td">{dateFmt(u.createdAt)}</td>
              <td className="td">{u.isBlocked ? <span className="badge bg-red-100 text-red-700">Blocked</span> : u.isVerified ? <span className="badge bg-green-100 text-green-700">Active</span> : <span className="badge bg-amber-100 text-amber-700">Unverified</span>}</td>
              <td className="td whitespace-nowrap">
                <button className="mr-3 text-brand-600" onClick={() => view(u)}>View</button>
                {u.role !== 'admin' && <>
                  <button className="mr-3 text-brand-600" onClick={() => setEdit({ _id: u._id, name: u.name, phone: u.phone })}>Edit</button>
                  <button className="mr-3 text-orange-600" onClick={() => act(() => api.patch(`/admin/users/${u._id}/block`, { blocked: !u.isBlocked }))}>{u.isBlocked ? 'Unblock' : 'Block'}</button>
                  <button className="text-red-500" onClick={() => confirm('Deactivate this account? Order history is kept.') && act(() => api.delete(`/admin/users/${u._id}`))}>Deactivate</button></>}
                {u._id === me._id && <span className="text-xs text-slate-400">(you)</span>}</td></tr>))}</tbody></table></div>)}
      {edit && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"><form className="card w-full max-w-sm space-y-3 p-5" onSubmit={async (e) => { e.preventDefault(); await act(() => api.put(`/admin/users/${edit._id}`, edit)); setEdit(null); }}>
        <h2 className="font-semibold">Edit user</h2><input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /><input className="input" value={edit.phone} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} />
        <div className="flex gap-2"><button className="btn-primary">Save</button><button type="button" className="btn-outline" onClick={() => setEdit(null)}>Cancel</button></div></form></div>}
      {detail && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"><div className="card max-h-[85vh] w-full max-w-lg space-y-3 overflow-y-auto p-5">
        <h2 className="font-semibold">{detail.user.name}</h2><p className="text-sm text-slate-500">{detail.user.email} · {detail.user.phone}</p><h3 className="text-sm font-semibold">Order history</h3>
        {detail.orders.map((o) => <div key={o._id} className="flex justify-between text-sm"><span>#{o._id.slice(-8).toUpperCase()} · {dateFmt(o.createdAt)}</span><span>{money(o.total)} <Badge v={o.status} /></span></div>)}{!detail.orders.length && <p className="text-sm text-slate-500">No orders.</p>}
        <button className="btn-outline" onClick={() => setDetail(null)}>Close</button></div></div>}
    </div>
  );
}

const STATUSES = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
export function AdminOrders() {
  const [q, setQ] = useState(''); const [status, setStatus] = useState(''); const [payment, setPayment] = useState('');
  const { data, loading, reload } = useFetch('/admin/orders', { q, status, payment });
  const [sel, setSel] = useState(null);
  const update = async (id, body) => { try { const r = await api.put(`/admin/orders/${id}`, body); toast.success('Order updated'); setSel(r.data.order); reload(); } catch (e) { toast.error(errMsg(e)); } };
  const open = async (o) => setSel((await api.get(`/admin/orders/${o._id}`)).data.order);
  return (
    <div className="space-y-4"><h1 className="text-2xl font-bold">Orders</h1>
      <div className="flex flex-wrap gap-3"><input className="input max-w-xs" placeholder="Search order ID, customer, phone…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input max-w-[170px]" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        <select className="input max-w-[170px]" value={payment} onChange={(e) => setPayment(e.target.value)}><option value="">All payments</option>{['Pending', 'Paid', 'Failed', 'Refund Pending'].map((s) => <option key={s}>{s}</option>)}</select></div>
      {loading ? <Spinner /> : (
        <div className="card overflow-x-auto"><table className="w-full"><thead className="bg-slate-50"><tr>{['Order', 'Customer', 'Date', 'Total', 'Payment', 'Status', ''].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody className="divide-y">{data.orders.map((o) => (
            <tr key={o._id}><td className="td font-medium">#{o._id.slice(-8).toUpperCase()}</td><td className="td">{o.user?.name}</td><td className="td">{dateFmt(o.createdAt)}</td><td className="td">{money(o.total)}</td>
              <td className="td">{o.paymentMethod} <Badge v={o.paymentStatus} /></td><td className="td"><Badge v={o.status} /></td><td className="td"><button className="text-brand-600" onClick={() => open(o)}>Manage</button></td></tr>))}</tbody></table>
          {!data.orders.length && <p className="p-6 text-center text-sm text-slate-500">No orders found.</p>}</div>)}
      {sel && <OrderModal o={sel} onClose={() => setSel(null)} onSave={update} />}
    </div>
  );
}

function OrderModal({ o, onClose, onSave }) {
  const [status, setStatus] = useState(o.status);
  const [note, setNote] = useState(o.trackingNote || '');
  const [a, setA] = useState(o.shippingAddress);
  const locked = o.status === 'Cancelled';
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"><div className="card max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto p-5">
      <div className="flex justify-between"><h2 className="font-semibold">Order #{o._id.slice(-8).toUpperCase()}</h2><button onClick={onClose}>✕</button></div>
      <p className="text-sm text-slate-500">{o.user?.name} · {o.user?.email} · {o.user?.phone}</p>
      <div className="divide-y rounded border text-sm">{o.items.map((i, k) => <div key={k} className="flex justify-between p-2"><span>{i.name} × {i.qty}</span><span>{money(i.price * i.qty)}</span></div>)}
        <div className="flex justify-between p-2 font-bold"><span>Total ({o.paymentMethod} · {o.paymentStatus})</span><span>{money(o.total)}</span></div></div>
      <div className="grid gap-2 sm:grid-cols-2">{['fullName', 'phone', 'line1', 'line2', 'city', 'state', 'pincode'].map((k) => <input key={k} className="input" placeholder={k} value={a[k] || ''} disabled={locked} onChange={(e) => setA({ ...a, [k]: e.target.value })} />)}</div>
      <input className="input" placeholder="Shipping / tracking note (visible to customer)" value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="flex flex-wrap items-center gap-3"><select className="input !w-auto" disabled={locked} value={status} onChange={(e) => setStatus(e.target.value)}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        <button className="btn-primary" onClick={() => onSave(o._id, { status, trackingNote: note, shippingAddress: a })}>Save changes</button>
        {status === 'Cancelled' && !locked && <span className="text-xs text-red-600">Cancelling restores stock.</span>}</div>
    </div></div>
  );
}
