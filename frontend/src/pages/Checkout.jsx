import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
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
  MapPin,
  CreditCard,
  QrCode,
  Banknote,
  Landmark,
  Check,
  Lock,
  Loader2,
  Tag,
  X,
  ArrowLeft,
  ArrowRight,
  ShoppingBag,
  ShieldCheck,
  Truck,
  Sparkles,
} from 'lucide-react';
import api, { errMsg, imgUrl, onImgError } from '../services/api';
import useFetch from '../hooks/useFetch';
import { useAuth } from '../context/AuthContext';
import { useShop } from '../context/ShopContext';
import { useTheme } from '../context/ThemeContext';
import { money } from '../utils/helpers';
import { Spinner } from '../components/ui';
import { HomeActionButton, HOME_CLIP_SHAPES } from '../components/home/HomeActionButton';
import {
  CommandPanel,
  CommandStatusBadge,
  CommandChartTooltip,
  hudInputCls,
  hudLabelCls,
} from '../components/CommandHUD';

const blank = { fullName: '', phone: '', line1: '', line2: '', city: '', state: '', pincode: '' };

const STEPS = [
  { id: 1, label: 'STEP 1', title: 'Shipping Address' },
  { id: 2, label: 'STEP 2', title: 'Payment Details' },
  { id: 3, label: 'STEP 3', title: 'Order Review' },
];

const PAYMENT_TABS = [
  {
    id: 'card',
    label: 'Card',
    backendMethod: 'Razorpay',
    icon: CreditCard,
    title: 'Credit or Debit Card',
    desc: 'Pay securely with Visa, Mastercard, RuPay, or Amex via Razorpay.',
  },
  {
    id: 'upi',
    label: 'UPI / QR',
    backendMethod: 'Razorpay',
    icon: QrCode,
    title: 'Instant UPI / QR Payment',
    desc: 'Scan QR or pay via GPay, PhonePe, Paytm, or any UPI app.',
  },
  {
    id: 'cod',
    label: 'Cash on Delivery',
    backendMethod: 'COD',
    icon: Banknote,
    title: 'Pay on Delivery',
    desc: 'Pay with cash or UPI at your doorstep when your order arrives.',
  },
  {
    id: 'netbanking',
    label: 'Net Banking',
    backendMethod: 'Razorpay',
    icon: Landmark,
    title: 'Net Banking',
    desc: 'Complete payment directly through all major Indian banks.',
  },
];

const loadRzp = () =>
  new Promise((res, rej) => {
    if (window.Razorpay) return res();
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = res;
    s.onerror = () => rej(new Error('Could not load Razorpay'));
    document.body.appendChild(s);
  });

