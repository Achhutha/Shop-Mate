import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Headphones, Briefcase, Sparkles, BookOpen, Cpu, Shirt,
  Gamepad2, ShoppingBasket, Home as HomeIcon, Laptop, Smartphone, Dumbbell,
  Truck, Bot, RotateCcw, ShieldCheck, Tag, Flame,
} from 'lucide-react';
import useFetch from '../hooks/useFetch';
import ProductCard from '../components/ProductCard';
import { Spinner, ErrorBox } from '../components/ui';
import { imgUrl, onImgError, getRecommendations } from '../services/api';
import { money, discountPct } from '../utils/helpers';
import { useAuth } from '../context/AuthContext';
import { openAICopilot } from '../components/AICopilot';

const CATEGORY_ICONS = {
  'audio-wearables': Headphones,
  'bags-luggage': Briefcase,
  beauty: Sparkles,
  'books-stationery': BookOpen,
  electronics: Cpu,
  'fashion-footwear': Shirt,
  gaming: Gamepad2,
  'grocery-essentials': ShoppingBasket,
  'home-kitchen': HomeIcon,
  'laptops-computers': Laptop,
  'mobiles-accessories': Smartphone,
  'sports-fitness': Dumbbell,
};

const AI_SHORTCUTS = [
  { label: 'Under ₹999 Deals', prompt: 'Show me the best products under ₹999.' },
  { label: 'College Tech Setup', prompt: 'Build a complete college tech setup under ₹15,000.' },
  { label: 'Top Rated Gadgets', prompt: 'Find the top-rated electronics and audio gadgets.' },
  { label: 'Everyday Essentials', prompt: 'Recommend everyday grocery and home essentials.' },
];

const TRUST_ITEMS = [
  { icon: Truck, title: 'Free Shipping Above ₹999', desc: 'Fast doorstep delivery across India' },
  { icon: Bot, title: 'AI-Powered Price & Bundle Check', desc: 'Smart setup & budget recommendations' },
  { icon: RotateCcw, title: '7-Day Easy Returns', desc: 'Hassle-free pickup & replacements' },
  { icon: ShieldCheck, title: 'Secure Payments', desc: 'Verified Razorpay & COD checkout' },
];

const Section = ({ title, items, to, icon: Icon }) => items?.length > 0 && (
  <section className="mt-10">
    <div className="mb-4 flex items-end justify-between gap-3">
      <h2 className="flex items-center gap-2 text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">
        {Icon && <Icon className="h-5 w-5 text-brand-600 dark:text-violetAccent-500" />}
        <span>{title}</span>
      </h2>
      {to && <Link to={to} className="shrink-0 text-sm font-semibold text-brand-600 hover:underline dark:text-violet-400">View all →</Link>}
    </div>
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
      {items.map((p) => <ProductCard key={p._id} p={p} reason={p.reason} />)}
    </div>
  </section>
);

