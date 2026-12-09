import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import gsap from 'gsap';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';
import confetti from 'canvas-confetti';
import { Rocket, ShoppingBag, Sparkles, X } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { money } from '../utils/helpers';

gsap.registerPlugin(MotionPathPlugin);

const FLY_EVENT = 'shopmate:fly-to-cart';
const TOAST_DURATION_MS = 4500;
const FREE_SHIPPING_THRESHOLD = 999;

const UPSELL_MESSAGES = [
  'Launched into your cart! Add 1 more item to build an even better setup.',
  'Great pick! Keep exploring—pair it with another item to complete your collection.',
  "Awesome choice! Your cart is taking shape—grab one more favorite while you're here!",
];

/**
 * Dispatch a custom event to launch a rocket toward the navbar cart icon and show an upsell toast.
 * @param {string} imgSrc - Image URL of the added product (kept for API compatibility).
 * @param {DOMRect} startRect - Bounding rect of the trigger element (e.g. Add to Cart button).
 */
export function triggerFlyToCart(imgSrc, startRect) {
  if (typeof window === 'undefined' || !startRect) return;
  window.dispatchEvent(
    new CustomEvent(FLY_EVENT, {
      detail: { imgSrc, startRect },
    })
  );
}

function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function fireConfettiBurst({ particleCount = 55, spread = 60, origin = { y: 0.75 } } = {}) {
  if (typeof window === 'undefined' || prefersReducedMotion()) return;
  try {
    confetti({
      particleCount,
      spread,
      gravity: 0.7,
      ticks: 240,
      origin,
      colors: ['#22d3ee', '#8b5cf6', '#d946ef', '#fbbf24', '#34d399'],
      disableForReducedMotion: true,
    });
  } catch {
    // Ignore confetti errors in restricted environments
  }
}

function pulseCartTarget(targetEl) {
  if (!targetEl) return;
  targetEl.classList.add('scale-125', 'transition-transform', 'duration-200');
  if (typeof targetEl.animate === 'function') {
    targetEl.animate(
      [
        { transform: 'scale(1)' },
        { transform: 'scale(1.32)' },
        { transform: 'scale(0.94)' },
        { transform: 'scale(1)' },
      ],
      { duration: 380, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }
    );
  }
  window.setTimeout(() => {
    targetEl.classList.remove('scale-125', 'transition-transform', 'duration-200');
  }, 380);
}

function RocketGraphic() {
  return (
    <div className="relative flex h-11 w-11 items-center justify-center drop-shadow-[0_0_12px_rgba(34,211,238,0.75)]">
      {/* Trailing exhaust sparks */}
      <motion.span
        animate={{ y: [0, 14, 22], opacity: [0.9, 0.6, 0], scale: [1, 0.7, 0.3] }}
        transition={{ repeat: Infinity, duration: 0.35, ease: 'easeOut' }}
        className="absolute bottom-0 left-4 h-1.5 w-1.5 rounded-full bg-amber-300"
      />
      <motion.span
        animate={{ y: [0, 16, 26], x: [-2, -5, -7], opacity: [0.85, 0.5, 0], scale: [1, 0.6, 0.2] }}
        transition={{ repeat: Infinity, duration: 0.42, delay: 0.08, ease: 'easeOut' }}
        className="absolute bottom-0 right-4 h-1.5 w-1.5 rounded-full bg-cyan-300"
      />
      <motion.span
        animate={{ y: [2, 18, 28], x: [1, 4, 6], opacity: [0.8, 0.4, 0] }}
        transition={{ repeat: Infinity, duration: 0.38, delay: 0.14, ease: 'easeOut' }}
        className="absolute bottom-0 left-5 h-1 w-1 rounded-full bg-orange-400"
      />

      <svg
        width="44"
        height="44"
        viewBox="0 0 44 44"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="overflow-visible"
      >
        <defs>
          <linearGradient id="rocketBody" x1="22" y1="3" x2="22" y2="33" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#f8fafc" />
            <stop offset="65%" stopColor="#e0e7ff" />
            <stop offset="100%" stopColor="#6366f1" />
          </linearGradient>
          <linearGradient id="thrusterFlame" x1="22" y1="31" x2="22" y2="43" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#22d3ee" />
            <stop offset="50%" stopColor="#fbbf24" />
            <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Thruster flame */}
        <motion.path
          d="M18.5 31.5 C19.5 36.5, 21 41.5, 22 43 C23 41.5, 24.5 36.5, 25.5 31.5 Z"
          fill="url(#thrusterFlame)"
          animate={{ scaleY: [0.85, 1.25, 0.9], opacity: [0.85, 1, 0.85] }}
          transition={{ repeat: Infinity, duration: 0.18, ease: 'easeInOut' }}
          style={{ transformOrigin: '22px 31.5px' }}
        />

        {/* Left & right fins */}
        <path d="M15.5 23.5 L10 30.5 L16 29 Z" fill="#4f46e5" />
        <path d="M28.5 23.5 L34 30.5 L28 29 Z" fill="#4f46e5" />

        {/* Rocket body */}
        <path
          d="M22 3 C27.2 8.5, 29 16.5, 27.5 29.5 L16.5 29.5 C15 16.5, 16.8 8.5, 22 3 Z"
          fill="url(#rocketBody)"
          stroke="#312e81"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />

        {/* Nose cone accent */}
        <path d="M22 3 C24.3 5.5, 25.6 8.2, 26.2 10.5 L17.8 10.5 C18.4 8.2, 19.7 5.5, 22 3 Z" fill="#06b6d4" />

        {/* Cockpit window */}
        <circle cx="22" cy="17.5" r="3.4" fill="#0f172a" stroke="#22d3ee" strokeWidth="1.4" />
        <circle cx="21" cy="16.5" r="1" fill="#e0f2fe" />

        {/* Nozzle */}
        <rect x="18.5" y="29.5" width="7" height="2.5" rx="1" fill="#334155" />
      </svg>
    </div>
  );
}

