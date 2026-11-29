import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import api, { errMsg } from '../services/api';
import useFetch from '../hooks/useFetch';
import { useAuth } from '../context/AuthContext';
import { Spinner } from '../components/ui';
import { money } from '../utils/helpers';
import { Badge } from './Orders';

export function UserDashboard() {
  const { user } = useAuth();
  const { data, loading } = useFetch('/orders/mine');
  if (loading) return <Spinner />;
  const orders = data.orders;
  const spent = orders.filter((o) => o.status !== 'Cancelled').reduce((s, o) => s + o.total, 0);
  return (
    <div className="space-y-6"><h1 className="text-2xl font-bold">Hello, {user.name}</h1>
      <div className="grid gap-4 sm:grid-cols-3">{[['Total orders', orders.length], ['Active orders', orders.filter((o) => !['Delivered', 'Cancelled'].includes(o.status)).length], ['Total spent', money(spent)]].map(([t, v]) => <div key={t} className="card p-5"><div className="text-sm text-slate-500">{t}</div><div className="text-2xl font-bold">{v}</div></div>)}</div>
      <div className="flex flex-wrap gap-3"><Link className="btn-outline" to="/profile">My profile</Link><Link className="btn-outline" to="/addresses">Addresses</Link><Link className="btn-outline" to="/wishlist">Wishlist</Link><Link className="btn-outline" to="/orders">All orders</Link></div>
      <div><h2 className="mb-3 font-semibold">Recent orders</h2><div className="space-y-2">{orders.slice(0, 5).map((o) => <Link key={o._id} to={`/orders/${o._id}`} className="card flex justify-between p-3 text-sm"><span>#{o._id.slice(-8).toUpperCase()}</span><span>{money(o.total)}</span><Badge v={o.status} /></Link>)}{!orders.length && <p className="text-sm text-slate-500">No orders yet.</p>}</div></div>
    </div>
  );
}

export function Profile() {
  const { user, setUser } = useAuth();
  const [p, setP] = useState({ name: user.name, phone: user.phone });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const saveP = async (e) => { e.preventDefault(); try { const { data } = await api.put('/users/profile', p); setUser(data.user); toast.success('Profile updated'); } catch (er) { toast.error(errMsg(er)); } };
  const savePw = async (e) => { e.preventDefault(); try { await api.put('/users/password', pw); toast.success('Password changed'); setPw({ currentPassword: '', newPassword: '' }); } catch (er) { toast.error(errMsg(er)); } };
  return (
    <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-2">
      <form onSubmit={saveP} className="card space-y-3 p-5"><h2 className="font-semibold">Personal information</h2>
        <div><label className="label">Full name</label><input className="input" required value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} /></div>
        <div><label className="label">Email (cannot be changed)</label><input className="input bg-slate-100" disabled value={user.email} /></div>
        <div><label className="label">Phone</label><input className="input" required value={p.phone} onChange={(e) => setP({ ...p, phone: e.target.value })} /></div>
        <button className="btn-primary">Save changes</button></form>
      <form onSubmit={savePw} className="card space-y-3 p-5"><h2 className="font-semibold">Change password</h2>
        <input type="password" className="input" placeholder="Current password" required value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
        <input type="password" className="input" placeholder="New password (min 8, with a number)" required value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
        <button className="btn-primary">Update password</button>
        <div className="border-t pt-3 text-sm"><Link to="/addresses" className="text-brand-600">Manage addresses →</Link> · <Link to="/orders" className="text-brand-600">Order history →</Link></div></form>
    </div>
  );
}

const blank = { label: 'Home', fullName: '', phone: '', line1: '', line2: '', city: '', state: '', pincode: '', isDefault: false };
export function Addresses() {
  const { data, loading, reload } = useFetch('/users/addresses');
  const [f, setF] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const save = async (e) => {
    e.preventDefault();
    try { f._id ? await api.put(`/users/addresses/${f._id}`, f) : await api.post('/users/addresses', f); toast.success('Address saved'); setF(null); reload(); } catch (er) { toast.error(errMsg(er)); }
  };
  const del = async (id) => { if (!confirm('Delete this address?')) return; await api.delete(`/users/addresses/${id}`); reload(); };
  if (loading) return <Spinner />;
  return (
    <div className="mx-auto max-w-4xl"><div className="mb-4 flex justify-between"><h1 className="text-2xl font-bold">My addresses</h1><button className="btn-primary" onClick={() => setF(blank)}>+ Add address</button></div>
      <div className="grid gap-3 sm:grid-cols-2">{data.addresses.map((a) => (
        <div key={a._id} className="card p-4 text-sm"><div className="mb-1 flex items-center gap-2 font-semibold">{a.label}{a.isDefault && <span className="badge bg-brand-100 text-brand-700">Default</span>}</div>
          {a.fullName} · {a.phone}<br />{a.line1}{a.line2 && `, ${a.line2}`}<br />{a.city}, {a.state} {a.pincode}
          <div className="mt-3 flex gap-3"><button className="text-brand-600" onClick={() => setF(a)}>Edit</button><button className="text-red-500" onClick={() => del(a._id)}>Delete</button></div></div>))}
        {!data.addresses.length && <p className="text-sm text-slate-500">No saved addresses.</p>}</div>
      {f && (
        <form onSubmit={save} className="card mt-5 grid gap-3 p-5 sm:grid-cols-2"><h2 className="font-semibold sm:col-span-2">{f._id ? 'Edit' : 'New'} address</h2>
          <input className="input" placeholder="Label (Home / Work)" value={f.label} onChange={set('label')} />
          <input className="input" placeholder="Full name" required value={f.fullName} onChange={set('fullName')} />
          <input className="input" placeholder="Phone" required value={f.phone} onChange={set('phone')} />
          <input className="input" placeholder="Pincode" required value={f.pincode} onChange={set('pincode')} />
          <input className="input sm:col-span-2" placeholder="Address line 1" required value={f.line1} onChange={set('line1')} />
          <input className="input sm:col-span-2" placeholder="Address line 2" value={f.line2 || ''} onChange={set('line2')} />
          <input className="input" placeholder="City" required value={f.city} onChange={set('city')} />
          <input className="input" placeholder="State" required value={f.state} onChange={set('state')} />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!f.isDefault} onChange={set('isDefault')} /> Make default</label>
          <div className="flex gap-2 sm:col-span-2"><button className="btn-primary">Save</button><button type="button" className="btn-outline" onClick={() => setF(null)}>Cancel</button></div></form>)}
    </div>
  );
}
