import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';

const FLY_EVENT = 'shopmate:fly-to-cart';
const TOAST_DURATION_MS = 4000;

const UPSELL_MESSAGES = [
  '🚀 Launched into your cart! Add 1 more item to build an even better setup.',
  '✨ Great pick! Keep exploring—pair it with another item to complete your collection.',
  "🔥 Awesome choice! Your cart is taking shape—grab one more favorite while you're here!",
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

export default function FlyToCartOverlay() {
  const [launches, setLaunches] = useState([]);
  const [toast, setToast] = useState(null);
  const messageIndexRef = useRef(0);
  const toastTimerRef = useRef(null);

  useEffect(() => {
    const onFly = (event) => {
      const { startRect } = event.detail || {};
      if (!startRect) return;

      const targetEl =
        document.querySelector('[data-cart-target]') ||
        document.querySelector('a[href="/cart"]');

      if (targetEl) {
        const targetRect = targetEl.getBoundingClientRect();
        const startX = startRect.left;
        const startY = startRect.top;
        const endX = targetRect.left + targetRect.width / 2 - 22;
        const endY = targetRect.top + targetRect.height / 2 - 22;

        const dx = endX - startX;
        const dy = endY - startY;
        const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;

        const midX = startX + dx * 0.35;
        const midY = Math.min(startY, endY) - Math.max(70, Math.abs(dy) * 0.25);

        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        setLaunches((prev) => [
          ...prev,
          { id, startX, startY, midX, midY, endX, endY, angleDeg },
        ]);
      }

      // Show rotating encouraging upsell toast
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

  const handleLaunchComplete = (id) => {
    setLaunches((prev) => prev.filter((item) => item.id !== id));
    const targetEl =
      document.querySelector('[data-cart-target]') ||
      document.querySelector('a[href="/cart"]');
    pulseCartTarget(targetEl);
  };

  const dismissToast = () => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(null);
  };

  return (
    <>
      {/* Pointer-events-none rocket launch layer */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
      >
        {launches.map((item) => (
          <motion.div
            key={item.id}
            initial={{
              x: item.startX,
              y: item.startY,
              scale: 0.9,
              opacity: 1,
              rotate: item.angleDeg * 0.35,
            }}
            animate={{
              x: [item.startX, item.midX, item.endX],
              y: [item.startY, item.midY, item.endY],
              scale: [0.9, 1.25, 0.4],
              opacity: [1, 1, 0],
              rotate: [item.angleDeg * 0.35, item.angleDeg * 0.85, item.angleDeg],
            }}
            transition={{
              duration: 0.75,
              times: [0, 0.4, 1],
              ease: [0.22, 1, 0.36, 1],
            }}
            onAnimationComplete={() => handleLaunchComplete(item.id)}
            className="fixed left-0 top-0"
          >
            <RocketGraphic />
          </motion.div>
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
            className="fixed bottom-20 right-6 z-40 w-[calc(100vw-3rem)] max-w-sm overflow-hidden rounded-2xl border border-cyan-400/30 bg-white/85 p-4 text-slate-800 shadow-xl backdrop-blur-md dark:border-cyan-400/25 dark:bg-slate-900/85 dark:text-slate-100"
          >
            <div className="flex items-start justify-between gap-3">
              <p className="text-xs font-medium leading-relaxed sm:text-sm">
                {toast.message}
              </p>
              <button
                type="button"
                onClick={dismissToast}
                aria-label="Dismiss notification"
                className="shrink-0 rounded-lg px-1.5 py-0.5 text-base leading-none text-slate-400 transition-colors hover:bg-slate-200/60 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
              >
                ×
              </button>
            </div>

            <div className="mt-2.5 flex items-center justify-end">
              <Link
                to="/cart"
                onClick={dismissToast}
                className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-indigo-600 to-cyan-500 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-transform hover:scale-[1.02]"
              >
                View Cart →
              </Link>
            </div>

            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-slate-200/60 dark:bg-white/10">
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
