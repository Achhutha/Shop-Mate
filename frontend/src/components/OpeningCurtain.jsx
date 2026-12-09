import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

const INTRO_STORAGE_KEY = 'shopmate_intro_seen';

export default function OpeningCurtain() {
  const [shouldRender, setShouldRender] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.sessionStorage.getItem(INTRO_STORAGE_KEY) !== '1';
    } catch {
      return false;
    }
  });
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    if (!shouldRender) return undefined;

    const timer = window.setTimeout(() => {
      setExiting(true);
      try {
        window.sessionStorage.setItem(INTRO_STORAGE_KEY, '1');
      } catch {
        // Ignore storage errors in restricted contexts
      }
    }, 900);

    return () => window.clearTimeout(timer);
  }, [shouldRender]);

  if (!shouldRender) return null;

  return (
    <motion.div
      aria-hidden="true"
      initial={{ y: 0 }}
      animate={{ y: exiting ? '-100%' : 0 }}
      transition={{
        duration: 0.75,
        ease: [0.76, 0, 0.24, 1],
      }}
      onAnimationComplete={() => {
        if (exiting) setShouldRender(false);
      }}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-slate-950 text-white ${
        exiting ? 'pointer-events-none' : ''
      }`}
    >
      <div className="pointer-events-none absolute h-72 w-72 rounded-full bg-indigo-600/20 blur-3xl" />

      <motion.div
        initial={{ opacity: 0, y: 10, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
        className="relative flex flex-col items-center gap-5"
      >
        <div className="flex items-center gap-3">
          <svg
            width="42"
            height="42"
            viewBox="0 0 64 64"
            className="shadow-lg shadow-indigo-500/30 rounded-2xl"
          >
            <defs>
              <linearGradient id="curtainLogoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#4f46e5" />
                <stop offset="100%" stopColor="#7c3aed" />
              </linearGradient>
            </defs>
            <rect width="64" height="64" rx="16" fill="url(#curtainLogoGrad)" />
            <path
              d="M18 20h28L26 44h20"
              fill="none"
              stroke="#fff"
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="text-2xl font-extrabold tracking-tight text-white">
            Shop-Mate
          </span>
        </div>

        <div className="h-1 w-44 overflow-hidden rounded-full bg-white/10">
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: 'left' }}
            className="h-full w-full rounded-full bg-gradient-to-r from-cyan-400 via-indigo-400 to-violet-400"
          />
        </div>
      </motion.div>
    </motion.div>
  );
}
