import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

// Home-exclusive geometric clip-path silhouettes (never plain rectangles or pills)
export const HOME_CLIP_SHAPES = {
  // Angled-right tech tab: sharp left chamfer, sweeping right bevel
  angledRight:
    'polygon(10px 0%, 100% 0%, calc(100% - 14px) 100%, 0% 100%, 0% 10px)',
  // Angled-left tech tab: sweeping left bevel, notched bottom-right
  angledLeft:
    'polygon(14px 0%, 100% 0%, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0% 100%)',
  // Chamfered hex-badge: symmetric octagonal/hexagonal tech trigger
  chamferedHex:
    'polygon(12px 0%, calc(100% - 12px) 0%, 100% 50%, calc(100% - 12px) 100%, 12px 100%, 0% 50%)',
  // Notched corner badge: top-left & bottom-right diagonal cuts
  notchedCorner:
    'polygon(12px 0%, 100% 0%, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0% 100%, 0% 12px)',
  // Skewed action trigger
  skewTrigger:
    'polygon(8px 0%, 100% 0%, calc(100% - 8px) 100%, 0% 100%)',
};

const VARIANT_STYLES = {
  cyan: {
    rim: 'from-cyan-300 via-sky-400 to-indigo-400',
    bg: 'bg-[#081326]/95 dark:bg-[#081326]/95',
    lightBg: 'bg-cyan-50/95',
    text: 'text-cyan-100',
    lightText: 'text-cyan-950',
    glow: 'hover:drop-shadow-[0_0_16px_rgba(34,211,238,0.45)]',
  },
  violet: {
    rim: 'from-violet-400 via-fuchsia-400 to-cyan-300',
    bg: 'bg-[#120c29]/95',
    lightBg: 'bg-violet-50/95',
    text: 'text-violet-100',
    lightText: 'text-violet-950',
    glow: 'hover:drop-shadow-[0_0_16px_rgba(167,139,250,0.45)]',
  },
  amber: {
    rim: 'from-amber-300 via-orange-400 to-rose-400',
    bg: 'bg-[#1c130a]/95',
    lightBg: 'bg-amber-50/95',
    text: 'text-amber-100',
    lightText: 'text-amber-950',
    glow: 'hover:drop-shadow-[0_0_16px_rgba(251,191,36,0.42)]',
  },
  emerald: {
    rim: 'from-emerald-300 via-teal-400 to-cyan-300',
    bg: 'bg-[#071c19]/95',
    lightBg: 'bg-emerald-50/95',
    text: 'text-emerald-100',
    lightText: 'text-emerald-950',
    glow: 'hover:drop-shadow-[0_0_16px_rgba(52,211,153,0.42)]',
  },
  rose: {
    rim: 'from-rose-300 via-pink-400 to-violet-400',
    bg: 'bg-[#200b1a]/95',
    lightBg: 'bg-rose-50/95',
    text: 'text-rose-100',
    lightText: 'text-rose-950',
    glow: 'hover:drop-shadow-[0_0_16px_rgba(244,114,182,0.42)]',
  },
};

/**
 * Home-exclusive clipped geometric action button or router Link.
 * Features prismatic border rim, light-sweep hover sheen, and 0.45s press physics.
 */
export function HomeActionButton({
  to,
  onClick,
  children,
  shape = 'notchedCorner',
  variant = 'cyan',
  size = 'md',
  isDark = true,
  active = false,
  disabled = false,
  fullWidth = false,
  className = '',
  type = 'button',
  ariaLabel,
  title,
}) {
  const clip = HOME_CLIP_SHAPES[shape] || HOME_CLIP_SHAPES.notchedCorner;
  const palette = VARIANT_STYLES[variant] || VARIANT_STYLES.cyan;

  const sizeClasses = {
    xs: 'px-3.5 py-1.5 text-[11px] tracking-wider',
    sm: 'px-4 py-2 text-xs tracking-wide',
    md: 'px-6 py-3 text-sm tracking-wide',
    lg: 'px-7 py-3.5 text-sm sm:text-base tracking-wide',
  }[size] || 'px-6 py-3 text-sm';

  const innerContent = (
    <motion.span
      whileHover={disabled ? undefined : { y: -2 }}
      whileTap={disabled ? undefined : { scale: 0.965 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      style={{ clipPath: clip }}
      className={`group relative inline-flex items-center justify-center bg-gradient-to-r ${palette.rim} p-[1.5px] transition-all duration-[450ms] ${
        disabled ? 'opacity-45 cursor-not-allowed' : palette.glow
      } ${active ? 'drop-shadow-[0_0_18px_rgba(34,211,238,0.5)]' : ''} ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
    >
      <span
        style={{ clipPath: clip }}
        className={`relative inline-flex items-center justify-center gap-2 overflow-hidden font-semibold uppercase transition-colors duration-[450ms] ${
          fullWidth ? 'w-full' : ''
        } ${sizeClasses} ${
          isDark
            ? `${active ? 'bg-[#102242]' : palette.bg} ${palette.text}`
            : `${active ? 'bg-cyan-100' : palette.lightBg} ${palette.lightText}`
        }`}
      >
        {/* Light-sweep hover sheen */}
        {!disabled && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-cyan-200/30 to-transparent transition-transform duration-[600ms] ease-out group-hover:translate-x-full"
          />
        )}
        <span className="relative z-10 inline-flex items-center justify-center gap-2">{children}</span>
      </span>
    </motion.span>
  );

  if (to && !disabled) {
    return (
      <Link
        to={to}
        aria-label={ariaLabel}
        title={title}
        className={`${fullWidth ? 'block w-full' : 'inline-block'} focus:outline-none`}
      >
        {innerContent}
      </Link>
    );
  }

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={disabled ? undefined : onClick}
      aria-label={ariaLabel}
      title={title}
      className={`${fullWidth ? 'block w-full' : 'inline-block'} focus:outline-none`}
    >
      {innerContent}
    </button>
  );
}
