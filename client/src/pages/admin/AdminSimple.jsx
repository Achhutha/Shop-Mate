import { useState } from 'react';
import { toast } from 'react-toastify';
import api, { errMsg } from '../../services/api';
import useFetch from '../../hooks/useFetch';
import { Spinner } from '../../components/ui';
import { dateFmt } from '../../utils/helpers';

export function AdminCategories() {
  const { data, loading, reload } = useFetch('/admin/categories');
  const [f, setF] = useState({ name: '' });
  const save = async (e) => {
    e.preventDefault();
    try { f._id ? await api.put(`/admin/categories/${f._id}`, f) : await api.post('/admin/categories', f); toast.success('Saved'); setF({ name: '' }); reload(); } catch (er) { toast.error(errMsg(er)); }
  };
  const del = async (c) => { if (!confirm(`Delete category "${c.name}"?`)) return; try { await api.delete(`/admin/categories/${c._id}`); reload(); } catch (er) { toast.error(errMsg(er)); } };
  if (loading) return <Spinner />;
  return (
    <div className="max-w-3xl space-y-4"><h1 className="text-2xl font-bold">Categories</h1>
      <form onSubmit={save} className="card flex gap-2 p-4"><input className="input" placeholder="Category name" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /><button className="btn-primary">{f._id ? 'Update' : 'Add'}</button>{f._id && <button type="button" className="btn-outline" onClick={() => setF({ name: '' })}>Cancel</button>}</form>
      <div className="card divide-y">{data.categories.map((c) => (
        <div key={c._id} className="flex items-center justify-between p-3 text-sm"><span className="font-medium">{c.name} <span className="ml-2 text-xs text-slate-400">{c.productCount} products</span></span>
          <span className="flex gap-3"><button className="text-brand-600" onClick={() => setF(c)}>Edit</button><button className="text-red-500" onClick={() => del(c)}>Delete</button></span></div>))}</div></div>
  );
}

const blankC = { code: '', percent: 10, minOrder: 0, expiresAt: '', usageLimit: 0, active: true };
export function AdminCoupons() {
  const { data, loading, reload } = useFetch('/admin/coupons');
  const [f, setF] = useState(blankC);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const save = async (e) => {
    e.preventDefault();
    try { f._id ? await api.put(`/admin/coupons/${f._id}`, f) : await api.post('/admin/coupons', f); toast.success('Coupon saved'); setF(blankC); reload(); } catch (er) { toast.error(errMsg(er)); }
  };
  const del = async (c) => { if (!confirm(`Delete coupon ${c.code}?`)) return; await api.delete(`/admin/coupons/${c._id}`); reload(); };
  if (loading) return <Spinner />;
  return (
    <div className="space-y-4"><h1 className="text-2xl font-bold">Coupons</h1>
      <form onSubmit={save} className="card grid gap-3 p-4 sm:grid-cols-3 lg:grid-cols-6">
        <div><label className="label">Code</label><input className="input uppercase" required value={f.code} onChange={set('code')} /></div>
        <div><label className="label">Discount %</label><input type="number" min="1" max="90" className="input" required value={f.percent} onChange={set('percent')} /></div>
        <div><label className="label">Min order (₹)</label><input type="number" min="0" className="input" value={f.minOrder} onChange={set('minOrder')} /></div>
        <div><label className="label">Expiry</label><input type="date" className="input" required value={f.expiresAt?.slice(0, 10)} onChange={set('expiresAt')} /></div>
        <div><label className="label">Usage limit (0 = ∞)</label><input type="number" min="0" className="input" value={f.usageLimit} onChange={set('usageLimit')} /></div>
        <div className="flex items-end gap-2"><label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={f.active} onChange={set('active')} /> Active</label><button className="btn-primary">{f._id ? 'Update' : 'Create'}</button></div></form>
      <div className="card overflow-x-auto"><table className="w-full"><thead className="bg-slate-50"><tr>{['Code', '%', 'Min order', 'Expires', 'Used', 'Status', ''].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
        <tbody className="divide-y">{data.coupons.map((c) => (
          <tr key={c._id}><td className="td font-semibold">{c.code}</td><td className="td">{c.percent}%</td><td className="td">₹{c.minOrder}</td><td className="td">{dateFmt(c.expiresAt)}</td><td className="td">{c.used}{c.usageLimit ? ` / ${c.usageLimit}` : ''}</td>
            <td className="td">{c.active && new Date(c.expiresAt) > new Date() ? <span className="badge bg-green-100 text-green-700">Active</span> : <span className="badge bg-slate-200">Inactive</span>}</td>
            <td className="td whitespace-nowrap"><button className="mr-3 text-brand-600" onClick={() => { setF(c); window.scrollTo(0, 0); }}>Edit</button><button className="text-red-500" onClick={() => del(c)}>Delete</button></td></tr>))}</tbody></table></div></div>
  );
}

export function AdminReviews() {
  const { data, loading, reload } = useFetch('/admin/reviews');
  const del = async (r) => { if (!confirm('Delete this review?')) return; await api.delete(`/admin/reviews/${r._id}`); toast.success('Deleted'); reload(); };
  if (loading) return <Spinner />;
  return (
    <div><h1 className="mb-4 text-2xl font-bold">Reviews</h1>
      <div className="card divide-y">{data.reviews.map((r) => (
        <div key={r._id} className="flex items-start justify-between gap-4 p-4 text-sm"><div><div className="font-semibold">{r.product?.name} <span className="text-amber-500">{'★'.repeat(r.rating)}</span></div><div className="text-slate-600">{r.comment || <i>No comment</i>}</div><div className="text-xs text-slate-400">{r.user?.name} · {dateFmt(r.createdAt)}</div></div>
          <button className="text-red-500" onClick={() => del(r)}>Delete</button></div>))}
        {!data.reviews.length && <p className="p-6 text-center text-slate-500">No reviews yet.</p>}</div></div>
  );
}
