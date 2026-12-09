import { Link } from 'react-router-dom';
import { FaShoppingCart, FaExternalLinkAlt, FaStar } from 'react-icons/fa';
import { imgUrl, onImgError } from '../services/api';
import { money, discountPct, availableStock } from '../utils/helpers';

const HOLO_CLIP_SM =
  'polygon(14px 0%, calc(100% - 14px) 0%, 100% 14px, 100% calc(100% - 14px), calc(100% - 14px) 100%, 14px 100%, 0% calc(100% - 14px), 0% 14px)';

export default function CopilotProductCard({ p, onRequestCart, onViewDetails }) {
  const off = discountPct(p);
  const avail = availableStock(p);
  const badge = p.reason || p.matchTag;
  const displayPrice = p.finalPrice || (p.discountPrice > 0 && p.discountPrice < p.price ? p.discountPrice : p.price);

  return (
    <div className="holo-aura holo-aura-hover transition-all duration-200">
      <div
        style={{ clipPath: HOLO_CLIP_SM }}
        className="bg-gradient-to-br from-cyan-400/55 via-violet-500/50 to-fuchsia-500/55 p-[1.5px]"
      >
        <div
          style={{ clipPath: HOLO_CLIP_SM }}
          className="flex gap-3 bg-[#0b0e1f]/95 p-2.5"
        >
          <Link
            to={`/products/${p.slug}`}
            onClick={onViewDetails}
            className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-cyan-400/20 bg-slate-950/80"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(circle at 50% 50%, rgba(34, 211, 238, 0.25) 0%, rgba(139, 92, 246, 0.16) 55%, transparent 100%)',
              }}
            />
            <img
              src={imgUrl(p.images?.[0])}
              onError={onImgError}
              alt={p.name}
              loading="lazy"
              className="relative z-[1] h-full w-full object-contain p-1.5"
            />
          </Link>

          <div className="flex min-w-0 flex-1 flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-2">
                <Link
                  to={`/products/${p.slug}`}
                  onClick={onViewDetails}
                  className="line-clamp-2 text-xs font-semibold text-cyan-100 hover:text-cyan-200"
                >
                  {p.name}
                </Link>
                {off > 0 && (
                  <span className="shrink-0 rounded border border-pink-400/35 bg-pink-500/20 px-1.5 py-0.5 text-[10px] font-bold text-pink-200">
                    {off}% OFF
                  </span>
                )}
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                <span className="font-bold text-amber-200">{money(displayPrice)}</span>
                {off > 0 && <span className="text-violet-300/50 line-through">{money(p.price)}</span>}
                {(p.ratingAvg > 0 || p.ratingCount > 0) && (
                  <span className="inline-flex items-center gap-0.5 text-amber-300">
                    <FaStar className="text-[10px]" />
                    <span className="font-medium text-violet-200">
                      {Number(p.ratingAvg).toFixed(1)}
                      {p.ratingCount > 0 ? ` (${p.ratingCount})` : ''}
                    </span>
                  </span>
                )}
              </div>

              {badge && (
                <span className="mt-1 inline-block rounded border border-violet-400/30 bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-medium text-violet-200">
                  {badge}
                </span>
              )}
            </div>

            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                disabled={avail < 1}
                onClick={() => onRequestCart?.(p)}
                className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/40 bg-gradient-to-r from-violet-600/90 to-cyan-600/90 px-2.5 py-1 text-[11px] font-semibold text-cyan-100 shadow-[0_0_10px_rgba(34,211,238,0.25)] transition hover:from-violet-500 hover:to-cyan-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <FaShoppingCart className="text-[10px]" />
                <span>{avail < 1 ? 'Out of stock' : 'Add to Cart'}</span>
              </button>
              <Link
                to={`/products/${p.slug}`}
                onClick={onViewDetails}
                className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/25 bg-slate-900/70 px-2.5 py-1 text-[11px] font-medium text-violet-200 transition hover:border-cyan-400/50 hover:text-cyan-200"
              >
                <span>View Details</span>
                <FaExternalLinkAlt className="text-[9px]" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
