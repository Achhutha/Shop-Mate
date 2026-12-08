import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  FaShareAlt,
  FaLink,
  FaWhatsapp,
  FaFacebook,
  FaHeart,
  FaRegHeart,
  FaShoppingCart,
  FaBolt,
  FaCheck,
  FaSpinner,
  FaTag,
  FaShieldAlt,
  FaTruck,
} from 'react-icons/fa';
import api, { errMsg, recordProductView } from '../services/api';
import useFetch from '../hooks/useFetch';
import { useAuth } from '../context/AuthContext';
import { useShop } from '../context/ShopContext';
import { Spinner, ErrorBox, Stars } from '../components/ui';
import { money, discountPct, availableStock } from '../utils/helpers';
import ProductGallery from '../components/product/ProductGallery';
import ProductSpecsTabs from '../components/product/ProductSpecsTabs';
import RatingBreakdown from '../components/product/RatingBreakdown';
import RelatedProductsGrid from '../components/product/RelatedProductsGrid';

export default function ProductDetails() {
  const { slug } = useParams();
  const { data, loading, error } = useFetch(`/products/${slug}`);
  const p = data?.product;
  const rv = useFetch(p ? `/products/${p._id}/reviews` : null);
  const { user } = useAuth();
  const { addToCart, toggleWish, inWish } = useShop();
  const nav = useNavigate();

  const [qty, setQty] = useState(1);
  const [cartStatus, setCartStatus] = useState('idle'); // 'idle' | 'adding' | 'added'
  const timerRef = useRef(null);

  useEffect(() => {
    setQty(1);
    setCartStatus('idle');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [slug]);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  useEffect(() => {
    if (!p?._id) return;
    if (user?._id) recordProductView(p._id).catch(() => {});
    try {
      const prev = JSON.parse(localStorage.getItem('recentlyViewed') || '[]');
      const slim = {
        _id: p._id,
        name: p.name,
        slug: p.slug,
        price: p.price,
        discountPrice: p.discountPrice,
        finalPrice: p.finalPrice,
        images: p.images?.slice(0, 1) || [],
        stock: p.stock,
        reservedStock: p.reservedStock || 0,
        ratingAvg: p.ratingAvg || 0,
        ratingCount: p.ratingCount || 0,
        category: p.category ? { name: p.category.name, slug: p.category.slug } : undefined,
      };
      const next = [slim, ...prev.filter((x) => x?._id !== p._id)].slice(0, 8);
      localStorage.setItem('recentlyViewed', JSON.stringify(next));
    } catch {
      /* ignore storage errors */
    }
  }, [user?._id, p?._id]);

  const brandName = useMemo(() => {
    if (!p) return '';
    if (p.brand) return p.brand;
    const specBrand = p.specifications?.find((s) => /^brand$/i.test(s.key || ''));
    return specBrand?.value || p.category?.name || 'Shopmate';
  }, [p]);

  if (loading) return <Spinner />;
  if (error) return <ErrorBox msg={error} />;
  if (!p) return <ErrorBox msg="Product not found" />;

  const url = `${window.location.origin}/products/${p.slug}`;
  const off = discountPct(p);
  const savings = off > 0 ? Math.max(0, (p.price || 0) - (p.finalPrice || 0)) : 0;
  const avail = availableStock(p);

  const stockMeta =
    avail > 5
      ? { label: `In Stock (${avail} available)`, cls: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' }
      : avail > 0
      ? { label: `Low Stock · Only ${avail} left`, cls: 'bg-amber-500/15 text-amber-300 border border-amber-500/30' }
      : { label: 'Out of Stock', cls: 'bg-red-500/15 text-red-300 border border-red-500/30' };

  const handleAddToCart = () => {
    if (avail < 1 || cartStatus === 'adding') return;
    setCartStatus('adding');
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      addToCart(p, qty);
      setCartStatus('added');
      timerRef.current = setTimeout(() => setCartStatus('idle'), 1500);
    }, 220);
  };

  const handleBuyNow = () => {
    if (avail < 1) return;
    nav('/checkout', { state: { buyNow: { product: p, qty } } });
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Link copied');
    } catch {
      toast.error('Could not copy link');
    }
  };

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: p.name, text: `Check out ${p.name}`, url });
      } catch {
        /* cancelled */
      }
    } else {
      copy();
    }
  };

  const submitReview = async ({ rating, comment }) => {
    try {
      await api.post(`/products/${p._id}/reviews`, { rating, comment });
      toast.success('Review submitted');
      rv.reload();
      return true;
    } catch (er) {
      toast.error(errMsg(er));
      return false;
    }
  };

  return (
    <div className="rounded-2xl bg-[#090a14] p-4 text-slate-100 sm:p-6 lg:p-8">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-2 text-xs text-slate-400">
        <Link to="/" className="hover:text-violet-300">Home</Link>
        <span>/</span>
        {p.category?.slug && (
          <>
            <Link to={`/products?category=${p.category.slug}`} className="hover:text-violet-300">
              {p.category.name}
            </Link>
            <span>/</span>
          </>
        )}
        <span className="truncate font-medium text-slate-200">{p.name}</span>
      </nav>

      {/* Top Product Section */}
      <div className="grid gap-8 lg:grid-cols-2 lg:gap-10">
        <ProductGallery images={p.images} name={p.name} discount={off} />

        <div className="flex flex-col gap-5">
          {/* Product Info Header */}
          <div className="card border-white/10 bg-[#13152b] p-5 ring-1 ring-violet-500/20 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Link
                to={p.category?.slug ? `/products?category=${p.category.slug}` : '/products'}
                className="badge inline-flex items-center gap-1.5 border border-violet-500/30 bg-violet-500/15 text-violet-300 hover:bg-violet-500/25"
              >
                <FaTag className="text-[10px]" />
                <span>{brandName}</span>
              </Link>
              <span className={`badge ${stockMeta.cls}`}>{stockMeta.label}</span>
            </div>

            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              {p.name}
            </h1>

            <div className="mt-3 flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <Stars value={p.ratingAvg} count={p.ratingCount} />
                <span className="text-xs font-semibold text-slate-300">
                  {Number(p.ratingAvg || 0).toFixed(1)}
                </span>
              </div>
              {p.sold > 0 && (
                <span className="text-xs text-slate-400">· {p.sold}+ sold</span>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-baseline gap-3 border-t border-white/10 pt-4">
              <span className="text-3xl font-extrabold text-white sm:text-4xl">
                {money(p.finalPrice)}
              </span>
              {off > 0 && (
                <>
                  <span className="text-base text-slate-400 line-through">
                    {money(p.price)}
                  </span>
                  <span className="badge bg-violet-600 text-white">{off}% OFF</span>
                  <span className="badge border border-emerald-500/30 bg-emerald-500/15 text-emerald-300">
                    Save {money(savings)}
                  </span>
                </>
              )}
            </div>

            {p.description && (
              <p className="mt-4 line-clamp-4 whitespace-pre-line text-sm leading-relaxed text-slate-300">
                {p.description}
              </p>
            )}
          </div>

          {/* Interactive Purchase Panel */}
          <div className="card border-white/10 bg-[#13152b] p-5 ring-1 ring-violet-500/20 sm:p-6">
            {avail > 0 ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-sm font-medium text-slate-300">Quantity</span>
                  <div className="inline-flex items-center rounded-lg border border-white/10 bg-[#090a14]">
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      disabled={qty <= 1}
                      aria-label="Decrease quantity"
                      className="px-3.5 py-2 text-sm font-bold text-slate-200 transition hover:bg-white/5 disabled:opacity-40"
                    >
                      −
                    </button>
                    <span className="w-11 text-center text-sm font-semibold text-white">
                      {qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.min(avail, q + 1))}
                      disabled={qty >= avail}
                      aria-label="Increase quantity"
                      className="px-3.5 py-2 text-sm font-bold text-slate-200 transition hover:bg-white/5 disabled:opacity-40"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={handleAddToCart}
                    disabled={cartStatus === 'adding'}
                    className={`btn-outline w-full border-violet-500/40 bg-violet-500/10 text-violet-200 hover:bg-violet-500/20 ${
                      cartStatus === 'added' ? '!border-emerald-500/50 !bg-emerald-500/20 !text-emerald-200' : ''
                    }`}
                  >
                    {cartStatus === 'adding' ? (
                      <>
                        <FaSpinner className="animate-spin" /> Adding...
                      </>
                    ) : cartStatus === 'added' ? (
                      <>
                        <FaCheck /> Added to Cart
                      </>
                    ) : (
                      <>
                        <FaShoppingCart /> Add to Cart
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleBuyNow}
                    className="btn-primary w-full shadow-lg shadow-violet-950/50"
                  >
                    <FaBolt /> Buy Now
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-center text-sm font-medium text-red-300">
                This item is currently out of stock. Add it to your wishlist to check back later.
              </div>
            )}

            {/* Quick Trust & Share Row */}
            <div className="mt-5 grid grid-cols-2 gap-2 border-t border-white/10 pt-4 text-xs text-slate-400">
              <div className="flex items-center gap-2">
                <FaTruck className="text-violet-400" />
                <span>Fast Dispatch &amp; COD</span>
              </div>
              <div className="flex items-center gap-2">
                <FaShieldAlt className="text-violet-400" />
                <span>7-Day Replacement</span>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/10 pt-4 text-xs">
              <button
                type="button"
                className="btn-outline !px-3 !py-1.5 !text-xs border-white/10 bg-[#090a14] text-slate-200 hover:border-violet-500/40"
                onClick={async () => {
                  if ((await toggleWish(p)) === 'login') nav('/login');
                }}
              >
                {inWish(p._id) ? <FaHeart className="text-red-500" /> : <FaRegHeart />}
                <span>{inWish(p._id) ? 'Wishlisted' : 'Wishlist'}</span>
              </button>
              <button
                type="button"
                className="btn-outline !px-3 !py-1.5 !text-xs border-white/10 bg-[#090a14] text-slate-200 hover:border-violet-500/40"
                onClick={share}
              >
                <FaShareAlt /> Share
              </button>
              <button
                type="button"
                className="btn-outline !px-3 !py-1.5 !text-xs border-white/10 bg-[#090a14] text-slate-200 hover:border-violet-500/40"
                onClick={copy}
              >
                <FaLink /> Copy link
              </button>
              <a
                className="btn-outline !px-3 !py-1.5 !text-xs border-white/10 bg-[#090a14] text-emerald-400 hover:border-emerald-500/40"
                target="_blank"
                rel="noreferrer"
                href={`https://wa.me/?text=${encodeURIComponent(`${p.name} ${url}`)}`}
              >
                <FaWhatsapp /> WhatsApp
              </a>
              <a
                className="btn-outline !px-3 !py-1.5 !text-xs border-white/10 bg-[#090a14] text-sky-400 hover:border-sky-500/40"
                target="_blank"
                rel="noreferrer"
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`}
              >
                <FaFacebook /> Facebook
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Specifications / Warranty / Shipping Tabs */}
      <div className="mt-10">
        <ProductSpecsTabs specifications={p.specifications} description={p.description} />
      </div>

      {/* Customer Rating Breakdown & Reviews */}
      <RatingBreakdown
        ratingAvg={p.ratingAvg}
        ratingCount={p.ratingCount}
        reviews={rv.data?.reviews || []}
        user={user}
        onSubmitReview={submitReview}
      />

      {/* Dynamic Related Products Grid */}
      <RelatedProductsGrid items={data.related || []} category={p.category} />
    </div>
  );
}
