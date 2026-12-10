import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import confetti from 'canvas-confetti';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from 'recharts';
import {
  Trash2,
  ShoppingBag,
  Tag,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Truck,
  Check,
  X,
  Sparkles,
  Zap,
  AlertTriangle,
  Rocket,
  Minus,
  Plus,
} from 'lucide-react';
import api, { errMsg, imgUrl, onImgError, runAiCartRescue } from '../services/api';
import useFetch from '../hooks/useFetch';
import { useShop } from '../context/ShopContext';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { money, discountPct } from '../utils/helpers';
import { HomeActionButton, HOME_CLIP_SHAPES } from '../components/home/HomeActionButton';
import {
  CommandPanel,
  CommandStatusBadge,
  CommandChartTooltip,
  hudInputCls,
  hudLabelCls,
} from '../components/CommandHUD';

const PROMO_VAULT_PRESETS = [
  { code: 'WELCOME10', label: 'WELCOME10', hint: 'Starter Boost' },
  { code: 'SAVE15', label: 'SAVE15', hint: 'Command Deal' },
  { code: 'TECH20', label: 'TECH20', hint: 'Power Drop' },
];

export default function Cart() {
  const { cart, setQty, removeFromCart, addToCart } = useShop();
  const { user } = useAuth();
  const { isDark } = useTheme();
  const nav = useNavigate();

  const { data: settingsData } = useFetch('/settings');
  const freeShippingThreshold = Number(settingsData?.settings?.freeShippingAbove ?? 999) || 999;

  const [sum, setSum] = useState(null);
  const [err, setErr] = useState('');
  const [code, setCode] = useState('');
  const [applied, setApplied] = useState('');
  const [applying, setApplying] = useState(false);
  const [rescue, setRescue] = useState(null);

  const prevUnlockedRef = useRef(false);

  const itemsPayload = cart.map((i) => ({ product: i.product._id, qty: i.qty }));

  useEffect(() => {
    if (!cart.length) {
      setSum(null);
      prevUnlockedRef.current = false;
      return;
    }
    let cancelled = false;
    api
      .post('/orders/preview', {
        items: itemsPayload,
        couponCode: applied || undefined,
      })
      .then((r) => {
        if (!cancelled) {
          setSum(r.data);
          setErr('');
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setErr(errMsg(e));
          if (applied) setApplied('');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [cart, applied]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!cart.length) {
      setRescue(null);
      return;
    }
    let cancelled = false;
    runAiCartRescue({
      items: cart.map((i) => ({ productId: i.product._id, qty: i.qty })),
      couponCode: applied || undefined,
    })
      .then((res) => {
        if (!cancelled) setRescue(res);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [cart, applied]);

  const mrp = useMemo(
    () => cart.reduce((s, i) => s + (i.product.price || 0) * i.qty, 0),
    [cart]
  );
  const itemCount = useMemo(
    () => cart.reduce((s, i) => s + i.qty, 0),
    [cart]
  );
  const effectiveSubtotal =
    sum?.subtotal ??
    cart.reduce((s, i) => s + (i.product.finalPrice || i.product.price || 0) * i.qty, 0);
  const shippingProgress = Math.min(100, Math.round((effectiveSubtotal / freeShippingThreshold) * 100));
  const freeShippingUnlocked = effectiveSubtotal >= freeShippingThreshold;
  const remainingForFree = Math.max(0, freeShippingThreshold - effectiveSubtotal);

  useEffect(() => {
    if (cart.length > 0 && freeShippingUnlocked && !prevUnlockedRef.current) {
      prevUnlockedRef.current = true;
      const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
      if (!prefersReducedMotion) {
        confetti({
          particleCount: 55,
          spread: 65,
          origin: { y: 0.72 },
          colors: ['#22d3ee', '#a78bfa', '#34d399', '#fbbf24'],
        });
      }
    } else if (!freeShippingUnlocked) {
      prevUnlockedRef.current = false;
    }
  }, [freeShippingUnlocked, cart.length]);

  const applyPromoCode = async (targetCode) => {
    const trimmed = (targetCode ?? code).trim().toUpperCase();
    if (!trimmed || applying) return;
    setApplying(true);
    try {
      const r = await api.post('/orders/preview', {
        items: itemsPayload,
        couponCode: trimmed,
      });
      setSum(r.data);
      setApplied(trimmed);
      setCode(trimmed);
      setErr('');
      toast.success(`Promo ${trimmed} locked in`);
    } catch (er) {
      toast.error(errMsg(er));
    } finally {
      setApplying(false);
    }
  };

  const handleApplyCoupon = (e) => {
    e.preventDefault();
    applyPromoCode(code);
  };

  const savingsChartData = useMemo(() => {
    const productSavings = sum ? Math.max(0, mrp - sum.subtotal) : 0;
    const promoSavings = sum?.discount || 0;
    const totalSavings = productSavings + promoSavings;
    const finalPayable = sum?.total ?? effectiveSubtotal;

    return [
      { name: 'MRP', value: Math.max(0, mrp), fill: '#8b5cf6' },
      { name: 'Savings', value: Math.max(0, totalSavings), fill: '#34d399' },
      { name: 'Payable', value: Math.max(0, finalPayable), fill: '#22d3ee' },
    ];
  }, [mrp, sum, effectiveSubtotal]);

  const highQtyItems = cart.filter((i) => i.qty >= 3);
  const highValueCart = effectiveSubtotal >= 15000;

  if (!cart.length) {
    return (
      <div className="pb-28 pt-6">
        <CommandPanel variant="violet" isDark={isDark} className="mx-auto max-w-lg" innerClassName="p-8 sm:p-10 text-center">
          <div
            style={{ clipPath: HOME_CLIP_SHAPES.chamferedHex }}
            className={`mx-auto flex h-20 w-20 items-center justify-center ${
              isDark
                ? 'border border-cyan-400/35 bg-cyan-500/15 text-cyan-300'
                : 'border border-indigo-300 bg-indigo-100 text-indigo-700'
            }`}
          >
            <ShoppingBag className="h-9 w-9" />
          </div>
          <h1 className={`mt-5 text-2xl font-extrabold tracking-tight ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
            Cargo Bay Empty
          </h1>
          <p className={`mt-2 text-sm ${isDark ? 'text-violet-200/80' : 'text-indigo-700/80'}`}>
            No hardware or drops staged in your cart yet. Explore the Command Showroom to load your first item.
          </p>
          <div className="mt-6 flex justify-center">
            <HomeActionButton to="/products" shape="angledRight" variant="cyan" size="md" isDark={isDark}>
              <span>← Back to Showroom</span>
              <ArrowRight className="h-4 w-4" />
            </HomeActionButton>
          </div>
        </CommandPanel>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-28">
      <CommandPanel variant="cyan" isDark={isDark} innerClassName="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-cyan-400">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Command Cart Telemetry</span>
            </div>
            <h1 className={`mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
              Active Loadout ({itemCount} {itemCount === 1 ? 'Unit' : 'Units'})
            </h1>
            <p className={`mt-1 text-xs sm:text-sm ${isDark ? 'text-violet-200/80' : 'text-indigo-700/80'}`}>
              Verify quantities, lock promo codes, and monitor your free-shipping reactor before launch.
            </p>
          </div>

          <HomeActionButton to="/products" shape="angledLeft" variant="violet" size="sm" isDark={isDark}>
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>← Back to Showroom</span>
          </HomeActionButton>
        </div>

        {/* ₹999 Free-Shipping Reactor */}
        <div
          className={`mt-5 rounded-xl border p-4 ${
            isDark ? 'border-cyan-400/20 bg-slate-900/70' : 'border-indigo-200 bg-indigo-50/70'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <div className="flex items-center gap-2 font-bold">
              <Truck className={`h-4 w-4 ${freeShippingUnlocked ? 'text-emerald-400' : 'text-cyan-400'}`} />
              <span className={freeShippingUnlocked ? 'text-emerald-300' : isDark ? 'text-cyan-100' : 'text-indigo-950'}>
                {freeShippingUnlocked
                  ? `Free-Shipping Reactor Charged! (Above ${money(freeShippingThreshold)})`
                  : `Add ${money(remainingForFree)} more to charge Free Shipping (${money(freeShippingThreshold)})`}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className={`font-mono text-xs font-bold ${freeShippingUnlocked ? 'text-emerald-300' : 'text-amber-300'}`}>
                {shippingProgress}%
              </span>
              {!freeShippingUnlocked && (
                <HomeActionButton to="/products" shape="skewTrigger" variant="amber" size="xs" isDark={isDark}>
                  <Zap className="h-3 w-3" />
                  <span>Boost Free Shipping</span>
                </HomeActionButton>
              )}
            </div>
          </div>

          <div className={`mt-2.5 h-2.5 w-full overflow-hidden rounded-full ${isDark ? 'bg-slate-950' : 'bg-indigo-200/70'}`}>
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${shippingProgress}%` }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              className={`h-full rounded-full ${
                freeShippingUnlocked
                  ? 'bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 shadow-[0_0_12px_rgba(52,211,153,0.7)]'
                  : 'bg-gradient-to-r from-cyan-400 via-violet-400 to-amber-300'
              }`}
            />
          </div>
        </div>

        {(highQtyItems.length > 0 || highValueCart) && (
          <div className="mt-3 flex flex-wrap gap-2">
            {highQtyItems.length > 0 && (
              <span
                style={{ clipPath: HOME_CLIP_SHAPES.skewTrigger }}
                className={`inline-flex items-center gap-1.5 border px-3 py-1 text-xs font-semibold ${
                  isDark
                    ? 'border-amber-400/35 bg-amber-500/10 text-amber-200'
                    : 'border-amber-300 bg-amber-50 text-amber-800'
                }`}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                High-Quantity Alert: {highQtyItems.map((i) => `${i.product.name} (×${i.qty})`).join(', ')}
              </span>
            )}
            {highValueCart && (
              <span
                style={{ clipPath: HOME_CLIP_SHAPES.skewTrigger }}
                className={`inline-flex items-center gap-1.5 border px-3 py-1 text-xs font-semibold ${
                  isDark
                    ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200'
                    : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Priority Insured Dispatch Eligible ({money(effectiveSubtotal)})
              </span>
            )}
          </div>
        )}
      </CommandPanel>

      <div className="grid gap-6 lg:grid-cols-[1fr_390px]">
        <div className="space-y-4">
          <AnimatePresence>
            {cart.map(({ product: p, qty }) => {
              const off = discountPct(p);
              const stockStatus =
                p.stock > 5 ? 'In Stock' : p.stock > 0 ? `Only ${p.stock} left` : 'Out of Stock';

              return (
                <motion.div
                  key={p._id}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -24 }}
                  transition={{ duration: 0.4 }}
                >
                  <CommandPanel variant="violet" small isDark={isDark} innerClassName="p-4 sm:p-5">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                      <Link
                        to={`/products/${p.slug}`}
                        style={{ clipPath: HOME_CLIP_SHAPES.notchedCorner }}
                        className={`h-24 w-24 shrink-0 overflow-hidden border p-1.5 ${
                          isDark ? 'border-cyan-400/25 bg-slate-900/90' : 'border-indigo-200 bg-indigo-50/70'
                        }`}
                      >
                        <img
                          src={imgUrl(p.images?.[0])}
                          onError={onImgError}
                          alt={p.name}
                          className="h-full w-full object-contain transition duration-500 hover:scale-105"
                        />
                      </Link>

                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          {p.category?.name && (
                            <span className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-cyan-300' : 'text-indigo-700'}`}>
                              {p.category.name}
                            </span>
                          )}
                          <CommandStatusBadge
                            value={p.stock > 5 ? 'Active' : p.stock > 0 ? 'Pending' : 'Blocked'}
                            isDark={isDark}
                            className="text-[10px]"
                          />
                          <span className={`text-[11px] font-medium ${isDark ? 'text-violet-200/75' : 'text-indigo-700/80'}`}>
                            {stockStatus}
                          </span>
                        </div>

                        <Link
                          to={`/products/${p.slug}`}
                          className={`block truncate text-base font-bold transition ${
                            isDark ? 'text-cyan-100 hover:text-cyan-300' : 'text-indigo-950 hover:text-indigo-600'
                          }`}
                        >
                          {p.name}
                        </Link>

                        <div className="flex flex-wrap items-baseline gap-2 text-sm">
                          <span className={`font-bold ${isDark ? 'text-emerald-200' : 'text-emerald-700'}`}>
                            {money(p.finalPrice)} each
                          </span>
                          {off > 0 && (
                            <>
                              <span className="text-xs text-violet-300/60 line-through">{money(p.price)}</span>
                              <CommandStatusBadge value={`${off}% OFF`} isDark={isDark} />
                            </>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          <div
                            style={{ clipPath: HOME_CLIP_SHAPES.skewTrigger }}
                            className={`inline-flex items-center border ${
                              isDark
                                ? 'border-cyan-400/30 bg-slate-900/90 text-cyan-100'
                                : 'border-indigo-300 bg-indigo-50 text-indigo-950'
                            }`}
                          >
                            <button
                              type="button"
                              aria-label={`Decrease quantity for ${p.name}`}
                              disabled={qty <= 1}
                              onClick={() => setQty(p._id, qty - 1)}
                              className="px-3 py-1.5 transition hover:bg-cyan-400/15 disabled:opacity-35"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-9 text-center font-mono text-sm font-bold">{qty}</span>
                            <button
                              type="button"
                              aria-label={`Increase quantity for ${p.name}`}
                              disabled={qty >= (p.stock || 1)}
                              onClick={() => setQty(p._id, qty + 1)}
                              className="px-3 py-1.5 transition hover:bg-cyan-400/15 disabled:opacity-35"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <HomeActionButton
                            type="button"
                            onClick={() => removeFromCart(p._id)}
                            ariaLabel={`Eject ${p.name}`}
                            shape="skewTrigger"
                            variant="rose"
                            size="xs"
                            isDark={isDark}
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Eject Item</span>
                          </HomeActionButton>
                        </div>
                      </div>

                      <div className="flex items-center justify-between border-t border-cyan-400/15 pt-3 sm:block sm:border-t-0 sm:pt-0 sm:text-right">
                        <span className={`text-xs sm:hidden ${isDark ? 'text-violet-300/75' : 'text-indigo-700'}`}>
                          Line Total
                        </span>
                        <div className={`text-lg font-extrabold ${isDark ? 'text-cyan-200' : 'text-indigo-950'}`}>
                          {money(p.finalPrice * qty)}
                        </div>
                      </div>
                    </div>
                  </CommandPanel>
                </motion.div>
              );
            })}
          </AnimatePresence>

          {/* AI ₹999 Free-Shipping & Cart Rescue */}
          {rescue && (
            <CommandPanel variant="amber" isDark={isDark} innerClassName="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-amber-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>AI Free-Shipping &amp; Cart Rescue</span>
                  </div>
                  <h3 className={`mt-0.5 text-base font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
                    {rescue.freeShippingUnlocked
                      ? `Free ₹${rescue.shippingCharge} Shipping Unlocked`
                      : `Bridge ${money(rescue.amountToFreeShipping)} to Unlock Free ₹${rescue.shippingCharge} Shipping`}
                  </h3>
                </div>
                {rescue.bestCoupon && !applied && (
                  <HomeActionButton
                    type="button"
                    shape="skewTrigger"
                    variant="emerald"
                    size="xs"
                    isDark={isDark}
                    onClick={() => applyPromoCode(rescue.bestCoupon.code)}
                  >
                    <span>Apply {rescue.bestCoupon.code} ({rescue.bestCoupon.percent}% Off)</span>
                  </HomeActionButton>
                )}
              </div>

              {rescue.warnings?.length > 0 && (
                <div className="space-y-1.5">
                  {rescue.warnings.map((w, idx) => (
                    <div
                      key={idx}
                      className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                        isDark ? 'border-amber-400/30 bg-amber-500/10 text-amber-200' : 'border-amber-300 bg-amber-50 text-amber-800'
                      }`}
                    >
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>{w}</span>
                    </div>
                  ))}
                </div>
              )}

              {rescue.recommendations?.length > 0 && (
                <div className="grid gap-3 pt-1 sm:grid-cols-2">
                  {rescue.recommendations.map((p) => (
                    <div
                      key={p._id}
                      className={`flex items-center justify-between gap-3 rounded-xl border p-2.5 text-xs ${
                        isDark ? 'border-cyan-400/20 bg-slate-900/75' : 'border-indigo-200 bg-indigo-50/70'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <img
                          src={imgUrl(p.images?.[0])}
                          onError={onImgError}
                          alt={p.name}
                          className="h-11 w-11 shrink-0 rounded-lg border border-cyan-400/20 object-contain p-0.5"
                        />
                        <div className="min-w-0">
                          <Link
                            to={`/product/${p.slug || p._id}`}
                            className={`line-clamp-1 font-bold hover:text-cyan-300 ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}
                          >
                            {p.name}
                          </Link>
                          <div className="font-bold text-emerald-400">{money(p.finalPrice || p.price)}</div>
                          <div className="truncate text-[10px] opacity-75">{p.reason}</div>
                        </div>
                      </div>
                      <HomeActionButton
                        type="button"
                        shape="skewTrigger"
                        variant="amber"
                        size="xs"
                        isDark={isDark}
                        onClick={() => addToCart(p, 1)}
                      >
                        <Plus className="h-3 w-3" />
                        <span>Bridge</span>
                      </HomeActionButton>
                    </div>
                  ))}
                </div>
              )}
            </CommandPanel>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-20 lg:h-fit">
          <CommandPanel variant="cyan" isDark={isDark} innerClassName="p-5 space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <h2 className={`text-lg font-extrabold tracking-tight ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
                Command Summary
              </h2>
              <CommandStatusBadge value={`${itemCount} Units`} isDark={isDark} />
            </div>

            {err && (
              <div className="rounded-lg border border-rose-400/40 bg-rose-500/10 p-3 text-xs text-rose-300">
                {err}
              </div>
            )}

            <div
              className={`rounded-xl border p-3 ${
                isDark ? 'border-cyan-400/20 bg-slate-900/60' : 'border-indigo-200 bg-indigo-50/50'
              }`}
            >
              <p className={`mb-2 text-[11px] font-bold uppercase tracking-wider ${isDark ? 'text-violet-200' : 'text-indigo-800'}`}>
                MRP vs. Savings vs. Payable
              </p>
              <div className="h-40 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={savingsChartData} margin={{ top: 6, right: 6, left: -12, bottom: 0 }}>
                    <XAxis
                      dataKey="name"
                      stroke={isDark ? '#a5f3fc' : '#312e81'}
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke={isDark ? '#c4b5fd' : '#4338ca'}
                      fontSize={10}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)}
                    />
                    <Tooltip
                      content={<CommandChartTooltip formatter={(v) => money(v)} />}
                      cursor={{ fill: isDark ? 'rgba(34,211,238,0.06)' : 'rgba(99,102,241,0.08)' }}
                    />
                    <Bar dataKey="value" name="Amount" radius={[6, 6, 0, 0]}>
                      {savingsChartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <form onSubmit={handleApplyCoupon} className="space-y-2.5 border-b border-cyan-400/15 pb-4">
              <label className={hudLabelCls(isDark)}>
                <span className="inline-flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5 text-cyan-400" /> Promo &amp; Deal Vault
                </span>
              </label>
              <div className="flex gap-2">
                <input
                  className={hudInputCls(isDark, 'text-xs uppercase')}
                  placeholder="Enter promo code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                />
                <HomeActionButton
                  type="submit"
                  disabled={applying || !code.trim()}
                  shape="angledRight"
                  variant="amber"
                  size="xs"
                  isDark={isDark}
                >
                  <span>{applying ? 'Locking...' : 'Lock Promo'}</span>
                </HomeActionButton>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {PROMO_VAULT_PRESETS.map((p) => (
                  <button
                    key={p.code}
                    type="button"
                    onClick={() => applyPromoCode(p.code)}
                    style={{ clipPath: HOME_CLIP_SHAPES.skewTrigger }}
                    className={`border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition ${
                      applied === p.code
                        ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                        : isDark
                        ? 'border-violet-400/30 bg-violet-500/10 text-violet-200 hover:border-cyan-400/50 hover:text-cyan-200'
                        : 'border-indigo-300 bg-indigo-50 text-indigo-800 hover:bg-indigo-100'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {applied && (
                <div className="flex items-center justify-between rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-300">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <Check className="h-3.5 w-3.5" /> {applied} locked
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setApplied('');
                      setCode('');
                    }}
                    aria-label="Remove coupon"
                    className="text-emerald-200 hover:text-cyan-200"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </form>

            <div className={`space-y-2 ${isDark ? 'text-violet-200' : 'text-indigo-800'}`}>
              <div className="flex justify-between">
                <span>Subtotal (MRP)</span>
                <span className={`font-semibold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>{money(mrp)}</span>
              </div>
              {sum && (
                <>
                  {mrp > sum.subtotal && (
                    <div className="flex justify-between text-emerald-400">
                      <span>Product Savings</span>
                      <span>−{money(mrp - sum.subtotal)}</span>
                    </div>
                  )}
                  {sum.discount > 0 && (
                    <div className="flex justify-between text-emerald-400">
                      <span>Promo Discount</span>
                      <span>−{money(sum.discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Shipping</span>
                    <span className={`font-semibold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
                      {sum.shipping ? money(sum.shipping) : <span className="text-emerald-400">FREE</span>}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-cyan-400/20 pt-3 text-lg font-extrabold">
                    <span className={isDark ? 'text-cyan-100' : 'text-indigo-950'}>Payable Total</span>
                    <span className={isDark ? 'text-cyan-300' : 'text-indigo-700'}>{money(sum.total)}</span>
                  </div>
                </>
              )}
            </div>

            <HomeActionButton
              type="button"
              fullWidth
              disabled={!sum}
              shape="chamferedHex"
              variant="emerald"
              size="md"
              isDark={isDark}
              onClick={() =>
                nav(user ? '/checkout' : '/login', {
                  state: { from: '/checkout', couponCode: applied || undefined },
                })
              }
            >
              <Rocket className="h-4 w-4" />
              <span>{user ? 'Launch Checkout' : 'Authenticate to Launch'}</span>
              <ArrowRight className="h-4 w-4" />
            </HomeActionButton>

            <div className={`flex items-center justify-between border-t border-cyan-400/15 pt-3 text-[11px] ${isDark ? 'text-violet-300/75' : 'text-indigo-700/80'}`}>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" /> Encrypted Dispatch
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Truck className="h-3.5 w-3.5 text-emerald-400" /> Tracked Delivery
              </span>
            </div>
          </CommandPanel>
        </aside>
      </div>
    </div>
  );
}
