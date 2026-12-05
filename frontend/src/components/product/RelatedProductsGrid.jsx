import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FaEye, FaShoppingCart, FaTimes } from 'react-icons/fa';
import { imgUrl } from '../../services/api';
import { money, discountPct } from '../../utils/helpers';
import { useShop } from '../../context/ShopContext';
import { Stars } from '../ui';

export default function RelatedProductsGrid({ items = [], category }) {
  const { addToCart } = useShop();
  const [quickView, setQuickView] = useState(null);

  const topRated = useMemo(() => {
    return [...items]
      .sort((a, b) => (b.ratingAvg || 0) - (a.ratingAvg || 0) || (b.ratingCount || 0) - (a.ratingCount || 0))
      .slice(0, 4);
  }, [items]);

  if (topRated.length === 0) return null;

  return (
    <section className="mt-12">
      <div className="mb-5 flex items-end justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-white sm:text-2xl">Related Products</h2>
          <p className="text-xs text-slate-400">
            Top-rated picks from {category?.name || 'this category'}
          </p>
        </div>
        {category?.slug && (
          <Link
            to={`/products?category=${category.slug}`}
            className="text-sm font-semibold text-violet-400 hover:text-violet-300"
          >
            View all →
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {topRated.map((item) => {
          const p = { ...item, category: item.category || category };
          const off = discountPct(p);
          return (
            <div
              key={p._id}
              className="card group flex flex-col overflow-hidden border-white/10 bg-[#13152b] transition hover:border-violet-500/40 hover:ring-1 hover:ring-violet-500/20"
            >
              <div className="relative aspect-square overflow-hidden bg-[#090a14]">
                <Link to={`/products/${p.slug}`} className="block h-full w-full">
                  <img
                    src={imgUrl(p.images?.[0])}
                    alt={p.name}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                </Link>
                {off > 0 && (
                  <span className="badge absolute left-2.5 top-2.5 bg-violet-600 text-white">
                    {off}% OFF
                  </span>
                )}

                {/* Hover Quick Actions */}
                <div className="absolute inset-x-2.5 bottom-2.5 flex translate-y-2 gap-2 opacity-0 transition duration-200 group-hover:translate-y-0 group-hover:opacity-100">
                  <button
                    type="button"
                    onClick={() => setQuickView(p)}
                    className="btn-outline flex-1 !py-2 !text-xs backdrop-blur-md bg-[#090a14]/85 border-white/15 text-slate-100 hover:bg-[#13152b]"
                  >
                    <FaEye /> Quick View
                  </button>
                  <button
                    type="button"
                    disabled={p.stock < 1}
                    onClick={() => addToCart(p, 1)}
                    className="btn-primary !px-3 !py-2 !text-xs"
                    aria-label={`Add ${p.name} to cart`}
                  >
                    <FaShoppingCart />
                  </button>
                </div>
              </div>

              <div className="flex flex-1 flex-col gap-1.5 p-4">
                <span className="text-xs text-violet-400">{p.category?.name}</span>
                <Link
                  to={`/products/${p.slug}`}
                  className="line-clamp-2 text-sm font-semibold text-white hover:text-violet-300"
                >
                  {p.name}
                </Link>
                <Stars value={p.ratingAvg} count={p.ratingCount} />
                <div className="mt-auto flex items-baseline justify-between pt-2">
                  <div>
                    <span className="text-base font-bold text-white">{money(p.finalPrice)}</span>
                    {off > 0 && (
                      <span className="ml-2 text-xs text-slate-400 line-through">
                        {money(p.price)}
                      </span>
                    )}
                  </div>
                  <span
                    className={`badge ${
                      p.stock > 5
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : p.stock > 0
                        ? 'bg-amber-500/15 text-amber-300'
                        : 'bg-red-500/15 text-red-300'
                    }`}
                  >
                    {p.stock > 5 ? 'In Stock' : p.stock > 0 ? 'Low Stock' : 'Out of Stock'}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick View Modal */}
      {quickView && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setQuickView(null)}
        >
          <div
            className="card relative grid w-full max-w-2xl overflow-hidden border-white/10 bg-[#13152b] ring-1 ring-violet-500/30 sm:grid-cols-2"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setQuickView(null)}
              aria-label="Close quick view"
              className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-[#090a14]/80 text-slate-300 hover:text-white"
            >
              <FaTimes className="text-xs" />
            </button>

            <div className="aspect-square bg-[#090a14]">
              <img
                src={imgUrl(quickView.images?.[0])}
                alt={quickView.name}
                className="h-full w-full object-cover"
              />
            </div>

            <div className="flex flex-col justify-between p-5">
              <div className="space-y-2">
                <span className="badge bg-violet-500/15 text-violet-300">
                  {quickView.category?.name || 'Product'}
                </span>
                <h3 className="text-lg font-bold text-white">{quickView.name}</h3>
                <Stars value={quickView.ratingAvg} count={quickView.ratingCount} />
                <div className="flex items-baseline gap-2 pt-1">
                  <span className="text-2xl font-extrabold text-white">
                    {money(quickView.finalPrice)}
                  </span>
                  {discountPct(quickView) > 0 && (
                    <span className="text-sm text-slate-400 line-through">
                      {money(quickView.price)}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400">
                  {quickView.stock > 0 ? `${quickView.stock} units available` : 'Currently out of stock'}
                </p>
              </div>

              <div className="mt-5 flex flex-col gap-2">
                <button
                  type="button"
                  disabled={quickView.stock < 1}
                  onClick={() => {
                    addToCart(quickView, 1);
                    setQuickView(null);
                  }}
                  className="btn-primary w-full"
                >
                  <FaShoppingCart /> Add to Cart
                </button>
                <Link
                  to={`/products/${quickView.slug}`}
                  onClick={() => setQuickView(null)}
                  className="btn-outline w-full"
                >
                  View Full Details
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
