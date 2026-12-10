import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  Package,
  Plus,
  Zap,
  Pencil,
  Trash2,
  Sparkles,
  ArrowLeft,
  Layers,
  X,
} from 'lucide-react';
import api, { errMsg, imgUrl, onImgError, runAiPricingAdvisor } from '../../services/api';
import useFetch from '../../hooks/useFetch';
import { useTheme } from '../../context/ThemeContext';
import { Spinner } from '../../components/ui';
import { money, discountPct } from '../../utils/helpers';
import { HomeActionButton, HOME_CLIP_SHAPES } from '../../components/home/HomeActionButton';
import {
  CommandPanel,
  CommandStatTile,
  CommandStatusBadge,
  CommandChartTooltip,
  CommandDataTable,
  hudInputCls,
  hudLabelCls,
} from '../../components/CommandHUD';

export function AdminProducts() {
  const { isDark } = useTheme();
  const [searchParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [category, setCategory] = useState(() => searchParams.get('category') || '');
  const [low, setLow] = useState('');
  const { data, loading, reload } = useFetch('/admin/products', { q, category, stock: low });
  const cats = useFetch('/admin/categories');
  const [pricingScan, setPricingScan] = useState(null);
  const [scanBusy, setScanBusy] = useState(false);

  const handlePricingScan = async () => {
    setScanBusy(true);
    try {
      const res = await runAiPricingAdvisor({ limit: 40 });
      setPricingScan(res);
      toast.success(`Pricing scan complete (${res.mode === 'ai' ? 'AI' : 'Heuristic'} mode)`);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setScanBusy(false);
    }
  };

  const products = data?.products || [];

  const restockSurge = async (p) => {
    try {
      const nextStock = Number(p.stock || 0) + 10;
      await api.put(`/admin/products/${p._id}`, { stock: nextStock });
      toast.success(`Restock Surge: ${p.name} -> ${nextStock} units`);
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const del = async (p) => {
    if (!confirm(`Purge "${p.name}"?`)) return;
    try {
      await api.delete(`/admin/products/${p._id}`);
      toast.success('Product purged');
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const healthChartData = useMemo(() => {
    if (!products.length) return [];
    const bands = [
      { band: 'Out (0)', count: 0, avgDiscount: 0, totalDisc: 0 },
      { band: 'Low (1-5)', count: 0, avgDiscount: 0, totalDisc: 0 },
      { band: 'Mid (6-25)', count: 0, avgDiscount: 0, totalDisc: 0 },
      { band: 'High (26+)', count: 0, avgDiscount: 0, totalDisc: 0 },
    ];
    for (const p of products) {
      const s = Number(p.stock || 0);
      const d = discountPct(p);
      const idx = s === 0 ? 0 : s <= 5 ? 1 : s <= 25 ? 2 : 3;
      bands[idx].count += 1;
      bands[idx].totalDisc += d;
    }
    return bands.map((b) => ({
      band: b.band,
      count: b.count,
      avgDiscount: b.count > 0 ? Math.round(b.totalDisc / b.count) : 0,
    }));
  }, [products]);

  const columns = useMemo(
    () => [
      {
        accessorKey: 'name',
        header: 'Product',
        cell: ({ row }) => {
          const p = row.original;
          return (
            <div className="flex items-center gap-3">
              <img
                src={imgUrl(p.images?.[0])}
                onError={onImgError}
                className="h-10 w-10 shrink-0 rounded-lg border border-cyan-400/20 object-contain p-0.5"
                alt={p.name}
              />
              <span className="max-w-[200px] truncate font-semibold">{p.name}</span>
            </div>
          );
        },
      },
      {
        id: 'category',
        accessorFn: (row) => row.category?.name || 'Uncategorized',
        header: 'Category',
      },
      {
        accessorKey: 'finalPrice',
        header: 'Price',
        cell: ({ row }) => {
          const p = row.original;
          return (
            <div>
              <span className="font-bold text-emerald-300">{money(p.finalPrice)}</span>
              {p.finalPrice < p.price && (
                <span className="ml-1.5 text-xs opacity-55 line-through">{money(p.price)}</span>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: 'stock',
        header: 'Stock',
        cell: ({ row }) => {
          const s = row.original.stock;
          return (
            <span className={`font-mono font-bold ${s <= 5 ? 'text-rose-400' : 'text-cyan-300'}`}>
              {s}
            </span>
          );
        },
      },
      {
        id: 'flags',
        header: 'Status',
        enableSorting: false,
        cell: ({ row }) => {
          const p = row.original;
          return (
            <div className="flex flex-wrap gap-1">
              {p.featured && <CommandStatusBadge value="Featured" isDark={isDark} />}
              {!p.active && <CommandStatusBadge value="Hidden" isDark={isDark} />}
              {p.active && !p.featured && <CommandStatusBadge value="Active" isDark={isDark} />}
            </div>
          );
        },
      },
      {
        id: 'actions',
        header: 'Actions',
        enableSorting: false,
        cell: ({ row }) => {
          const p = row.original;
          return (
            <div className="flex flex-wrap items-center gap-1.5 whitespace-nowrap">
              <HomeActionButton
                type="button"
                shape="skewTrigger"
                variant="emerald"
                size="xs"
                isDark={isDark}
                onClick={() => restockSurge(p)}
                title="Add +10 stock"
              >
                <Zap className="h-3 w-3" />
                <span>Restock Surge</span>
              </HomeActionButton>
              <HomeActionButton
                to={`/admin/products/${p._id}/edit`}
                shape="skewTrigger"
                variant="cyan"
                size="xs"
                isDark={isDark}
              >
                <Pencil className="h-3 w-3" />
                <span>Edit</span>
              </HomeActionButton>
              <HomeActionButton
                type="button"
                shape="skewTrigger"
                variant="rose"
                size="xs"
                isDark={isDark}
                onClick={() => del(p)}
              >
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

  const lowStockCount = products.filter((p) => p.stock <= 5).length;
  const discountedCount = products.filter((p) => discountPct(p) > 0).length;

  return (
    <div className="space-y-6">
      <CommandPanel variant="cyan" isDark={isDark} innerClassName="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-cyan-400">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Catalog Inventory Matrix</span>
            </div>
            <h1 className={`mt-1 text-2xl font-extrabold sm:text-3xl ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
              Products ({products.length})
            </h1>
          </div>
          <HomeActionButton to="/admin/products/new" shape="angledRight" variant="emerald" size="sm" isDark={isDark}>
            <Plus className="h-4 w-4" />
            <span>Deploy Product</span>
          </HomeActionButton>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <CommandStatTile label="Total SKUs" value={products.length} icon={Package} variant="cyan" isDark={isDark} />
          <CommandStatTile label="Low / Out of Stock" value={lowStockCount} icon={Zap} variant="amber" isDark={isDark} />
          <CommandStatTile label="Active Deals" value={discountedCount} icon={Layers} variant="violet" isDark={isDark} />
        </div>
      </CommandPanel>

      {/* Stock & Discount Health Chart */}
      <CommandPanel variant="violet" isDark={isDark} innerClassName="p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className={`text-base font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
              Stock &amp; Discount Health Chart
            </h2>
            <p className={`text-xs ${isDark ? 'text-violet-200/75' : 'text-indigo-700/80'}`}>
              SKU count by stock band vs. average discount %
            </p>
          </div>
        </div>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={healthChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={isDark ? 'rgba(34,211,238,0.1)' : 'rgba(99,102,241,0.12)'} vertical={false} />
              <XAxis dataKey="band" stroke={isDark ? '#a5f3fc' : '#312e81'} fontSize={11} tickLine={false} axisLine={false} />
              <YAxis yAxisId="left" stroke={isDark ? '#22d3ee' : '#4338ca'} fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
              <YAxis yAxisId="right" orientation="right" stroke="#fbbf24" fontSize={11} tickLine={false} axisLine={false} unit="%" />
              <Tooltip content={<CommandChartTooltip />} />
              <Bar yAxisId="left" dataKey="count" name="SKUs" fill="#22d3ee" radius={[6, 6, 0, 0]} />
              <Line yAxisId="right" type="monotone" dataKey="avgDiscount" name="Avg Discount %" stroke="#fbbf24" strokeWidth={2.5} dot={{ r: 4 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </CommandPanel>

      {/* AI Dynamic Pricing & Discount Advisor */}
      <CommandPanel variant="amber" isDark={isDark} innerClassName="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-amber-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>AI Dynamic Pricing &amp; Discount Advisor</span>
            </div>
            <h2 className={`mt-1 text-base font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
              Margin &amp; Velocity Optimization Engine
            </h2>
            <p className={`text-xs ${isDark ? 'text-violet-200/75' : 'text-indigo-700/80'}`}>
              Classifies SKUs into BOOST_DEAL, PROTECT_STOCK, BUNDLE_CANDIDATE &amp; OPTIMAL strategies.
            </p>
          </div>
          <HomeActionButton
            type="button"
            disabled={scanBusy}
            onClick={handlePricingScan}
            shape="angledRight"
            variant="amber"
            size="sm"
            isDark={isDark}
          >
            <Zap className="h-4 w-4" />
            <span>{scanBusy ? 'Scanning Catalog...' : 'Run AI Pricing Scan'}</span>
          </HomeActionButton>
        </div>

        {pricingScan && (
          <div className="space-y-3 border-t border-amber-400/20 pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className={`text-xs font-semibold ${isDark ? 'text-amber-100' : 'text-indigo-900'}`}>
                {pricingScan.summary?.executiveSummary}
              </p>
              <CommandStatusBadge
                value={`${pricingScan.mode === 'ai' ? 'AI' : 'Heuristic'} · ${pricingScan.summary?.totalEvaluated || 0} SKUs`}
                isDark={isDark}
              />
            </div>
            <div className="grid max-h-72 gap-3 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
              {(pricingScan.recommendations || [])
                .filter((r) => r.strategy !== 'OPTIMAL')
                .slice(0, 9)
                .map((rec) => (
                  <div
                    key={rec.productId}
                    className={`flex flex-col justify-between rounded-xl border p-3 text-xs ${
                      isDark ? 'border-cyan-400/20 bg-slate-900/75' : 'border-indigo-200 bg-indigo-50/70'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="line-clamp-1 font-bold text-cyan-200">{rec.name}</span>
                        <CommandStatusBadge
                          value={
                            rec.strategy === 'BOOST_DEAL'
                              ? 'Pending'
                              : rec.strategy === 'PROTECT_STOCK'
                                ? 'Blocked'
                                : 'Featured'
                          }
                          isDark={isDark}
                        />
                      </div>
                      <div className="mt-1 font-mono text-[10px] uppercase tracking-wider text-amber-300">
                        {rec.strategy} · {rec.impact}
                      </div>
                      <p className="mt-1.5 opacity-80">{rec.rationale}</p>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-cyan-400/15 pt-2">
                      <div>
                        <span className="opacity-70">Suggested: </span>
                        <strong className="text-emerald-300">
                          {rec.suggestedDiscountPrice > 0 ? money(rec.suggestedDiscountPrice) : money(rec.price)}
                        </strong>
                        <span className="ml-1 text-[10px] text-amber-300">({rec.suggestedDiscountPercent}% off)</span>
                      </div>
                      <HomeActionButton
                        to={`/admin/products/${rec.productId}/edit?suggestedDiscountPrice=${rec.suggestedDiscountPrice}`}
                        shape="skewTrigger"
                        variant="cyan"
                        size="xs"
                        isDark={isDark}
                      >
                        <span>Prefill</span>
                      </HomeActionButton>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}
      </CommandPanel>

      {/* Filters & @tanstack/react-table */}
      <CommandPanel variant="cyan" isDark={isDark} innerClassName="p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <input
            className={hudInputCls(isDark, 'max-w-xs text-xs')}
            placeholder="Search SKU or name…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <select
            className={hudInputCls(isDark, 'max-w-[210px] text-xs')}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">All categories</option>
            {cats.data?.categories.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>
          <label className={`flex items-center gap-2 text-xs font-semibold ${isDark ? 'text-amber-200' : 'text-amber-800'}`}>
            <input
              type="checkbox"
              checked={low === 'low'}
              onChange={(e) => setLow(e.target.checked ? 'low' : '')}
              className="accent-amber-400"
            />
            Low stock only
          </label>
        </div>

        {loading ? (
          <Spinner />
        ) : (
          <CommandDataTable
            data={products}
            columns={columns}
            emptyMessage="No products match your current filter."
            isDark={isDark}
          />
        )}
      </CommandPanel>
    </div>
  );
}

const blank = {
  name: '',
  description: '',
  category: '',
  price: '',
  discountPrice: '',
  stock: '',
  featured: false,
  active: true,
  images: [],
  specifications: [],
};

export function ProductForm() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const nav = useNavigate();
  const { isDark } = useTheme();
  const cats = useFetch('/admin/categories');
  const [f, setF] = useState(blank);
  const [loading, setLoading] = useState(!!id);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (id) {
      const suggested = searchParams.get('suggestedDiscountPrice');
      api
        .get(`/admin/products/${id}`)
        .then((r) => {
          const next = { ...blank, ...r.data.product };
          if (suggested !== null && suggested !== '') {
            next.discountPrice = Number(suggested);
          }
          setF(next);
        })
        .catch((e) => toast.error(errMsg(e)))
        .finally(() => setLoading(false));
    }
  }, [id, searchParams]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const upload = async (e) => {
    const files = [...e.target.files];
    if (!files.length) return;
    const fd = new FormData();
    files.forEach((x) => fd.append('images', x));
    try {
      const { data } = await api.post('/admin/upload', fd);
      setF((p) => ({ ...p, images: [...p.images, ...data.urls] }));
      toast.success('Images uploaded');
    } catch (er) {
      toast.error(errMsg(er));
    }
    e.target.value = '';
  };

  const spec = (i, k, v) =>
    setF({ ...f, specifications: f.specifications.map((s, j) => (j === i ? { ...s, [k]: v } : s)) });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      id ? await api.put(`/admin/products/${id}`, f) : await api.post('/admin/products', f);
      toast.success('Product saved');
      nav('/admin/products');
    } catch (er) {
      toast.error(errMsg(er));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Spinner />;

  const previewPrice = Number(f.discountPrice) > 0 && Number(f.discountPrice) < Number(f.price)
    ? Number(f.discountPrice)
    : Number(f.price || 0);

  return (
    <form onSubmit={submit} className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className={`text-2xl font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
          {id ? 'Edit Product' : 'Deploy New Product'}
        </h1>
        <HomeActionButton type="button" onClick={() => nav('/admin/products')} shape="angledLeft" variant="violet" size="xs" isDark={isDark}>
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Catalog</span>
        </HomeActionButton>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-4">
          <CommandPanel variant="cyan" isDark={isDark} innerClassName="space-y-4 p-5">
            <div>
              <label className={hudLabelCls(isDark)}>Name</label>
              <input className={hudInputCls(isDark)} required value={f.name} onChange={set('name')} />
            </div>
            <div>
              <label className={hudLabelCls(isDark)}>Description</label>
              <textarea className={hudInputCls(isDark)} rows="4" required value={f.description} onChange={set('description')} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className={hudLabelCls(isDark)}>Category</label>
                <select className={hudInputCls(isDark)} required value={f.category?._id || f.category} onChange={set('category')}>
                  <option value="">Select…</option>
                  {cats.data?.categories.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={hudLabelCls(isDark)}>Stock</label>
                <input type="number" min="0" className={hudInputCls(isDark)} required value={f.stock} onChange={set('stock')} />
              </div>
              <div>
                <label className={hudLabelCls(isDark)}>Price (₹)</label>
                <input type="number" min="0" step="0.01" className={hudInputCls(isDark)} required value={f.price} onChange={set('price')} />
              </div>
              <div>
                <label className={hudLabelCls(isDark)}>Discount price (₹, optional)</label>
                <input type="number" min="0" step="0.01" className={hudInputCls(isDark)} value={f.discountPrice} onChange={set('discountPrice')} />
              </div>
            </div>
            <div className="flex flex-wrap gap-6 text-sm">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={f.featured} onChange={set('featured')} className="accent-cyan-400" /> Featured
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={f.active} onChange={set('active')} className="accent-cyan-400" /> Visible in store
              </label>
            </div>
          </CommandPanel>

          <CommandPanel variant="violet" isDark={isDark} innerClassName="space-y-3 p-5">
            <label className={hudLabelCls(isDark)}>Images (first image is primary)</label>
            <div className="flex flex-wrap gap-3">
              {f.images.map((u, i) => (
                <div key={u} className="relative">
                  <img src={imgUrl(u)} onError={onImgError} className="h-20 w-20 rounded-lg border border-cyan-400/25 object-cover" alt="" />
                  <button
                    type="button"
                    onClick={() => setF({ ...f, images: f.images.filter((_, j) => j !== i) })}
                    className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-rose-500 text-xs text-white"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
            <input type="file" accept="image/*" multiple onChange={upload} className="text-xs" />
            <div className="flex gap-2">
              <input id="imgurl" className={hudInputCls(isDark, 'text-xs')} placeholder="…or paste an image URL" />
              <HomeActionButton
                type="button"
                shape="skewTrigger"
                variant="cyan"
                size="xs"
                isDark={isDark}
                onClick={() => {
                  const el = document.getElementById('imgurl');
                  if (el?.value.trim()) {
                    setF({ ...f, images: [...f.images, el.value.trim()] });
                    el.value = '';
                  }
                }}
              >
                <span>Add</span>
              </HomeActionButton>
            </div>
          </CommandPanel>

          <CommandPanel variant="violet" isDark={isDark} innerClassName="space-y-2 p-5">
            <label className={hudLabelCls(isDark)}>Specifications</label>
            {f.specifications.map((s, i) => (
              <div key={i} className="flex gap-2">
                <input className={hudInputCls(isDark, 'text-xs')} placeholder="Name" value={s.key} onChange={(e) => spec(i, 'key', e.target.value)} />
                <input className={hudInputCls(isDark, 'text-xs')} placeholder="Value" value={s.value} onChange={(e) => spec(i, 'value', e.target.value)} />
                <button
                  type="button"
                  className="text-rose-400 hover:text-rose-300"
                  onClick={() => setF({ ...f, specifications: f.specifications.filter((_, j) => j !== i) })}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
            <HomeActionButton
              type="button"
              shape="skewTrigger"
              variant="violet"
              size="xs"
              isDark={isDark}
              onClick={() => setF({ ...f, specifications: [...f.specifications, { key: '', value: '' }] })}
            >
              <span>+ Add Specification</span>
            </HomeActionButton>
          </CommandPanel>

          <div className="flex gap-3">
            <HomeActionButton type="submit" disabled={busy} shape="chamferedHex" variant="emerald" size="md" isDark={isDark}>
              <span>{busy ? 'Deploying...' : 'Deploy Product'}</span>
            </HomeActionButton>
            <HomeActionButton type="button" shape="angledLeft" variant="rose" size="md" isDark={isDark} onClick={() => nav('/admin/products')}>
              <span>Cancel</span>
            </HomeActionButton>
          </div>
        </div>

        {/* Live Card Preview */}
        <aside className="space-y-3 lg:sticky lg:top-6 lg:h-fit">
          <CommandPanel variant="emerald" isDark={isDark} innerClassName="p-4 space-y-3">
            <div className="text-[11px] font-bold uppercase tracking-widest text-emerald-400">
              Live Showroom Preview
            </div>
            <div
              style={{ clipPath: HOME_CLIP_SHAPES.notchedCorner }}
              className={`h-40 w-full overflow-hidden border p-2 ${
                isDark ? 'border-cyan-400/20 bg-slate-900' : 'border-indigo-200 bg-indigo-50'
              }`}
            >
              <img src={imgUrl(f.images?.[0])} onError={onImgError} alt={f.name || 'Preview'} className="h-full w-full object-contain" />
            </div>
            <div className="font-bold">{f.name || 'Untitled Hardware'}</div>
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-extrabold text-emerald-300">{money(previewPrice)}</span>
              {Number(f.discountPrice) > 0 && Number(f.discountPrice) < Number(f.price) && (
                <span className="text-xs opacity-60 line-through">{money(f.price)}</span>
              )}
            </div>
            <div className="flex gap-2">
              <CommandStatusBadge value={Number(f.stock || 0) > 0 ? `${f.stock} In Stock` : 'Out of Stock'} isDark={isDark} />
              {f.featured && <CommandStatusBadge value="Featured" isDark={isDark} />}
            </div>
          </CommandPanel>
        </aside>
      </div>
    </form>
  );
}
