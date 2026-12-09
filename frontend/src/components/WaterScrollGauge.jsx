import { useEffect, useState } from 'react';
import {
  motion,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import { ArrowUp } from 'lucide-react';

const BUBBLES = [
  { id: 1, left: '8%', size: 8, duration: 7.5, delay: 0.2, drift: 10 },
  { id: 2, left: '16%', size: 12, duration: 9.2, delay: 1.4, drift: -14 },
  { id: 3, left: '25%', size: 6, duration: 6.8, delay: 0.8, drift: 8 },
  { id: 4, left: '36%', size: 10, duration: 8.6, delay: 2.1, drift: -10 },
  { id: 5, left: '47%', size: 7, duration: 7.1, delay: 0.5, drift: 12 },
  { id: 6, left: '58%', size: 14, duration: 10.4, delay: 1.8, drift: -12 },
  { id: 7, left: '68%', size: 9, duration: 8.0, delay: 2.7, drift: 9 },
  { id: 8, left: '77%', size: 6, duration: 6.5, delay: 1.1, drift: -8 },
  { id: 9, left: '86%', size: 11, duration: 9.5, delay: 0.4, drift: 13 },
  { id: 10, left: '93%', size: 8, duration: 7.8, delay: 2.3, drift: -11 },
];

export default function WaterScrollGauge() {
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 26,
    restDelta: 0.001,
  });

  const fillHeight = useTransform(smoothProgress, [0, 1], ['0%', '100%']);
  const [percent, setPercent] = useState(0);
  const [hasOverflow, setHasOverflow] = useState(false);

  useMotionValueEvent(smoothProgress, 'change', (latest) => {
    const clamped = Math.min(1, Math.max(0, latest));
    setPercent(Math.round(clamped * 100));
  });

  useEffect(() => {
    const checkOverflow = () => {
      setHasOverflow(
        document.documentElement.scrollHeight > window.innerHeight + 40
      );
    };

    checkOverflow();
    window.addEventListener('resize', checkOverflow);

    let resizeObserver;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(checkOverflow);
      resizeObserver.observe(document.documentElement);
    }

    return () => {
      window.removeEventListener('resize', checkOverflow);
      resizeObserver?.disconnect();
    };
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      {/* Top 3px liquid-gradient progress bar */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-0 right-0 top-0 z-40 h-[3px] bg-transparent"
      >
        <motion.div
          style={{ scaleX: smoothProgress, transformOrigin: 'left' }}
          className="h-full w-full bg-gradient-to-r from-cyan-400 via-sky-500 to-indigo-600 shadow-[0_0_10px_rgba(34,211,238,0.7)]"
        />
      </div>

      {/* Full-viewport transparent glass tank water fill */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-20 overflow-hidden"
      >
        <motion.div
          style={{ height: fillHeight }}
          className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-cyan-500/[0.08] via-indigo-500/[0.05] to-cyan-400/[0.07]"
        >
          {/* Glowing animated SVG sine-wave waterline */}
          <motion.svg
            viewBox="0 0 1200 40"
            preserveAspectRatio="none"
            animate={{ x: ['0%', '-50%'] }}
            transition={{
              repeat: Infinity,
              duration: 5.5,
              ease: 'linear',
            }}
            className="pointer-events-none absolute -top-5 left-0 h-6 w-[200%] drop-shadow-[0_0_8px_rgba(34,211,238,0.55)]"
          >
            <path
              d="M0 20 Q 75 4, 150 20 T 300 20 T 450 20 T 600 20 T 750 20 T 900 20 T 1050 20 T 1200 20 L 1200 40 L 0 40 Z"
              fill="rgba(34, 211, 238, 0.14)"
            />
            <path
              d="M0 20 Q 75 4, 150 20 T 300 20 T 450 20 T 600 20 T 750 20 T 900 20 T 1050 20 T 1200 20"
              fill="none"
              stroke="rgba(34, 211, 238, 0.45)"
              strokeWidth="2"
            />
          </motion.svg>

          {/* Subtle floating translucent bubbles inside submerged area */}
          <div className="relative h-full w-full overflow-hidden">
            {BUBBLES.map((b) => (
              <motion.span
                key={b.id}
                style={{
                  left: b.left,
                  width: b.size,
                  height: b.size,
                }}
                initial={{ y: '100%', opacity: 0, x: 0 }}
                animate={{
                  y: ['105%', '-10%'],
                  x: [0, b.drift, 0],
                  opacity: [0, 0.55, 0],
                }}
                transition={{
                  repeat: Infinity,
                  duration: b.duration,
                  delay: b.delay,
                  ease: 'easeInOut',
                }}
                className="absolute bottom-0 rounded-full border border-cyan-300/40 bg-cyan-200/20 backdrop-blur-[1px]"
              />
            ))}
          </div>
        </motion.div>
      </div>

      {/* Compact floating depth badge & scroll-to-top button */}
      {hasOverflow && (
        <button
          type="button"
          onClick={scrollToTop}
          aria-label="Scroll to top"
          title="Back to top"
          className="group fixed bottom-6 left-5 z-30 hidden items-center gap-2 rounded-full border border-white/50 bg-white/75 px-3 py-2 text-xs font-semibold text-slate-800 shadow-lg backdrop-blur-md transition-all duration-200 hover:scale-105 hover:bg-white/90 focus:outline-none dark:border-white/15 dark:bg-slate-900/75 dark:text-slate-100 dark:hover:bg-slate-900/90 sm:flex"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-tr from-indigo-600 to-cyan-400 text-[10px] text-white shadow-sm transition-transform duration-200 group-hover:-translate-y-0.5">
            <ArrowUp className="h-3.5 w-3.5" />
          </span>
          <span className="tabular-nums">{percent}%</span>
        </button>
      )}
    </>
  );
}
