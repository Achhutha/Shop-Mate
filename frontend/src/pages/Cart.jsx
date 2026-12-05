import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  FaTrash,
  FaShoppingBag,
  FaTag,
  FaArrowRight,
  FaShieldAlt,
  FaTruck,
  FaCheck,
  FaTimes,
} from 'react-icons/fa';
import api, { errMsg, imgUrl, onImgError } from '../services/api';
import { useShop } from '../context/ShopContext';
import { useAuth } from '../context/AuthContext';
import { money, discountPct } from '../utils/helpers';

export default function Cart() {
  const { cart, setQty, removeFromCart } = useShop();
  const { user } = useAuth();
  const nav = useNavigate();

  const [sum, setSum] = useState(null);
  const [err, setErr] = useState('');
  const [code, setCode] = useState('');
  const [applied, setApplied] = useState('');
  const [applying, setApplying] = useState(false);

  const itemsPayload = cart.map((i) => ({ product: i.product._id, qty: i.qty }));

  useEffect(() => {
    if (!cart.length) {
      setSum(null);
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

  const handleApplyCoupon = async (e) => {
    e.preventDefault();
    const trimmed = code.trim().toUpperCase();
    if (!trimmed || applying) return;
    setApplying(true);
    try {
      const r = await api.post('/orders/preview', {
        items: itemsPayload,
        couponCode: trimmed,
      });
      setSum(r.data);
      setApplied(trimmed);
      setErr('');
      toast.success(`Coupon ${trimmed} applied`);
    } catch (er) {
      toast.error(errMsg(er));
    } finally {
      setApplying(false);
    }
  };

  if (!cart.length) {
    return (
      <div className="rounded-2xl bg-[#090a14] px-4 py-16 text-center sm:py-24">
        <div className="card mx-auto max-w-md border-white/10 bg-[#13152b] p-8 ring-1 ring-violet-500/20">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl border border-violet-500/30 bg-violet-600/15 text-violet-400 shadow-lg shadow-violet-950/40">
            <FaShoppingBag className="text-3xl" />
          </div>
          <h1 className="mt-5 text-2xl font-bold text-white">Your cart is empty</h1>
          <p className="mt-2 text-sm text-slate-400">
            Looks like you haven&apos;t added anything to your cart yet. Explore our latest drops and top-rated picks.
          </p>
          <Link to="/products" className="btn-primary mt-6 w-full">
            <span>Continue Shopping</span>
            <FaArrowRight className="text-xs" />
          </Link>
        </div>
      </div>
    );
  }

  const mrp = cart.reduce((s, i) => s + (i.product.price || 0) * i.qty, 0);
  const itemCount = cart.reduce((s, i) => s + i.qty, 0);

  return (
    <div className="rounded-2xl bg-[#090a14] p-4 text-slate-100 sm:p-6 lg:p-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white sm:text-3xl">Shopping Cart</h1>
          <p className="mt-1 text-sm text-slate-400">
            {itemCount} {itemCount === 1 ? 'item' : 'items'} ready for checkout
          </p>
        </div>
        <Link to="/products" className="text-sm font-semibold text-violet-400 hover:text-violet-300">
          ← Continue Shopping
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        {/* Cart Item List */}
        <div className="space-y-3">
          {cart.map(({ product: p, qty }) => {
            const off = discountPct(p);
            const stockBadge =
              p.stock > 5
                ? { label: 'In Stock', cls: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' }
                : p.stock > 0
                ? { label: `Only ${p.stock} left`, cls: 'bg-amber-500/15 text-amber-300 border border-amber-500/30' }
                : { label: 'Out of Stock', cls: 'bg-red-500/15 text-red-300 border border-red-500/30' };

            return (
              <div
                key={p._id}
                className="card flex flex-col gap-4 border-white/10 bg-[#13152b] p-4 ring-1 ring-violet-500/10 transition hover:border-violet-500/30 sm:flex-row sm:items-center"
              >
                <Link
                  to={`/products/${p.slug}`}
                  className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#090a14]"
                >
                  <img
                    src={imgUrl(p.images?.[0])}
                    onError={onImgError}
                    alt={p.name}
                    className="h-full w-full object-contain p-1 transition duration-300 hover:scale-105"
                  />
                </Link>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {p.category?.name && (
                      <span className="text-xs font-medium text-violet-400">{p.category.name}</span>
                    )}
                    <span className={`badge ${stockBadge.cls}`}>{stockBadge.label}</span>
                  </div>

                  <Link
                    to={`/products/${p.slug}`}
                    className="block truncate text-base font-semibold text-white hover:text-violet-300"
                  >
                    {p.name}
                  </Link>

                  <div className="flex flex-wrap items-baseline gap-2 text-sm">
                    <span className="font-semibold text-slate-200">{money(p.finalPrice)} each</span>
                    {off > 0 && (
                      <>
                        <span className="text-xs text-slate-400 line-through">{money(p.price)}</span>
                        <span className="badge bg-violet-600/80 text-white">{off}% OFF</span>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <div className="inline-flex items-center rounded-lg border border-white/10 bg-[#090a14]">
                      <button
                        type="button"
                        aria-label={`Decrease quantity for ${p.name}`}
                        disabled={qty <= 1}
                        onClick={() => setQty(p._id, qty - 1)}
                        className="px-3 py-1.5 text-sm font-bold text-slate-200 transition hover:bg-white/5 disabled:opacity-40"
                      >
                        −
                      </button>
                      <span className="w-9 text-center text-sm font-semibold text-white">{qty}</span>
                      <button
                        type="button"
                        aria-label={`Increase quantity for ${p.name}`}
                        disabled={qty >= (p.stock || 1)}
                        onClick={() => setQty(p._id, qty + 1)}
                        className="px-3 py-1.5 text-sm font-bold text-slate-200 transition hover:bg-white/5 disabled:opacity-40"
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeFromCart(p._id)}
                      aria-label={`Remove ${p.name}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#090a14] px-3 py-1.5 text-xs font-medium text-red-400 transition hover:border-red-500/40 hover:bg-red-500/10"
                    >
                      <FaTrash className="text-[11px]" /> Remove
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-white/10 pt-3 sm:block sm:border-t-0 sm:pt-0 sm:text-right">
                  <span className="text-xs text-slate-400 sm:hidden">Line Total</span>
                  <div className="text-lg font-extrabold text-white">
                    {money(p.finalPrice * qty)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Sticky Order Summary Sidebar */}
        <aside className="card sticky top-20 h-fit space-y-4 border-white/10 bg-[#13152b] p-5 text-sm ring-1 ring-violet-500/20">
          <h2 className="text-lg font-bold text-white">Order Summary</h2>

          {err && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
              {err}
            </div>
          )}

          {/* Coupon Input */}
          <form onSubmit={handleApplyCoupon} className="space-y-2 border-b border-white/10 pb-4">
            <label className="label flex items-center gap-1.5 text-xs text-slate-300">
              <FaTag className="text-violet-400" /> Discount Code
            </label>
            <div className="flex gap-2">
              <input
                className="input !py-2 text-xs uppercase"
                placeholder="Enter promo code"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
              />
              <button
                type="submit"
                disabled={applying || !code.trim()}
                className="btn-outline shrink-0 border-violet-500/40 bg-violet-500/10 !py-2 text-xs text-violet-200 hover:bg-violet-500/20"
              >
                {applying ? 'Applying...' : 'Apply'}
              </button>
            </div>
            {applied && (
              <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-300">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <FaCheck className="text-[10px]" /> {applied} applied
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setApplied('');
                    setCode('');
                  }}
                  aria-label="Remove coupon"
                  className="text-slate-300 hover:text-white"
                >
                  <FaTimes />
                </button>
              </div>
            )}
          </form>

          {/* Price Breakdown */}
          <div className="space-y-2.5 text-slate-300">
            <div className="flex justify-between">
              <span>Subtotal (MRP)</span>
              <span className="font-medium text-white">{money(mrp)}</span>
            </div>
            {sum && (
              <>
                {mrp > sum.subtotal && (
                  <div className="flex justify-between text-emerald-400">
                    <span>Product Discounts</span>
                    <span>−{money(mrp - sum.subtotal)}</span>
                  </div>
                )}
                {sum.discount > 0 && (
                  <div className="flex justify-between text-emerald-400">
                    <span>Coupon Discount</span>
                    <span>−{money(sum.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Shipping Estimate</span>
                  <span className="font-medium text-white">
                    {sum.shipping ? money(sum.shipping) : <span className="text-emerald-400">FREE</span>}
                  </span>
                </div>
                <div className="flex justify-between text-xs text-slate-400">
                  <span>Estimated Taxes</span>
                  <span>Included</span>
                </div>
                <div className="flex justify-between border-t border-white/10 pt-3 text-lg font-extrabold text-white">
                  <span>Total</span>
                  <span>{money(sum.total)}</span>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            className="btn-primary w-full shadow-lg shadow-violet-950/50"
            disabled={!sum}
            onClick={() =>
              nav(user ? '/checkout' : '/login', {
                state: { from: '/checkout', couponCode: applied || undefined },
              })
            }
          >
            <span>{user ? 'Proceed to Checkout' : 'Log in to Checkout'}</span>
            <FaArrowRight className="text-xs" />
          </button>

          <div className="flex items-center justify-between border-t border-white/10 pt-3 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <FaShieldAlt className="text-violet-400" /> Secure Checkout
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FaTruck className="text-violet-400" /> Fast Delivery
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}
