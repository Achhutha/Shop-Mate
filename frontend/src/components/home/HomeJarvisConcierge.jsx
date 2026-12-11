import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AnimatePresence,
  motion,
  useReducedMotion,
} from 'framer-motion';
import {
  ArrowRight,
  Bot,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Dices,
  Flame,
  Gift,
  IndianRupee,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Truck,
  Zap,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { CommandPanel } from '../CommandHUD';
import { HOME_CLIP_SHAPES } from './HomeActionButton';
import { useShop } from '../../context/ShopContext';
import { useTheme } from '../../context/ThemeContext';
import JarvisCharacterRig from '../showroom/JarvisCharacterRig';
import { imgUrl, onImgError } from '../../services/api';
import { availableStock, discountPct, money } from '../../utils/helpers';
import { openAICopilot } from '../AICopilot';

const FREE_SHIPPING_THRESHOLD = 999;

const SEASONAL_TICKERS = [
  {
    id: 'winter-fest',
    badge: 'WINTER MEGA FEST',
    highlight: 'UP TO 40% OFF',
    sub: 'Live Seasonal Drops',
  },
  {
    id: 'flash-drop',
    badge: 'FLASH DEAL DROP',
    highlight: 'LIMITED STOCK',
    sub: 'Instant Cart Savings',
  },
  {
    id: 'extra-off',
    badge: 'EXTRA ₹150 OFF',
    highlight: 'ABOVE ₹999',
    sub: 'Code: SAVE150',
  },
];

const PROMO_CODES = [
  { code: 'FESTIVE20', label: 'Extra 20% Off' },
  { code: 'SAVE150', label: '₹150 Off ₹999+' },
  { code: 'SHIPFREE', label: 'Express Dispatch' },
];

const INTENT_TABS = [
  { id: 'seasonal', label: 'Seasonal Sale', icon: Flame },
  { id: 'bestsellers', label: 'Best Sellers', icon: Zap },
  { id: 'under999', label: 'Under ₹999', icon: IndianRupee },
  { id: 'surprise', label: 'Surprise Deal', icon: Dices },
];

const SPEECH_LINES = [
  'Winter Fest Alert! Grab up to 40% OFF before stock dips!',
  'Steal alert: top seasonal picks are marked down right now!',
  'Add ₹999+ to your cart to unlock FREE Express Delivery!',
  'Tap Surprise Deal & watch my radar lock onto a hot bargain!',
];

const FALLBACK_PRODUCTS = [
  {
    _id: 'fallback-audio-1',
    name: 'AeroPulse ANC Wireless Headphones',
    slug: 'products',
    price: 2999,
    discountPrice: 1899,
    rating: 4.8,
    numReviews: 142,
    stock: 12,
    images: [],
    _isFallback: true,
  },
  {
    _id: 'fallback-desk-2',
    name: 'Lumina RGB Mechanical Compact Pad',
    slug: 'products',
    price: 1499,
    discountPrice: 899,
    rating: 4.7,
    numReviews: 98,
    stock: 9,
    images: [],
    _isFallback: true,
  },
  {
    _id: 'fallback-carry-3',
    name: 'Stealth Urban Tech Organizer',
    slug: 'products',
    price: 1299,
    discountPrice: 799,
    rating: 4.9,
    numReviews: 215,
    stock: 15,
    images: [],
    _isFallback: true,
  },
];

function getEffectivePrice(p) {
  if (!p) return 0;
  if (p.finalPrice > 0) return p.finalPrice;
  if (p.discountPrice > 0 && p.discountPrice < p.price) return p.discountPrice;
  return p.price || 0;
}

/**
 * Compact Vector Mini-JARVIS stage powered by the articulated JarvisCharacterRig
 */
function MiniJarvisVector({
  mood = 'idle',
  isScanning = false,
  isPointing = false,
  reducedMotion = false,
  discountBadge = '-35%',
  savingsBadge = 'HOT DEAL',
  onBoop,
}) {
  const pose = isScanning
    ? 'repulsor'
    : mood === 'excited'
      ? 'celebrate'
      : mood === 'surprised'
        ? 'surprised'
        : isPointing
          ? 'repulsor'
          : 'idle';

  const chestLabel = isScanning
    ? 'SCANNING'
    : mood === 'excited'
      ? 'DEAL HIT!'
      : mood === 'surprised'
        ? 'BOOPED!'
        : 'JARVIS';

  const isExcited = mood === 'excited' || isScanning;

  return (
    <div className="relative flex h-[162px] w-full select-none items-center justify-center">
      {/* Holographic Radar Ring Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <div
          className="h-32 w-32 rounded-full blur-xl"
          style={{
            background:
              'radial-gradient(circle, rgba(34,211,238,0.28) 0%, rgba(139,92,246,0.16) 55%, transparent 78%)',
          }}
        />
        <motion.div
          animate={reducedMotion ? undefined : { rotate: 360 }}
          transition={{ duration: isScanning ? 1.2 : 16, repeat: Infinity, ease: 'linear' }}
          className="absolute h-32 w-32 rounded-full border border-dashed border-cyan-400/35"
        />
      </div>

      {/* Soft Cyan AI Scan Beam toward Spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-1/2 hidden h-20 w-16 -translate-y-1/2 sm:block"
        style={{
          background:
            'linear-gradient(90deg, rgba(34,211,238,0.22) 0%, rgba(34,211,238,0.04) 70%, transparent 100%)',
          clipPath: 'polygon(0% 35%, 100% 0%, 100% 100%, 0% 65%)',
        }}
      />

      {/* Floating Discount Tag Pop-Ups */}
      <motion.span
        animate={reducedMotion ? undefined : { y: [0, -5, 0], scale: isExcited ? [1, 1.08, 1] : 1 }}
        transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
        style={{ clipPath: HOME_CLIP_SHAPES.skewTrigger }}
        className="pointer-events-none absolute left-1 top-2 z-20 bg-gradient-to-r from-rose-500 to-amber-500 px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-white shadow-[0_0_12px_rgba(244,63,94,0.45)]"
      >
        {discountBadge}
      </motion.span>

      <motion.span
        animate={reducedMotion ? undefined : { y: [0, 4, 0] }}
        transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
        style={{ clipPath: HOME_CLIP_SHAPES.skewTrigger }}
        className="pointer-events-none absolute bottom-3 right-1 z-20 border border-cyan-300/40 bg-slate-950/90 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-cyan-200 shadow-[0_0_10px_rgba(34,211,238,0.3)]"
      >
        {savingsBadge}
      </motion.span>

      {/* Connected Articulated Mini-JARVIS Rig */}
      <div className="relative z-10">
        <JarvisCharacterRig
          pose={pose}
          chestLabel={chestLabel}
          reducedMotion={reducedMotion}
          width={148}
          height={156}
          showFloorRing={false}
          showScanBeam={isScanning || isPointing}
          onClick={onBoop}
        />
      </div>
    </div>
  );
}

/**
 * Miniature Express Delivery Truck & Moving Parcel Track
 */
function ExpressDeliveryTrack({
  cartTotal,
  parcelPulse,
  unlockCandidate,
  onQuickUnlock,
  isDark,
  reducedMotion,
}) {
  const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD - cartTotal);
  const unlocked = cartTotal >= FREE_SHIPPING_THRESHOLD;
  const pct = Math.min(100, Math.max(6, Math.round((cartTotal / FREE_SHIPPING_THRESHOLD) * 100)));

  return (
    <div
      className={`border-t px-4 py-2.5 ${
        isDark ? 'border-cyan-400/20 bg-slate-950/75' : 'border-indigo-200/80 bg-indigo-50/70'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-1.5 font-bold">
          <Truck className={`h-3.5 w-3.5 ${unlocked ? 'text-emerald-400' : 'text-cyan-400'}`} />
          {unlocked ? (
            <span className="bg-gradient-to-r from-emerald-300 via-cyan-300 to-amber-300 bg-clip-text font-extrabold text-transparent">
              FREE EXPRESS DELIVERY + SEASONAL PERK UNLOCKED!
            </span>
          ) : (
            <span className={isDark ? 'text-cyan-100' : 'text-indigo-950'}>
              <span className="font-extrabold text-amber-400">{money(remaining)}</span> away from{' '}
              <span className="font-bold text-cyan-400">FREE Express Delivery</span>
            </span>
          )}
        </div>

        {!unlocked && unlockCandidate && (
          <button
            type="button"
            onClick={() => onQuickUnlock(unlockCandidate)}
            style={{ clipPath: HOME_CLIP_SHAPES.skewTrigger }}
            className="inline-flex items-center gap-1 bg-gradient-to-r from-amber-400 to-orange-500 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-slate-950 transition hover:brightness-110"
          >
            <Gift className="h-3 w-3" />
            <span>Add {money(getEffectivePrice(unlockCandidate))} Deal to Unlock</span>
          </button>
        )}
      </div>

      {/* Animated Track + SVG Express Van + Hopping Parcels */}
      <div className="relative mt-2 h-8 w-full overflow-hidden rounded-full border border-cyan-400/25 bg-slate-900/60 px-2">
        {/* Progress Fill */}
        <motion.div
          initial={false}
          animate={{ width: `${pct}%` }}
          transition={{ type: 'spring', stiffness: 120, damping: 18 }}
          className={`absolute inset-y-0 left-0 rounded-full ${
            unlocked
              ? 'bg-gradient-to-r from-emerald-500/40 via-cyan-400/45 to-amber-400/45'
              : 'bg-gradient-to-r from-cyan-500/35 to-violet-500/35'
          }`}
        />

        {/* Road Dashed Line */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-3 top-1/2 -translate-y-1/2 border-b border-dashed border-cyan-300/25"
        />

        {/* Moving Parcel Boxes hopping from JARVIS toward the Truck on Add-to-Cart */}
        <AnimatePresence>
          {parcelPulse > 0 && !reducedMotion && (
            <motion.div
              key={parcelPulse}
              initial={{ left: '6%', y: -6, scale: 0.7, opacity: 0 }}
              animate={{
                left: [`6%`, `${Math.min(82, pct)}%`],
                y: [-6, -14, 0],
                scale: [0.85, 1.15, 0.75],
                opacity: [0, 1, 0],
              }}
              transition={{ duration: 0.78, ease: 'easeInOut' }}
              className="pointer-events-none absolute top-1.5 z-20 flex h-5 w-5 items-center justify-center rounded border border-amber-300 bg-amber-400 text-[10px] font-black text-slate-950 shadow-[0_0_12px_rgba(251,191,36,0.75)]"
            >
              📦
            </motion.div>
          )}
        </AnimatePresence>

        {/* Animated SVG Futuristic Express Delivery Van */}
        <motion.div
          initial={false}
          animate={{ left: `calc(${Math.min(86, Math.max(4, pct - 6))}%)` }}
          transition={{ type: 'spring', stiffness: 120, damping: 18 }}
          className="absolute top-1/2 z-10 -translate-y-1/2"
        >
          <motion.svg
            width="42"
            height="22"
            viewBox="0 0 64 34"
            fill="none"
            animate={reducedMotion ? undefined : { y: [0, -1.2, 0] }}
            transition={{ duration: 0.45, repeat: Infinity, ease: 'easeInOut' }}
            aria-hidden="true"
          >
            {/* Speed Lines */}
            {!reducedMotion && (
              <>
                <motion.line
                  x1="0"
                  y1="12"
                  x2="9"
                  y2="12"
                  stroke="#22D3EE"
                  strokeWidth="2"
                  strokeLinecap="round"
                  animate={{ opacity: [0.2, 0.9, 0.2] }}
                  transition={{ duration: 0.6, repeat: Infinity }}
                />
                <motion.line
                  x1="2"
                  y1="19"
                  x2="11"
                  y2="19"
                  stroke="#FBBF24"
                  strokeWidth="2"
                  strokeLinecap="round"
                  animate={{ opacity: [0.8, 0.2, 0.8] }}
                  transition={{ duration: 0.6, repeat: Infinity }}
                />
              </>
            )}
            {/* Van Body */}
            <path
              d="M12 8 C12 5.8 13.8 4 16 4 H40 C42.2 4 44 5.8 44 8 V24 H12 V8 Z"
              fill="#0F172A"
              stroke={unlocked ? '#FBBF24' : '#22D3EE'}
              strokeWidth="2"
            />
            {/* Cab */}
            <path
              d="M44 11 H53 L58 17 V24 H44 V11 Z"
              fill="#1E293B"
              stroke={unlocked ? '#FBBF24' : '#38BDF8'}
              strokeWidth="2"
            />
            {/* Windshield */}
            <polygon points="46,13 52,13 55,17 46,17" fill="#67E8F9" />
            {/* Headlight Beam */}
            <circle cx="58" cy="20" r="2" fill={unlocked ? '#FDE047' : '#67E8F9'} />
            {/* Wheels */}
            <circle cx="22" cy="25" r="4.5" fill="#020617" stroke="#FBBF24" strokeWidth="2" />
            <circle cx="48" cy="25" r="4.5" fill="#020617" stroke="#FBBF24" strokeWidth="2" />
          </motion.svg>
        </motion.div>

        {/* Destination Flag / Perk Pill */}
        <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-extrabold text-amber-300">
          {unlocked ? '⚡ VIP' : '₹999'}
        </span>
      </div>
    </div>
  );
}

export default function HomeJarvisConcierge({ products = [], isDark: isDarkProp }) {
  const theme = useTheme();
  const isDark = isDarkProp ?? theme?.isDark ?? true;
  const reducedMotion = useReducedMotion();
  const { cart, addToCart } = useShop();

  const [tickerIdx, setTickerIdx] = useState(0);
  const [speechIdx, setSpeechIdx] = useState(0);
  const [customSpeech, setCustomSpeech] = useState('');
  const [activeIntent, setActiveIntent] = useState('seasonal');
  const [bundleMode, setBundleMode] = useState(false);
  const [spotlightIdx, setSpotlightIdx] = useState(0);
  const [isScanning, setIsScanning] = useState(false);
  const [jarvisMood, setJarvisMood] = useState('idle');
  const [promoIdx, setPromoIdx] = useState(0);
  const [copiedCode, setCopiedCode] = useState('');
  const [parcelPulse, setParcelPulse] = useState(0);

  const scanTimerRef = useRef(null);
  const moodTimerRef = useRef(null);

  const cartTotal = useMemo(
    () => cart.reduce((sum, item) => sum + getEffectivePrice(item.product) * item.qty, 0),
    [cart]
  );

  // Rotate seasonal ticker & JARVIS speech lines
  useEffect(() => {
    if (reducedMotion) return undefined;
    const t = window.setInterval(() => {
      setTickerIdx((i) => (i + 1) % SEASONAL_TICKERS.length);
      setSpeechIdx((i) => (i + 1) % SPEECH_LINES.length);
    }, 4500);
    return () => window.clearInterval(t);
  }, [reducedMotion]);

  useEffect(() => {
    return () => {
      window.clearTimeout(scanTimerRef.current);
      window.clearTimeout(moodTimerRef.current);
    };
  }, []);

  const triggerExcitedReaction = (line) => {
    setJarvisMood('excited');
    if (line) setCustomSpeech(line);
    window.clearTimeout(moodTimerRef.current);
    moodTimerRef.current = window.setTimeout(() => {
      setJarvisMood('idle');
      setCustomSpeech('');
    }, 2800);
  };

  // Curate real product pools by intent
  const pool = useMemo(() => {
    const valid = products.filter((p) => p && availableStock(p) > 0);
    return valid.length > 0 ? valid : FALLBACK_PRODUCTS;
  }, [products]);

  const cartIds = useMemo(() => new Set(cart.map((i) => i.product?._id)), [cart]);

  const filteredList = useMemo(() => {
    let list = [...pool];
    if (bundleMode && cart.length > 0) {
      const complement = list.filter((p) => !cartIds.has(p._id));
      if (complement.length > 0) list = complement;
    }

    if (activeIntent === 'seasonal' || activeIntent === 'surprise') {
      return list.sort((a, b) => discountPct(b) - discountPct(a));
    }
    if (activeIntent === 'bestsellers') {
      return list.sort(
        (a, b) => (b.numReviews || 0) - (a.numReviews || 0) || (b.rating || 0) - (a.rating || 0)
      );
    }
    if (activeIntent === 'under999') {
      const budget = list.filter((p) => getEffectivePrice(p) <= 999);
      return budget.length > 0
        ? budget.sort((a, b) => discountPct(b) - discountPct(a))
        : list.sort((a, b) => getEffectivePrice(a) - getEffectivePrice(b));
    }
    return list;
  }, [pool, activeIntent, bundleMode, cart.length, cartIds]);

  const activeProduct = filteredList[spotlightIdx % filteredList.length] || pool[0];
  const offPct = discountPct(activeProduct) || (activeProduct._isFallback ? 37 : 0);
  const salePrice = getEffectivePrice(activeProduct);
  const mrp = activeProduct?.price || salePrice;
  const rupeeSavings = Math.max(0, mrp - salePrice);

  // Qualifying under-999 deal for 1-click Free Shipping unlock
  const unlockCandidate = useMemo(() => {
    const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD - cartTotal);
    const inStockReal = products.filter((p) => p && availableStock(p) > 0 && !cartIds.has(p._id));
    if (inStockReal.length === 0) return null;
    const exactOrUnder = inStockReal
      .filter((p) => getEffectivePrice(p) <= 999)
      .sort((a, b) => Math.abs(getEffectivePrice(a) - remaining) - Math.abs(getEffectivePrice(b) - remaining));
    return exactOrUnder[0] || inStockReal.sort((a, b) => getEffectivePrice(a) - getEffectivePrice(b))[0];
  }, [products, cartTotal, cartIds]);

  const handleIntentClick = (intentId) => {
    setActiveIntent(intentId);
    if (intentId === 'surprise') {
      setIsScanning(true);
      setCustomSpeech('Radar spinning... locking onto a top seasonal steal!');
      window.clearTimeout(scanTimerRef.current);
      scanTimerRef.current = window.setTimeout(() => {
        setIsScanning(false);
        const nextIdx = filteredList.length > 1 ? Math.floor(Math.random() * Math.min(filteredList.length, 5)) : 0;
        setSpotlightIdx(nextIdx);
        triggerExcitedReaction('Locked on! This deal is flying off the shelf!');
      }, 950);
    } else {
      setSpotlightIdx(0);
    }
  };

  const handleGrabDeal = (product) => {
    if (!product) return;
    if (product._isFallback) {
      toast.info('Opening live seasonal catalog!');
      return;
    }
    addToCart(product, 1);
    setParcelPulse((p) => p + 1);
    triggerExcitedReaction(`Boom! ${product.name.slice(0, 24)}... tossed into your express van!`);
  };

  const handleCopyPromo = async () => {
    const current = PROMO_CODES[promoIdx];
    try {
      await navigator.clipboard.writeText(current.code);
      setCopiedCode(current.code);
      toast.success(`Promo code ${current.code} copied!`);
      triggerExcitedReaction(`Code ${current.code} copied! Apply it at checkout for extra savings!`);
      window.setTimeout(() => setCopiedCode(''), 2200);
    } catch {
      toast.info(`Use code ${current.code} at checkout!`);
    }
  };

  const activeTicker = SEASONAL_TICKERS[tickerIdx];
  const activePromo = PROMO_CODES[promoIdx];
  const speechText = customSpeech || SPEECH_LINES[speechIdx];

  return (
    <CommandPanel
      variant="cyan"
      isDark={isDark}
      className="w-full"
      innerClassName="flex flex-col"
    >
      {/* 1. Top Seasonal Sale & Live Offer Ticker Banner */}
      <button
        type="button"
        onClick={() => handleIntentClick('seasonal')}
        className={`group relative flex w-full items-center justify-between gap-2 overflow-hidden border-b px-3.5 py-2 text-left transition ${
          isDark
            ? 'border-cyan-400/20 bg-gradient-to-r from-amber-500/15 via-cyan-500/10 to-violet-500/15 hover:from-amber-500/25'
            : 'border-indigo-200 bg-gradient-to-r from-amber-100/80 via-cyan-100/70 to-indigo-100/80'
        }`}
      >
        {/* Gold/Cyan Shimmer Sweep */}
        {!reducedMotion && (
          <motion.span
            aria-hidden="true"
            animate={{ x: ['-100%', '220%'] }}
            transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut', repeatDelay: 1.5 }}
            className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-amber-300/20 to-transparent"
          />
        )}

        <div className="relative z-10 flex min-w-0 items-center gap-2">
          <span className="relative flex h-2 w-2 shrink-0">
            {!reducedMotion && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
            )}
            <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-400" />
          </span>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeTicker.id}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.25 }}
              className="flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold tracking-wide"
            >
              <span className="text-amber-400">{activeTicker.badge}</span>
              <span className={isDark ? 'text-cyan-300/60' : 'text-indigo-400'}>•</span>
              <span className={isDark ? 'text-cyan-100' : 'text-indigo-950'}>{activeTicker.highlight}</span>
            </motion.div>
          </AnimatePresence>
        </div>

        <span
          style={{ clipPath: HOME_CLIP_SHAPES.skewTrigger }}
          className="relative z-10 shrink-0 bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300"
        >
          Tap for Deals
        </span>
      </button>

      {/* Main Split Stage: Left Mini-JARVIS (34%) + Right Discount Spotlight (66%) */}
      <div className="grid items-center gap-3 p-3.5 sm:grid-cols-[0.36fr_0.64fr] sm:gap-4 sm:p-4">
        {/* 2. Left Stage: Cute Mini-JARVIS + Radar + Speech Bubble */}
        <div className="flex flex-col items-center">
          <MiniJarvisVector
            mood={jarvisMood}
            isScanning={isScanning}
            isPointing={activeIntent === 'seasonal'}
            reducedMotion={reducedMotion}
            discountBadge={offPct > 0 ? `-${offPct}%` : 'HOT'}
            savingsBadge={rupeeSavings > 0 ? `SAVE ${money(rupeeSavings)}` : 'TOP PICK'}
            onBoop={() => {
              setJarvisMood('surprised');
              setCustomSpeech('Whoa! Boop detected—my deal radar is locked at 100%!');
              window.clearTimeout(moodTimerRef.current);
              moodTimerRef.current = window.setTimeout(() => {
                setJarvisMood('idle');
                setCustomSpeech('');
              }, 2000);
            }}
          />

          {/* Excited Persuasive Speech Bubble */}
          <div
            className={`relative mt-1 w-full rounded-xl border px-2.5 py-2 text-center text-[11px] font-semibold leading-snug ${
              isDark
                ? 'border-cyan-400/30 bg-slate-900/90 text-cyan-100'
                : 'border-indigo-200 bg-white/95 text-indigo-950'
            }`}
          >
            <AnimatePresence mode="wait">
              <motion.p
                key={speechText}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="line-clamp-2"
              >
                {speechText}
              </motion.p>
            </AnimatePresence>
          </div>
        </div>

        {/* 3. Right Stage: Intent Chips, Discount Spotlight & Coupon Capsule */}
        <div className="flex min-w-0 flex-col gap-2.5">
          {/* 4 Buyer Intent & Sale Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            {INTENT_TABS.map(({ id, label, icon: Icon }) => {
              const active = activeIntent === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleIntentClick(id)}
                  style={{ clipPath: HOME_CLIP_SHAPES.skewTrigger }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide transition ${
                    active
                      ? 'bg-gradient-to-r from-cyan-400 to-violet-400 text-slate-950 shadow-[0_0_12px_rgba(34,211,238,0.4)]'
                      : isDark
                        ? 'bg-slate-900/90 text-cyan-200/80 hover:bg-slate-800 hover:text-cyan-100'
                        : 'bg-indigo-100/80 text-indigo-900 hover:bg-indigo-200'
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  <span>{label}</span>
                </button>
              );
            })}

            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setBundleMode((b) => !b)}
                style={{ clipPath: HOME_CLIP_SHAPES.skewTrigger }}
                className={`inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold uppercase tracking-wide transition ${
                  bundleMode
                    ? 'bg-emerald-400 text-slate-950'
                    : isDark
                      ? 'border border-emerald-400/35 bg-emerald-500/10 text-emerald-300'
                      : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                <Sparkles className="h-3 w-3" />
                <span>Bundle With Cart</span>
              </button>
            )}
          </div>

          {/* Live Discount Spotlight Card */}
          <AnimatePresence mode="wait">
            <motion.div
              key={`${activeProduct._id}-${activeIntent}`}
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -8 }}
              transition={{ duration: 0.22 }}
              style={{ clipPath: HOME_CLIP_SHAPES.notchedCorner }}
              className={`border p-3 ${
                isDark
                  ? 'border-cyan-400/25 bg-[#071026]/95'
                  : 'border-indigo-200 bg-white/95'
              }`}
            >
              <div className="flex items-start gap-3">
                {/* Product Thumbnail */}
                <Link
                  to={activeProduct._isFallback ? '/products' : `/products/${activeProduct.slug}`}
                  className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-cyan-400/25 bg-slate-900/50 p-1"
                >
                  <img
                    src={imgUrl(activeProduct.images?.[0])}
                    onError={onImgError}
                    alt={activeProduct.name}
                    className="h-full w-full object-contain"
                  />
                  {offPct > 0 && (
                    <span className="absolute left-0.5 top-0.5 rounded bg-rose-500 px-1.5 py-0.5 text-[9px] font-extrabold text-white">
                      -{offPct}%
                    </span>
                  )}
                </Link>

                {/* Product Info & Pricing */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-400">
                      <Star className="h-2.5 w-2.5 fill-amber-400" />
                      {(activeProduct.rating || 4.8).toFixed(1)}
                    </span>

                    {filteredList.length > 1 && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label="Previous deal"
                          onClick={() =>
                            setSpotlightIdx((i) => (i - 1 + filteredList.length) % filteredList.length)
                          }
                          className="rounded p-0.5 opacity-70 hover:bg-cyan-400/15 hover:opacity-100"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Next deal"
                          onClick={() => setSpotlightIdx((i) => (i + 1) % filteredList.length)}
                          className="rounded p-0.5 opacity-70 hover:bg-cyan-400/15 hover:opacity-100"
                        >
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <Link
                    to={activeProduct._isFallback ? '/products' : `/products/${activeProduct.slug}`}
                    className={`mt-1 line-clamp-2 text-xs font-bold leading-snug hover:underline sm:text-sm ${
                      isDark ? 'text-cyan-50' : 'text-indigo-950'
                    }`}
                  >
                    {activeProduct.name}
                  </Link>

                  <div className="mt-1 flex flex-wrap items-baseline gap-2">
                    <span className="text-base font-extrabold text-amber-400">
                      {money(salePrice)}
                    </span>
                    {mrp > salePrice && (
                      <span className="text-xs line-through opacity-55">{money(mrp)}</span>
                    )}
                    {offPct > 0 && (
                      <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-extrabold text-emerald-300">
                        SAVE {offPct}%
                      </span>
                    )}
                  </div>

                  {/* Trust & Urgency Micro-Badges */}
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] opacity-80">
                    <span className="inline-flex items-center gap-1 text-rose-300">
                      <Clock className="h-3 w-3" />
                      Limited Seasonal Stock
                    </span>
                    <span className="inline-flex items-center gap-1 text-emerald-300">
                      <ShieldCheck className="h-3 w-3" />
                      Verified Quality
                    </span>
                  </div>
                </div>
              </div>

              {/* 1-Click Conversion CTAs */}
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <motion.button
                  type="button"
                  whileTap={reducedMotion ? undefined : { scale: 0.96 }}
                  onClick={() => handleGrabDeal(activeProduct)}
                  style={{ clipPath: HOME_CLIP_SHAPES.angledRight }}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap bg-gradient-to-r from-cyan-400 via-sky-400 to-amber-300 px-3 py-1.5 text-[10.5px] font-extrabold uppercase tracking-wide text-slate-950 shadow-[0_0_16px_rgba(34,211,238,0.35)] transition hover:brightness-110 sm:text-[11px]"
                >
                  <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
                  <span>Grab Deal • Add to Cart</span>
                </motion.button>

                <Link
                  to={activeProduct._isFallback ? '/products' : `/products/${activeProduct.slug}`}
                  style={{ clipPath: HOME_CLIP_SHAPES.skewTrigger }}
                  className={`inline-flex items-center gap-1 border px-2.5 py-1.5 text-[11px] font-bold transition ${
                    isDark
                      ? 'border-cyan-400/35 text-cyan-200 hover:bg-cyan-400/10'
                      : 'border-indigo-300 text-indigo-800 hover:bg-indigo-50'
                  }`}
                >
                  <span>View Details</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Interactive Seasonal Promo Coupon Capsule */}
          <div
            className={`relative flex items-center justify-between gap-2 overflow-hidden rounded-lg border px-2.5 py-1.5 ${
              isDark
                ? 'border-amber-400/30 bg-amber-500/10 text-amber-100'
                : 'border-amber-300 bg-amber-50 text-amber-950'
            }`}
          >
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPromoIdx((i) => (i + 1) % PROMO_CODES.length)}
                title="Cycle seasonal promo code"
                className="shrink-0 whitespace-nowrap rounded bg-amber-400/20 px-2 py-0.5 font-mono text-[11px] font-extrabold tracking-wider text-amber-300 hover:bg-amber-400/30"
              >
                {activePromo.code}
              </button>
              <span className="whitespace-nowrap text-[11px] font-medium opacity-90">
                {activePromo.label}
              </span>
            </div>

            <button
              type="button"
              onClick={handleCopyPromo}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded bg-slate-950/70 px-2.5 py-1 text-[10px] font-bold text-cyan-200 transition hover:bg-slate-900"
            >
              {copiedCode === activePromo.code ? (
                <>
                  <Check className="h-3 w-3 text-emerald-400" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>Copy Code</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* 4. Bottom Strip: Animated Quick-Delivery Truck & Moving Parcel Boxes */}
      <ExpressDeliveryTrack
        cartTotal={cartTotal}
        parcelPulse={parcelPulse}
        unlockCandidate={unlockCandidate}
        onQuickUnlock={handleGrabDeal}
        isDark={isDark}
        reducedMotion={reducedMotion}
      />

      {/* Subtle Footer Escalation Links */}
      <div
        className={`flex items-center justify-between border-t px-4 py-1.5 text-[11px] font-semibold ${
          isDark
            ? 'border-cyan-400/15 bg-slate-950/90 text-cyan-200/80'
            : 'border-indigo-200/70 bg-white/80 text-indigo-800'
        }`}
      >
        <button
          type="button"
          onClick={() => openAICopilot()}
          className="inline-flex items-center gap-1 transition hover:text-cyan-300"
        >
          <Bot className="h-3.5 w-3.5 text-cyan-400" />
          <span>Ask AI Copilot</span>
        </button>

        <Link
          to="/showroom"
          className="inline-flex items-center gap-1 text-amber-400 transition hover:text-amber-300"
        >
          <span>Play with JARVIS</span>
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </CommandPanel>
  );
}
