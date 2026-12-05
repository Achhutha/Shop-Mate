import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import api, { errMsg, imgUrl, onImgError } from '../../services/api';
import useFetch from '../../hooks/useFetch';
import { Spinner } from '../../components/ui';
import { money } from '../../utils/helpers';

export function AdminProducts() {
  const [q, setQ] = useState(''); const [category, setCategory] = useState(''); const [low, setLow] = useState('');
  const { data, loading, reload } = useFetch('/admin/products', { q, category, stock: low });
  const cats = useFetch('/admin/categories');
  const del = async (p) => { if (!confirm(`Delete "${p.name}"?`)) return; try { await api.delete(`/admin/products/${p._id}`); toast.success('Deleted'); reload(); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <div><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-bold">Products</h1><Link to="/admin/products/new" className="btn-primary">+ Add product</Link></div>
      <div className="mb-4 flex flex-wrap gap-3"><input className="input max-w-xs" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input max-w-[200px]" value={category} onChange={(e) => setCategory(e.target.value)}><option value="">All categories</option>{cats.data?.categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={low === 'low'} onChange={(e) => setLow(e.target.checked ? 'low' : '')} /> Low stock only</label></div>
      {loading ? <Spinner /> : (
        <div className="card overflow-x-auto"><table className="w-full"><thead className="bg-slate-50"><tr><th className="th">Product</th><th className="th">Category</th><th className="th">Price</th><th className="th">Stock</th><th className="th">Flags</th><th className="th" /></tr></thead>
          <tbody className="divide-y">{data.products.map((p) => (
            <tr key={p._id}><td className="td"><div className="flex items-center gap-3"><img src={imgUrl(p.images?.[0])} onError={onImgError} className="h-10 w-10 shrink-0 rounded bg-slate-50 object-contain p-0.5" alt="" />{p.name}</div></td><td className="td">{p.category?.name}</td>
              <td className="td">{money(p.finalPrice)}{p.finalPrice < p.price && <span className="ml-1 text-xs text-slate-400 line-through">{money(p.price)}</span>}</td>
              <td className={`td ${p.stock <= 5 ? 'font-bold text-red-600' : ''}`}>{p.stock}</td><td className="td">{p.featured && <span className="badge bg-amber-100 text-amber-700">Featured</span>} {!p.active && <span className="badge bg-slate-200">Hidden</span>}</td>
              <td className="td whitespace-nowrap"><Link className="mr-3 text-brand-600" to={`/admin/products/${p._id}/edit`}>Edit</Link><button className="text-red-500" onClick={() => del(p)}>Delete</button></td></tr>))}</tbody></table>
          {!data.products.length && <p className="p-6 text-center text-sm text-slate-500">No products found.</p>}</div>)}
    </div>
  );
}

const blank = { name: '', description: '', category: '', price: '', discountPrice: '', stock: '', featured: false, active: true, images: [], specifications: [] };
export function ProductForm() {
  const { id } = useParams(); const nav = useNavigate();
  const cats = useFetch('/admin/categories');
  const [f, setF] = useState(blank); const [loading, setLoading] = useState(!!id); const [busy, setBusy] = useState(false);
  useEffect(() => { if (id) api.get(`/admin/products/${id}`).then((r) => setF({ ...blank, ...r.data.product })).catch((e) => toast.error(errMsg(e))).finally(() => setLoading(false)); }, [id]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const upload = async (e) => {
    const files = [...e.target.files]; if (!files.length) return;
    const fd = new FormData(); files.forEach((x) => fd.append('images', x));
    try { const { data } = await api.post('/admin/upload', fd); setF((p) => ({ ...p, images: [...p.images, ...data.urls] })); toast.success('Images uploaded'); } catch (er) { toast.error(errMsg(er)); }
    e.target.value = '';
  };
  const spec = (i, k, v) => setF({ ...f, specifications: f.specifications.map((s, j) => (j === i ? { ...s, [k]: v } : s)) });
  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    try { id ? await api.put(`/admin/products/${id}`, f) : await api.post('/admin/products', f); toast.success('Product saved'); nav('/admin/products'); }
    catch (er) { toast.error(errMsg(er)); } finally { setBusy(false); }
  };
  if (loading) return <Spinner />;
  return (
    <form onSubmit={submit} className="mx-auto max-w-3xl space-y-4"><h1 className="text-2xl font-bold">{id ? 'Edit' : 'Add'} product</h1>
      <div className="card space-y-3 p-5">
        <div><label className="label">Name</label><input className="input" required value={f.name} onChange={set('name')} /></div>
        <div><label className="label">Description</label><textarea className="input" rows="4" required value={f.description} onChange={set('description')} /></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label">Category</label><select className="input" required value={f.category?._id || f.category} onChange={set('category')}><option value="">Select…</option>{cats.data?.categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</select></div>
          <div><label className="label">Stock</label><input type="number" min="0" className="input" required value={f.stock} onChange={set('stock')} /></div>
          <div><label className="label">Price (₹)</label><input type="number" min="0" step="0.01" className="input" required value={f.price} onChange={set('price')} /></div>
          <div><label className="label">Discount price (₹, optional)</label><input type="number" min="0" step="0.01" className="input" value={f.discountPrice} onChange={set('discountPrice')} /></div></div>
        <div className="flex gap-6 text-sm"><label className="flex items-center gap-2"><input type="checkbox" checked={f.featured} onChange={set('featured')} /> Featured</label><label className="flex items-center gap-2"><input type="checkbox" checked={f.active} onChange={set('active')} /> Visible in store</label></div></div>
      <div className="card p-5"><label className="label">Images (first image is the main one)</label>
        <div className="mb-3 flex flex-wrap gap-3">{f.images.map((u, i) => <div key={u} className="relative"><img src={imgUrl(u)} className="h-20 w-20 rounded-lg object-cover" alt="" /><button type="button" onClick={() => setF({ ...f, images: f.images.filter((_, j) => j !== i) })} className="absolute -right-2 -top-2 h-5 w-5 rounded-full bg-red-500 text-xs text-white">×</button></div>)}</div>
        <input type="file" accept="image/*" multiple onChange={upload} className="text-sm" />
        <div className="mt-3 flex gap-2"><input id="imgurl" className="input" placeholder="…or paste an image URL" /><button type="button" className="btn-outline" onClick={() => { const el = document.getElementById('imgurl'); if (el.value.trim()) { setF({ ...f, images: [...f.images, el.value.trim()] }); el.value = ''; } }}>Add</button></div></div>
      <div className="card space-y-2 p-5"><label className="label">Specifications</label>
        {f.specifications.map((s, i) => <div key={i} className="flex gap-2"><input className="input" placeholder="Name" value={s.key} onChange={(e) => spec(i, 'key', e.target.value)} /><input className="input" placeholder="Value" value={s.value} onChange={(e) => spec(i, 'value', e.target.value)} /><button type="button" className="text-red-500" onClick={() => setF({ ...f, specifications: f.specifications.filter((_, j) => j !== i) })}>✕</button></div>)}
        <button type="button" className="btn-outline" onClick={() => setF({ ...f, specifications: [...f.specifications, { key: '', value: '' }] })}>+ Add specification</button></div>
      <div className="flex gap-3"><button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save product'}</button><button type="button" className="btn-outline" onClick={() => nav('/admin/products')}>Cancel</button></div>
    </form>
  );
}
