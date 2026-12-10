import { useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import {
  Tags,
  Ticket,
  Star,
  Plus,
  Pencil,
  Trash2,
  ArrowUpRight,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import api, { errMsg } from '../../services/api';
import useFetch from '../../hooks/useFetch';
import { useTheme } from '../../context/ThemeContext';
import { Spinner } from '../../components/ui';
import { dateFmt, money } from '../../utils/helpers';
import { HomeActionButton, HOME_CLIP_SHAPES } from '../../components/home/HomeActionButton';
import {
  CommandPanel,
  CommandStatusBadge,
  CommandChartTooltip,
  CommandDataTable,
  hudInputCls,
  hudLabelCls,
} from '../../components/CommandHUD';

const CAT_COLORS = ['#22d3ee', '#8b5cf6', '#34d399', '#fbbf24', '#f472b6', '#38bdf8'];

export function AdminCategories() {
  const { isDark } = useTheme();
  const { data, loading, reload } = useFetch('/admin/categories');
  const [f, setF] = useState({ name: '' });

  const save = async (e) => {
    e.preventDefault();
    try {
      f._id ? await api.put(`/admin/categories/${f._id}`, f) : await api.post('/admin/categories', f);
      toast.success('Category synced');
      setF({ name: '' });
      reload();
    } catch (er) {
      toast.error(errMsg(er));
    }
  };

  const del = async (c) => {
    if (!confirm(`Purge category "${c.name}"?`)) return;
    try {
      await api.delete(`/admin/categories/${c._id}`);
      toast.success('Category purged');
      reload();
    } catch (er) {
      toast.error(errMsg(er));
    }
  };

  const categories = data?.categories || [];
  const chartData = useMemo(
    () =>
      categories
        .map((c) => ({ name: c.name, count: Number(c.productCount || 0) }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10),
    [categories]
  );

  if (loading) return <Spinner />;

  return (
    <div className="space-y-6">
      <CommandPanel variant="cyan" isDark={isDark} innerClassName="p-5 sm:p-6">
        <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-cyan-400">
          <Tags className="h-3.5 w-3.5" />
          <span>Taxonomy Command Grid</span>
        </div>
        <h1 className={`mt-1 text-2xl font-extrabold sm:text-3xl ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
          Categories ({categories.length})
        </h1>

        <form onSubmit={save} className="mt-4 flex flex-wrap gap-2">
          <input
            className={hudInputCls(isDark, 'max-w-sm')}
            placeholder="Category name"
            required
            value={f.name}
            onChange={(e) => setF({ ...f, name: e.target.value })}
          />
          <HomeActionButton type="submit" shape="angledRight" variant="emerald" size="sm" isDark={isDark}>
            <Plus className="h-4 w-4" />
            <span>{f._id ? 'Commit Update' : 'Deploy Category'}</span>
          </HomeActionButton>
          {f._id && (
            <HomeActionButton type="button" shape="angledLeft" variant="rose" size="sm" isDark={isDark} onClick={() => setF({ name: '' })}>
              <span>Cancel</span>
            </HomeActionButton>
          )}
        </form>
      </CommandPanel>

      {/* Category Density Chart */}
      <CommandPanel variant="violet" isDark={isDark} innerClassName="p-5">
        <h2 className={`mb-3 text-base font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
          Category Density &amp; SKU Distribution
        </h2>
        {chartData.length === 0 ? (
          <p className="py-10 text-center text-sm opacity-70">No categories yet.</p>
        ) : (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? 'rgba(34,211,238,0.1)' : 'rgba(99,102,241,0.12)'} vertical={false} />
                <XAxis dataKey="name" stroke={isDark ? '#a5f3fc' : '#312e81'} fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke={isDark ? '#c4b5fd' : '#4338ca'} fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip content={<CommandChartTooltip />} />
                <Bar dataKey="count" name="Products" radius={[6, 6, 0, 0]}>
                  {chartData.map((entry, idx) => (
                    <Cell key={entry.name} fill={CAT_COLORS[idx % CAT_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CommandPanel>

      {/* Chamfered Category Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((c, idx) => (
          <CommandPanel key={c._id} variant={idx % 2 === 0 ? 'cyan' : 'violet'} small isDark={isDark} innerClassName="p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className={`text-base font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>{c.name}</h3>
                <p className="mt-1 text-xs font-semibold text-cyan-400">{c.productCount || 0} products</p>
              </div>
              <HomeActionButton
                to={`/admin/products?category=${c._id}`}
                shape="skewTrigger"
                variant="cyan"
                size="xs"
                isDark={isDark}
              >
                <span>Inspect</span>
                <ArrowUpRight className="h-3 w-3" />
              </HomeActionButton>
            </div>
            <div className="mt-4 flex gap-2">
              <HomeActionButton type="button" shape="skewTrigger" variant="violet" size="xs" isDark={isDark} onClick={() => setF(c)}>
                <Pencil className="h-3 w-3" />
                <span>Edit</span>
              </HomeActionButton>
              <HomeActionButton type="button" shape="skewTrigger" variant="rose" size="xs" isDark={isDark} onClick={() => del(c)}>
                <Trash2 className="h-3 w-3" />
                <span>Purge Entry</span>
              </HomeActionButton>
            </div>
          </CommandPanel>
        ))}
      </div>
    </div>
  );
}

const blankC = { code: '', percent: 10, minOrder: 0, expiresAt: '', usageLimit: 0, active: true };

export function AdminCoupons() {
  const { isDark } = useTheme();
  const { data, loading, reload } = useFetch('/admin/coupons');
  const { data: analytics } = useFetch('/admin/analytics');
  const [f, setF] = useState(blankC);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const save = async (e) => {
    e.preventDefault();
    try {
      f._id ? await api.put(`/admin/coupons/${f._id}`, f) : await api.post('/admin/coupons', f);
      toast.success('Coupon issued');
      setF(blankC);
      reload();
    } catch (er) {
      toast.error(errMsg(er));
    }
  };

  const toggleActive = async (c) => {
    try {
      await api.put(`/admin/coupons/${c._id}`, { ...c, active: !c.active });
      toast.success(`Coupon ${c.code} ${!c.active ? 'activated' : 'paused'}`);
      reload();
    } catch (er) {
      toast.error(errMsg(er));
    }
  };

  const del = async (c) => {
    if (!confirm(`Purge coupon ${c.code}?`)) return;
    await api.delete(`/admin/coupons/${c._id}`);
    toast.success('Coupon purged');
    reload();
  };

  const coupons = data?.coupons || [];

  const couponChartData = useMemo(
    () =>
      coupons.map((c) => ({
        code: c.code,
        percent: Number(c.percent || 0),
        used: Number(c.used || 0),
      })),
    [coupons]
  );

  const columns = useMemo(
    () => [
      {
        accessorKey: 'code',
        header: 'Code',
        cell: ({ row }) => <span className="font-mono font-bold text-cyan-300">{row.original.code}</span>,
      },
      {
        accessorKey: 'percent',
        header: 'Discount',
        cell: ({ row }) => <span className="font-bold text-emerald-300">{row.original.percent}%</span>,
      },
      {
        accessorKey: 'minOrder',
        header: 'Min Cart',
        cell: ({ row }) => money(row.original.minOrder),
      },
      {
        accessorKey: 'expiresAt',
        header: 'Expires',
        cell: ({ row }) => dateFmt(row.original.expiresAt),
      },
      {
        accessorKey: 'used',
        header: 'Usage',
        cell: ({ row }) => {
          const c = row.original;
          return `${c.used || 0}${c.usageLimit ? ` / ${c.usageLimit}` : ' / ∞'}`;
        },
      },
      {
        id: 'status',
        header: 'Status',
        cell: ({ row }) => {
          const c = row.original;
          const live = c.active && new Date(c.expiresAt) > new Date();
          return (
            <button type="button" onClick={() => toggleActive(c)}>
              <CommandStatusBadge value={live ? 'Active' : 'Paused'} isDark={isDark} />
            </button>
          );
        },
      },
      {
        id: 'actions',
        header: 'Actions',
        enableSorting: false,
        cell: ({ row }) => {
          const c = row.original;
          return (
            <div className="flex gap-1.5">
              <HomeActionButton
                type="button"
                shape="skewTrigger"
                variant="cyan"
                size="xs"
                isDark={isDark}
                onClick={() => {
                  setF(c);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                <Pencil className="h-3 w-3" />
                <span>Edit</span>
              </HomeActionButton>
              <HomeActionButton type="button" shape="skewTrigger" variant="rose" size="xs" isDark={isDark} onClick={() => del(c)}>
                <Trash2 className="h-3 w-3" />
                <span>Purge Entry</span>
              </HomeActionButton>
            </div>
          );
        },
      },
    ],
    [isDark] // eslint-disable-line react-hooks/exhaustive-deps
  );

  if (loading) return <Spinner />;

  return (
    <div className="space-y-6">
      {/* Coupon Forge */}
      <CommandPanel variant="amber" isDark={isDark} innerClassName="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-amber-400">
              <Ticket className="h-3.5 w-3.5" />
              <span>Coupon Forge</span>
            </div>
            <h1 className={`mt-1 text-2xl font-extrabold sm:text-3xl ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
              Coupons ({coupons.length})
            </h1>
          </div>
          {f.code && (
            <div
              style={{ clipPath: HOME_CLIP_SHAPES.notchedCorner }}
              className={`border px-4 py-2 text-xs ${
                isDark ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200' : 'border-emerald-300 bg-emerald-50 text-emerald-800'
              }`}
            >
              Live Preview: <b className="font-mono">{f.code.toUpperCase()}</b> gives <b>{f.percent}% OFF</b> above{' '}
              <b>{money(f.minOrder || 0)}</b>
            </div>
          )}
        </div>

        <form onSubmit={save} className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div>
            <label className={hudLabelCls(isDark)}>Code</label>
            <input className={hudInputCls(isDark, 'uppercase')} required value={f.code} onChange={set('code')} />
          </div>
          <div>
            <label className={hudLabelCls(isDark)}>Discount %</label>
            <input type="number" min="1" max="90" className={hudInputCls(isDark)} required value={f.percent} onChange={set('percent')} />
          </div>
          <div>
            <label className={hudLabelCls(isDark)}>Min Order (₹)</label>
            <input type="number" min="0" className={hudInputCls(isDark)} value={f.minOrder} onChange={set('minOrder')} />
          </div>
          <div>
            <label className={hudLabelCls(isDark)}>Expiry</label>
            <input type="date" className={hudInputCls(isDark)} required value={f.expiresAt?.slice(0, 10) || ''} onChange={set('expiresAt')} />
          </div>
          <div>
            <label className={hudLabelCls(isDark)}>Usage Limit (0=∞)</label>
            <input type="number" min="0" className={hudInputCls(isDark)} value={f.usageLimit} onChange={set('usageLimit')} />
          </div>
          <div className="flex items-end gap-2">
            <label className="flex items-center gap-1.5 pb-2 text-xs font-semibold">
              <input type="checkbox" checked={f.active} onChange={set('active')} className="accent-emerald-400" /> Active
            </label>
            <HomeActionButton type="submit" shape="angledRight" variant="emerald" size="xs" isDark={isDark}>
              <span>{f._id ? 'Update' : 'Issue Coupon'}</span>
            </HomeActionButton>
          </div>
        </form>
      </CommandPanel>

      {/* Promo Discount & Usage Impact Chart */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <CommandPanel variant="violet" isDark={isDark} innerClassName="p-5">
          <h2 className={`mb-3 text-base font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
            Promo Discount &amp; Usage Impact Chart
          </h2>
          {couponChartData.length === 0 ? (
            <p className="py-10 text-center text-sm opacity-70">No coupons issued yet.</p>
          ) : (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={couponChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? 'rgba(34,211,238,0.1)' : 'rgba(99,102,241,0.12)'} vertical={false} />
                  <XAxis dataKey="code" stroke={isDark ? '#a5f3fc' : '#312e81'} fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke={isDark ? '#c4b5fd' : '#4338ca'} fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip content={<CommandChartTooltip />} />
                  <Bar dataKey="percent" name="Discount %" fill="#fbbf24" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="used" name="Redemptions" fill="#22d3ee" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CommandPanel>

        <CommandPanel variant="emerald" isDark={isDark} innerClassName="p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className={`text-base font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
                Coupon Lift &amp; AOV Impact
              </h2>
              <p className={`text-xs ${isDark ? 'text-violet-200/75' : 'text-indigo-700/80'}`}>
                Discounted vs. full-price Average Order Value &amp; volume
              </p>
            </div>
          </div>
          {!analytics?.couponLift?.comparison ? (
            <p className="py-10 text-center text-sm opacity-70">Loading coupon lift telemetry...</p>
          ) : (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={[
                    {
                      segment: 'Discounted',
                      aov: analytics.couponLift.comparison.discountedAOV || 0,
                      orders: analytics.couponLift.comparison.discountedOrders || 0,
                    },
                    {
                      segment: 'Full Price',
                      aov: analytics.couponLift.comparison.fullPriceAOV || 0,
                      orders: analytics.couponLift.comparison.fullPriceOrders || 0,
                    },
                  ]}
                  margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? 'rgba(34,211,238,0.1)' : 'rgba(99,102,241,0.12)'} vertical={false} />
                  <XAxis dataKey="segment" stroke={isDark ? '#a5f3fc' : '#312e81'} fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke={isDark ? '#c4b5fd' : '#4338ca'} fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip content={<CommandChartTooltip formatter={(v, name) => (name === 'AOV (₹)' ? money(v) : v)} />} />
                  <Bar dataKey="aov" name="AOV (₹)" fill="#34d399" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="orders" name="Orders" fill="#a78bfa" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CommandPanel>
      </div>

      <CommandPanel variant="cyan" isDark={isDark} innerClassName="p-5">
        <CommandDataTable data={coupons} columns={columns} searchable searchPlaceholder="Filter coupon code..." isDark={isDark} />
      </CommandPanel>
    </div>
  );
}

export function AdminReviews() {
  const { isDark } = useTheme();
  const { data, loading, reload } = useFetch('/admin/reviews');
  const { data: sentiment } = useFetch('/ai/reviews-summary');
  const [ratingFilter, setRatingFilter] = useState(0);
  const [approvedIds, setApprovedIds] = useState(() => new Set());

  const del = async (r) => {
    if (!confirm('Purge this review?')) return;
    await api.delete(`/admin/reviews/${r._id}`);
    toast.success('Review purged');
    reload();
  };

  const approveReview = (id) => {
    setApprovedIds((prev) => new Set(prev).add(id));
    toast.success('Review marked moderated & approved');
  };

  const reviews = data?.reviews || [];

  const ratingDist = useMemo(() => {
    const counts = [5, 4, 3, 2, 1].map((stars) => ({
      stars: `${stars}★`,
      rating: stars,
      count: reviews.filter((r) => Number(r.rating) === stars).length,
    }));
    return counts;
  }, [reviews]);

  const filteredReviews = useMemo(
    () => (ratingFilter === 0 ? reviews : reviews.filter((r) => Number(r.rating) === ratingFilter)),
    [reviews, ratingFilter]
  );

  if (loading) return <Spinner />;

  return (
    <div className="space-y-6">
      <CommandPanel variant="cyan" isDark={isDark} innerClassName="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-cyan-400">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Sentiment Telemetry</span>
            </div>
            <h1 className={`mt-1 text-2xl font-extrabold sm:text-3xl ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
              Reviews ({reviews.length})
            </h1>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[0, 5, 4, 3, 2, 1].map((s) => (
              <HomeActionButton
                key={s}
                type="button"
                shape="skewTrigger"
                variant={ratingFilter === s ? 'cyan' : 'violet'}
                size="xs"
                active={ratingFilter === s}
                isDark={isDark}
                onClick={() => setRatingFilter(s)}
              >
                <span>{s === 0 ? 'All' : `${s}★`}</span>
              </HomeActionButton>
            ))}
          </div>
        </div>
      </CommandPanel>

      {/* AI Review Sentiment & Issue Synthesizer */}
      {sentiment && (
        <CommandPanel variant="violet" isDark={isDark} innerClassName="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-violet-300">
                <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
                <span>AI Review Sentiment &amp; Issue Synthesizer</span>
              </div>
              <p className={`mt-1 text-sm font-semibold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
                {sentiment.executiveSummary}
              </p>
            </div>
            <CommandStatusBadge
              value={`${sentiment.mode === 'ai' ? 'AI' : 'Heuristic'} · ${sentiment.averageRating || 0}★ Avg`}
              isDark={isDark}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className={`rounded-xl border p-3 text-xs ${isDark ? 'border-emerald-400/25 bg-emerald-500/10 text-emerald-200' : 'border-emerald-300 bg-emerald-50 text-emerald-800'}`}>
              <div className="font-bold uppercase tracking-wider opacity-80">Positive (4★–5★)</div>
              <div className="mt-1 text-lg font-extrabold">{sentiment.sentimentSplit?.positive?.percent ?? 0}%</div>
            </div>
            <div className={`rounded-xl border p-3 text-xs ${isDark ? 'border-amber-400/25 bg-amber-500/10 text-amber-200' : 'border-amber-300 bg-amber-50 text-amber-800'}`}>
              <div className="font-bold uppercase tracking-wider opacity-80">Neutral (3★)</div>
              <div className="mt-1 text-lg font-extrabold">{sentiment.sentimentSplit?.neutral?.percent ?? 0}%</div>
            </div>
            <div className={`rounded-xl border p-3 text-xs ${isDark ? 'border-rose-400/25 bg-rose-500/10 text-rose-200' : 'border-rose-300 bg-rose-50 text-rose-800'}`}>
              <div className="font-bold uppercase tracking-wider opacity-80">Negative (1★–2★)</div>
              <div className="mt-1 text-lg font-extrabold">{sentiment.sentimentSplit?.negative?.percent ?? 0}%</div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-2 text-xs font-bold uppercase tracking-wider text-emerald-300">Top Praise Themes</div>
              <div className="flex flex-wrap gap-1.5">
                {(sentiment.topPraiseThemes || []).length === 0 ? (
                  <span className="text-xs opacity-65">No praise tags extracted yet.</span>
                ) : (
                  sentiment.topPraiseThemes.map((t) => (
                    <CommandStatusBadge key={t.key} value={`${t.label} (${t.hits})`} isDark={isDark} />
                  ))
                )}
              </div>
            </div>
            <div>
              <div className="mb-2 text-xs font-bold uppercase tracking-wider text-rose-300">Top Friction / Issue Themes</div>
              <div className="flex flex-wrap gap-1.5">
                {(sentiment.topComplaintThemes || []).length === 0 ? (
                  <span className="text-xs opacity-65">No recurring complaints detected.</span>
                ) : (
                  sentiment.topComplaintThemes.map((t) => (
                    <CommandStatusBadge key={t.key} value={`${t.label} (${t.hits})`} isDark={isDark} />
                  ))
                )}
              </div>
            </div>
          </div>
        </CommandPanel>
      )}

      {/* Rating Distribution Bar Chart (1★–5★) */}
      <CommandPanel variant="amber" isDark={isDark} innerClassName="p-5">
        <h2 className={`mb-3 text-base font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
          Rating Distribution (1★–5★)
        </h2>
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={ratingDist} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={isDark ? 'rgba(34,211,238,0.1)' : 'rgba(99,102,241,0.12)'} vertical={false} />
              <XAxis dataKey="stars" stroke={isDark ? '#fde68a' : '#312e81'} fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke={isDark ? '#c4b5fd' : '#4338ca'} fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip content={<CommandChartTooltip />} />
              <Bar dataKey="count" name="Reviews" fill="#fbbf24" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CommandPanel>

      {/* Review Stream */}
      <div className="space-y-3">
        {filteredReviews.map((r) => {
          const isApproved = approvedIds.has(r._id);
          return (
            <CommandPanel key={r._id} variant={isApproved ? 'emerald' : 'violet'} small isDark={isDark} innerClassName="flex flex-wrap items-start justify-between gap-4 p-4 text-sm">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`font-bold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
                    {r.product?.name || 'Product'}
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-amber-400">
                    {Array.from({ length: r.rating || 0 }).map((_, i) => (
                      <Star key={i} className="h-3.5 w-3.5 fill-amber-400" />
                    ))}
                  </span>
                  {isApproved && <CommandStatusBadge value="Active" isDark={isDark} />}
                </div>
                <p className={isDark ? 'text-violet-100/90' : 'text-indigo-900'}>
                  {r.comment || <i className="opacity-65">No comment</i>}
                </p>
                <div className="text-xs opacity-70">
                  {r.user?.name || 'Anonymous'} · {dateFmt(r.createdAt)}
                </div>
              </div>
              <div className="flex gap-2">
                {!isApproved && (
                  <HomeActionButton type="button" shape="skewTrigger" variant="emerald" size="xs" isDark={isDark} onClick={() => approveReview(r._id)}>
                    <CheckCircle2 className="h-3 w-3" />
                    <span>Moderate Review</span>
                  </HomeActionButton>
                )}
                <HomeActionButton type="button" shape="skewTrigger" variant="rose" size="xs" isDark={isDark} onClick={() => del(r)}>
                  <Trash2 className="h-3 w-3" />
                  <span>Purge Entry</span>
                </HomeActionButton>
              </div>
            </CommandPanel>
          );
        })}
        {filteredReviews.length === 0 && (
          <CommandPanel variant="cyan" small isDark={isDark} innerClassName="p-8 text-center text-sm opacity-75">
            No reviews match this filter.
          </CommandPanel>
        )}
      </div>
    </div>
  );
}
