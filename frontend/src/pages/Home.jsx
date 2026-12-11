import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { motion } from 'framer-motion';
import {
  Headphones, Briefcase, Sparkles, BookOpen, Cpu, Shirt,
  Gamepad2, ShoppingBasket, Home as HomeIcon, Laptop, Smartphone, Dumbbell,
  Truck, Bot, RotateCcw, ShieldCheck, Tag, Flame, Sun, Moon, RefreshCw, ArrowRight, Radio,
} from 'lucide-react';
import useFetch from '../hooks/useFetch';
import ProductCard from '../components/ProductCard';
import { Spinner, ErrorBox } from '../components/ui';
import { imgUrl, onImgError, getRecommendations } from '../services/api';
import { money, discountPct } from '../utils/helpers';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { openAICopilot } from '../components/AICopilot';
import { generateHomeCopy } from '../components/home/homeCopy';
import { HomeActionButton, HOME_CLIP_SHAPES } from '../components/home/HomeActionButton';
import HomeJarvisConcierge from '../components/home/HomeJarvisConcierge';
import LiveStoreAnalytics from '../components/home/LiveStoreAnalytics';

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

const TRUST_ITEMS = [
  { icon: Truck, title: 'Free Shipping Above ₹999', desc: 'Fast doorstep delivery across India', accent: 'text-cyan-300' },
  { icon: Bot, title: 'AI Price & Bundle Check', desc: 'Smart setup & budget recommendations', accent: 'text-violet-300' },
  { icon: RotateCcw, title: '7-Day Easy Returns', desc: 'Hassle-free pickup & replacements', accent: 'text-amber-300' },
  { icon: ShieldCheck, title: 'Secure Payments', desc: 'Verified Razorpay & COD checkout', accent: 'text-emerald-300' },
];

