import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import useFetch from '../hooks/useFetch';
import ProductCard from '../components/ProductCard';
import { Spinner, ErrorBox, Empty, Pagination } from '../components/ui';

export default function Products() {
  const [sp, setSp] = useSearchParams();
  const params = Object.fromEntries(sp);
  const { data, loading, error } = useFetch('/products', { ...params, limit: 12 });
  const cats = useFetch('/categories');
  const [price, setPrice] = useState({ min: params.min || '', max: params.max || '' });
  useEffect(() => setPrice({ min: params.min || '', max: params.max || '' }), [params.min, params.max]);
  const set = (k, v) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); if (k !== 'page') n.delete('page'); setSp(n); };
  return (
    <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
      <aside className="card h-fit space-y-5 p-4">
        <div><label className="label">Search</label><input className="input" defaultValue={params.q || ''} key={params.q} onKeyDown={(e) => e.key === 'Enter' && set('q', e.target.value)} placeholder="Press Enter" /></div>
        <div><label className="label">Category</label>
          <select className="input" value={params.category || ''} onChange={(e) => set('category', e.target.value)}>
            <option value="">All categories</option>{cats.data?.categories.map((c) => <option key={c._id} value={c.slug}>{c.name}</option>)}
          </select></div>
        <div><label className="label">Price range (₹)</label>
          <div className="flex gap-2"><input type="number" min="0" className="input" placeholder="Min" value={price.min} onChange={(e) => setPrice({ ...price, min: e.target.value })} /><input type="number" min="0" className="input" placeholder="Max" value={price.max} onChange={(e) => setPrice({ ...price, max: e.target.value })} /></div>
          <button className="btn-outline mt-2 w-full" onClick={() => { const n = new URLSearchParams(sp); price.min ? n.set('min', price.min) : n.delete('min'); price.max ? n.set('max', price.max) : n.delete('max'); n.delete('page'); setSp(n); }}>Apply</button></div>
        <button className="text-sm text-brand-600" onClick={() => setSp({})}>Clear all filters</button>
      </aside>
      <section>
        <div className="mb-4 flex items-center justify-between"><p className="text-sm text-slate-500">{data ? `${data.total} products` : ''}</p>
          <select className="input !w-auto" value={params.sort || 'newest'} onChange={(e) => set('sort', e.target.value)}>
            <option value="newest">Newest</option><option value="popular">Popularity</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option>
          </select></div>
        {loading ? <Spinner /> : error ? <ErrorBox msg={error} /> : data.products.length === 0 ? <Empty>No products match your filters.</Empty> : (
          <><div className="grid grid-cols-2 gap-4 md:grid-cols-3">{data.products.map((p) => <ProductCard key={p._id} p={p} />)}</div>
            <Pagination page={data.page} pages={data.pages} onChange={(p) => { set('page', p); window.scrollTo(0, 0); }} /></>
        )}
      </section>
    </div>
  );
}
