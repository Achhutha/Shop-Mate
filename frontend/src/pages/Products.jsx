import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FaSearch } from 'react-icons/fa';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SlidersHorizontal, Sparkles } from 'lucide-react';
import { motion } from 'framer-motion';
import useFetch from '../hooks/useFetch';
import { aiSearchProducts, getRecommendations, errMsg } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { money } from '../utils/helpers';
import ProductCard from '../components/ProductCard';
import { Spinner, ErrorBox, Empty, Pagination } from '../components/ui';

gsap.registerPlugin(ScrollTrigger);

const PRESET_CHIPS = [
  { label: 'Under ₹1,000', query: 'products under ₹1000' },
  { label: 'Top Rated', query: 'top rated best sellers' },
  { label: 'In Stock Deals', query: 'in stock discount deals' },
  { label: 'Sports Gear', query: 'sports and fitness gear' },
];

export default function Products() {
  const [sp, setSp] = useSearchParams();
  const params = Object.fromEntries(sp);
  const isAi = params.ai === '1' && Boolean(params.q?.trim());
  const normal = useFetch(isAi ? null : '/products', { ...params, limit: 12 });
  const cats = useFetch('/categories');

  const { user } = useAuth();
  const [aiState, setAiState] = useState({ data: null, loading: false, error: '' });
  const [recs, setRecs] = useState([]);
  const [searchInput, setSearchInput] = useState(params.q || '');
  const [aiToggle, setAiToggle] = useState(params.ai === '1');
  const [scanPulse, setScanPulse] = useState(false);
  const [price, setPrice] = useState({ min: params.min || '', max: params.max || '' });
  const gridRef = useRef(null);
  const recsRef = useRef(null);
  const scanTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (scanTimerRef.current) window.clearTimeout(scanTimerRef.current);
    };
  }, []);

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

  useEffect(() => {
    let cancelled = false;
    getRecommendations({ limit: 4 })
      .then((res) => { if (!cancelled) setRecs(res?.products || []); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [user?._id]);

  const set = (k, v) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); if (k !== 'page') n.delete('page'); setSp(n); };

  const submitSearch = (e) => {
    e.preventDefault();
    const n = new URLSearchParams(sp);
    const trimmed = searchInput.trim();
    if (trimmed) n.set('q', trimmed);
    else n.delete('q');
    if (aiToggle && trimmed) {
      n.set('ai', '1');
      setScanPulse(true);
      if (scanTimerRef.current) window.clearTimeout(scanTimerRef.current);
      scanTimerRef.current = window.setTimeout(() => setScanPulse(false), 1300);
    } else {
      n.delete('ai');
    }
    n.delete('page');
    setSp(n);
  };

  const applyPresetChip = (presetQuery) => {
    const n = new URLSearchParams();
    n.set('q', presetQuery);
    n.set('ai', '1');
    setSp(n);
  };

  const applyIntentFilter = (type, value) => {
    const n = new URLSearchParams(sp);
    n.delete('page');

    if (type === 'category') {
      const catList = cats.data?.categories || [];
      const matched = catList.find((c) => c.name?.toLowerCase() === String(value || '').toLowerCase());
      if (matched) {
        if (params.category === matched.slug) n.delete('category');
        else n.set('category', matched.slug);
        n.delete('ai');
        n.delete('q');
      } else {
        n.set('q', String(value || ''));
        n.set('ai', '1');
      }
      setSp(n);
      return;
    }

    if (type === 'minPrice' || type === 'maxPrice') {
      const key = type === 'minPrice' ? 'min' : 'max';
      const valStr = String(value);
      if (params[key] === valStr) n.delete(key);
      else n.set(key, valStr);
      n.delete('ai');
      setSp(n);
      return;
    }

    const term = String(value || '').trim();
    if (!term) return;
    const currentQ = (params.q || '').trim();
    const nextQ = currentQ.toLowerCase() === term.toLowerCase() ? currentQ : term;
    n.set('q', nextQ);
    n.set('ai', '1');
    setSp(n);
  };

  const { data, loading, error } = isAi ? aiState : normal;
  const intent = isAi ? data?.intent : null;

  useEffect(() => {
    if (loading || !data?.products?.length || !gridRef.current) return undefined;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
      return undefined;
    }

    const ctx = gsap.context(() => {
      const cards = gridRef.current?.querySelectorAll('[data-holo-pod]');
      if (!cards?.length) return;
      gsap.fromTo(
        cards,
        { opacity: 0, y: 26, scale: 0.96 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.75,
          stagger: 0.06,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: gridRef.current,
            start: 'top 90%',
            once: true,
          },
        }
      );
    }, gridRef);

    return () => ctx.revert();
  }, [loading, data?.products]);

  useEffect(() => {
    if (!recs.length || !recsRef.current) return undefined;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
      return undefined;
    }

    const ctx = gsap.context(() => {
      const cards = recsRef.current?.querySelectorAll('[data-holo-pod]');
      if (!cards?.length) return;
      gsap.fromTo(
        cards,
        { opacity: 0, y: 24, scale: 0.96 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.72,
          stagger: 0.06,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: recsRef.current,
            start: 'top 92%',
            once: true,
          },
        }
      );
    }, recsRef);

    return () => ctx.revert();
  }, [recs]);

  return (
    <div className="grid gap-6 pb-28 lg:grid-cols-[250px_1fr]">
      <aside className="h-fit holo-aura">
        <div className="holo-pod-clip bg-gradient-to-br from-cyan-400/50 via-violet-500/45 to-fuchsia-500/50 p-[1.5px]">
          <div className="holo-pod-clip space-y-5 bg-[#0b0e1f]/95 p-4 text-cyan-100">
            <div className="flex items-center gap-2 border-b border-cyan-400/15 pb-2.5 text-xs font-semibold uppercase tracking-wider text-cyan-300">
              <SlidersHorizontal className="h-4 w-4 text-cyan-300" />
              <span>Filters</span>
            </div>
            <form onSubmit={submitSearch} className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="label !mb-0">Search</label>
                <button
                  type="button"
                  onClick={() => setAiToggle((v) => !v)}
                  aria-pressed={aiToggle}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-all duration-[550ms] ease-out ${
                    aiToggle
                      ? 'border-cyan-400/60 bg-gradient-to-r from-violet-600 to-cyan-600 text-cyan-100 shadow-[0_0_10px_rgba(34,211,238,0.3)]'
                      : 'border-violet-400/30 bg-slate-900/70 text-violet-200 hover:border-cyan-400/50 hover:text-cyan-200'
                  }`}
                >
                  <Sparkles className="h-3 w-3" />
                  <span>AI Search</span>
                </button>
              </div>
              <div className="flex gap-1.5">
                <div className="relative flex-1 overflow-hidden rounded-lg">
                  <input
                    className="input"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder={aiToggle ? 'e.g. Earbuds under ₹1500' : 'Search products…'}
                  />
                  {(aiToggle || isAi || scanPulse) && (
                    <span
                      aria-hidden="true"
                      className="ai-scanline-beam pointer-events-none absolute inset-y-0 left-0 w-2/5 bg-gradient-to-r from-transparent via-cyan-400/35 to-violet-500/35"
                    />
                  )}
                </div>
                <button type="submit" className="btn-primary !px-3" aria-label="Search"><FaSearch /></button>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {PRESET_CHIPS.map((chip) => {
                  const active = params.ai === '1' && params.q?.toLowerCase() === chip.query.toLowerCase();
                  return (
                    <motion.button
                      layout
                      transition={{ duration: 0.55, ease: 'easeOut' }}
                      key={chip.label}
                      type="button"
                      onClick={() => applyPresetChip(chip.query)}
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-all duration-[550ms] ease-out ${
                        active
                          ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-200 shadow-[0_0_10px_rgba(34,211,238,0.25)]'
                          : 'border-violet-400/30 bg-slate-900/70 text-violet-200 hover:border-cyan-400/50 hover:text-cyan-200'
                      }`}
                    >
                      {chip.label}
                    </motion.button>
                  );
                })}
              </div>
            </form>

            <div>
              <label className="label">Category</label>
              <select
                className="input"
                value={params.category || ''}
                onChange={(e) => {
                  const n = new URLSearchParams(sp);
                  e.target.value ? n.set('category', e.target.value) : n.delete('category');
                  n.delete('ai');
                  n.delete('page');
                  setSp(n);
                }}
              >
                <option value="">All categories</option>
                {cats.data?.categories.map((c) => <option key={c._id} value={c.slug}>{c.name}</option>)}
              </select>
            </div>

            <div>
              <label className="label">Price range (₹)</label>
              <div className="flex gap-2">
                <input type="number" min="0" className="input" placeholder="Min" value={price.min} onChange={(e) => setPrice({ ...price, min: e.target.value })} />
                <input type="number" min="0" className="input" placeholder="Max" value={price.max} onChange={(e) => setPrice({ ...price, max: e.target.value })} />
              </div>
              <button
                className="btn-outline mt-2 w-full"
                onClick={() => {
                  const n = new URLSearchParams(sp);
                  price.min ? n.set('min', price.min) : n.delete('min');
                  price.max ? n.set('max', price.max) : n.delete('max');
                  n.delete('ai');
                  n.delete('page');
                  setSp(n);
                }}
              >
                Apply
              </button>
            </div>

            <button className="text-sm font-medium text-pink-300 transition hover:text-pink-200" onClick={() => setSp({})}>
              Clear all filters
            </button>
          </div>
        </div>
      </aside>

      <section>
        {isAi && (
          <div className="mb-4 holo-pod-clip-sm border border-cyan-400/35 bg-gradient-to-r from-violet-950/80 via-[#0d122b]/90 to-cyan-950/75 p-3.5 text-sm shadow-[0_0_20px_rgba(34,211,238,0.12)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold text-cyan-200">
                <Sparkles className="h-4 w-4 text-cyan-300" />
                <span>AI Intent Search</span>
                <span className="font-normal text-violet-200">for &ldquo;{params.q}&rdquo;</span>
              </div>
              <button type="button" onClick={() => set('ai', '')} className="text-xs font-medium text-amber-200 hover:underline">
                Switch to keyword search
              </button>
            </div>
            {intent && (
              <div className="mt-2.5 flex flex-wrap gap-1.5 text-xs">
                {intent.category && (
                  <button
                    type="button"
                    onClick={() => applyIntentFilter('category', intent.category)}
                    title="Filter by this category"
                    className="badge cursor-pointer border border-cyan-400/35 bg-slate-900/80 text-cyan-200 transition hover:border-cyan-300 hover:bg-cyan-500/20"
                  >
                    Category: {intent.category}
                  </button>
                )}
                {intent.brand && (
                  <button
                    type="button"
                    onClick={() => applyIntentFilter('brand', intent.brand)}
                    title="Refine search by brand"
                    className="badge cursor-pointer border border-violet-400/35 bg-slate-900/80 text-violet-200 transition hover:border-violet-300 hover:bg-violet-500/20"
                  >
                    Brand: {intent.brand}
                  </button>
                )}
                {intent.minPrice != null && (
                  <button
                    type="button"
                    onClick={() => applyIntentFilter('minPrice', intent.minPrice)}
                    title="Apply minimum price filter"
                    className="badge cursor-pointer border border-amber-400/35 bg-slate-900/80 text-amber-200 transition hover:border-amber-300 hover:bg-amber-500/20"
                  >
                    Min: {money(intent.minPrice)}
                  </button>
                )}
                {intent.maxPrice != null && (
                  <button
                    type="button"
                    onClick={() => applyIntentFilter('maxPrice', intent.maxPrice)}
                    title="Apply maximum price filter"
                    className="badge cursor-pointer border border-amber-400/35 bg-slate-900/80 text-amber-200 transition hover:border-amber-300 hover:bg-amber-500/20"
                  >
                    Under {money(intent.maxPrice)}
                  </button>
                )}
                {intent.purpose && (
                  <button
                    type="button"
                    onClick={() => applyIntentFilter('purpose', intent.purpose)}
                    title="Refine search by purpose"
                    className="badge cursor-pointer border border-emerald-400/35 bg-slate-900/80 text-emerald-200 transition hover:border-emerald-300 hover:bg-emerald-500/20"
                  >
                    For: {intent.purpose}
                  </button>
                )}
                {intent.specifications?.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => applyIntentFilter('spec', s)}
                    title="Refine search by specification"
                    className="badge cursor-pointer border border-pink-400/35 bg-slate-900/80 text-pink-200 transition hover:border-pink-300 hover:bg-pink-500/20"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm font-medium text-violet-200">{data ? `${data.total ?? 0} products` : ''}</p>
          {!isAi && (
            <select className="input !w-auto" value={params.sort || 'newest'} onChange={(e) => set('sort', e.target.value)}>
              <option value="newest">Newest</option>
              <option value="popular">Popularity</option>
              <option value="price_asc">Price: low to high</option>
              <option value="price_desc">Price: high to low</option>
            </select>
          )}
        </div>

        {loading ? (
          isAi ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="relative flex h-12 w-12 items-center justify-center">
                <div className="absolute inset-0 animate-spin rounded-full border-4 border-cyan-500/20 border-t-cyan-400" />
                <Sparkles className="h-4 w-4 animate-pulse text-violet-300" />
              </div>
              <p className="mt-3 text-sm font-medium text-cyan-200">AI is understanding your search intent…</p>
            </div>
          ) : <Spinner />
        ) : error ? <ErrorBox msg={error} /> : !data?.products?.length ? (
          <Empty>
            {isAi
              ? 'No in-stock products matched your AI search. Try broadening your budget or switching to keyword search.'
              : 'No products match your filters.'}
          </Empty>
        ) : (
          <>
            <motion.div
              ref={gridRef}
              layout
              transition={{ duration: 0.6, ease: 'easeOut' }}
              className="grid grid-cols-2 gap-4 md:grid-cols-3"
            >
              {data.products.map((p) => <ProductCard key={p._id} p={p} matchTag={p.matchTag} />)}
            </motion.div>
            <Pagination page={data.page} pages={data.pages} onChange={(p) => { set('page', p); window.scrollTo(0, 0); }} />
          </>
        )}

        {recs.length > 0 && (
          <div className="mt-12 border-t border-cyan-400/20 pt-8">
            <h2 className="mb-4 text-xl font-bold text-cyan-200">Recommended For You</h2>
            <div ref={recsRef} className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {recs.map((p) => <ProductCard key={p._id} p={p} reason={p.reason} />)}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
