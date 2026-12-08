import { Link } from 'react-router-dom';
import { FaShoppingCart, FaExternalLinkAlt, FaStar } from 'react-icons/fa';
import { imgUrl, onImgError } from '../services/api';
import { money, discountPct, availableStock } from '../utils/helpers';

export default function CopilotProductCard({ p, onRequestCart, onViewDetails }) {
  const off = discountPct(p);
  const avail = availableStock(p);
  const badge = p.reason || p.matchTag;
  const displayPrice = p.finalPrice || (p.discountPrice > 0 && p.discountPrice < p.price ? p.discountPrice : p.price);

  return (
    <div className="flex gap-3 rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm transition hover:border-brand-300 dark:border-dark-border dark:bg-dark-card dark:hover:border-violetAccent-500/50">
      <Link
        to={`/products/${p.slug}`}
        onClick={onViewDetails}
        className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-slate-50 dark:bg-dark-bg"
      >
        <img
          src={imgUrl(p.images?.[0])}
          onError={onImgError}
          alt={p.name}
          loading="lazy"
          className="h-full w-full object-contain p-1"
        />
      </Link>

      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <div>
          <div className="flex items-start justify-between gap-2">
            <Link
              to={`/products/${p.slug}`}
              onClick={onViewDetails}
              className="line-clamp-2 text-xs font-semibold text-slate-900 hover:text-brand-600 dark:text-slate-100 dark:hover:text-violetAccent-500"
            >
              {p.name}
            </Link>
            {off > 0 && (
              <span className="shrink-0 rounded bg-red-500/10 px-1.5 py-0.5 text-[10px] font-bold text-red-600 dark:text-red-400">
                {off}% OFF
              </span>
            )}
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
            <span className="font-bold text-slate-900 dark:text-white">{money(displayPrice)}</span>
            {off > 0 && <span className="text-slate-400 line-through">{money(p.price)}</span>}
            {(p.ratingAvg > 0 || p.ratingCount > 0) && (
              <span className="inline-flex items-center gap-0.5 text-amber-500">
                <FaStar className="text-[10px]" />
                <span className="font-medium text-slate-600 dark:text-slate-300">
                  {Number(p.ratingAvg).toFixed(1)}
                  {p.ratingCount > 0 ? ` (${p.ratingCount})` : ''}
                </span>
              </span>
            )}
          </div>

          {badge && (
            <span className="mt-1 inline-block rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-medium text-brand-700 dark:bg-violetAccent-600/20 dark:text-violet-300">
              {badge}
            </span>
          )}
        </div>

        <div className="mt-2 flex items-center gap-2">
          <button
            type="button"
            disabled={avail < 1}
            onClick={() => onRequestCart?.(p)}
            className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-violetAccent-600 dark:hover:bg-violetAccent-500"
          >
            <FaShoppingCart className="text-[10px]" />
            <span>{avail < 1 ? 'Out of stock' : 'Add to Cart'}</span>
          </button>
          <Link
            to={`/products/${p.slug}`}
            onClick={onViewDetails}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:bg-slate-100 dark:border-dark-border dark:text-slate-300 dark:hover:bg-white/5"
          >
            <span>View Details</span>
            <FaExternalLinkAlt className="text-[9px]" />
          </Link>
        </div>
      </div>
    </div>
  );
}