export default function Home() {
  const { user } = useAuth();
  const home = useFetch('/products/home');
  const cats = useFetch('/categories');
  const st = useFetch('/settings');
  const [recs, setRecs] = useState([]);
  const [recent, setRecent] = useState([]);
  const banners = st.data?.settings?.banners || [];
  const [i, setI] = useState(0);

  useEffect(() => {
    if (banners.length < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % banners.length), 5000);
    return () => clearInterval(t);
  }, [banners.length]);

  useEffect(() => {
    let cancelled = false;
    getRecommendations({ limit: 4 })
      .then((res) => { if (!cancelled) setRecs(res?.products || []); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [user?._id]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('recentlyViewed') || '[]');
      if (Array.isArray(saved)) setRecent(saved.slice(0, 4));
    } catch {
      setRecent([]);
    }
  }, []);

  const topDeals = useMemo(() => {
    const pool = [
      ...(home.data?.featured || []),
      ...(home.data?.latest || []),
      ...(home.data?.bestSellers || []),
    ];
    const unique = new Map();
    for (const p of pool) {
      if (p?._id && !unique.has(p._id)) unique.set(p._id, p);
    }
    return [...unique.values()]
      .filter((p) => discountPct(p) > 0)
      .sort((a, b) => discountPct(b) - discountPct(a))
      .slice(0, 4);
  }, [home.data]);

  if (home.loading) return <Spinner />;
  if (home.error) return <ErrorBox msg={home.error} />;

  const b = banners[i % (banners.length || 1)];
  const heroShowcase = (home.data?.featured?.length ? home.data.featured : home.data?.latest || []).slice(0, 3);

  return (
    <div>
      {/* Split Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-900 via-brand-700 to-violet-700 text-white shadow-lg">
        {b?.image && <img src={imgUrl(b.image)} alt="" className="absolute inset-0 h-full w-full object-cover opacity-20" />}
        <div className="relative grid items-center gap-6 px-6 py-8 sm:px-10 sm:py-11 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white/95 backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5" />
              <span>AI-Powered Storefront</span>
            </span>
            <h1 className="mt-3 max-w-xl text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
              {b?.title || 'Everything you love, delivered.'}
            </h1>
            <p className="mt-2.5 max-w-lg text-sm text-brand-100 sm:text-base">
              {b?.subtitle || 'Discover curated essentials, smart bundles, and verified deals across 12 categories.'}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link to={b?.link || '/products'} className="btn bg-white text-brand-700 hover:bg-brand-50">
                Shop now
              </Link>
              <button
                type="button"
                onClick={() => openAICopilot()}
                className="btn border border-white/30 bg-white/10 text-white backdrop-blur-sm hover:bg-white/20"
              >
                <Sparkles className="h-4 w-4" />
                <span>Ask AI Copilot</span>
              </button>
            </div>
          </div>

          {heroShowcase.length > 0 && (
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              {heroShowcase.map((p) => {
                const off = discountPct(p);
                const displayPrice = p.finalPrice || p.price;
                return (
                  <Link
                    key={p._id}
                    to={`/products/${p.slug}`}
                    className="group flex flex-col overflow-hidden rounded-xl border border-white/15 bg-white/10 p-2 backdrop-blur-md transition hover:-translate-y-0.5 hover:bg-white/20"
                  >
                    <div className="relative aspect-square overflow-hidden rounded-lg bg-white">
                      <img
                        src={imgUrl(p.images?.[0])}
                        onError={onImgError}
                        alt={p.name}
                        className="h-full w-full object-contain p-1.5 transition duration-300 group-hover:scale-105"
                      />
                      {off > 0 && (
                        <span className="absolute left-1 top-1 rounded bg-red-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {off}% OFF
                        </span>
                      )}
                    </div>
                    <div className="mt-2 line-clamp-1 text-xs font-semibold text-white">{p.name}</div>
                    <div className="text-xs font-bold text-amber-300">{money(displayPrice)}</div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* AI Shopping Shortcuts */}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          <Sparkles className="h-3.5 w-3.5 text-brand-600 dark:text-violetAccent-500" />
          <span>AI Shortcuts:</span>
        </span>
        {AI_SHORTCUTS.map((s) => (
          <button
            key={s.label}
            type="button"
            onClick={() => openAICopilot(s.prompt)}
            className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-400 hover:text-brand-600 dark:border-dark-border dark:bg-dark-card dark:text-slate-200 dark:hover:border-violetAccent-500 dark:hover:text-violet-300"
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Icon-Enhanced Category Grid */}
      {cats.data?.categories?.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-4 text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">Shop by category</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {cats.data.categories.map((c) => {
              const Icon = CATEGORY_ICONS[c.slug] || Tag;
              return (
                <Link
                  key={c._id}
                  to={`/products?category=${c.slug}`}
                  className="card group flex flex-col items-center gap-2 p-4 text-center text-sm font-semibold text-slate-800 transition hover:-translate-y-0.5 hover:border-brand-500 hover:text-brand-600 dark:text-slate-100 dark:hover:border-violetAccent-500 dark:hover:text-violet-300"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600 transition-transform duration-200 group-hover:scale-110 dark:bg-violetAccent-600/15 dark:text-violet-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="line-clamp-1">{c.name}</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <Section title="Recommended For You" items={recs} to="/products" icon={Sparkles} />
      <Section title="Top Deals & Trending" items={topDeals} to="/products?sort=popular" icon={Flame} />
      <Section title="Featured products" items={home.data.featured} to="/products" />

      <div className="mt-10 grid gap-4 md:grid-cols-2">
        <Link
          to="/products?sort=price_asc"
          className="rounded-xl border border-amber-200 bg-amber-100 p-7 text-slate-900 transition hover:shadow-md dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-slate-100"
        >
          <div className="text-xl font-bold">Budget picks</div>
          <div className="mt-1 text-sm text-slate-600 dark:text-slate-300">Best deals sorted by lowest price</div>
        </Link>
        <Link
          to="/products?sort=popular"
          className="rounded-xl border border-emerald-200 bg-emerald-100 p-7 text-slate-900 transition hover:shadow-md dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-slate-100"
        >
          <div className="text-xl font-bold">Trending now</div>
          <div className="mt-1 text-sm text-slate-600 dark:text-slate-300">What everyone is buying</div>
        </Link>
      </div>

      <Section title="Latest arrivals" items={home.data.latest} to="/products?sort=newest" />
      <Section title="Best sellers" items={home.data.bestSellers} to="/products?sort=popular" />
      {recent.length > 0 && <Section title="Recently Viewed" items={recent} to="/products" />}

      {/* Trust Strip Above Footer */}
      <section className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {TRUST_ITEMS.map(({ icon: Icon, title, desc }) => (
          <div key={title} className="card flex items-center gap-3.5 p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-violetAccent-600/15 dark:text-violet-400">
              <Icon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 dark:text-white">{title}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">{desc}</div>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
