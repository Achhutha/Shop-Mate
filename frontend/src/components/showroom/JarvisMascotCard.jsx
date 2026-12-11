import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Box, Play, Sparkles, Square, Trophy } from 'lucide-react';
import { CommandPanel } from '../CommandHUD';
import { HomeActionButton } from '../home/HomeActionButton';
import JarvisCharacterRig from './JarvisCharacterRig';
import { EXPRESSIONS } from './jarvisBrain';

const EMOTE_POPS = ['⚡', '😜', '✨', '🔥', '🚀'];

function resolveRigPose(expression, danceMode) {
  if (expression === EXPRESSIONS.SURPRISED_O) return 'surprised';
  if (danceMode === 'highfive' || danceMode === 'repulsor_lock') return 'highfive';
  if (danceMode === 'repulsor') return 'repulsor';
  if (danceMode === 'wave') return 'wave';
  if (danceMode === 'scan') return 'scan';
  if (danceMode === 'tease') return 'tease';
  if (danceMode === 'celebrate' || danceMode === 'groove' || danceMode === 'spin' || danceMode === 'flip') {
    return 'celebrate';
  }
  if (expression === EXPRESSIONS.TEASING_SMIRK) return 'tease';
  if (expression === EXPRESSIONS.CURIOUS_TILT) return 'scan';
  if (expression === EXPRESSIONS.EXCITED_STARS) return 'celebrate';
  return 'idle';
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
  const [floatingEmote, setFloatingEmote] = useState(null);

  const pose = resolveRigPose(expression, danceMode);
  const isHighFive = danceMode === 'highfive' || danceMode === 'repulsor_lock';

  // Trigger floating mini emote pop on poke or high-five
  useEffect(() => {
    if (pokePulse === 0 && highFivePulse === 0) return undefined;
    const symbol =
      highFivePulse > 0 && isHighFive
        ? '🙌'
        : EMOTE_POPS[(pokePulse + highFivePulse) % EMOTE_POPS.length];
    setFloatingEmote({ id: `${pokePulse}-${highFivePulse}-${Date.now()}`, symbol });
    const t = window.setTimeout(() => setFloatingEmote(null), 950);
    return () => window.clearTimeout(t);
  }, [pokePulse, highFivePulse, isHighFive]);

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

      {/* Articulated Exo-Bot Mascot Stage (~315px) */}
      <div className="relative flex h-[315px] w-full select-none items-center justify-center overflow-hidden px-4 py-2">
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

        {/* Connected Articulated JARVIS Rig */}
        <div className="relative z-10">
          <JarvisCharacterRig
            pose={pose}
            expression={expression}
            chestLabel={chestLabel}
            isSpeaking={isSpeaking}
            reducedMotion={reducedMotion}
            width={256}
            height={278}
            onClick={onPokeJarvis}
          />
        </div>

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
            { id: 'repulsor', label: 'Repulsor Pose', emoji: '⚡', variant: 'cyan' },
            { id: 'scan', label: 'Scan Mode', emoji: '📡', variant: 'violet' },
            { id: 'highfive', label: 'High-Five', emoji: '🙌', variant: 'emerald' },
            { id: 'tease', label: 'Dry Wit', emoji: '😏', variant: 'amber' },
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
