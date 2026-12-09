import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { BarChart3, TrendingUp, ArrowUpRight, Sparkles } from 'lucide-react';
import { discountPct } from '../../utils/helpers';
import { HomeActionButton, HOME_CLIP_SHAPES } from './HomeActionButton';

const FALLBACK_CATEGORIES = [
  { name: 'Electronics', slug: 'electronics', count: 18, avgDeal: 24 },
  { name: 'Audio', slug: 'audio-wearables', count: 14, avgDeal: 29 },
  { name: 'Laptops', slug: 'laptops-computers', count: 11, avgDeal: 18 },
  { name: 'Gaming', slug: 'gaming', count: 13, avgDeal: 22 },
  { name: 'Mobiles', slug: 'mobiles-accessories', count: 16, avgDeal: 20 },
  { name: 'Home', slug: 'home-kitchen', count: 12, avgDeal: 26 },
];

export default function LiveStoreAnalytics({
  categories = [],
  products = [],
  spotlight,
  isDark = true,
}) {
  const [selectedCat, setSelectedCat] = useState(0);
  const [hoveredCat, setHoveredCat] = useState(null);
  const [activeTierIdx, setActiveTierIdx] = useState(1);

  // Build Category Catalog & Deal Index dataset from live store data
  const categoryData = useMemo(() => {
    const countsBySlug = new Map();
    const dealSumBySlug = new Map();

    for (const p of products) {
      const slug = p?.category?.slug || p?.categorySlug || (typeof p?.category === 'string' ? p.category : null);
      if (!slug) continue;
      countsBySlug.set(slug, (countsBySlug.get(slug) || 0) + 1);
      dealSumBySlug.set(slug, (dealSumBySlug.get(slug) || 0) + discountPct(p));
    }

    if (categories.length > 0) {
      const mapped = categories.slice(0, 6).map((c, idx) => {
        const liveCount = countsBySlug.get(c.slug) || c.productCount || 0;
        const liveDeals = dealSumBySlug.get(c.slug) || 0;
        const fallback = FALLBACK_CATEGORIES[idx % FALLBACK_CATEGORIES.length];
        const count = liveCount > 0 ? liveCount : fallback.count;
        const avgDeal = liveCount > 0 ? Math.round(liveDeals / liveCount) || fallback.avgDeal : fallback.avgDeal;
        return {
          name: c.name.split(' ')[0],
          fullName: c.name,
          slug: c.slug,
          count,
          avgDeal,
        };
      });
      return mapped;
    }

    return FALLBACK_CATEGORIES.map((c) => ({ ...c, fullName: c.name }));
  }, [categories, products]);

  const maxCatCount = useMemo(
    () => Math.max(1, ...categoryData.map((c) => c.count)),
    [categoryData]
  );

  // Build Price-Tier & Savings Trend dataset
  const tierData = useMemo(() => {
    const tiers = [
      { label: 'Under ₹999', query: '/products?maxPrice=999', count: 0, dealSum: 0, baseCount: 16, baseSavings: 28 },
      { label: '₹1k–₹5k', query: '/products?minPrice=1000&maxPrice=5000', count: 0, dealSum: 0, baseCount: 24, baseSavings: 22 },
      { label: '₹5k+', query: '/products?minPrice=5000', count: 0, dealSum: 0, baseCount: 14, baseSavings: 17 },
    ];

    for (const p of products) {
      const price = Number(p.finalPrice || p.discountPrice || p.price || 0);
      const off = discountPct(p);
      const idx = price < 1000 ? 0 : price <= 5000 ? 1 : 2;
      tiers[idx].count += 1;
      tiers[idx].dealSum += off;
    }

    return tiers.map((t) => {
      const hasLive = t.count > 0;
      const items = hasLive ? t.count : t.baseCount;
      const savings = hasLive ? Math.max(8, Math.round(t.dealSum / t.count)) : t.baseSavings;
      return {
        label: t.label,
        query: t.query,
        items,
        savings,
        score: items * 2 + savings,
      };
    });
  }, [products]);

  const activeCategory = categoryData[hoveredCat ?? selectedCat] || categoryData[0];
  const activeTier = tierData[activeTierIdx] || tierData[0];

  // SVG coordinates for the Price-Tier & Savings Trend Area/Sparkline Graph
  const svgW = 360;
  const svgH = 150;
  const padX = 36;
  const padY = 24;
  const maxScore = Math.max(1, ...tierData.map((t) => t.score));

  const points = tierData.map((t, idx) => {
    const x = padX + (idx * (svgW - padX * 2)) / Math.max(1, tierData.length - 1);
    const y = svgH - padY - ((t.score / maxScore) * (svgH - padY * 2));
    return { x, y, ...t, idx };
  });

  const linePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${svgH - padY} L ${points[0].x.toFixed(1)} ${svgH - padY} Z`;

  return (
    <section className="mt-12">
      {/* Section Header */}
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.22em] text-cyan-400">
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            <span>{spotlight?.badge || 'LIVE STORE & DEAL ANALYTICS'}</span>
          </span>
          <h2 className={`mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
            {spotlight?.title || 'Catalog Velocity & Savings Matrix'}
          </h2>
          <p className={`mt-1 max-w-2xl text-xs sm:text-sm ${isDark ? 'text-violet-200/80' : 'text-indigo-900/75'}`}>
            {spotlight?.desc || 'Click any category bar to inspect stock depth or scrub the price-tier curve for deal density.'}
          </p>
        </div>
        <HomeActionButton
          to={`/products?category=${activeCategory?.slug || ''}`}
          shape="angledRight"
          variant="cyan"
          size="xs"
          isDark={isDark}
        >
          <span>Filter: {activeCategory?.fullName || 'Catalog'}</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </HomeActionButton>
      </div>

      {/* Dual Analytics Grid */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* 1. Category Catalog & Deal Index Bar/Column Chart */}
        <div
          style={{ clipPath: HOME_CLIP_SHAPES.notchedCorner }}
          className="bg-gradient-to-br from-cyan-400/45 via-violet-500/40 to-fuchsia-500/40 p-[1.5px]"
        >
          <div
            style={{ clipPath: HOME_CLIP_SHAPES.notchedCorner }}
            className={`flex h-full flex-col justify-between p-5 sm:p-6 ${
              isDark ? 'bg-[#080d22]/95 text-cyan-100' : 'bg-white/95 text-indigo-950'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-cyan-400">
                  <BarChart3 className="h-4 w-4" />
                  <span>Category Catalog & Deal Index</span>
                </div>
                <div className={`mt-1 text-lg font-bold ${isDark ? 'text-violet-100' : 'text-indigo-950'}`}>
                  {activeCategory?.fullName}:{' '}
                  <span className="text-amber-400">{activeCategory?.count} SKUs</span>{' '}
                  <span className="text-xs font-semibold text-emerald-400">
                    (~{activeCategory?.avgDeal}% avg deal)
                  </span>
                </div>
              </div>
              <span
                style={{ clipPath: HOME_CLIP_SHAPES.skewTrigger }}
                className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
                  isDark ? 'bg-violet-500/20 text-violet-200' : 'bg-indigo-100 text-indigo-800'
                }`}
              >
                Click Bar to Select
              </span>
            </div>

            {/* Interactive Columns */}
            <div className="mt-6 grid grid-cols-6 items-end gap-2.5 sm:gap-3.5" style={{ height: 175 }}>
              {categoryData.map((cat, idx) => {
                const heightPct = Math.max(18, Math.round((cat.count / maxCatCount) * 100));
                const isSelected = (hoveredCat ?? selectedCat) === idx;
                return (
                  <button
                    key={cat.slug}
                    type="button"
                    onClick={() => setSelectedCat(idx)}
                    onMouseEnter={() => setHoveredCat(idx)}
                    onMouseLeave={() => setHoveredCat(null)}
                    className="group relative flex h-full flex-col items-center justify-end focus:outline-none"
                  >
                    {/* Hover/Active Tooltip */}
                    <div
                      className={`mb-1.5 px-1.5 py-0.5 text-[10px] font-bold transition-all duration-300 ${
                        isSelected
                          ? 'translate-y-0 opacity-100 text-amber-300'
                          : 'translate-y-1 opacity-70 text-cyan-300/80'
                      }`}
                    >
                      {cat.count}
                    </div>
                    <div className="relative flex w-full flex-1 items-end justify-center">
                      <motion.div
                        initial={{ height: '0%' }}
                        whileInView={{ height: `${heightPct}%` }}
                        viewport={{ once: true, amount: 0.3 }}
                        transition={{ duration: 0.75, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
                        style={{ clipPath: 'polygon(4px 0%, 100% 0%, 100% 100%, 0% 100%, 0% 4px)' }}
                        className={`w-full max-w-[38px] transition-all duration-300 ${
                          isSelected
                            ? 'bg-gradient-to-t from-cyan-500 via-sky-400 to-amber-300 shadow-[0_0_20px_rgba(34,211,238,0.45)]'
                            : isDark
                              ? 'bg-gradient-to-t from-violet-700/70 to-cyan-500/65 opacity-75 group-hover:opacity-100'
                              : 'bg-gradient-to-t from-indigo-500/75 to-cyan-400/80 opacity-80 group-hover:opacity-100'
                        }`}
                      />
                    </div>
                    <span
                      className={`mt-2 line-clamp-1 text-[10px] font-semibold tracking-wide transition-colors ${
                        isSelected
                          ? isDark ? 'text-cyan-200' : 'text-indigo-950'
                          : isDark ? 'text-violet-300/70' : 'text-indigo-800/70'
                      }`}
                    >
                      {cat.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 2. Price-Tier & Savings Trend Area/Sparkline Graph */}
        <div
          style={{ clipPath: HOME_CLIP_SHAPES.notchedCorner }}
          className="bg-gradient-to-br from-amber-400/45 via-rose-400/40 to-violet-500/45 p-[1.5px]"
        >
          <div
            style={{ clipPath: HOME_CLIP_SHAPES.notchedCorner }}
            className={`flex h-full flex-col justify-between p-5 sm:p-6 ${
              isDark ? 'bg-[#090c20]/95 text-cyan-100' : 'bg-white/95 text-indigo-950'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                  <TrendingUp className="h-4 w-4" />
                  <span>Price-Tier & Savings Trend</span>
                </div>
                <div className={`mt-1 text-lg font-bold ${isDark ? 'text-amber-100' : 'text-indigo-950'}`}>
                  {activeTier.label}:{' '}
                  <span className="text-emerald-400">{activeTier.savings}% avg savings</span>{' '}
                  <span className={`text-xs font-semibold ${isDark ? 'text-cyan-300/85' : 'text-indigo-700'}`}>
                    ({activeTier.items} featured picks)
                  </span>
                </div>
              </div>
              <HomeActionButton
                to={activeTier.query}
                shape="angledLeft"
                variant="amber"
                size="xs"
                isDark={isDark}
              >
                <span>Shop {activeTier.label}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </HomeActionButton>
            </div>

            {/* Interactive SVG Area / Sparkline Graph */}
            <div className="relative mt-4">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="h-[160px] w-full overflow-visible"
                role="img"
                aria-label="Price-tier and savings trend chart"
              >
                <defs>
                  <linearGradient id="homeSavingsArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.42" />
                    <stop offset="60%" stopColor="#ec4899" stopOpacity="0.16" />
                    <stop offset="100%" stopColor="#6366f1" stopOpacity="0.02" />
                  </linearGradient>
                  <linearGradient id="homeSavingsStroke" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#34d399" />
                    <stop offset="50%" stopColor="#fbbf24" />
                    <stop offset="100%" stopColor="#f472b6" />
                  </linearGradient>
                </defs>

                {/* Subtle Horizontal Grid Lines */}
                {[0.25, 0.55, 0.85].map((ratio) => {
                  const gy = padY + ratio * (svgH - padY * 2);
                  return (
                    <line
                      key={ratio}
                      x1={padX}
                      x2={svgW - padX}
                      y1={gy}
                      y2={gy}
                      stroke={isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(79, 70, 229, 0.14)'}
                      strokeDasharray="4 4"
                    />
                  );
                })}

                {/* Area Fill */}
                <motion.path
                  d={areaPath}
                  fill="url(#homeSavingsArea)"
                  initial={{ opacity: 0 }}
                  whileInView={{ opacity: 1 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ duration: 0.85, ease: 'easeOut' }}
                />

                {/* Animated Trend Line */}
                <motion.path
                  d={linePath}
                  fill="none"
                  stroke="url(#homeSavingsStroke)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0 }}
                  whileInView={{ pathLength: 1 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
                />

                {/* Interactive Scrubbing Nodes */}
                {points.map((pt) => {
                  const isActive = activeTierIdx === pt.idx;
                  return (
                    <g
                      key={pt.label}
                      className="cursor-pointer"
                      onMouseEnter={() => setActiveTierIdx(pt.idx)}
                      onClick={() => setActiveTierIdx(pt.idx)}
                    >
                      {isActive && (
                        <line
                          x1={pt.x}
                          x2={pt.x}
                          y1={pt.y}
                          y2={svgH - padY}
                          stroke="#fbbf24"
                          strokeOpacity="0.5"
                          strokeDasharray="3 3"
                        />
                      )}
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive ? 13 : 9}
                        fill={isActive ? 'rgba(251, 191, 36, 0.22)' : 'transparent'}
                      />
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive ? 6 : 4.5}
                        fill={isActive ? '#fbbf24' : '#38bdf8'}
                        stroke={isDark ? '#090c20' : '#ffffff'}
                        strokeWidth="2"
                      />
                      <text
                        x={pt.x}
                        y={pt.y - 12}
                        textAnchor="middle"
                        className="fill-amber-300 text-[10px] font-bold"
                      >
                        {pt.savings}% OFF
                      </text>
                      <text
                        x={pt.x}
                        y={svgH - 4}
                        textAnchor="middle"
                        className={`text-[11px] font-semibold ${
                          isActive
                            ? isDark ? 'fill-cyan-100' : 'fill-indigo-950'
                            : isDark ? 'fill-violet-300/75' : 'fill-indigo-800/70'
                        }`}
                      >
                        {pt.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Interactive Bracket Scrub Pills (Notched) */}
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {tierData.map((t, idx) => (
                <HomeActionButton
                  key={t.label}
                  onClick={() => setActiveTierIdx(idx)}
                  shape="skewTrigger"
                  variant={idx === 0 ? 'emerald' : idx === 1 ? 'amber' : 'rose'}
                  size="xs"
                  isDark={isDark}
                  active={activeTierIdx === idx}
                >
                  <span>{t.label}</span>
                  <span className="opacity-80">• {t.savings}%</span>
                </HomeActionButton>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