const ShowroomSection = ({ title, items, to, icon: Icon, isDark }) =>
  items?.length > 0 && (
    <section className="home-reveal mt-12">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {Icon && (
            <span
              style={{ clipPath: HOME_CLIP_SHAPES.chamferedHex }}
              className={`flex h-8 w-8 items-center justify-center ${
                isDark ? 'bg-cyan-500/15 text-cyan-300' : 'bg-indigo-100 text-indigo-700'
              }`}
            >
              <Icon className="h-4 w-4" />
            </span>
          )}
          <h2 className={`text-xl font-extrabold tracking-tight sm:text-2xl ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
            {title}
          </h2>
        </div>
        {to && (
          <HomeActionButton to={to} shape="angledRight" variant="violet" size="xs" isDark={isDark}>
            <span>View All</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </HomeActionButton>
        )}
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {items.map((p) => (
          <ProductCard key={p._id} p={p} reason={p.reason} />
        ))}
      </div>
    </section>
  );

export default function Home() {
  const { user } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const home = useFetch('/products/home');
  const cats = useFetch('/categories');
  const st = useFetch('/settings');

  const [recs, setRecs] = useState([]);
  const [recent, setRecent] = useState([]);
  const [bannerIdx, setBannerIdx] = useState(0);
  const [copy, setCopy] = useState(() => generateHomeCopy());
  const rootRef = useRef(null);

  const banners = st.data?.settings?.banners || [];

  useEffect(() => {
    if (banners.length < 2) return undefined;
    const t = setInterval(() => setBannerIdx((x) => (x + 1) % banners.length), 5500);
    return () => clearInterval(t);
  }, [banners.length]);

  useEffect(() => {
    let cancelled = false;
    getRecommendations({ limit: 4 })
      .then((res) => {
        if (!cancelled) setRecs(res?.products || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user?._id]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('recentlyViewed') || '[]');
      if (Array.isArray(saved)) setRecent(saved.slice(0, 4));
    } catch {
      setRecent([]);
    }
  }, []);

  // Unhurried GSAP entrance choreography with proper context cleanup
  useEffect(() => {
    if (home.loading || !rootRef.current) return undefined;
    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (prefersReducedMotion) return undefined;

    const ctx = gsap.context(() => {
      gsap.from('.home-hero-stagger', {
        y: 20,
        opacity: 0,
        duration: 0.72,
        stagger: 0.1,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
    }, rootRef);

    return () => ctx.revert();
  }, [home.loading]);

  const allProducts = useMemo(() => {
    const pool = [
      ...(home.data?.featured || []),
      ...(home.data?.latest || []),
      ...(home.data?.bestSellers || []),
      ...recs,
    ];
    const unique = new Map();
    for (const p of pool) {
      if (p?._id && !unique.has(p._id)) unique.set(p._id, p);
    }
    return [...unique.values()];
  }, [home.data, recs]);

  const topDeals = useMemo(() => {
    return allProducts
      .filter((p) => discountPct(p) > 0)
      .sort((a, b) => discountPct(b) - discountPct(a))
      .slice(0, 4);
  }, [allProducts]);

  if (home.loading) return <Spinner />;
  if (home.error) return <ErrorBox msg={home.error} />;

  const activeBanner = banners[bannerIdx % (banners.length || 1)];
  const heroShowcase = (home.data?.featured?.length ? home.data.featured : home.data?.latest || []).slice(0, 3);

  return (
    <div ref={rootRef} className="relative pb-28">
      {/* Command Showroom Ambient Mesh & Subtle Depth Grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-4 -top-6 bottom-0 -z-10 overflow-hidden"
      >
        <div
          className="absolute inset-0 opacity-35"
          style={{
            backgroundImage: isDark
              ? 'linear-gradient(to right, rgba(34,211,238,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(139,92,246,0.06) 1px, transparent 1px)'
              : 'linear-gradient(to right, rgba(79,70,229,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(14,165,233,0.06) 1px, transparent 1px)',
            backgroundSize: '44px 44px',
            maskImage: 'radial-gradient(ellipse at 50% 20%, black 40%, transparent 80%)',
          }}
        />
        <div
          className="absolute -top-24 left-1/4 h-80 w-80 rounded-full blur-[110px]"
          style={{ background: isDark ? 'rgba(34, 211, 238, 0.14)' : 'rgba(56, 189, 248, 0.2)' }}
        />
        <div
          className="absolute top-32 right-1/5 h-96 w-96 rounded-full blur-[120px]"
          style={{ background: isDark ? 'rgba(139, 92, 246, 0.16)' : 'rgba(167, 139, 250, 0.22)' }}
        />
      </div>

      {/* Top Showroom Telemetry Bar */}
      <div className="home-hero-stagger mb-4 flex flex-wrap items-center justify-between gap-3">
        <div
          style={{ clipPath: HOME_CLIP_SHAPES.angledRight }}
          className={`inline-flex items-center gap-2 border-l-2 border-cyan-400 px-3.5 py-1.5 text-[11px] font-semibold tracking-wide ${
            isDark ? 'bg-[#091229]/90 text-cyan-200' : 'bg-indigo-50/95 text-indigo-900'
          }`}
        >
          <Radio className="h-3.5 w-3.5 animate-pulse text-emerald-400" />
          <span className="font-bold text-amber-400">{copy.callout.tag}:</span>
          <span>{copy.callout.text}</span>
        </div>

        <div className="flex items-center gap-2">
          <HomeActionButton
            onClick={() => setCopy(generateHomeCopy())}
            shape="skewTrigger"
            variant="emerald"
            size="xs"
            isDark={isDark}
            ariaLabel="Shuffle showroom copy"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Shuffle Copy</span>
          </HomeActionButton>

          <HomeActionButton
            onClick={toggleTheme}
            shape="chamferedHex"
            variant={isDark ? 'amber' : 'violet'}
            size="xs"
            isDark={isDark}
            ariaLabel="Toggle showroom theme"
          >
            {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span>{isDark ? 'Light Deck' : 'Obsidian Deck'}</span>
          </HomeActionButton>
        </div>
      </div>

      {/* Command Showroom Asymmetric Hero */}
      <section
        style={{ clipPath: HOME_CLIP_SHAPES.notchedCorner }}
        className="home-hero-stagger relative bg-gradient-to-br from-cyan-400/55 via-violet-500/45 to-amber-400/50 p-[1.5px] shadow-[0_0_50px_rgba(34,211,238,0.14)]"
      >
        <div
          style={{ clipPath: HOME_CLIP_SHAPES.notchedCorner }}
          className={`relative overflow-hidden px-5 py-7 sm:px-9 sm:py-10 ${
            isDark
              ? 'bg-gradient-to-br from-[#060b1e]/98 via-[#0b102b]/95 to-[#120b29]/98 text-cyan-100'
              : 'bg-gradient-to-br from-slate-50/98 via-cyan-50/95 to-indigo-50/98 text-indigo-950'
          }`}
        >
          {activeBanner?.image && (
            <img
              src={imgUrl(activeBanner.image)}
              alt=""
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-10 mix-blend-luminosity"
            />
          )}

          <div className="relative grid items-center gap-8 lg:grid-cols-[1.08fr_0.92fr]">
            {/* Left Column: Dynamic Copy, Home-Exclusive CTAs & Spotlight Trio */}
            <div>
              <span
                style={{ clipPath: HOME_CLIP_SHAPES.angledRight }}
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] ${
                  isDark
                    ? 'bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-400/30'
                    : 'bg-indigo-100 text-indigo-900 ring-1 ring-indigo-300'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                <span>{copy.eyebrow}</span>
              </span>

              <h1
                className={`mt-4 max-w-2xl text-3xl font-extrabold leading-[1.12] tracking-tight sm:text-4xl lg:text-5xl ${
                  isDark
                    ? 'bg-gradient-to-r from-cyan-200 via-violet-200 to-amber-200 bg-clip-text text-transparent'
                    : 'text-indigo-950'
                }`}
              >
                {activeBanner?.title || copy.headline}
              </h1>

              <p
                className={`mt-3.5 max-w-xl text-sm leading-relaxed sm:text-base ${
                  isDark ? 'text-violet-200/90' : 'text-indigo-900/80'
                }`}
              >
                {activeBanner?.subtitle || copy.subheadline}
              </p>

              {/* Home-Exclusive Clipped CTAs */}
              <div className="mt-6 flex flex-wrap items-center gap-3.5">
                <HomeActionButton
                  to={activeBanner?.link || '/products'}
                  shape="angledRight"
                  variant="cyan"
                  size="lg"
                  isDark={isDark}
                >
                  <span>{copy.primaryCta}</span>
                  <ArrowRight className="h-4 w-4" />
                </HomeActionButton>

                <HomeActionButton
                  onClick={() => openAICopilot()}
                  shape="angledLeft"
                  variant="violet"
                  size="lg"
                  isDark={isDark}
                >
                  <Sparkles className="h-4 w-4 text-amber-300" />
                  <span>{copy.secondaryCta}</span>
                </HomeActionButton>
              </div>

              {/* Elevated Spotlight Trio */}
              {heroShowcase.length > 0 && (
                <div className="mt-7 grid grid-cols-3 gap-3">
                  {heroShowcase.map((p) => {
                    const off = discountPct(p);
                    const displayPrice = p.finalPrice || p.price;
                    return (
                      <Link
                        key={p._id}
                        to={`/products/${p.slug}`}
                        style={{ clipPath: HOME_CLIP_SHAPES.notchedCorner }}
                        className={`group relative flex flex-col p-[1px] transition-transform duration-500 hover:-translate-y-1 ${
                          isDark
                            ? 'bg-gradient-to-br from-cyan-400/40 via-violet-500/35 to-amber-400/35'
                            : 'bg-gradient-to-br from-indigo-300 to-cyan-300'
                        }`}
                      >
                        <div
                          style={{ clipPath: HOME_CLIP_SHAPES.notchedCorner }}
                          className={`flex h-full flex-col p-2.5 ${
                            isDark ? 'bg-[#080f24]/95' : 'bg-white/95'
                          }`}
                        >
                          <div className="relative aspect-square overflow-hidden bg-slate-900/40 p-1.5">
                            <img
                              src={imgUrl(p.images?.[0])}
                              onError={onImgError}
                              alt={p.name}
                              className="h-full w-full object-contain transition duration-500 group-hover:scale-105"
                            />
                            {off > 0 && (
                              <span
                                style={{ clipPath: HOME_CLIP_SHAPES.skewTrigger }}
                                className="absolute left-1 top-1 bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-rose-50"
                              >
                                {off}% OFF
                              </span>
                            )}
                          </div>
                          <div
                            className={`mt-2 line-clamp-1 text-xs font-semibold ${
                              isDark ? 'text-cyan-100' : 'text-indigo-950'
                            }`}
                          >
                            {p.name}
                          </div>
                          <div className="text-xs font-bold text-amber-400">{money(displayPrice)}</div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right Column: Mini-JARVIS AI Shopping Concierge, Seasonal Sale & Express Delivery */}
            <div className="w-full">
              <HomeJarvisConcierge products={allProducts} isDark={isDark} />
            </div>
          </div>
        </div>
      </section>

      {/* AI Shopping Shortcuts (Home-exclusive geometric chips) */}
      <div className="home-hero-stagger mt-6 flex flex-wrap items-center gap-2.5">
        <span
          style={{ clipPath: HOME_CLIP_SHAPES.skewTrigger }}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] ${
            isDark ? 'bg-violet-500/15 text-violet-200' : 'bg-indigo-100 text-indigo-900'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
          <span>AI Shortcuts</span>
        </span>
        {copy.shortcuts.map((s) => (
          <HomeActionButton
            key={s.label}
            onClick={() => openAICopilot(s.prompt)}
            shape="chamferedHex"
            variant={s.accent || 'cyan'}
            size="xs"
            isDark={isDark}
          >
            <span>{s.label}</span>
          </HomeActionButton>
        ))}
      </div>

      {/* Category Command Matrix */}
      {cats.data?.categories?.length > 0 && (
        <section className="home-hero-stagger mt-10">
          <div className="mb-4 flex items-center justify-between">
            <h2 className={`text-xl font-extrabold tracking-tight sm:text-2xl ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
              Shop by Category
            </h2>
            <span className="text-xs font-semibold uppercase tracking-widest text-violet-300">
              {cats.data.categories.length} Active Sectors
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {cats.data.categories.map((c) => {
              const Icon = CATEGORY_ICONS[c.slug] || Tag;
              return (
                <motion.div
                  key={c._id}
                  whileHover={{ y: -3 }}
                  whileTap={{ scale: 0.97 }}
                  transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                >
                  <Link
                    to={`/products?category=${c.slug}`}
                    style={{ clipPath: HOME_CLIP_SHAPES.notchedCorner }}
                    className={`group relative block p-[1.5px] transition-all duration-500 ${
                      isDark
                        ? 'bg-gradient-to-br from-cyan-400/35 via-violet-500/30 to-fuchsia-400/30 hover:from-cyan-300 hover:to-amber-300'
                        : 'bg-gradient-to-br from-indigo-300 to-cyan-300 hover:from-indigo-500 hover:to-cyan-500'
                    }`}
                  >
                    <div
                      style={{ clipPath: HOME_CLIP_SHAPES.notchedCorner }}
                      className={`relative flex flex-col items-center gap-2.5 overflow-hidden p-4 text-center text-sm font-semibold ${
                        isDark ? 'bg-[#080d22]/95 text-cyan-100' : 'bg-white/95 text-indigo-950'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-cyan-300/15 to-transparent transition-transform duration-700 group-hover:translate-x-full"
                      />
                      <div
                        style={{ clipPath: HOME_CLIP_SHAPES.chamferedHex }}
                        className={`flex h-10 w-10 items-center justify-center transition-transform duration-500 group-hover:scale-110 ${
                          isDark ? 'bg-cyan-500/15 text-cyan-300' : 'bg-indigo-100 text-indigo-700'
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="line-clamp-1">{c.name}</span>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </section>
      )}

      {/* Interactive Live Store & Deal Analytics */}
      <LiveStoreAnalytics
        categories={cats.data?.categories || []}
        products={allProducts}
        spotlight={copy.analytics}
        isDark={isDark}
      />

      <ShowroomSection title="Recommended For You" items={recs} to="/products" icon={Sparkles} isDark={isDark} />
      <ShowroomSection title="Top Deals & Trending" items={topDeals} to="/products?sort=popular" icon={Flame} isDark={isDark} />
      <ShowroomSection title="Featured Products" items={home.data.featured} to="/products" isDark={isDark} />

      {/* Dual Command Portals (Budget & Trending) */}
      <div className="mt-12 grid gap-4 md:grid-cols-2">
        <Link
          to="/products?sort=price_asc"
          style={{ clipPath: HOME_CLIP_SHAPES.angledRight }}
          className="group bg-gradient-to-r from-amber-400/60 via-orange-400/50 to-rose-400/50 p-[1.5px] transition-transform duration-500 hover:-translate-y-1"
        >
          <div
            style={{ clipPath: HOME_CLIP_SHAPES.angledRight }}
            className={`relative overflow-hidden p-7 ${
              isDark ? 'bg-[#17110a]/95 text-amber-100' : 'bg-amber-50/95 text-amber-950'
            }`}
          >
            <div className="text-xs font-bold uppercase tracking-widest text-amber-400">PRICE VELOCITY</div>
            <div className="mt-1 text-2xl font-extrabold">{copy.budgetPortal.title}</div>
            <div className={`mt-1 text-sm ${isDark ? 'text-amber-200/80' : 'text-amber-900/75'}`}>
              {copy.budgetPortal.desc}
            </div>
          </div>
        </Link>

        <Link
          to="/products?sort=popular"
          style={{ clipPath: HOME_CLIP_SHAPES.angledLeft }}
          className="group bg-gradient-to-r from-emerald-400/60 via-teal-400/50 to-cyan-400/50 p-[1.5px] transition-transform duration-500 hover:-translate-y-1"
        >
          <div
            style={{ clipPath: HOME_CLIP_SHAPES.angledLeft }}
            className={`relative overflow-hidden p-7 ${
              isDark ? 'bg-[#071817]/95 text-emerald-100' : 'bg-emerald-50/95 text-emerald-950'
            }`}
          >
            <div className="text-xs font-bold uppercase tracking-widest text-emerald-400">LIVE DEMAND</div>
            <div className="mt-1 text-2xl font-extrabold">{copy.trendingPortal.title}</div>
            <div className={`mt-1 text-sm ${isDark ? 'text-emerald-200/80' : 'text-emerald-900/75'}`}>
              {copy.trendingPortal.desc}
            </div>
          </div>
        </Link>
      </div>

      <ShowroomSection title="Latest Arrivals" items={home.data.latest} to="/products?sort=newest" isDark={isDark} />
      <ShowroomSection title="Best Sellers" items={home.data.bestSellers} to="/products?sort=popular" isDark={isDark} />
      {recent.length > 0 && <ShowroomSection title="Recently Viewed" items={recent} to="/products" isDark={isDark} />}

      {/* Trust Strip Above Footer */}
      <section className="mt-14 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {TRUST_ITEMS.map(({ icon: Icon, title, desc, accent }) => (
          <div
            key={title}
            style={{ clipPath: HOME_CLIP_SHAPES.notchedCorner }}
            className="bg-gradient-to-br from-cyan-400/30 via-violet-500/25 to-amber-400/25 p-[1px]"
          >
            <div
              style={{ clipPath: HOME_CLIP_SHAPES.notchedCorner }}
              className={`flex h-full items-center gap-3.5 p-4 ${
                isDark ? 'bg-[#080d22]/95 text-cyan-100' : 'bg-white/95 text-indigo-950'
              }`}
            >
              <div
                style={{ clipPath: HOME_CLIP_SHAPES.chamferedHex }}
                className={`flex h-10 w-10 shrink-0 items-center justify-center ${
                  isDark ? 'bg-slate-900/90' : 'bg-indigo-100'
                } ${accent}`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className={`text-sm font-bold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>{title}</div>
                <div className={`text-xs ${isDark ? 'text-violet-200/75' : 'text-indigo-900/70'}`}>{desc}</div>
              </div>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
