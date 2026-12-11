import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { Box, Play, Sparkles, Square, Trophy } from 'lucide-react';
import { CommandPanel } from '../CommandHUD';
import { HomeActionButton } from '../home/HomeActionButton';
import { EXPRESSIONS } from './jarvisBrain';

const EMOTE_POPS = ['⚡', '😜', '✨', '🔥', '🚀'];

function normalizeMood(expression, danceMode) {
  if (danceMode === 'highfive') return 'happy';
  if (danceMode === 'groove' || danceMode === 'spin' || danceMode === 'flip') return 'excited';
  if (danceMode === 'tease') return 'tease';

  switch (expression) {
    case EXPRESSIONS.EXCITED_STARS:
      return 'excited';
    case EXPRESSIONS.TEASING_SMIRK:
      return 'tease';
    case EXPRESSIONS.CURIOUS_TILT:
      return 'thinking';
    case EXPRESSIONS.SURPRISED_O:
      return 'surprised';
    case EXPRESSIONS.IDLE_HAPPY:
    default:
      return 'idle';
  }
}

export default function JarvisMascotCard({
  isDark,
  expression = EXPRESSIONS.IDLE_HAPPY,
  danceMode = 'idle',
  chestLabel = 'JARVIS',
  isSpeaking = false,
  highFivePulse = 0,
  pokePulse = 0,
  reducedMotion = false,
  dealTargets = [],
  gameActive = false,
  gameTimeLeft = 20,
  score = 0,
  combo = 0,
  bestScore = 0,
  onStartGame,
  onStopGame,
  onCatchTarget,
  onPokeJarvis,
  onQuickTrick,
}) {
  const mood = normalizeMood(expression, danceMode);

  // Smooth spring-damped cursor tracking for pupils & head tilt
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const springX = useSpring(rawX, { stiffness: 150, damping: 18, mass: 0.45 });
  const springY = useSpring(rawY, { stiffness: 150, damping: 18, mass: 0.45 });

  const pupilX = useTransform(springX, [-1, 1], [-6.5, 6.5]);
  const pupilY = useTransform(springY, [-1, 1], [-4.5, 4.5]);
  const headTrackRotate = useTransform(springX, [-1, 1], [-4.5, 4.5]);
  const headTrackX = useTransform(springX, [-1, 1], [-5, 5]);
  const headTrackY = useTransform(springY, [-1, 1], [-3, 3]);

  // Realistic blink controller (~2.8-4.5s + occasional cute double-blink)
  const [isBlinking, setIsBlinking] = useState(false);
  const [squashKey, setSquashKey] = useState(0);
  const [floatingEmote, setFloatingEmote] = useState(null);

  useEffect(() => {
    if (reducedMotion) return undefined;
    let timeoutId;
    let innerTimeoutId;
    let doubleBlinkTimer;
    let doubleBlinkEndTimer;

    const scheduleBlink = () => {
      const delay = 2800 + Math.random() * 1700;
      timeoutId = window.setTimeout(() => {
        setIsBlinking(true);
        innerTimeoutId = window.setTimeout(() => {
          setIsBlinking(false);
          if (Math.random() < 0.3) {
            doubleBlinkTimer = window.setTimeout(() => {
              setIsBlinking(true);
              doubleBlinkEndTimer = window.setTimeout(() => setIsBlinking(false), 105);
            }, 135);
          }
          scheduleBlink();
        }, 120);
      }, delay);
    };

    scheduleBlink();
    return () => {
      window.clearTimeout(timeoutId);
      window.clearTimeout(innerTimeoutId);
      window.clearTimeout(doubleBlinkTimer);
      window.clearTimeout(doubleBlinkEndTimer);
    };
  }, [reducedMotion]);

  // Trigger floating mini emote pop on poke or high-five
  useEffect(() => {
    if (pokePulse === 0 && highFivePulse === 0) return undefined;
    const symbol =
      highFivePulse > 0 && danceMode === 'highfive'
        ? '🙌'
        : EMOTE_POPS[(pokePulse + highFivePulse) % EMOTE_POPS.length];
    setFloatingEmote({ id: `${pokePulse}-${highFivePulse}-${Date.now()}`, symbol });
    const t = window.setTimeout(() => setFloatingEmote(null), 950);
    return () => window.clearTimeout(t);
  }, [pokePulse, highFivePulse, danceMode]);

  const handlePointerMove = (e) => {
    if (reducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    rawX.set(Math.max(-1, Math.min(1, nx)));
    rawY.set(Math.max(-1, Math.min(1, ny)));
  };

  const handlePointerLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  const handleMascotClick = () => {
    setSquashKey((k) => k + 1);
    onPokeJarvis?.();
  };

  const isDancing = danceMode === 'groove' || danceMode === 'spin' || danceMode === 'flip';
  const isWave = danceMode === 'wave';
  const isHighFive = danceMode === 'highfive';
  const isTease = danceMode === 'tease' || mood === 'tease';
  const isTurboFlames = isDancing || isHighFive || (gameActive && combo > 0) || mood === 'surprised';

  const bodyAnimate = reducedMotion
    ? {}
    : isDancing
      ? {
          y: [0, -11, 0, -9, 0],
          rotate: [0, -5.5, 0, 5.5, 0],
          transition: { duration: 0.85, repeat: Infinity, ease: 'easeInOut' },
        }
      : isTease
        ? {
            y: [0, -4, 0],
            rotate: [0, 3.5, 0],
            transition: { duration: 1.8, repeat: Infinity, ease: 'easeInOut' },
          }
        : {
            y: [0, -6, 0],
            rotate: 0,
            transition: { duration: 3.1, repeat: Infinity, ease: 'easeInOut' },
          };

  const headMoodRotate =
    mood === 'thinking' ? -9 : isTease ? 6 : isDancing ? 4 : 0;

  return (
    <CommandPanel variant="cyan" isDark={isDark} innerClassName="flex flex-col">
      {/* Top Mini-Game Scoreboard Bar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3 ${
          isDark ? 'border-cyan-400/20 bg-slate-900/70' : 'border-indigo-200 bg-indigo-50/80'
        }`}
      >
        <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
          <span className="inline-flex items-center gap-1.5 text-amber-400">
            <Box className="h-4 w-4" />
            <span>SCORE: {score}</span>
          </span>
          <span className={isDark ? 'text-emerald-300' : 'text-emerald-700'}>
            COMBO: x{combo}
          </span>
          <span className="inline-flex items-center gap-1 text-violet-300">
            <Trophy className="h-3.5 w-3.5 text-amber-400" />
            <span>BEST: {bestScore}</span>
          </span>
          {gameActive && (
            <span className="rounded bg-rose-500/20 px-2 py-0.5 text-rose-300">
              {gameTimeLeft}s
            </span>
          )}
        </div>

        {!gameActive ? (
          <HomeActionButton
            onClick={onStartGame}
            shape="skewTrigger"
            variant="amber"
            size="xs"
            isDark={isDark}
          >
            <Play className="h-3.5 w-3.5" />
            <span>Catch the Deal-Box</span>
          </HomeActionButton>
        ) : (
          <HomeActionButton
            onClick={onStopGame}
            shape="skewTrigger"
            variant="rose"
            size="xs"
            isDark={isDark}
          >
            <Square className="h-3.5 w-3.5" />
            <span>Stop Game</span>
          </HomeActionButton>
        )}
      </div>

      {/* Compact Exo-Bot Mascot Stage (~315px) */}
      <div
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className="relative flex h-[315px] w-full select-none items-center justify-center overflow-hidden px-4 py-2"
      >
        {/* Subtle Radial Glow Ring & HUD Backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          <div
            className="h-60 w-60 rounded-full blur-2xl"
            style={{
              background: isDark
                ? 'radial-gradient(circle, rgba(34,211,238,0.22) 0%, rgba(139,92,246,0.14) 55%, transparent 75%)'
                : 'radial-gradient(circle, rgba(14,165,233,0.22) 0%, rgba(139,92,246,0.16) 55%, transparent 75%)',
            }}
          />
          <div
            className={`absolute h-56 w-56 rounded-full border border-dashed ${
              isDark ? 'border-cyan-400/20' : 'border-indigo-400/25'
            }`}
          />
        </div>

        {/* High-Five Palm Shockwave Ring */}
        <AnimatePresence>
          {isHighFive && !reducedMotion && (
            <motion.div
              key={`hf-${highFivePulse}`}
              initial={{ scale: 0.35, opacity: 0.95 }}
              animate={{ scale: 1.85, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.85, ease: 'easeOut' }}
              className="pointer-events-none absolute h-36 w-36 rounded-full border-2 border-amber-300 shadow-[0_0_26px_rgba(251,191,36,0.65)]"
            />
          )}
        </AnimatePresence>

        {/* Floating Mini Emote Pop */}
        <AnimatePresence>
          {floatingEmote && !reducedMotion && (
            <motion.div
              key={floatingEmote.id}
              initial={{ opacity: 0, y: 8, scale: 0.5 }}
              animate={{ opacity: 1, y: -56, scale: 1.25 }}
              exit={{ opacity: 0, y: -76, scale: 0.8 }}
              transition={{ duration: 0.75, ease: 'easeOut' }}
              className="pointer-events-none absolute right-[24%] top-[28%] z-30 text-2xl drop-shadow-[0_0_12px_rgba(34,211,238,0.7)]"
            >
              {floatingEmote.symbol}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Catch the Deal-Box Floating Targets */}
        <AnimatePresence>
          {dealTargets.map((target) => {
            const isOrb = target.kind === 'orb';
            return (
              <motion.button
                key={target.id}
                type="button"
                initial={{ scale: 0, opacity: 0 }}
                animate={{
                  scale: 1,
                  opacity: 1,
                  y: reducedMotion ? 0 : [0, -8, 0],
                }}
                exit={{ scale: 0, opacity: 0 }}
                transition={{
                  scale: { type: 'spring', stiffness: 320, damping: 18 },
                  y: { duration: 1.5, repeat: Infinity, ease: 'easeInOut' },
                }}
                whileHover={{ scale: 1.15 }}
                whileTap={{ scale: 0.85 }}
                onClick={(e) => {
                  e.stopPropagation();
                  onCatchTarget?.(target);
                }}
                style={{ left: `${target.x}%`, top: `${target.y}%` }}
                className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 rounded-xl border px-2.5 py-1.5 text-xs font-extrabold shadow-lg backdrop-blur-md ${
                  isOrb
                    ? 'border-emerald-300/75 bg-emerald-500/90 text-emerald-50 shadow-[0_0_16px_rgba(52,211,153,0.6)]'
                    : 'border-amber-300/80 bg-amber-400/95 text-slate-950 shadow-[0_0_16px_rgba(251,191,36,0.6)]'
                }`}
              >
                {isOrb ? '⚡ ₹999' : '📦 DEAL!'}
              </motion.button>
            );
          })}
        </AnimatePresence>

        {/* Cinema-Grade Futuristic Cartoon Exo-Bot JARVIS */}
        <motion.button
          key={squashKey}
          type="button"
          onClick={handleMascotClick}
          aria-label="Interact with Jarvis"
          initial={{ scale: 0.94, y: -4 }}
          animate={{ scale: 1, y: 0 }}
          whileHover={reducedMotion ? undefined : { scale: 1.03 }}
          whileTap={reducedMotion ? undefined : { scaleX: 1.07, scaleY: 0.91 }}
          transition={{ type: 'spring', stiffness: 360, damping: 16 }}
          className="relative z-10 cursor-pointer focus:outline-none"
        >
          <motion.div animate={bodyAnimate} className="relative flex flex-col items-center">
            <svg
              width="256"
              height="278"
              viewBox="0 0 260 285"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="drop-shadow-[0_14px_26px_rgba(34,211,238,0.22)]"
            >
              <defs>
                <linearGradient id="exoHelmet" x1="60" y1="26" x2="200" y2="136" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="58%" stopColor="#E0F2FE" />
                  <stop offset="100%" stopColor="#BAE6FD" />
                </linearGradient>
                <linearGradient id="exoVisor" x1="76" y1="52" x2="184" y2="122" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#071329" />
                  <stop offset="100%" stopColor="#020617" />
                </linearGradient>
                <linearGradient id="exoGold" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#FDE68A" />
                  <stop offset="100%" stopColor="#D97706" />
                </linearGradient>
                <linearGradient id="exoArmor" x1="82" y1="132" x2="178" y2="204" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="65%" stopColor="#E2E8F0" />
                  <stop offset="100%" stopColor="#94A3B8" />
                </linearGradient>
                <linearGradient id="exoBoot" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1E293B" />
                  <stop offset="100%" stopColor="#0F172A" />
                </linearGradient>
                <linearGradient id="flameOuter" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.95" />
                  <stop offset="55%" stopColor="#38BDF8" stopOpacity="0.7" />
                  <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="flameCore" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="55%" stopColor="#FDE047" />
                  <stop offset="100%" stopColor="#22D3EE" stopOpacity="0" />
                </linearGradient>
                <radialGradient id="floorRingGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.65" />
                  <stop offset="60%" stopColor="#8B5CF6" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#22D3EE" stopOpacity="0" />
                </radialGradient>
              </defs>

              {/* Soft Glowing Floor Hover-Ring Beneath Jarvis */}
              <ellipse cx="130" cy="268" rx="64" ry="12" fill="url(#floorRingGlow)" />
              <ellipse
                cx="130"
                cy="268"
                rx="44"
                ry="6"
                stroke="#22D3EE"
                strokeWidth="1.5"
                strokeOpacity="0.55"
                fill="none"
              />

              {/* LIVE ENGINE FIRE SHOOTING OUT UNDERNEATH */}
              {/* Left Boot Thruster Flame */}
              <motion.g
                animate={
                  reducedMotion
                    ? undefined
                    : {
                        scaleY: isTurboFlames ? [1.15, 1.55, 1.25, 1.6, 1.15] : [0.9, 1.12, 0.95, 1.08, 0.9],
                        scaleX: isTurboFlames ? [1.05, 0.92, 1.08, 0.95, 1.05] : [1, 0.94, 1.03, 1],
                      }
                }
                transition={{
                  duration: isTurboFlames ? 0.24 : 0.45,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
                style={{ originX: '104px', originY: '234px' }}
              >
                <path d="M95 234 Q104 274 113 234 Z" fill="url(#flameOuter)" />
                <path d="M99 234 Q104 260 109 234 Z" fill="url(#flameCore)" />
              </motion.g>

              {/* Right Boot Thruster Flame */}
              <motion.g
                animate={
                  reducedMotion
                    ? undefined
                    : {
                        scaleY: isTurboFlames ? [1.25, 1.6, 1.15, 1.5, 1.25] : [0.95, 1.14, 0.88, 1.06, 0.95],
                        scaleX: isTurboFlames ? [0.95, 1.08, 0.92, 1.05, 0.95] : [0.96, 1.04, 0.95, 0.96],
                      }
                }
                transition={{
                  duration: isTurboFlames ? 0.22 : 0.42,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
                style={{ originX: '156px', originY: '234px' }}
              >
                <path d="M147 234 Q156 274 165 234 Z" fill="url(#flameOuter)" />
                <path d="M151 234 Q156 260 161 234 Z" fill="url(#flameCore)" />
              </motion.g>

              {/* Rising Spark Particles */}
              {!reducedMotion && (
                <>
                  <motion.circle
                    cx="96"
                    cy="255"
                    r="2"
                    fill="#FDE047"
                    animate={{ y: [0, -18, 0], opacity: [0, 1, 0] }}
                    transition={{ duration: 0.9, repeat: Infinity, ease: 'easeOut' }}
                  />
                  <motion.circle
                    cx="164"
                    cy="252"
                    r="2"
                    fill="#22D3EE"
                    animate={{ y: [0, -20, 0], opacity: [0, 1, 0] }}
                    transition={{ duration: 1.05, repeat: Infinity, delay: 0.35, ease: 'easeOut' }}
                  />
                </>
              )}

              {/* HOVERING LEGS & JET-THRUSTER BOOTS */}
              {/* Left Leg + Boot */}
              <motion.g
                animate={
                  reducedMotion
                    ? undefined
                    : isDancing
                      ? { y: [0, -7, 0], rotate: [0, -10, 0, 6, 0] }
                      : { y: [0, -2, 0] }
                }
                transition={{ duration: isDancing ? 0.55 : 2.2, repeat: Infinity, ease: 'easeInOut' }}
                style={{ originX: '104px', originY: '198px' }}
              >
                <rect x="96" y="196" width="16" height="18" rx="6" fill="#CBD5E1" stroke="#38BDF8" strokeWidth="1.5" />
                {/* Knee Guard */}
                <rect x="95" y="203" width="18" height="7" rx="3.5" fill="#0F172A" stroke="#22D3EE" strokeWidth="1.2" />
                {/* Armored Thruster Boot */}
                <path
                  d="M91 214 Q91 210 96 210 L112 210 Q117 210 117 214 L119 230 Q119 235 113 235 L95 235 Q89 235 89 230 Z"
                  fill="url(#exoBoot)"
                  stroke="#38BDF8"
                  strokeWidth="2"
                />
                <rect x="95" y="229" width="18" height="4" rx="2" fill="#FBBF24" />
              </motion.g>

              {/* Right Leg + Boot */}
              <motion.g
                animate={
                  reducedMotion
                    ? undefined
                    : isDancing
                      ? { y: [-7, 0, -7], rotate: [0, 10, 0, -6, 0] }
                      : { y: [0, -2, 0] }
                }
                transition={{ duration: isDancing ? 0.55 : 2.2, repeat: Infinity, ease: 'easeInOut' }}
                style={{ originX: '156px', originY: '198px' }}
              >
                <rect x="148" y="196" width="16" height="18" rx="6" fill="#CBD5E1" stroke="#38BDF8" strokeWidth="1.5" />
                {/* Knee Guard */}
                <rect x="147" y="203" width="18" height="7" rx="3.5" fill="#0F172A" stroke="#22D3EE" strokeWidth="1.2" />
                {/* Armored Thruster Boot */}
                <path
                  d="M143 214 Q143 210 148 210 L164 210 Q169 210 169 214 L171 230 Q171 235 165 235 L147 235 Q141 235 141 230 Z"
                  fill="url(#exoBoot)"
                  stroke="#38BDF8"
                  strokeWidth="2"
                />
                <rect x="147" y="229" width="18" height="4" rx="2" fill="#FBBF24" />
              </motion.g>

              {/* ARTICULATED LEFT ARM & GLOVE */}
              <motion.g
                animate={
                  reducedMotion
                    ? undefined
                    : isDancing
                      ? { rotate: [-22, 26, -22] }
                      : isTease
                        ? { rotate: 24, x: 4, y: 2 }
                        : { rotate: [-4, 5, -4] }
                }
                transition={{
                  duration: isDancing ? 0.55 : isTease ? 0.35 : 2.8,
                  repeat: isTease ? 0 : Infinity,
                  ease: 'easeInOut',
                }}
                style={{ originX: '76px', originY: '146px' }}
              >
                {/* Shoulder Pauldron */}
                <circle cx="76" cy="146" r="10" fill="#E0F2FE" stroke="url(#exoGold)" strokeWidth="2.5" />
                {/* Upper Arm + Forearm Gauntlet */}
                <rect x="52" y="144" width="22" height="13" rx="6.5" transform="rotate(-20 72 148)" fill="#E2E8F0" stroke="#38BDF8" strokeWidth="1.8" />
                <rect x="38" y="156" width="20" height="14" rx="7" fill="#0F172A" stroke="#22D3EE" strokeWidth="1.8" />
                {/* Articulated Cartoon Glove/Hand */}
                <circle cx="38" cy="164" r="10" fill="#F8FAFC" stroke="#22D3EE" strokeWidth="2.2" />
                <circle cx="38" cy="164" r="3.5" fill="#22D3EE" />
              </motion.g>

              {/* ARTICULATED RIGHT ARM & GLOVE */}
              <motion.g
                animate={
                  reducedMotion
                    ? undefined
                    : isHighFive
                      ? { rotate: -58, x: 4, y: -12, scale: 1.08 }
                      : isWave
                        ? { rotate: [-68, -28, -68] }
                        : isDancing
                          ? { rotate: [22, -26, 22] }
                          : isTease
                            ? { rotate: -24, x: -4, y: 2 }
                            : gameActive
                              ? { rotate: -30 }
                              : { rotate: [4, -5, 4] }
                }
                transition={{
                  duration: isWave || isDancing ? 0.48 : 0.35,
                  repeat: isWave || isDancing ? Infinity : 0,
                  ease: 'easeInOut',
                }}
                style={{ originX: '184px', originY: '146px' }}
              >
                {/* Shoulder Pauldron */}
                <circle cx="184" cy="146" r="10" fill="#E0F2FE" stroke="url(#exoGold)" strokeWidth="2.5" />
                {/* Upper Arm + Forearm Gauntlet */}
                <rect x="186" y="144" width="22" height="13" rx="6.5" transform="rotate(20 188 148)" fill="#E2E8F0" stroke="#38BDF8" strokeWidth="1.8" />
                <rect x="202" y="156" width="20" height="14" rx="7" fill="#0F172A" stroke="#22D3EE" strokeWidth="1.8" />
                {/* Articulated Cartoon Glove/Hand */}
                <circle cx="222" cy="164" r="10" fill="#F8FAFC" stroke={isHighFive ? '#FBBF24' : '#22D3EE'} strokeWidth="2.4" />
                <circle cx="222" cy="164" r="4" fill={isHighFive ? '#FDE047' : '#22D3EE'} />
              </motion.g>

              {/* FUTURISTIC SCULPTED CHEST ARMOR & MINI ARC-CORE */}
              <g>
                <rect
                  x="84"
                  y="134"
                  width="92"
                  height="66"
                  rx="24"
                  fill="url(#exoArmor)"
                  stroke="#38BDF8"
                  strokeWidth="2.5"
                />
                {/* Champagne-Gold Collar & Chest Seam */}
                <path
                  d="M98 137 Q130 147 162 137"
                  stroke="url(#exoGold)"
                  strokeWidth="4"
                  strokeLinecap="round"
                  fill="none"
                />
                {/* Waist Thruster Belt */}
                <rect x="92" y="188" width="76" height="9" rx="4.5" fill="#0F172A" stroke="#22D3EE" strokeWidth="1.5" />
                <circle cx="130" cy="192.5" r="3" fill="#FBBF24" />

                {/* Glowing Mini Arc-Core */}
                <motion.circle
                  cx="130"
                  cy="151"
                  r="7.5"
                  fill="#061224"
                  stroke="#22D3EE"
                  strokeWidth="2"
                  animate={!reducedMotion ? { scale: [1, 1.12, 1] } : undefined}
                  transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
                  style={{ originX: '130px', originY: '151px' }}
                />
                <circle cx="130" cy="151" r="3.5" fill="#67E8F9" />

                {/* Dynamic Chest Status Pill */}
                <rect
                  x="96"
                  y="163"
                  width="68"
                  height="20"
                  rx="9"
                  fill="#061224"
                  stroke="#38BDF8"
                  strokeWidth="1.6"
                />
                <text
                  x="130"
                  y="176"
                  textAnchor="middle"
                  fill="#67E8F9"
                  fontSize="8.8"
                  fontWeight="800"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {chestLabel.slice(0, 11)}
                </text>
              </g>

              {/* HEAD GROUP WITH SMOOTH CURSOR TRACKING */}
              <motion.g
                style={{
                  x: reducedMotion ? 0 : headTrackX,
                  y: reducedMotion ? 0 : headTrackY,
                  rotate: reducedMotion ? headMoodRotate : headTrackRotate,
                  originX: '130px',
                  originY: '84px',
                }}
                animate={{ rotate: headMoodRotate }}
                transition={{ type: 'spring', stiffness: 185, damping: 18 }}
              >
                {/* Top Bobbing Antenna */}
                <motion.g
                  animate={
                    reducedMotion
                      ? undefined
                      : mood === 'surprised'
                        ? { rotate: [-14, 14, -10, 10, 0] }
                        : { y: [0, -3, 0], rotate: mood === 'excited' ? [-8, 8, -8] : 0 }
                  }
                  transition={{
                    duration: mood === 'surprised' ? 0.55 : mood === 'excited' ? 0.45 : 2.1,
                    repeat: mood === 'surprised' ? 0 : Infinity,
                    ease: 'easeInOut',
                  }}
                  style={{ originX: '130px', originY: '34px' }}
                >
                  <line x1="130" y1="34" x2="130" y2="16" stroke="#94A3B8" strokeWidth="4" strokeLinecap="round" />
                  <circle cx="130" cy="12" r="7" fill="#22D3EE" stroke="#FDE68A" strokeWidth="2" />
                </motion.g>

                {/* Ear-Pods (Pulse on Speech) */}
                <motion.circle
                  cx="62"
                  cy="84"
                  r="12.5"
                  fill="#0EA5E9"
                  stroke="url(#exoGold)"
                  strokeWidth="2.5"
                  animate={isSpeaking && !reducedMotion ? { scale: [1, 1.14, 1] } : { scale: 1 }}
                  transition={{ duration: 0.35, repeat: Infinity }}
                  style={{ originX: '62px', originY: '84px' }}
                />
                <motion.circle
                  cx="198"
                  cy="84"
                  r="12.5"
                  fill="#0EA5E9"
                  stroke="url(#exoGold)"
                  strokeWidth="2.5"
                  animate={isSpeaking && !reducedMotion ? { scale: [1, 1.14, 1] } : { scale: 1 }}
                  transition={{ duration: 0.35, repeat: Infinity }}
                  style={{ originX: '198px', originY: '84px' }}
                />

                {/* Rounded Pearl-White Helmet Shell */}
                <rect
                  x="64"
                  y="32"
                  width="132"
                  height="104"
                  rx="48"
                  fill="url(#exoHelmet)"
                  stroke="url(#exoGold)"
                  strokeWidth="3"
                />

                {/* Crystal-Clear Obsidian OLED Visor */}
                <rect
                  x="78"
                  y="52"
                  width="104"
                  height="66"
                  rx="28"
                  fill="url(#exoVisor)"
                  stroke="#38BDF8"
                  strokeWidth="2"
                />

                {/* Top-Left Glass Sheen */}
                <path
                  d="M92 60 Q118 56 138 59"
                  stroke="rgba(255,255,255,0.22)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  fill="none"
                />

                {/* Dynamic Expressions inside Visor */}
                <motion.g
                  style={{
                    x: reducedMotion ? 0 : pupilX,
                    y: reducedMotion ? 0 : pupilY,
                  }}
                >
                  {isBlinking ? (
                    <>
                      <line x1="96" y1="81" x2="114" y2="81" stroke="#38BDF8" strokeWidth="4" strokeLinecap="round" />
                      <line x1="146" y1="81" x2="164" y2="81" stroke="#38BDF8" strokeWidth="4" strokeLinecap="round" />
                    </>
                  ) : mood === 'happy' ? (
                    <>
                      <path d="M96 83 Q105 71 114 83" stroke="#34D399" strokeWidth="4.5" strokeLinecap="round" fill="none" />
                      <path d="M146 83 Q155 71 164 83" stroke="#34D399" strokeWidth="4.5" strokeLinecap="round" fill="none" />
                      <circle cx="94" cy="93" r="4.2" fill="#F472B6" opacity="0.6" />
                      <circle cx="166" cy="93" r="4.2" fill="#F472B6" opacity="0.6" />
                    </>
                  ) : mood === 'excited' ? (
                    <>
                      <path d="M105 69 L108 78 L117 81 L108 84 L105 93 L102 84 L93 81 L102 78 Z" fill="#FDE047" />
                      <path d="M155 69 L158 78 L167 81 L158 84 L155 93 L152 84 L143 81 L152 78 Z" fill="#FDE047" />
                    </>
                  ) : mood === 'tease' ? (
                    <>
                      {/* Mischievous half-lidded smirk + raised brow */}
                      <path d="M95 72 Q105 68 115 73" stroke="#FBBF24" strokeWidth="3" strokeLinecap="round" fill="none" />
                      <path d="M145 68 Q155 61 165 69" stroke="#FBBF24" strokeWidth="3" strokeLinecap="round" fill="none" />
                      <circle cx="107" cy="82" r="7" fill="#FBBF24" />
                      <circle cx="157" cy="82" r="7" fill="#FBBF24" />
                      <rect x="94" y="72" width="24" height="8" fill="#061224" />
                      <rect x="144" y="72" width="24" height="8" fill="#061224" />
                    </>
                  ) : mood === 'surprised' ? (
                    <>
                      <circle cx="105" cy="80" r="10.5" fill="#38BDF8" />
                      <circle cx="102" cy="77" r="3.5" fill="#FFFFFF" />
                      <circle cx="155" cy="80" r="10.5" fill="#38BDF8" />
                      <circle cx="152" cy="77" r="3.5" fill="#FFFFFF" />
                    </>
                  ) : (
                    <>
                      {/* Warm Glowing Cyan Eyes with Dual Specular Catchlights */}
                      <ellipse cx="105" cy="81" rx="8.5" ry="10" fill="#38BDF8" />
                      <ellipse cx="105" cy="81" rx="5" ry="6" fill="#E0F2FE" />
                      <circle cx="102" cy="77" r="2.8" fill="#FFFFFF" />
                      <circle cx="108" cy="85" r="1.4" fill="#FFFFFF" opacity="0.85" />

                      <ellipse cx="155" cy="81" rx="8.5" ry="10" fill="#38BDF8" />
                      <ellipse cx="155" cy="81" rx="5" ry="6" fill="#E0F2FE" />
                      <circle cx="152" cy="77" r="2.8" fill="#FFFFFF" />
                      <circle cx="158" cy="85" r="1.4" fill="#FFFFFF" opacity="0.85" />
                    </>
                  )}

                  {/* Mouth / HUD Thinking Dots */}
                  {mood === 'surprised' ? (
                    <circle cx="130" cy="102" r="5.5" stroke="#F472B6" strokeWidth="3" fill="none" />
                  ) : mood === 'tease' ? (
                    <path d="M118 101 Q131 107 142 97" stroke="#FBBF24" strokeWidth="3.5" strokeLinecap="round" fill="none" />
                  ) : mood === 'thinking' ? (
                    <g>
                      <circle cx="122" cy="102" r="2.6" fill="#A78BFA" />
                      <circle cx="130" cy="102" r="2.6" fill="#38BDF8" />
                      <circle cx="138" cy="102" r="2.6" fill="#FDE047" />
                    </g>
                  ) : mood === 'happy' || mood === 'excited' ? (
                    <path d="M116 97 Q130 111 144 97" stroke="#22D3EE" strokeWidth="4" strokeLinecap="round" fill="none" />
                  ) : (
                    <path d="M119 99 Q130 107 141 99" stroke="#22D3EE" strokeWidth="3.5" strokeLinecap="round" fill="none" />
                  )}
                </motion.g>
              </motion.g>
            </svg>
          </motion.div>
        </motion.button>

        {/* Subtle Interaction Hint */}
        <div className="pointer-events-none absolute bottom-2 left-4 right-4 flex items-center justify-between text-[11px] font-semibold opacity-70">
          <span className="inline-flex items-center gap-1">
            <Sparkles className="h-3 w-3 text-cyan-400" />
            Move cursor to guide eyes • Click Jarvis to boop!
          </span>
        </div>
      </div>

      {/* Quick Expression / Trick Pills */}
      <div
        className={`border-t px-4 py-3 ${
          isDark ? 'border-cyan-400/20 bg-slate-950/75' : 'border-indigo-200 bg-white/80'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'wave', label: 'Wave', emoji: '👋', variant: 'cyan' },
            { id: 'groove', label: 'Dance', emoji: '🕺', variant: 'violet' },
            { id: 'highfive', label: 'High-Five', emoji: '🙌', variant: 'emerald' },
            { id: 'tease', label: 'Tease Me', emoji: '😏', variant: 'amber' },
          ].map((btn) => (
            <HomeActionButton
              key={btn.id}
              onClick={() => onQuickTrick?.(btn.id)}
              shape="skewTrigger"
              variant={btn.variant}
              size="xs"
              isDark={isDark}
              active={danceMode === btn.id}
            >
              <span>{btn.emoji}</span>
              <span>{btn.label}</span>
            </HomeActionButton>
          ))}
        </div>
      </div>
    </CommandPanel>
  );
}
