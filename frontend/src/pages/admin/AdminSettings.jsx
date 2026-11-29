import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import api, { errMsg, imgUrl } from '../../services/api';
import { Spinner } from '../../components/ui';

export default function AdminSettings() {
  const [s, setS] = useState(null);
  useEffect(() => { api.get('/settings').then((r) => setS(r.data.settings)); }, []);
  if (!s) return <Spinner />;
  const set = (k) => (e) => setS({ ...s, [k]: e.target.value });
  const ban = (i, k, v) => setS({ ...s, banners: s.banners.map((b, j) => (j === i ? { ...b, [k]: v } : b)) });
  const up = async (i, e) => {
    const fd = new FormData(); fd.append('images', e.target.files[0]);
    try { const { data } = await api.post('/admin/upload', fd); ban(i, 'image', data.urls[0]); } catch (er) { toast.error(errMsg(er)); }
  };
  const save = async (e) => { e.preventDefault(); try { await api.put('/admin/settings', s); toast.success('Settings saved'); } catch (er) { toast.error(errMsg(er)); } };
  return (
    <form onSubmit={save} className="max-w-3xl space-y-4"><h1 className="text-2xl font-bold">Store settings</h1>
      <div className="card grid gap-3 p-5 sm:grid-cols-2"><h2 className="font-semibold sm:col-span-2">Store information</h2>
        {[['storeName', 'Store name'], ['tagline', 'Tagline'], ['email', 'Contact email'], ['phone', 'Phone'], ['address', 'Address'], ['promoText', 'Promo bar text']].map(([k, l]) => <div key={k}><label className="label">{l}</label><input className="input" value={s[k] || ''} onChange={set(k)} /></div>)}</div>
      <div className="card grid gap-3 p-5 sm:grid-cols-2"><h2 className="font-semibold sm:col-span-2">Shipping charges</h2>
        <div><label className="label">Flat shipping charge (₹)</label><input type="number" min="0" className="input" value={s.shippingCharge} onChange={set('shippingCharge')} /></div>
        <div><label className="label">Free shipping above (₹)</label><input type="number" min="0" className="input" value={s.freeShippingAbove} onChange={set('freeShippingAbove')} /></div></div>
      <div className="card space-y-3 p-5"><h2 className="font-semibold">Homepage banners (max 6)</h2>
        {s.banners.map((b, i) => (
          <div key={i} className="grid items-center gap-2 rounded-lg border p-3 sm:grid-cols-[80px_1fr_1fr_1fr_auto]">
            {b.image ? <img src={imgUrl(b.image)} className="h-16 w-20 rounded object-cover" alt="" /> : <div className="h-16 w-20 rounded bg-slate-100" />}
            <input className="input" placeholder="Title" value={b.title || ''} onChange={(e) => ban(i, 'title', e.target.value)} /><input className="input" placeholder="Subtitle" value={b.subtitle || ''} onChange={(e) => ban(i, 'subtitle', e.target.value)} />
            <input className="input" placeholder="Link (e.g. /products)" value={b.link || ''} onChange={(e) => ban(i, 'link', e.target.value)} />
            <div className="flex flex-col gap-1 text-xs"><input type="file" accept="image/*" onChange={(e) => up(i, e)} className="w-40" /><button type="button" className="text-red-500" onClick={() => setS({ ...s, banners: s.banners.filter((_, j) => j !== i) })}>Remove</button></div></div>))}
        {s.banners.length < 6 && <button type="button" className="btn-outline" onClick={() => setS({ ...s, banners: [...s.banners, { title: '', subtitle: '', image: '', link: '/products' }] })}>+ Add banner</button>}</div>
      <button className="btn-primary">Save settings</button></form>
  );
}