export default function Checkout() {
  const { state } = useLocation();
  const nav = useNavigate();
  const { user } = useAuth();
  const { cart, clearCart } = useShop();
  const { isDark } = useTheme();

  const { data: settingsData } = useFetch('/settings');
  const freeShippingThreshold = Number(settingsData?.settings?.freeShippingAbove ?? 999) || 999;

  const items = state?.buyNow ? [{ product: state.buyNow.product, qty: state.buyNow.qty }] : cart;
  const payload = items.map((i) => ({ product: i.product._id, qty: i.qty }));

  const [step, setStep] = useState(1);
  const [addrs, setAddrs] = useState([]);
  const [sel, setSel] = useState('new');
  const [form, setForm] = useState({
    ...blank,
    fullName: user?.name || '',
    phone: user?.phone || '',
  });
  const [errors, setErrors] = useState({});
  const [saveAddr, setSaveAddr] = useState(true);

  const [code, setCode] = useState(state?.couponCode || '');
  const [applied, setApplied] = useState(state?.couponCode || '');
  const [sum, setSum] = useState(null);
  const [paymentTab, setPaymentTab] = useState('cod');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .get('/users/addresses')
      .then((r) => {
        const list = r.data.addresses || [];
        setAddrs(list);
        const def = list.find((a) => a.isDefault) || list[0];
        if (def) setSel(def._id);
      })
      .catch(() => {});
  }, []);

  const preview = (couponCode) =>
    api
      .post('/orders/preview', { items: payload, couponCode: couponCode || undefined })
      .then((r) => {
        setSum(r.data);
        return true;
      })
      .catch((e) => {
        toast.error(errMsg(e));
        return false;
      });

  useEffect(() => {
    if (items.length) preview(applied);
  }, [applied]); // eslint-disable-line react-hooks/exhaustive-deps

  const mrpTotal = useMemo(
    () => items.reduce((s, i) => s + (i.product.price || 0) * i.qty, 0),
    [items]
  );
  const subtotalVal = sum?.subtotal ?? items.reduce((s, i) => s + (i.product.finalPrice || 0) * i.qty, 0);
  const shippingProgress = Math.min(100, Math.round((subtotalVal / freeShippingThreshold) * 100));
  const freeShippingUnlocked = subtotalVal >= freeShippingThreshold;

  const breakdownData = useMemo(() => {
    const productSavings = sum ? Math.max(0, mrpTotal - sum.subtotal) : 0;
    const promoSavings = sum?.discount || 0;
    return [
      { name: 'MRP', value: Math.max(0, mrpTotal), fill: '#8b5cf6' },
      { name: 'Saved', value: Math.max(0, productSavings + promoSavings), fill: '#34d399' },
      { name: 'Total', value: Math.max(0, sum?.total ?? subtotalVal), fill: '#22d3ee' },
    ];
  }, [mrpTotal, sum, subtotalVal]);

  if (!items.length) {
    return (
      <div className="pb-28 pt-6">
        <CommandPanel variant="violet" isDark={isDark} className="mx-auto max-w-md" innerClassName="p-8 text-center">
          <div
            style={{ clipPath: HOME_CLIP_SHAPES.chamferedHex }}
            className={`mx-auto flex h-16 w-16 items-center justify-center ${
              isDark ? 'bg-cyan-500/15 text-cyan-300' : 'bg-indigo-100 text-indigo-700'
            }`}
          >
            <ShoppingBag className="h-7 w-7" />
          </div>
          <h1 className={`mt-4 text-xl font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
            Nothing Staged for Dispatch
          </h1>
          <p className={`mt-2 text-sm ${isDark ? 'text-violet-200/80' : 'text-indigo-700/80'}`}>
            Load items into your cart before engaging the checkout rail.
          </p>
          <div className="mt-6 flex justify-center">
            <HomeActionButton to="/products" shape="angledRight" variant="cyan" isDark={isDark}>
              <span>← Back to Showroom</span>
            </HomeActionButton>
          </div>
        </CommandPanel>
      </div>
    );
  }

  const selectedTab = PAYMENT_TABS.find((t) => t.id === paymentTab) || PAYMENT_TABS[2];
  const backendMethod = selectedTab.backendMethod;
  const activeAddress = sel === 'new' ? form : addrs.find((a) => a._id === sel);

  const setField = (k) => (e) => {
    setForm((prev) => ({ ...prev, [k]: e.target.value }));
    if (errors[k]) setErrors((prev) => ({ ...prev, [k]: '' }));
  };

  const validateShipping = () => {
    if (sel !== 'new') {
      if (!activeAddress) {
        toast.error('Please select a shipping address');
        return false;
      }
      return true;
    }
    const nextErr = {};
    if (!form.fullName.trim()) nextErr.fullName = 'Full name is required';
    const digits = form.phone.replace(/\D/g, '');
    if (digits.length < 10) nextErr.phone = 'Enter a valid 10-digit phone number';
    if (!form.line1.trim()) nextErr.line1 = 'Street address is required';
    if (!form.city.trim()) nextErr.city = 'City is required';
    if (!form.state.trim()) nextErr.state = 'State is required';
    if (!/^[a-zA-Z0-9\s-]{4,10}$/.test(form.pincode.trim())) {
      nextErr.pincode = 'Enter a valid postal code';
    }
    setErrors(nextErr);
    if (Object.keys(nextErr).length > 0) {
      toast.error('Please fix the highlighted shipping fields');
      return false;
    }
    return true;
  };

  const applyCoupon = async () => {
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) return;
    const ok = await preview(trimmed);
    if (ok) {
      setApplied(trimmed);
      toast.success(`Promo ${trimmed} locked`);
    }
  };

  const fireCheckoutConfetti = () => {
    const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (!prefersReducedMotion) {
      confetti({
        particleCount: 80,
        spread: 75,
        origin: { y: 0.65 },
        colors: ['#22d3ee', '#a78bfa', '#34d399', '#fbbf24'],
      });
    }
  };

  const placeOrder = async () => {
    if (busy) return;
    if (!validateShipping()) {
      setStep(1);
      return;
    }
    setBusy(true);
    try {
      if (sel === 'new' && saveAddr) {
        try {
          await api.post('/users/addresses', {
            ...form,
            label: 'Home',
            isDefault: addrs.length === 0,
          });
        } catch {
          /* non-fatal */
        }
      }
      const { data } = await api.post('/orders', {
        items: payload,
        couponCode: applied || undefined,
        address: activeAddress,
        paymentMethod: backendMethod,
      });
      const done = () => {
        fireCheckoutConfetti();
        if (!state?.buyNow) clearCart();
        nav(`/order-confirmation/${data.order._id}`, { replace: true });
      };
      if (!data.razorpay) return done();

      await loadRzp();
      new window.Razorpay({
        key: data.razorpay.keyId,
        amount: data.razorpay.amount,
        currency: 'INR',
        name: 'Shopmate',
        order_id: data.razorpay.orderId,
        prefill: { name: user.name, email: user.email, contact: user.phone },
        handler: async (resp) => {
          try {
            await api.post(`/orders/${data.order._id}/verify-payment`, resp);
            done();
          } catch (er) {
            toast.error(errMsg(er));
            setBusy(false);
          }
        },
        modal: {
          ondismiss: async () => {
            await api.post(`/orders/${data.order._id}/cancel`).catch(() => {});
            toast.info('Payment cancelled. Order not placed.');
            setBusy(false);
          },
        },
      }).open();
      return;
    } catch (er) {
      toast.error(errMsg(er));
    }
    setBusy(false);
  };

  return (
    <div className="space-y-6 pb-28">
      {/* Header & Animated 3-Step Command Rail */}
      <CommandPanel variant="cyan" isDark={isDark} innerClassName="p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-cyan-400">
              <Sparkles className="h-3.5 w-3.5" />
              <span>3-Step Dispatch Rail</span>
            </div>
            <h1 className={`mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
              Command Checkout
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <span
              style={{ clipPath: HOME_CLIP_SHAPES.skewTrigger }}
              className={`inline-flex items-center gap-1.5 border px-3 py-1 text-xs font-bold ${
                isDark
                  ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200'
                  : 'border-emerald-300 bg-emerald-50 text-emerald-800'
              }`}
            >
              <Lock className="h-3 w-3" /> 256-Bit Encrypted
            </span>
            <HomeActionButton to="/cart" shape="angledLeft" variant="violet" size="xs" isDark={isDark}>
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Cart</span>
            </HomeActionButton>
          </div>
        </div>

        {/* Glowing Progress Rail */}
        <div className="relative">
          <div className={`mb-2 h-1.5 w-full overflow-hidden rounded-full ${isDark ? 'bg-slate-900' : 'bg-indigo-100'}`}>
            <motion.div
              animate={{ width: `${Math.round((step / 3) * 100)}%` }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-violet-400 to-emerald-400 shadow-[0_0_12px_rgba(34,211,238,0.65)]"
            />
          </div>
          <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
            {STEPS.map((s) => {
              const isDone = step > s.id;
              const isCurrent = step === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    if (s.id < step) setStep(s.id);
                  }}
                  disabled={s.id > step}
                  style={{ clipPath: HOME_CLIP_SHAPES.notchedCorner }}
                  className={`flex items-center gap-2.5 border p-3 text-left transition duration-300 ${
                    isCurrent
                      ? isDark
                        ? 'border-cyan-400/70 bg-cyan-500/15 shadow-[0_0_18px_rgba(34,211,238,0.2)]'
                        : 'border-indigo-500 bg-indigo-50'
                      : isDone
                      ? isDark
                        ? 'border-emerald-400/50 bg-emerald-500/10 hover:border-emerald-300'
                        : 'border-emerald-400 bg-emerald-50'
                      : isDark
                      ? 'border-cyan-400/15 bg-slate-900/50 opacity-55'
                      : 'border-indigo-200 bg-white/50 opacity-60'
                  }`}
                >
                  <span
                    style={{ clipPath: HOME_CLIP_SHAPES.chamferedHex }}
                    className={`flex h-8 w-8 shrink-0 items-center justify-center text-xs font-extrabold ${
                      isCurrent
                        ? 'bg-cyan-400 text-slate-950'
                        : isDone
                        ? 'bg-emerald-400 text-slate-950'
                        : isDark
                        ? 'bg-slate-800 text-violet-300'
                        : 'bg-indigo-100 text-indigo-700'
                    }`}
                  >
                    {isDone ? <Check className="h-4 w-4" /> : s.id}
                  </span>
                  <div className="min-w-0">
                    <div className={`text-[10px] font-bold uppercase tracking-widest ${isDark ? 'text-cyan-300/80' : 'text-indigo-600'}`}>
                      {s.label}
                    </div>
                    <div className={`truncate text-xs font-bold sm:text-sm ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
                      {s.title}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </CommandPanel>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        {/* Main Step Content */}
        <div>
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div
                key="step1"
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 16 }}
                transition={{ duration: 0.4 }}
              >
                <CommandPanel variant="violet" isDark={isDark} innerClassName="p-5 sm:p-6 space-y-5">
                  <div className="flex items-center gap-2.5 border-b border-cyan-400/15 pb-3">
                    <MapPin className="h-5 w-5 text-cyan-400" />
                    <h2 className={`text-lg font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
                      STEP 1 · Shipping Address &amp; Contact
                    </h2>
                  </div>

                  {addrs.length > 0 && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {addrs.map((a) => {
                        const active = sel === a._id;
                        return (
                          <label
                            key={a._id}
                            style={{ clipPath: HOME_CLIP_SHAPES.notchedCorner }}
                            className={`flex cursor-pointer items-start gap-3 border p-3.5 text-sm transition duration-300 ${
                              active
                                ? isDark
                                  ? 'border-cyan-400/70 bg-cyan-500/10'
                                  : 'border-indigo-500 bg-indigo-50'
                                : isDark
                                ? 'border-cyan-400/15 bg-slate-900/60 hover:border-cyan-400/40'
                                : 'border-indigo-200 bg-white/70 hover:border-indigo-400'
                            }`}
                          >
                            <input
                              type="radio"
                              name="savedAddr"
                              checked={active}
                              onChange={() => setSel(a._id)}
                              className="mt-1 accent-cyan-400"
                            />
                            <div className="min-w-0">
                              <div className={`font-bold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>{a.fullName}</div>
                              <div className="text-xs text-cyan-400">{a.phone}</div>
                              <div className={`mt-1 text-xs leading-relaxed ${isDark ? 'text-violet-200/75' : 'text-indigo-700/80'}`}>
                                {a.line1}
                                {a.line2 ? `, ${a.line2}` : ''}, {a.city}, {a.state} {a.pincode}
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  <label
                    style={{ clipPath: HOME_CLIP_SHAPES.skewTrigger }}
                    className={`flex cursor-pointer items-center gap-3 border p-3.5 text-sm font-semibold transition ${
                      sel === 'new'
                        ? isDark
                          ? 'border-cyan-400/70 bg-cyan-500/10 text-cyan-100'
                          : 'border-indigo-500 bg-indigo-50 text-indigo-950'
                        : isDark
                        ? 'border-cyan-400/15 bg-slate-900/60 text-violet-200'
                        : 'border-indigo-200 bg-white/70 text-indigo-800'
                    }`}
                  >
                    <input
                      type="radio"
                      name="savedAddr"
                      checked={sel === 'new'}
                      onChange={() => setSel('new')}
                      className="accent-cyan-400"
                    />
                    <span>Use a new shipping coordinates</span>
                  </label>

                  {sel === 'new' && (
                    <div className="grid gap-4 pt-1 sm:grid-cols-2">
                      <div>
                        <label className={hudLabelCls(isDark)}>Full Name *</label>
                        <input
                          className={hudInputCls(isDark, errors.fullName ? '!border-rose-500' : '')}
                          placeholder="John Doe"
                          value={form.fullName}
                          onChange={setField('fullName')}
                        />
                        {errors.fullName && <p className="mt-1 text-xs text-rose-400">{errors.fullName}</p>}
                      </div>

                      <div>
                        <label className={hudLabelCls(isDark)}>Phone Number *</label>
                        <input
                          className={hudInputCls(isDark, errors.phone ? '!border-rose-500' : '')}
                          placeholder="10-digit mobile number"
                          value={form.phone}
                          onChange={setField('phone')}
                        />
                        {errors.phone && <p className="mt-1 text-xs text-rose-400">{errors.phone}</p>}
                      </div>

                      <div className="sm:col-span-2">
                        <label className={hudLabelCls(isDark)}>Address Line 1 *</label>
                        <input
                          className={hudInputCls(isDark, errors.line1 ? '!border-rose-500' : '')}
                          placeholder="House / Flat no., Building, Street"
                          value={form.line1}
                          onChange={setField('line1')}
                        />
                        {errors.line1 && <p className="mt-1 text-xs text-rose-400">{errors.line1}</p>}
                      </div>

                      <div className="sm:col-span-2">
                        <label className={hudLabelCls(isDark)}>Address Line 2 (Optional)</label>
                        <input
                          className={hudInputCls(isDark)}
                          placeholder="Landmark, Apartment, Suite"
                          value={form.line2}
                          onChange={setField('line2')}
                        />
                      </div>

                      <div>
                        <label className={hudLabelCls(isDark)}>City *</label>
                        <input
                          className={hudInputCls(isDark, errors.city ? '!border-rose-500' : '')}
                          placeholder="City"
                          value={form.city}
                          onChange={setField('city')}
                        />
                        {errors.city && <p className="mt-1 text-xs text-rose-400">{errors.city}</p>}
                      </div>

                      <div>
                        <label className={hudLabelCls(isDark)}>State *</label>
                        <input
                          className={hudInputCls(isDark, errors.state ? '!border-rose-500' : '')}
                          placeholder="State"
                          value={form.state}
                          onChange={setField('state')}
                        />
                        {errors.state && <p className="mt-1 text-xs text-rose-400">{errors.state}</p>}
                      </div>

                      <div>
                        <label className={hudLabelCls(isDark)}>Postal / PIN Code *</label>
                        <input
                          className={hudInputCls(isDark, errors.pincode ? '!border-rose-500' : '')}
                          placeholder="e.g. 560001"
                          value={form.pincode}
                          onChange={setField('pincode')}
                        />
                        {errors.pincode && <p className="mt-1 text-xs text-rose-400">{errors.pincode}</p>}
                      </div>

                      <div className="flex items-end pb-2">
                        <label className={`flex cursor-pointer items-center gap-2 text-sm ${isDark ? 'text-violet-200' : 'text-indigo-800'}`}>
                          <input
                            type="checkbox"
                            checked={saveAddr}
                            onChange={(e) => setSaveAddr(e.target.checked)}
                            className="accent-cyan-400"
                          />
                          <span>Save coordinates for future drops</span>
                        </label>
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end border-t border-cyan-400/15 pt-4">
                    <HomeActionButton
                      type="button"
                      shape="angledRight"
                      variant="cyan"
                      size="md"
                      isDark={isDark}
                      onClick={() => {
                        if (validateShipping()) setStep(2);
                      }}
                    >
                      <span>Engage Payment Bay</span>
                      <ArrowRight className="h-4 w-4" />
                    </HomeActionButton>
                  </div>
                </CommandPanel>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 16 }}
                transition={{ duration: 0.4 }}
              >
                <CommandPanel variant="violet" isDark={isDark} innerClassName="p-5 sm:p-6 space-y-5">
                  <div className="flex items-center gap-2.5 border-b border-cyan-400/15 pb-3">
                    <CreditCard className="h-5 w-5 text-cyan-400" />
                    <h2 className={`text-lg font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
                      STEP 2 · Payment Details
                    </h2>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {PAYMENT_TABS.map((t) => {
                      const Icon = t.icon;
                      const active = paymentTab === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setPaymentTab(t.id)}
                          style={{ clipPath: HOME_CLIP_SHAPES.notchedCorner }}
                          className={`flex flex-col items-center justify-center gap-2 border p-4 text-center transition duration-300 ${
                            active
                              ? isDark
                                ? 'border-cyan-400 bg-cyan-500/15 text-cyan-100 shadow-[0_0_20px_rgba(34,211,238,0.25)]'
                                : 'border-indigo-500 bg-indigo-50 text-indigo-950'
                              : isDark
                              ? 'border-cyan-400/15 bg-slate-900/60 text-violet-300 hover:border-cyan-400/40'
                              : 'border-indigo-200 bg-white/70 text-indigo-700 hover:border-indigo-400'
                          }`}
                        >
                          <Icon className={`h-5 w-5 ${active ? 'text-cyan-400' : ''}`} />
                          <span className="text-xs font-bold uppercase tracking-wider">{t.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div
                    className={`rounded-xl border p-4 ${
                      isDark ? 'border-cyan-400/30 bg-slate-900/75' : 'border-indigo-200 bg-indigo-50/70'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className={`font-bold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>{selectedTab.title}</h3>
                      <CommandStatusBadge
                        value={selectedTab.backendMethod === 'COD' ? 'Pay at Doorstep' : 'Razorpay Secure'}
                        isDark={isDark}
                      />
                    </div>
                    <p className={`mt-1.5 text-sm ${isDark ? 'text-violet-200/80' : 'text-indigo-700/85'}`}>{selectedTab.desc}</p>
                    {selectedTab.backendMethod === 'Razorpay' && (
                      <p className={`mt-2 text-xs ${isDark ? 'text-cyan-300/70' : 'text-indigo-600'}`}>
                        Encrypted Razorpay modal launches automatically after order authorization.
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-cyan-400/15 pt-4">
                    <HomeActionButton type="button" onClick={() => setStep(1)} shape="angledLeft" variant="violet" size="sm" isDark={isDark}>
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Back</span>
                    </HomeActionButton>
                    <HomeActionButton type="button" onClick={() => setStep(3)} shape="angledRight" variant="cyan" size="md" isDark={isDark}>
                      <span>Proceed to Dispatch</span>
                      <ArrowRight className="h-4 w-4" />
                    </HomeActionButton>
                  </div>
                </CommandPanel>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="step3"
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 16 }}
                transition={{ duration: 0.4 }}
              >
                <CommandPanel variant="emerald" isDark={isDark} innerClassName="p-5 sm:p-6 space-y-5">
                  <div className="flex items-center justify-between border-b border-cyan-400/15 pb-3">
                    <h2 className={`text-lg font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
                      STEP 3 · Order Review &amp; Authorization
                    </h2>
                    <CommandStatusBadge value={`${items.length} Line Item(s)`} isDark={isDark} />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div
                      className={`rounded-xl border p-4 ${
                        isDark ? 'border-cyan-400/20 bg-slate-900/60' : 'border-indigo-200 bg-indigo-50/60'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-widest text-cyan-400">
                          Delivery Coordinates
                        </span>
                        <button
                          type="button"
                          onClick={() => setStep(1)}
                          className="text-xs font-bold text-violet-300 hover:text-cyan-300"
                        >
                          Modify
                        </button>
                      </div>
                      {activeAddress && (
                        <div className={`mt-2 text-sm ${isDark ? 'text-violet-200' : 'text-indigo-800'}`}>
                          <div className={`font-bold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>{activeAddress.fullName}</div>
                          <div className="text-xs text-cyan-400">{activeAddress.phone}</div>
                          <div className="mt-1 text-xs leading-relaxed opacity-85">
                            {activeAddress.line1}
                            {activeAddress.line2 ? `, ${activeAddress.line2}` : ''}, {activeAddress.city},{' '}
                            {activeAddress.state} {activeAddress.pincode}
                          </div>
                        </div>
                      )}
                    </div>

                    <div
                      className={`rounded-xl border p-4 ${
                        isDark ? 'border-cyan-400/20 bg-slate-900/60' : 'border-indigo-200 bg-indigo-50/60'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-widest text-cyan-400">
                          Payment Channel
                        </span>
                        <button
                          type="button"
                          onClick={() => setStep(2)}
                          className="text-xs font-bold text-violet-300 hover:text-cyan-300"
                        >
                          Switch
                        </button>
                      </div>
                      <div className={`mt-2 text-sm font-bold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
                        {selectedTab.title}
                      </div>
                      <div className={`mt-1 text-xs ${isDark ? 'text-violet-200/80' : 'text-indigo-700/80'}`}>
                        {selectedTab.desc}
                      </div>
                    </div>
                  </div>

                  {/* Line-item Telemetry List */}
                  <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                    {items.map((i) => (
                      <div
                        key={i.product._id}
                        className={`flex items-center gap-3 rounded-xl border p-3 ${
                          isDark ? 'border-cyan-400/15 bg-slate-900/60' : 'border-indigo-200 bg-white/80'
                        }`}
                      >
                        <img
                          src={imgUrl(i.product.images?.[0])}
                          onError={onImgError}
                          alt={i.product.name}
                          className="h-14 w-14 shrink-0 rounded-lg border border-cyan-400/20 object-contain p-1"
                        />
                        <div className="min-w-0 flex-1">
                          <div className={`truncate text-sm font-bold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
                            {i.product.name}
                          </div>
                          <div className={`text-xs ${isDark ? 'text-violet-200/75' : 'text-indigo-700/80'}`}>
                            Qty: {i.qty} × {money(i.product.finalPrice)}
                          </div>
                        </div>
                        <div className={`text-sm font-extrabold ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                          {money(i.product.finalPrice * i.qty)}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-cyan-400/15 pt-4">
                    <HomeActionButton type="button" onClick={() => setStep(2)} shape="angledLeft" variant="violet" size="sm" isDark={isDark}>
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Back</span>
                    </HomeActionButton>

                    <HomeActionButton
                      type="button"
                      onClick={placeOrder}
                      disabled={busy || !sum}
                      shape="chamferedHex"
                      variant="emerald"
                      size="md"
                      isDark={isDark}
                    >
                      {busy ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Authorizing...</span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="h-4 w-4" />
                          <span>{backendMethod === 'COD' ? 'Authorize Order' : 'Authorize & Pay'}</span>
                        </>
                      )}
                    </HomeActionButton>
                  </div>
                </CommandPanel>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Sticky Order Summary Sidebar */}
        <aside className="space-y-4 lg:sticky lg:top-20 lg:h-fit">
          <CommandPanel variant="cyan" isDark={isDark} innerClassName="p-5 space-y-4 text-sm">
            <h2 className={`text-lg font-extrabold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
              Telemetry Summary
            </h2>

            {/* Free-Shipping Mini Reactor */}
            <div className={`rounded-xl border p-3 ${isDark ? 'border-cyan-400/20 bg-slate-900/60' : 'border-indigo-200 bg-indigo-50/70'}`}>
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="inline-flex items-center gap-1.5">
                  <Truck className={`h-3.5 w-3.5 ${freeShippingUnlocked ? 'text-emerald-400' : 'text-cyan-400'}`} />
                  {freeShippingUnlocked ? 'Free Shipping Active' : `Free Shipping (${money(freeShippingThreshold)})`}
                </span>
                <span className={freeShippingUnlocked ? 'text-emerald-400' : 'text-amber-300'}>{shippingProgress}%</span>
              </div>
              <div className={`mt-2 h-1.5 w-full overflow-hidden rounded-full ${isDark ? 'bg-slate-950' : 'bg-indigo-200'}`}>
                <div
                  style={{ width: `${shippingProgress}%` }}
                  className={`h-full rounded-full transition-all duration-500 ${
                    freeShippingUnlocked ? 'bg-emerald-400' : 'bg-cyan-400'
                  }`}
                />
              </div>
            </div>

            {/* Savings Breakdown Chart */}
            <div className="h-32 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={breakdownData} margin={{ top: 4, right: 4, left: -14, bottom: 0 }}>
                  <XAxis dataKey="name" stroke={isDark ? '#a5f3fc' : '#312e81'} fontSize={10} tickLine={false} axisLine={false} />
                  <YAxis
                    stroke={isDark ? '#c4b5fd' : '#4338ca'}
                    fontSize={10}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)}
                  />
                  <Tooltip content={<CommandChartTooltip formatter={(v) => money(v)} />} />
                  <Bar dataKey="value" name="Amount" radius={[5, 5, 0, 0]}>
                    {breakdownData.map((entry) => (
                      <Cell key={entry.name} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2 border-t border-cyan-400/15 pt-3">
              <label className={hudLabelCls(isDark)}>
                <span className="inline-flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5 text-cyan-400" /> Promo Code
                </span>
              </label>
              <div className="flex gap-2">
                <input
                  className={hudInputCls(isDark, 'text-xs uppercase')}
                  placeholder="Enter code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                />
                <HomeActionButton type="button" onClick={applyCoupon} shape="angledRight" variant="amber" size="xs" isDark={isDark}>
                  <span>Lock Promo</span>
                </HomeActionButton>
              </div>
              {applied && (
                <div className="flex items-center justify-between rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-300">
                  <span>Promo {applied} locked</span>
                  <button
                    type="button"
                    onClick={() => {
                      setApplied('');
                      setCode('');
                    }}
                    aria-label="Remove coupon"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>

            {sum ? (
              <div className={`space-y-2 border-t border-cyan-400/15 pt-3 ${isDark ? 'text-violet-200' : 'text-indigo-800'}`}>
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className={`font-semibold ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>{money(sum.subtotal)}</span>
                </div>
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
                  <span className={isDark ? 'text-cyan-100' : 'text-indigo-950'}>Total Payable</span>
                  <span className={isDark ? 'text-cyan-300' : 'text-indigo-700'}>{money(sum.total)}</span>
                </div>
              </div>
            ) : (
              <Spinner className="py-4" />
            )}

            {step === 3 && (
              <HomeActionButton
                type="button"
                fullWidth
                onClick={placeOrder}
                disabled={busy || !sum}
                shape="chamferedHex"
                variant="emerald"
                size="md"
                isDark={isDark}
              >
                {busy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Authorizing...</span>
                  </>
                ) : (
                  <span>{backendMethod === 'COD' ? 'Authorize Order' : 'Authorize & Pay'}</span>
                )}
              </HomeActionButton>
            )}
          </CommandPanel>
        </aside>
      </div>
    </div>
  );
}
