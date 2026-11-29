import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FaMagic, FaSearch } from 'react-icons/fa';
import useFetch from '../hooks/useFetch';
import { aiSearchProducts, errMsg } from '../services/api';
import { money } from '../utils/helpers';
import ProductCard from '../components/ProductCard';
import { Spinner, ErrorBox, Empty, Pagination } from '../components/ui';

export default function Products() {
  const [sp, setSp] = useSearchParams();
  const params = Object.fromEntries(sp);
  const isAi = params.ai === '1' && Boolean(params.q?.trim());
  const normal = useFetch(isAi ? null : '/products', { ...params, limit: 12 });
  const cats = useFetch('/categories');

  const [aiState, setAiState] = useState({ data: null, loading: false, error: '' });
  const [searchInput, setSearchInput] = useState(params.q || '');
  const [aiToggle, setAiToggle] = useState(params.ai === '1');
  const [price, setPrice] = useState({ min: params.min || '', max: params.max || '' });

  useEffect(() => {
    setSearchInput(params.q || '');
    setAiToggle(params.ai === '1');
  }, [params.q, params.ai]);

  useEffect(() => setPrice({ min: params.min || '', max: params.max || '' }), [params.min, params.max]);

  useEffect(() => {
    if (!isAi) return;
    let cancelled = false;
    setAiState({ data: null, loading: true, error: '' });
    aiSearchProducts({ query: params.q.trim(), page: Number(params.page) || 1, limit: 12 })
      .then((res) => { if (!cancelled) setAiState({ data: res, loading: false, error: '' }); })
      .catch((e) => { if (!cancelled) setAiState({ data: null, loading: false, error: errMsg(e) }); });
    return () => { cancelled = true; };
  }, [isAi, params.q, params.page]);

  const set = (k, v) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); if (k !== 'page') n.delete('page'); setSp(n); };

  const submitSearch = (e) => {
    e.preventDefault();
    const n = new URLSearchParams(sp);
    const trimmed = searchInput.trim();
    if (trimmed) n.set('q', trimmed);
    else n.delete('q');
    if (aiToggle && trimmed) n.set('ai', '1');
    else n.delete('ai');
    n.delete('page');
    setSp(n);
  };

  const { data, loading, error } = isAi ? aiState : normal;
  const intent = isAi ? data?.intent : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
      <aside className="card h-fit space-y-5 p-4">
        <form onSubmit={submitSearch} className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="label !mb-0">Search</label>
            <button
              type="button"
              onClick={() => setAiToggle((v) => !v)}
              aria-pressed={aiToggle}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold transition ${aiToggle ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
            >
              <FaMagic className="text-[10px]" />
              <span>AI Search</span>
            </button>
          </div>
          <div className="flex gap-1.5">
            <input
              className="input"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={aiToggle ? 'e.g. Earbuds under ₹1500' : 'Search products…'}
            />
            <button type="submit" className="btn-primary !px-3" aria-label="Search"><FaSearch /></button>
          </div>
        </form>
        <div><label className="label">Category</label>
          <select className="input" value={params.category || ''} onChange={(e) => { const n = new URLSearchParams(sp); e.target.value ? n.set('category', e.target.value) : n.delete('category'); n.delete('ai'); n.delete('page'); setSp(n); }}>
            <option value="">All categories</option>{cats.data?.categories.map((c) => <option key={c._id} value={c.slug}>{c.name}</option>)}
          </select></div>
        <div><label className="label">Price range (₹)</label>
          <div className="flex gap-2"><input type="number" min="0" className="input" placeholder="Min" value={price.min} onChange={(e) => setPrice({ ...price, min: e.target.value })} /><input type="number" min="0" className="input" placeholder="Max" value={price.max} onChange={(e) => setPrice({ ...price, max: e.target.value })} /></div>
          <button className="btn-outline mt-2 w-full" onClick={() => { const n = new URLSearchParams(sp); price.min ? n.set('min', price.min) : n.delete('min'); price.max ? n.set('max', price.max) : n.delete('max'); n.delete('ai'); n.delete('page'); setSp(n); }}>Apply</button></div>
        <button className="text-sm text-brand-600" onClick={() => setSp({})}>Clear all filters</button>
      </aside>
      <section>
        {isAi && (
          <div className="mb-4 rounded-xl border border-brand-200 bg-brand-50/70 p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold text-brand-700">
                <FaMagic />
                <span>AI Intent Search</span>
                <span className="font-normal text-slate-600">for &ldquo;{params.q}&rdquo;</span>
              </div>
              <button type="button" onClick={() => set('ai', '')} className="text-xs font-medium text-brand-600 hover:underline">
                Switch to keyword search
              </button>
            </div>
            {intent && (
              <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                {intent.category && <span className="badge bg-white text-slate-700 border border-brand-200">Category: {intent.category}</span>}
                {intent.brand && <span className="badge bg-white text-slate-700 border border-brand-200">Brand: {intent.brand}</span>}
                {intent.minPrice !== null && <span className="badge bg-white text-slate-700 border border-brand-200">Min: {money(intent.minPrice)}</span>}
                {intent.maxPrice !== null && <span className="badge bg-white text-slate-700 border border-brand-200">Under {money(intent.maxPrice)}</span>}
                {intent.purpose && <span className="badge bg-white text-slate-700 border border-brand-200">For: {intent.purpose}</span>}
                {intent.specifications?.map((s) => <span key={s} className="badge bg-white text-slate-700 border border-brand-200">{s}</span>)}
              </div>
            )}
          </div>
        )}
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm text-slate-500">{data ? `${data.total} products` : ''}</p>
          {!isAi && (
            <select className="input !w-auto" value={params.sort || 'newest'} onChange={(e) => set('sort', e.target.value)}>
              <option value="newest">Newest</option><option value="popular">Popularity</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option>
            </select>
          )}
        </div>
        {loading ? (
          isAi ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="relative flex h-12 w-12 items-center justify-center">
                <div className="absolute inset-0 animate-spin rounded-full border-4 border-brand-100 border-t-brand-600" />
                <FaMagic className="animate-pulse text-brand-600" />
              </div>
              <p className="mt-3 text-sm font-medium text-slate-600">AI is understanding your search intent…</p>
            </div>
          ) : <Spinner />
        ) : error ? <ErrorBox msg={error} /> : !data || data.products.length === 0 ? (
          <Empty>
            {isAi
              ? 'No in-stock products matched your AI search. Try broadening your budget or switching to keyword search.'
              : 'No products match your filters.'}
          </Empty>
        ) : (
          <><div className="grid grid-cols-2 gap-4 md:grid-cols-3">{data.products.map((p) => <ProductCard key={p._id} p={p} />)}</div>
            <Pagination page={data.page} pages={data.pages} onChange={(p) => { set('page', p); window.scrollTo(0, 0); }} /></>
        )}
      </section>
    </div>
  );
}