function RocketLaunchItem({ item, onComplete }) {
  const rocketRef = useRef(null);

  useEffect(() => {
    const el = rocketRef.current;
    if (!el) return undefined;

    if (prefersReducedMotion()) {
      onComplete(item.id);
      return undefined;
    }

    const ctx = gsap.context(() => {
      gsap.set(el, {
        x: item.startX,
        y: item.startY,
        scale: 0.9,
        opacity: 1,
        transformOrigin: '50% 50%',
      });

      const tl = gsap.timeline({
        onComplete: () => onComplete(item.id),
      });

      tl.to(el, {
        duration: 1.05,
        ease: 'power2.inOut',
        motionPath: {
          path: [
            { x: item.startX, y: item.startY },
            { x: item.midX, y: item.midY },
            { x: item.endX, y: item.endY },
          ],
          curviness: 1.35,
          autoRotate: 90,
        },
      })
        .to(
          el,
          {
            scale: 1.22,
            duration: 0.4,
            ease: 'power2.out',
          },
          0
        )
        .to(
          el,
          {
            scale: 0.45,
            opacity: 0,
            duration: 0.35,
            ease: 'power2.in',
          },
          0.7
        );
    }, rocketRef);

    return () => ctx.revert();
  }, [item, onComplete]);

  return (
    <div ref={rocketRef} className="fixed left-0 top-0 will-change-transform">
      <RocketGraphic />
    </div>
  );
}

