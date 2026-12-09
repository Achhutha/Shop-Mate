import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useMotionTemplate, useMotionValue, useSpring } from 'framer-motion';
import { FaHeart, FaRegHeart } from 'react-icons/fa';
import { ShoppingBag } from 'lucide-react';
import { imgUrl, onImgError } from '../services/api';
import { money, discountPct, availableStock } from '../utils/helpers';
import { useShop } from '../context/ShopContext';
import { Stars } from './ui';
import { triggerFlyToCart } from './FlyToCartOverlay';

const SPRING_CONFIG = { stiffness: 260, damping: 22, mass: 0.5 };
const HOLO_CLIP =
  'polygon(18px 0%, calc(100% - 18px) 0%, 100% 18px, 100% calc(100% - 18px), calc(100% - 18px) 100%, 18px 100%, 0% calc(100% - 18px), 0% 18px)';
const STUDIO_CLIP =
  'polygon(12px 0%, calc(100% - 12px) 0%, 100% 12px, 100% calc(100% - 12px), calc(100% - 12px) 100%, 12px 100%, 0% calc(100% - 12px), 0% 12px)';

export default function ProductCard({ p, reason, matchTag }) {
  const { addToCart, toggleWish, inWish } = useShop();
  const nav = useNavigate();
  const cardRef = useRef(null);
  const [hovered, setHovered] = useState(false);

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const glareX = useMotionValue(50);
  const glareY = useMotionValue(50);

  const rotateX = useSpring(rawRotateX, SPRING_CONFIG);
  const rotateY = useSpring(rawRotateY, SPRING_CONFIG);
  const glareBackground = useMotionTemplate`radial-gradient(circle at ${glareX}% ${glareY}%, rgba(165, 243, 252, 0.24) 0%, rgba(167, 139, 250, 0.08) 40%, rgba(15, 23, 42, 0) 70%)`;

  const off = discountPct(p);
  const avail = availableStock(p);
  const badgeText = reason || matchTag || p?.matchTag;
  const displayPrice = p.finalPrice || (p.discountPrice > 0 && p.discountPrice < p.price ? p.discountPrice : p.price);
  const wish = async () => { if ((await toggleWish(p)) === 'login') nav('/login'); };

  const resetTilt = () => {
    rawRotateX.set(0);
    rawRotateY.set(0);
    setHovered(false);
  };

  const handleMouseMove = (e) => {
    if (
      typeof window === 'undefined' ||
      !window.matchMedia?.('(hover: hover) and (pointer: fine)').matches ||
      !cardRef.current
    ) {
      return;
    }
    const rect = cardRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const px = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));

    rawRotateY.set((px - 0.5) * 16);
    rawRotateX.set((0.5 - py) * 16);
    glareX.set(px * 100);
    glareY.set(py * 100);
    if (!hovered) setHovered(true);
  };

  const handleAddToCart = (e) => {
    if (avail < 1) return;
    const buttonRect = e.currentTarget.getBoundingClientRect();
    addToCart(p);
    triggerFlyToCart(imgUrl(p.images?.[0]), buttonRect);
  };

  return (
    <div data-holo-pod className="h-full">
      <motion.div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={resetTilt}
        onTouchStart={resetTilt}
        whileHover={{ y: -4 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        style={{
          perspective: 1000,
          transformPerspective: 1000,
          rotateX,
          rotateY,
        }}
        className="group relative h-full holo-aura holo-aura-hover transition-all duration-[450ms] ease-out"
      >
        {/* Prismatic chamfered outer rim */}
        <div
          style={{ clipPath: HOLO_CLIP }}
          className="h-full bg-gradient-to-br from-cyan-400/65 via-violet-500/55 to-fuchsia-500/65 p-[1.5px] transition-all duration-[450ms] ease-out group-hover:from-cyan-300 group-hover:via-violet-400 group-hover:to-fuchsia-400"
        >
          {/* Chamfered inner dark-glass pod */}
          <div
            style={{ clipPath: HOLO_CLIP }}
            className="card relative flex h-full flex-col overflow-hidden border-0 bg-[#0b0e1f]/95 shadow-none"
          >
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-[450ms] ease-out"
              style={{
                background: glareBackground,
                opacity: hovered ? 1 : 0,
              }}
            />

            {/* Studio Aura Image Well */}
            <div className="p-2.5 pb-0">
              <div
                style={{ clipPath: STUDIO_CLIP }}
                className="relative aspect-square overflow-hidden border border-cyan-400/20 bg-slate-950/80"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'radial-gradient(circle at 50% 50%, rgba(34, 211, 238, 0.26) 0%, rgba(139, 92, 246, 0.18) 45%, rgba(217, 70, 239, 0.06) 72%, transparent 100%)',
                  }}
                />
                <Link to={`/products/${p.slug}`} className="relative z-[1] block h-full w-full">
                  <img
                    src={imgUrl(p.images?.[0])}
                    onError={onImgError}
                    alt={p.name}
                    loading="lazy"
                    className="h-full w-full object-contain p-3 drop-shadow-[0_6px_18px_rgba(34,211,238,0.22)] transition duration-[450ms] ease-out group-hover:scale-105"
                  />
                </Link>
                {off > 0 && (
                  <span className="badge absolute left-2.5 top-2.5 z-[2] border border-pink-300/40 bg-gradient-to-r from-pink-600/90 to-rose-600/90 text-pink-100 shadow-[0_0_12px_rgba(244,114,182,0.4)]">
                    {off}% OFF
                  </span>
                )}
                <button
                  onClick={wish}
                  aria-label="Wishlist"
                  className="absolute right-2.5 top-2.5 z-[2] rounded-full border border-pink-400/35 bg-slate-950/80 p-2 text-pink-300 shadow-[0_0_10px_rgba(244,114,182,0.25)] backdrop-blur-sm transition duration-[450ms] hover:border-pink-300/70 hover:text-pink-200"
                >
                  {inWish(p._id) ? <FaHeart /> : <FaRegHeart />}
                </button>
              </div>
            </div>

            <div className="flex flex-1 flex-col gap-1.5 p-3.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300/80">
                {p.category?.name}
              </span>
              <Link
                to={`/products/${p.slug}`}
                className="line-clamp-2 text-sm font-semibold text-cyan-100 transition-colors duration-[450ms] hover:text-cyan-200"
              >
                {p.name}
              </Link>
              {badgeText && (
                <span className="inline-flex w-fit items-center rounded-md border border-violet-400/35 bg-violet-500/15 px-2 py-0.5 text-[11px] font-medium text-violet-200">
                  {badgeText}
                </span>
              )}
              <Stars value={p.ratingAvg} count={p.ratingCount} />
              <div className="mt-auto flex items-end justify-between gap-2 pt-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-base font-bold text-amber-200 sm:text-lg">
                      {money(displayPrice)}
                    </span>
                    {off > 0 && (
                      <span className="text-xs text-violet-300/50 line-through">
                        {money(p.price)}
                      </span>
                    )}
                  </div>
                  <div
                    className={`text-xs font-medium ${
                      avail > 0
                        ? avail <= 5
                          ? 'text-amber-300'
                          : 'text-emerald-300'
                        : 'text-pink-300'
                    }`}
                  >
                    {avail > 0 ? (avail <= 5 ? `Only ${avail} left` : 'In stock') : 'Out of stock'}
                  </div>
                </div>
                <button
                  disabled={avail < 1}
                  onClick={handleAddToCart}
                  className="btn-primary shrink-0 !p-2.5"
                  aria-label="Add to cart"
                >
                  <ShoppingBag className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
