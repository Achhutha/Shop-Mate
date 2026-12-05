import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  FaMapMarkerAlt,
  FaCreditCard,
  FaQrcode,
  FaMoneyBillWave,
  FaUniversity,
  FaCheck,
  FaLock,
  FaSpinner,
  FaTag,
  FaTimes,
  FaArrowLeft,
  FaArrowRight,
  FaShoppingBag,
} from 'react-icons/fa';
import api, { errMsg, imgUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useShop } from '../context/ShopContext';
import { money } from '../utils/helpers';
import { Spinner } from '../components/ui';

const blank = { fullName: '', phone: '', line1: '', line2: '', city: '', state: '', pincode: '' };

const STEPS = [
  { id: 1, title: 'Shipping Address' },
  { id: 2, title: 'Payment Details' },
  { id: 3, title: 'Order Review' },
];

const PAYMENT_TABS = [
  {
    id: 'card',
    label: 'Card',
    backendMethod: 'Razorpay',
    icon: FaCreditCard,
    title: 'Credit or Debit Card',
    desc: 'Pay securely with Visa, Mastercard, RuPay, or Amex via Razorpay.',
  },
  {
    id: 'upi',
    label: 'UPI / QR',
    backendMethod: 'Razorpay',
    icon: FaQrcode,
    title: 'Instant UPI / QR Payment',
    desc: 'Scan QR or pay via GPay, PhonePe, Paytm, or any UPI app.',
  },
  {
    id: 'cod',
    label: 'Cash on Delivery',
    backendMethod: 'COD',
    icon: FaMoneyBillWave,
    title: 'Pay on Delivery',
    desc: 'Pay with cash or UPI at your doorstep when your order arrives.',
  },
  {
    id: 'netbanking',
    label: 'Net Banking',
    backendMethod: 'Razorpay',
    icon: FaUniversity,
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

  if (!items.length) {
    return (
      <div className="rounded-2xl bg-[#090a14] px-4 py-16 text-center">
        <div className="card mx-auto max-w-md border-white/10 bg-[#13152b] p-8 ring-1 ring-violet-500/20">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-violet-500/30 bg-violet-600/15 text-violet-400">
            <FaShoppingBag className="text-2xl" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-white">Nothing to check out</h1>
          <p className="mt-2 text-sm text-slate-400">Add items to your cart before proceeding to checkout.</p>
          <Link to="/products" className="btn-primary mt-6 w-full">
            Browse Products
          </Link>
        </div>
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
      toast.success(`Coupon ${trimmed} applied`);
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
    <div className="rounded-2xl bg-[#090a14] p-4 text-slate-100 sm:p-6 lg:p-8">
      {/* Header & Step Indicator Bar */}
      <div className="mb-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-extrabold text-white sm:text-3xl">Checkout</h1>
          <span className="badge inline-flex items-center gap-1.5 border border-violet-500/30 bg-violet-500/15 text-violet-300">
            <FaLock className="text-[10px]" /> 256-bit Encrypted
          </span>
        </div>

        <div className="card border-white/10 bg-[#13152b] p-4 ring-1 ring-violet-500/20">
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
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
                  className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition sm:p-3 ${
                    isCurrent
                      ? 'border-violet-500 bg-violet-600/15 ring-1 ring-violet-500/40'
                      : isDone
                      ? 'border-emerald-500/30 bg-emerald-500/10 hover:border-emerald-500/50'
                      : 'border-white/10 bg-[#090a14]/50 opacity-60'
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      isCurrent
                        ? 'bg-violet-600 text-white'
                        : isDone
                        ? 'bg-emerald-500 text-white'
                        : 'bg-white/10 text-slate-400'
                    }`}
                  >
                    {isDone ? <FaCheck className="text-[10px]" /> : s.id}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">
                      Step {s.id}
                    </div>
                    <div className="truncate text-xs font-semibold text-white sm:text-sm">
                      {s.title}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        {/* Main Step Content */}
        <div className="space-y-6">
          {/* STEP 1: Shipping Address */}
          {step === 1 && (
            <section className="card space-y-5 border-white/10 bg-[#13152b] p-5 ring-1 ring-violet-500/20 sm:p-6">
              <div className="flex items-center gap-2.5 border-b border-white/10 pb-3">
                <FaMapMarkerAlt className="text-violet-400" />
                <h2 className="text-lg font-bold text-white">Shipping Address &amp; Contact</h2>
              </div>

              {addrs.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {addrs.map((a) => {
                    const active = sel === a._id;
                    return (
                      <label
                        key={a._id}
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-sm transition ${
                          active
                            ? 'border-violet-500 bg-violet-600/10 ring-2 ring-violet-500/40'
                            : 'border-white/10 bg-[#090a14]/60 hover:border-white/25'
                        }`}
                      >
                        <input
                          type="radio"
                          name="savedAddr"
                          checked={active}
                          onChange={() => setSel(a._id)}
                          className="mt-1 accent-violet-500"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-white">{a.fullName}</div>
                          <div className="text-xs text-violet-300">{a.phone}</div>
                          <div className="mt-1 text-xs leading-relaxed text-slate-400">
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
                className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 text-sm font-medium transition ${
                  sel === 'new'
                    ? 'border-violet-500 bg-violet-600/10 text-white ring-2 ring-violet-500/40'
                    : 'border-white/10 bg-[#090a14]/60 text-slate-300 hover:border-white/25'
                }`}
              >
                <input
                  type="radio"
                  name="savedAddr"
                  checked={sel === 'new'}
                  onChange={() => setSel('new')}
                  className="accent-violet-500"
                />
                <span>Use a new shipping address</span>
              </label>

              {sel === 'new' && (
                <div className="grid gap-4 pt-1 sm:grid-cols-2">
                  <div>
                    <label className="label">Full Name *</label>
                    <input
                      className={`input ${errors.fullName ? '!border-red-500' : ''}`}
                      placeholder="John Doe"
                      value={form.fullName}
                      onChange={setField('fullName')}
                    />
                    {errors.fullName && <p className="mt-1 text-xs text-red-400">{errors.fullName}</p>}
                  </div>

                  <div>
                    <label className="label">Phone Number *</label>
                    <input
                      className={`input ${errors.phone ? '!border-red-500' : ''}`}
                      placeholder="10-digit mobile number"
                      value={form.phone}
                      onChange={setField('phone')}
                    />
                    {errors.phone && <p className="mt-1 text-xs text-red-400">{errors.phone}</p>}
                  </div>

                  <div className="sm:col-span-2">
                    <label className="label">Address Line 1 *</label>
                    <input
                      className={`input ${errors.line1 ? '!border-red-500' : ''}`}
                      placeholder="House / Flat no., Building, Street"
                      value={form.line1}
                      onChange={setField('line1')}
                    />
                    {errors.line1 && <p className="mt-1 text-xs text-red-400">{errors.line1}</p>}
                  </div>

                  <div className="sm:col-span-2">
                    <label className="label">Address Line 2 (Optional)</label>
                    <input
                      className="input"
                      placeholder="Landmark, Apartment, Suite"
                      value={form.line2}
                      onChange={setField('line2')}
                    />
                  </div>

                  <div>
                    <label className="label">City *</label>
                    <input
                      className={`input ${errors.city ? '!border-red-500' : ''}`}
                      placeholder="City"
                      value={form.city}
                      onChange={setField('city')}
                    />
                    {errors.city && <p className="mt-1 text-xs text-red-400">{errors.city}</p>}
                  </div>

                  <div>
                    <label className="label">State *</label>
                    <input
                      className={`input ${errors.state ? '!border-red-500' : ''}`}
                      placeholder="State"
                      value={form.state}
                      onChange={setField('state')}
                    />
                    {errors.state && <p className="mt-1 text-xs text-red-400">{errors.state}</p>}
                  </div>

                  <div>
                    <label className="label">Postal / PIN Code *</label>
                    <input
                      className={`input ${errors.pincode ? '!border-red-500' : ''}`}
                      placeholder="e.g. 560001"
                      value={form.pincode}
                      onChange={setField('pincode')}
                    />
                    {errors.pincode && <p className="mt-1 text-xs text-red-400">{errors.pincode}</p>}
                  </div>

                  <div className="flex items-end pb-2">
                    <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-300">
                      <input
                        type="checkbox"
                        checked={saveAddr}
                        onChange={(e) => setSaveAddr(e.target.checked)}
                        className="accent-violet-500"
                      />
                      <span>Save this address for future orders</span>
                    </label>
                  </div>
                </div>
              )}

              <div className="flex justify-end border-t border-white/10 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    if (validateShipping()) setStep(2);
                  }}
                  className="btn-primary"
                >
                  <span>Continue to Payment</span>
                  <FaArrowRight className="text-xs" />
                </button>
              </div>
            </section>
          )}

          {/* STEP 2: Payment Selector */}
          {step === 2 && (
            <section className="card space-y-5 border-white/10 bg-[#13152b] p-5 ring-1 ring-violet-500/20 sm:p-6">
              <div className="flex items-center gap-2.5 border-b border-white/10 pb-3">
                <FaCreditCard className="text-violet-400" />
                <h2 className="text-lg font-bold text-white">Select Payment Method</h2>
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
                      className={`flex flex-col items-center justify-center gap-2 rounded-xl border p-4 text-center transition ${
                        active
                          ? 'border-violet-500 bg-violet-600/15 text-white ring-2 ring-violet-500 shadow-lg shadow-violet-950/40'
                          : 'border-white/10 bg-[#090a14]/60 text-slate-400 hover:border-white/25 hover:text-slate-200'
                      }`}
                    >
                      <Icon className={`text-lg ${active ? 'text-violet-400' : ''}`} />
                      <span className="text-xs font-semibold">{t.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-xl border border-violet-500/30 bg-[#090a14]/70 p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold text-white">{selectedTab.title}</h3>
                  <span className="badge bg-violet-500/20 text-violet-300">
                    {selectedTab.backendMethod === 'COD' ? 'Pay at Doorstep' : 'Razorpay Secure'}
                  </span>
                </div>
                <p className="mt-1.5 text-sm text-slate-400">{selectedTab.desc}</p>
                {selectedTab.backendMethod === 'Razorpay' && (
                  <p className="mt-2 text-xs text-slate-500">
                    You will be prompted with Razorpay&apos;s encrypted checkout modal after reviewing your order.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between border-t border-white/10 pt-4">
                <button type="button" onClick={() => setStep(1)} className="btn-outline">
                  <FaArrowLeft className="text-xs" /> Back
                </button>
                <button type="button" onClick={() => setStep(3)} className="btn-primary">
                  <span>Review Order</span>
                  <FaArrowRight className="text-xs" />
                </button>
              </div>
            </section>
          )}

          {/* STEP 3: Order Review */}
          {step === 3 && (
            <section className="card space-y-5 border-white/10 bg-[#13152b] p-5 ring-1 ring-violet-500/20 sm:p-6">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h2 className="text-lg font-bold text-white">Review Your Order</h2>
                <span className="text-xs text-slate-400">{items.length} line item(s)</span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-[#090a14]/60 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-violet-400">
                      Deliver To
                    </span>
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="text-xs font-medium text-violet-300 hover:underline"
                    >
                      Change
                    </button>
                  </div>
                  {activeAddress && (
                    <div className="mt-2 text-sm text-slate-300">
                      <div className="font-semibold text-white">{activeAddress.fullName}</div>
                      <div className="text-xs text-slate-400">{activeAddress.phone}</div>
                      <div className="mt-1 text-xs leading-relaxed text-slate-400">
                        {activeAddress.line1}
                        {activeAddress.line2 ? `, ${activeAddress.line2}` : ''}, {activeAddress.city},{' '}
                        {activeAddress.state} {activeAddress.pincode}
                      </div>
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-white/10 bg-[#090a14]/60 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-violet-400">
                      Payment Method
                    </span>
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="text-xs font-medium text-violet-300 hover:underline"
                    >
                      Change
                    </button>
                  </div>
                  <div className="mt-2 text-sm font-semibold text-white">{selectedTab.title}</div>
                  <div className="mt-1 text-xs text-slate-400">{selectedTab.desc}</div>
                </div>
              </div>

              <div className="space-y-2.5">
                {items.map((i) => (
                  <div
                    key={i.product._id}
                    className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#090a14]/60 p-3"
                  >
                    <img
                      src={imgUrl(i.product.images?.[0])}
                      alt={i.product.name}
                      className="h-14 w-14 shrink-0 rounded-lg border border-white/10 object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-white">
                        {i.product.name}
                      </div>
                      <div className="text-xs text-slate-400">
                        Qty: {i.qty} × {money(i.product.finalPrice)}
                      </div>
                    </div>
                    <div className="text-sm font-bold text-white">
                      {money(i.product.finalPrice * i.qty)}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                <button type="button" onClick={() => setStep(2)} className="btn-outline">
                  <FaArrowLeft className="text-xs" /> Back
                </button>
                <button
                  type="button"
                  onClick={placeOrder}
                  disabled={busy || !sum}
                  className="btn-primary min-w-[200px] shadow-lg shadow-violet-950/50"
                >
                  {busy ? (
                    <>
                      <FaSpinner className="animate-spin" /> Processing...
                    </>
                  ) : backendMethod === 'COD' ? (
                    'Place Order'
                  ) : (
                    'Pay & Place Order'
                  )}
                </button>
              </div>
            </section>
          )}
        </div>

        {/* Sticky Order Summary Sidebar */}
        <aside className="card sticky top-20 h-fit space-y-4 border-white/10 bg-[#13152b] p-5 text-sm ring-1 ring-violet-500/20">
          <h2 className="text-lg font-bold text-white">Order Summary</h2>

          <div className="max-h-48 space-y-2 overflow-y-auto pr-1 text-xs text-slate-300">
            {items.map((i) => (
              <div key={i.product._id} className="flex justify-between gap-2">
                <span className="truncate">
                  {i.product.name} × {i.qty}
                </span>
                <span className="shrink-0 font-semibold text-white">
                  {money(i.product.finalPrice * i.qty)}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-2 border-t border-white/10 pt-3">
            <label className="label flex items-center gap-1.5 text-xs text-slate-300">
              <FaTag className="text-violet-400" /> Coupon Code
            </label>
            <div className="flex gap-2">
              <input
                className="input !py-2 text-xs uppercase"
                placeholder="Enter code"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
              />
              <button
                type="button"
                className="btn-outline shrink-0 border-violet-500/40 bg-violet-500/10 !py-2 text-xs text-violet-200 hover:bg-violet-500/20"
                onClick={applyCoupon}
              >
                Apply
              </button>
            </div>
            {applied && (
              <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-300">
                <span>Coupon {applied} applied</span>
                <button
                  type="button"
                  onClick={() => {
                    setApplied('');
                    setCode('');
                  }}
                  aria-label="Remove coupon"
                >
                  <FaTimes />
                </button>
              </div>
            )}
          </div>

          {sum ? (
            <div className="space-y-2 border-t border-white/10 pt-3 text-slate-300">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-medium text-white">{money(sum.subtotal)}</span>
              </div>
              {sum.discount > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>Coupon Discount</span>
                  <span>−{money(sum.discount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Shipping</span>
                <span className="font-medium text-white">
                  {sum.shipping ? money(sum.shipping) : <span className="text-emerald-400">FREE</span>}
                </span>
              </div>
              <div className="flex justify-between text-xs text-slate-400">
                <span>Taxes</span>
                <span>Included</span>
              </div>
              <div className="flex justify-between border-t border-white/10 pt-3 text-lg font-extrabold text-white">
                <span>Total Payable</span>
                <span>{money(sum.total)}</span>
              </div>
            </div>
          ) : (
            <Spinner className="py-4" />
          )}

          {step === 3 && (
            <button
              type="button"
              onClick={placeOrder}
              disabled={busy || !sum}
              className="btn-primary w-full shadow-lg shadow-violet-950/50"
            >
              {busy ? (
                <>
                  <FaSpinner className="animate-spin" /> Processing...
                </>
              ) : backendMethod === 'COD' ? (
                'Place Order'
              ) : (
                'Pay & Place Order'
              )}
            </button>
          )}
        </aside>
      </div>
    </div>
  );
}