export default function FlyToCartOverlay() {
  const { cart } = useShop();
  const [launches, setLaunches] = useState([]);
  const [toast, setToast] = useState(null);
  const messageIndexRef = useRef(0);
  const toastTimerRef = useRef(null);

  const subtotal = useMemo(() => {
    return (cart || []).reduce((sum, item) => {
      const p = item?.product || {};
      const unit =
        p.finalPrice ||
        (p.discountPrice > 0 && p.discountPrice < p.price ? p.discountPrice : p.price) ||
        0;
      return sum + unit * (item?.qty || 1);
    }, 0);
  }, [cart]);

  const prevSubtotalRef = useRef(subtotal);

  useEffect(() => {
    const prev = prevSubtotalRef.current;
    prevSubtotalRef.current = subtotal;
    if (prev < FREE_SHIPPING_THRESHOLD && subtotal >= FREE_SHIPPING_THRESHOLD) {
      fireConfettiBurst({ particleCount: 75, spread: 72, origin: { y: 0.72 } });
    }
  }, [subtotal]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const onFly = (event) => {
      const { startRect } = event.detail || {};
      if (!startRect) return;

      const targetEl =
        document.querySelector('[data-cart-target]') ||
        document.querySelector('a[href="/cart"]');

      const fallbackRect = {
        left: window.innerWidth - 56,
        top: 20,
        width: 28,
        height: 28,
      };
      const targetRect = targetEl ? targetEl.getBoundingClientRect() : fallbackRect;

      const startX = startRect.left;
      const startY = startRect.top;
      const endX = targetRect.left + targetRect.width / 2 - 22;
      const endY = targetRect.top + targetRect.height / 2 - 22;

      const dx = endX - startX;
      const dy = endY - startY;

      const midX = startX + dx * 0.42;
      const midY = Math.min(startY, endY) - Math.max(85, Math.abs(dy) * 0.28);

      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setLaunches((prev) => [
        ...prev,
        { id, startX, startY, midX, midY, endX, endY },
      ]);

      const originX = Math.min(0.95, Math.max(0.05, (startRect.left + startRect.width / 2) / window.innerWidth));
      const originY = Math.min(0.95, Math.max(0.05, (startRect.top + startRect.height / 2) / window.innerHeight));
      fireConfettiBurst({
        particleCount: 50,
        spread: 58,
        origin: { x: originX, y: originY },
      });

      const msg = UPSELL_MESSAGES[messageIndexRef.current % UPSELL_MESSAGES.length];
      messageIndexRef.current += 1;
      const toastId = Date.now();
      setToast({ id: toastId, message: msg });

      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, TOAST_DURATION_MS);
    };

    window.addEventListener(FLY_EVENT, onFly);
    return () => {
      window.removeEventListener(FLY_EVENT, onFly);
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleLaunchComplete = useCallback((id) => {
    setLaunches((prev) => prev.filter((item) => item.id !== id));
    const targetEl =
      document.querySelector('[data-cart-target]') ||
      document.querySelector('a[href="/cart"]');
    pulseCartTarget(targetEl);
  }, []);

  const dismissToast = () => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(null);
  };

  const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const shippingProgress = Math.min(
    100,
    Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100)
  );

  return (
    <>
      {/* Pointer-events-none rocket launch layer */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
      >
        {launches.map((item) => (
          <RocketLaunchItem
            key={item.id}
            item={item}
            onComplete={handleLaunchComplete}
          />
        ))}
      </div>

      {/* Encouraging upsell toast positioned above AICopilot */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 18, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.95 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="fixed bottom-20 right-6 z-40 w-[calc(100vw-3rem)] max-w-sm overflow-hidden rounded-2xl border border-cyan-400/30 bg-[#0b0e1f]/90 p-4 text-cyan-100 shadow-xl backdrop-blur-md"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-cyan-400/35 bg-cyan-500/15 text-cyan-300">
                  <Rocket className="h-4 w-4" />
                </span>
                <p className="text-xs font-medium leading-relaxed sm:text-sm">
                  {toast.message}
                </p>
              </div>
              <button
                type="button"
                onClick={dismissToast}
                aria-label="Dismiss notification"
                className="shrink-0 rounded-lg p-1 text-violet-300 transition-colors hover:bg-white/10 hover:text-cyan-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Live ₹999 free-shipping progress bar */}
            <div className="mt-3 rounded-xl border border-cyan-400/20 bg-slate-950/70 p-2.5">
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium">
                <span className="inline-flex items-center gap-1 text-cyan-200">
                  <Sparkles className="h-3 w-3 text-cyan-300" />
                  {remainingForFreeShipping > 0
                    ? `Add ${money(remainingForFreeShipping)} more for free shipping`
                    : 'Unlocked free shipping (₹999+)!'}
                </span>
                <span className="tabular-nums text-violet-200">{shippingProgress}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  style={{ width: `${shippingProgress}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-violet-500 to-fuchsia-500 transition-all duration-500 ease-out"
                />
              </div>
            </div>

            <div className="mt-2.5 flex items-center justify-end">
              <Link
                to="/cart"
                onClick={dismissToast}
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-cyan-500 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-transform hover:scale-[1.02]"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>View Cart</span>
              </Link>
            </div>

            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white/10">
              <motion.div
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: TOAST_DURATION_MS / 1000, ease: 'linear' }}
                style={{ transformOrigin: 'left' }}
                className="h-full w-full bg-gradient-to-r from-cyan-400 to-indigo-500"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
