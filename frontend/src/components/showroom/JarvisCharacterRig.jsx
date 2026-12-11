import { useEffect, useId, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'framer-motion';

export const JARVIS_POSES = {
  IDLE: 'idle',
  SERIOUS: 'serious',
  REPULSOR: 'repulsor',
  SCAN: 'scan',
  WAVE: 'wave',
  HIGHFIVE: 'highfive',
  CELEBRATE: 'celebrate',
  TEASE: 'tease',
  SURPRISED: 'surprised',
};

const POSE_CONFIG = {
  idle: {
    bodyY: [0, -4.5, 0],
    bodyRotate: [0, 0.4, 0, -0.4, 0],
    bodyDuration: 3.6,
    headTilt: 0,
    leftShoulder: 6,
    leftElbow: 14,
    rightShoulder: -6,
    rightElbow: -14,
    flameScale: [0.94, 1.08, 0.96],
    flameDuration: 0.46,
    coreScale: [1, 1.06, 1],
    coreColor: '#22D3EE',
  },
  repulsor: {
    bodyY: [0, -4, 0],
    bodyRotate: 3,
    bodyDuration: 2.8,
    headTilt: -4,
    leftShoulder: 16,
    leftElbow: 22,
    rightShoulder: -64,
    rightElbow: -28,
    flameScale: [1.04, 1.24, 1.06],
    flameDuration: 0.34,
    coreScale: [1.04, 1.16, 1.04],
    coreColor: '#38BDF8',
  },
  wave: {
    bodyY: [0, -4, 0],
    bodyRotate: -1,
    bodyDuration: 3.0,
    headTilt: 3,
    leftShoulder: 6,
    leftElbow: 14,
    rightShoulder: -78,
    rightElbow: [-22, 12, -22],
    flameScale: [0.94, 1.08, 0.96],
    flameDuration: 0.44,
    coreScale: [1, 1.08, 1],
    coreColor: '#22D3EE',
  },
  highfive: {
    bodyY: -6,
    bodyRotate: -2,
    bodyDuration: 0.45,
    headTilt: -2,
    leftShoulder: 14,
    leftElbow: 18,
    rightShoulder: -72,
    rightElbow: -22,
    flameScale: [1.22, 1.48, 1.26],
    flameDuration: 0.25,
    coreScale: [1.1, 1.24, 1.1],
    coreColor: '#FDE047',
  },
  celebrate: {
    bodyY: [0, -7, 0],
    bodyRotate: [0, -1.5, 1.5, 0],
    bodyDuration: 1.5,
    headTilt: 0,
    leftShoulder: 42,
    leftElbow: -18,
    rightShoulder: -42,
    rightElbow: 18,
    flameScale: [1.24, 1.52, 1.28],
    flameDuration: 0.24,
    coreScale: [1.1, 1.24, 1.1],
    coreColor: '#34D399',
  },
  tease: {
    bodyY: [0, -3.5, 0],
    bodyRotate: 2,
    bodyDuration: 2.6,
    headTilt: 6,
    leftShoulder: -24,
    leftElbow: -72,
    rightShoulder: 10,
    rightElbow: -16,
    flameScale: [0.94, 1.08, 0.96],
    flameDuration: 0.44,
    coreScale: [1, 1.08, 1],
    coreColor: '#FBBF24',
  },
  surprised: {
    bodyY: -4,
    bodyRotate: 0,
    bodyDuration: 0.35,
    headTilt: -5,
    leftShoulder: 18,
    leftElbow: -16,
    rightShoulder: -18,
    rightElbow: 16,
    flameScale: [1.14, 1.36, 1.18],
    flameDuration: 0.28,
    coreScale: [1.04, 1.18, 1.04],
    coreColor: '#F472B6',
  },
};

function normalizePose(pose) {
  if (!pose || pose === 'hover' || pose === 'serious') return 'idle';
  if (pose === 'scan') return 'repulsor';
  if (pose === 'repulsor_lock') return 'highfive';
  if (pose === 'groove' || pose === 'spin' || pose === 'flip') return 'celebrate';
  return POSE_CONFIG[pose] ? pose : 'idle';
}

function resolveVisorMood(poseKey, expression) {
  if (poseKey === 'surprised' || expression === 'SURPRISED_O') return 'surprised';
  if (poseKey === 'tease' || expression === 'TEASING_SMIRK') return 'tease';
  if (poseKey === 'repulsor' || expression === 'CURIOUS_TILT') return 'repulsor';
  if (poseKey === 'highfive' || poseKey === 'celebrate' || expression === 'EXCITED_STARS') {
    return 'celebrate';
  }
  return 'serious';
}

/**
 * Connected, articulated Iron Man–grade JARVIS vector rig in a single unified SVG
 * coordinate space. Outer static <g transform="translate(x, y)"> groups anchor every
 * joint pivot so Framer Motion rotations never clobber SVG translations.
 */
export default function JarvisCharacterRig({
  pose = 'idle',
  expression = 'IDLE_HAPPY',
  chestLabel = 'JARVIS',
  isSpeaking = false,
  reducedMotion: reducedMotionProp,
  width = 240,
  height = 260,
  interactive = true,
  onClick,
  showFloorRing = true,
  showScanBeam = false,
  className = '',
}) {
  const uid = useId().replace(/:/g, '');
  const prefersReduced = useReducedMotion();
  const reducedMotion = reducedMotionProp ?? prefersReduced;

  const poseKey = normalizePose(pose);
  const cfg = POSE_CONFIG[poseKey];
  const visorMood = resolveVisorMood(poseKey, expression);
  const isTurbo = poseKey === 'celebrate' || poseKey === 'highfive' || poseKey === 'surprised';
  const showRepulsorBeam = showScanBeam || poseKey === 'repulsor';

  // Spring-damped cursor tracking for pupils & head
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const springX = useSpring(rawX, { stiffness: 165, damping: 20, mass: 0.45 });
  const springY = useSpring(rawY, { stiffness: 165, damping: 20, mass: 0.45 });

  const pupilX = useTransform(springX, [-1, 1], [-5, 5]);
  const pupilY = useTransform(springY, [-1, 1], [-3.5, 3.5]);
  const headTrackRotate = useTransform(springX, [-1, 1], [-4, 4]);
  const headTrackX = useTransform(springX, [-1, 1], [-3, 3]);
  const headTrackY = useTransform(springY, [-1, 1], [-2, 2]);

  // Natural periodic blink (~3.2-4.8s) + occasional tactical double-blink
  const [isBlinking, setIsBlinking] = useState(false);
  const [boopKey, setBoopKey] = useState(0);

  useEffect(() => {
    if (reducedMotion) return undefined;
    let t1;
    let t2;
    let t3;
    let t4;

    const scheduleBlink = () => {
      t1 = window.setTimeout(() => {
        setIsBlinking(true);
        t2 = window.setTimeout(() => {
          setIsBlinking(false);
          if (Math.random() < 0.28) {
            t3 = window.setTimeout(() => {
              setIsBlinking(true);
              t4 = window.setTimeout(() => setIsBlinking(false), 100);
            }, 130);
          }
          scheduleBlink();
        }, 115);
      }, 3200 + Math.random() * 1600);
    };

    scheduleBlink();
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [reducedMotion]);

  const handlePointerMove = (e) => {
    if (!interactive || reducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    rawX.set(Math.max(-1, Math.min(1, nx)));
    rawY.set(Math.max(-1, Math.min(1, ny)));
  };

  const handlePointerLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  const handleTriggerClick = () => {
    setBoopKey((k) => k + 1);
    onClick?.();
  };

  const ids = {
    helmet: `jh-${uid}`,
    visor: `jv-${uid}`,
    gold: `jg-${uid}`,
    armor: `ja-${uid}`,
    boot: `jb-${uid}`,
    flameOuter: `jfo-${uid}`,
    flameCore: `jfc-${uid}`,
    floorGlow: `jfg-${uid}`,
    scanBeam: `jsb-${uid}`,
  };

  const Wrapper = onClick ? motion.button : motion.div;
  const wrapperProps = onClick
    ? {
        type: 'button',
        onClick: handleTriggerClick,
        'aria-label': 'Interact with Jarvis',
        whileHover: reducedMotion ? undefined : { scale: 1.025 },
        whileTap: reducedMotion ? undefined : { scale: 0.96 },
      }
    : {};

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`relative inline-flex select-none items-center justify-center ${className}`}
    >
      <Wrapper
        key={boopKey}
        transition={{ type: 'spring', stiffness: 340, damping: 20 }}
        className={`relative flex items-center justify-center focus:outline-none ${
          onClick ? 'cursor-pointer' : ''
        }`}
        {...wrapperProps}
      >
        <svg
          width={width}
          height={height}
          viewBox="0 0 260 285"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="overflow-visible drop-shadow-[0_12px_22px_rgba(34,211,238,0.25)]"
        >
          <defs>
            <linearGradient id={ids.helmet} x1="60" y1="26" x2="200" y2="136" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="58%" stopColor="#E0F2FE" />
              <stop offset="100%" stopColor="#BAE6FD" />
            </linearGradient>
            <linearGradient id={ids.visor} x1="76" y1="52" x2="184" y2="122" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#071329" />
              <stop offset="100%" stopColor="#020617" />
            </linearGradient>
            <linearGradient id={ids.gold} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FDE68A" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>
            <linearGradient id={ids.armor} x1="82" y1="132" x2="178" y2="204" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="65%" stopColor="#E2E8F0" />
              <stop offset="100%" stopColor="#94A3B8" />
            </linearGradient>
            <linearGradient id={ids.boot} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1E293B" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
            <linearGradient id={ids.flameOuter} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.95" />
              <stop offset="55%" stopColor="#38BDF8" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
            </linearGradient>
            <linearGradient id={ids.flameCore} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="55%" stopColor="#FDE047" />
              <stop offset="100%" stopColor="#22D3EE" stopOpacity="0" />
            </linearGradient>
            <radialGradient id={ids.floorGlow} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.65" />
              <stop offset="60%" stopColor="#8B5CF6" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#22D3EE" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={ids.scanBeam} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.58" />
              <stop offset="45%" stopColor="#FDE047" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#22D3EE" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Grounded Hover Ring */}
          {showFloorRing && (
            <g>
              <ellipse cx="130" cy="268" rx="64" ry="12" fill={`url(#${ids.floorGlow})`} />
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
            </g>
          )}

          {/* ROOT HOVER ASSEMBLY */}
          <motion.g
            animate={
              reducedMotion
                ? undefined
                : {
                    y: cfg.bodyY,
                    rotate: cfg.bodyRotate,
                    scale: poseKey === 'surprised' ? [0.96, 1.02, 1] : 1,
                  }
            }
            transition={{
              y: {
                duration: cfg.bodyDuration,
                repeat: Array.isArray(cfg.bodyY) ? Infinity : 0,
                ease: 'easeInOut',
              },
              rotate: {
                duration: cfg.bodyDuration,
                repeat: Array.isArray(cfg.bodyRotate) ? Infinity : 0,
                ease: 'easeInOut',
              },
              scale: { duration: 0.35, ease: 'easeOut' },
            }}
            style={{ transformOrigin: '130px 165px' }}
          >
            {/* HIERARCHICAL LEGS + THRUSTER BOOTS + ENGINE FIRE */}
            {/* Left Leg (Static Hip Anchor at 106, 194) */}
            <g transform="translate(106 194) rotate(3)">
              <rect x="-8" y="0" width="16" height="18" rx="6" fill="#CBD5E1" stroke="#38BDF8" strokeWidth="1.5" />
              <rect x="-9" y="8" width="18" height="7" rx="3.5" fill="#0F172A" stroke="#22D3EE" strokeWidth="1.2" />
              <path
                d="M-13 18 Q-13 14 -8 14 L8 14 Q13 14 13 18 L15 35 Q15 40 9 40 L-9 40 Q-15 40 -15 35 Z"
                fill={`url(#${ids.boot})`}
                stroke="#38BDF8"
                strokeWidth="2"
              />
              <rect x="-9" y="34" width="18" height="4" rx="2" fill="#FBBF24" />
              <motion.g
                animate={
                  reducedMotion
                    ? undefined
                    : { scaleY: cfg.flameScale, scaleX: isTurbo ? [1.04, 0.94, 1.04] : [1, 0.96, 1] }
                }
                transition={{ duration: cfg.flameDuration, repeat: Infinity, ease: 'easeInOut' }}
                style={{ transformOrigin: '0px 40px' }}
              >
                <path d="M-9 40 Q0 80 9 40 Z" fill={`url(#${ids.flameOuter})`} />
                <path d="M-5 40 Q0 66 5 40 Z" fill={`url(#${ids.flameCore})`} />
              </motion.g>
            </g>

            {/* Right Leg (Static Hip Anchor at 154, 194) */}
            <g transform="translate(154 194) rotate(-4)">
              <rect x="-8" y="0" width="16" height="18" rx="6" fill="#CBD5E1" stroke="#38BDF8" strokeWidth="1.5" />
              <rect x="-9" y="8" width="18" height="7" rx="3.5" fill="#0F172A" stroke="#22D3EE" strokeWidth="1.2" />
              <path
                d="M-13 18 Q-13 14 -8 14 L8 14 Q13 14 13 18 L15 35 Q15 40 9 40 L-9 40 Q-15 40 -15 35 Z"
                fill={`url(#${ids.boot})`}
                stroke="#38BDF8"
                strokeWidth="2"
              />
              <rect x="-9" y="34" width="18" height="4" rx="2" fill="#FBBF24" />
              <motion.g
                animate={
                  reducedMotion
                    ? undefined
                    : { scaleY: cfg.flameScale, scaleX: isTurbo ? [0.94, 1.05, 0.94] : [0.96, 1.02, 0.96] }
                }
                transition={{ duration: cfg.flameDuration + 0.03, repeat: Infinity, ease: 'easeInOut' }}
                style={{ transformOrigin: '0px 40px' }}
              >
                <path d="M-9 40 Q0 80 9 40 Z" fill={`url(#${ids.flameOuter})`} />
                <path d="M-5 40 Q0 66 5 40 Z" fill={`url(#${ids.flameCore})`} />
              </motion.g>
            </g>

            {/* Thruster Spark Motes */}
            {!reducedMotion && (
              <>
                <motion.circle
                  cx="96"
                  cy="252"
                  r="2"
                  fill="#FDE047"
                  animate={{ y: [0, -16, 0], opacity: [0, 0.95, 0] }}
                  transition={{ duration: 0.95, repeat: Infinity, ease: 'easeOut' }}
                />
                <motion.circle
                  cx="164"
                  cy="250"
                  r="2"
                  fill="#22D3EE"
                  animate={{ y: [0, -18, 0], opacity: [0, 0.95, 0] }}
                  transition={{ duration: 1.1, repeat: Infinity, delay: 0.35, ease: 'easeOut' }}
                />
              </>
            )}

            {/* HIERARCHICAL LEFT ARM: Static Shoulder Anchor (80, 148) -> Rotate-Only Upper Arm -> Static Elbow ( -10, 20 ) -> Rotate-Only Forearm */}
            <g transform="translate(80 148)">
              <motion.g
                animate={{ rotate: cfg.leftShoulder }}
                transition={{ type: 'spring', stiffness: 210, damping: 19 }}
                style={{ transformOrigin: '0px 0px' }}
              >
                {/* Chamfered Shoulder Pauldron */}
                <circle cx="0" cy="0" r="10" fill="#E0F2FE" stroke={`url(#${ids.gold})`} strokeWidth="2.5" />
                {/* Tapered Upper-Arm Sleeve */}
                <path
                  d="M-5 2 L5 4 L-6 23 L-15 19 Z"
                  fill="#E2E8F0"
                  stroke="#38BDF8"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                {/* Nested Static Elbow Anchor at (-10, 20) */}
                <g transform="translate(-10 20)">
                  <motion.g
                    animate={{ rotate: cfg.leftElbow }}
                    transition={{ type: 'spring', stiffness: 220, damping: 19 }}
                    style={{ transformOrigin: '0px 0px' }}
                  >
                    <circle cx="0" cy="0" r="5" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.5" />
                    {/* Armored Forearm Gauntlet */}
                    <path
                      d="M-5 1 L5 3 L-2 22 L-11 19 Z"
                      fill="#0F172A"
                      stroke="#22D3EE"
                      strokeWidth="1.8"
                      strokeLinejoin="round"
                    />
                    {/* Articulated Glove + Palm Repulsor */}
                    <circle cx="-7" cy="23" r="9" fill="#F8FAFC" stroke="#22D3EE" strokeWidth="2.2" />
                    <circle cx="-7" cy="23" r="3.5" fill="#22D3EE" />
                  </motion.g>
                </g>
              </motion.g>
            </g>

            {/* HIERARCHICAL RIGHT ARM: Static Shoulder Anchor (180, 148) -> Rotate-Only Upper Arm -> Static Elbow (10, 20) -> Rotate-Only Forearm */}
            <g transform="translate(180 148)">
              <motion.g
                animate={{ rotate: cfg.rightShoulder }}
                transition={{ type: 'spring', stiffness: 210, damping: 19 }}
                style={{ transformOrigin: '0px 0px' }}
              >
                {/* Chamfered Shoulder Pauldron */}
                <circle cx="0" cy="0" r="10" fill="#E0F2FE" stroke={`url(#${ids.gold})`} strokeWidth="2.5" />
                {/* Tapered Upper-Arm Sleeve */}
                <path
                  d="M-5 4 L5 2 L15 19 L6 23 Z"
                  fill="#E2E8F0"
                  stroke="#38BDF8"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                {/* Nested Static Elbow Anchor at (10, 20) */}
                <g transform="translate(10 20)">
                  <motion.g
                    animate={{ rotate: cfg.rightElbow }}
                    transition={
                      Array.isArray(cfg.rightElbow)
                        ? { duration: 0.7, repeat: Infinity, ease: 'easeInOut' }
                        : { type: 'spring', stiffness: 220, damping: 19 }
                    }
                    style={{ transformOrigin: '0px 0px' }}
                  >
                    <circle cx="0" cy="0" r="5" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.5" />
                    {/* Armored Forearm Gauntlet */}
                    <path
                      d="M-5 3 L5 1 L11 19 L2 22 Z"
                      fill="#0F172A"
                      stroke="#22D3EE"
                      strokeWidth="1.8"
                      strokeLinejoin="round"
                    />
                    {/* Articulated Glove + Palm Repulsor Emitter */}
                    <circle
                      cx="7"
                      cy="23"
                      r="9"
                      fill="#F8FAFC"
                      stroke={poseKey === 'highfive' || showRepulsorBeam ? '#FBBF24' : '#22D3EE'}
                      strokeWidth="2.3"
                    />
                    <circle
                      cx="7"
                      cy="23"
                      r="4"
                      fill={poseKey === 'highfive' || showRepulsorBeam ? '#FDE047' : '#22D3EE'}
                    />

                    {/* Repulsor Energy Ring on highfive / repulsor */}
                    <AnimatePresence>
                      {(poseKey === 'highfive' || showRepulsorBeam) && !reducedMotion && (
                        <motion.circle
                          cx="7"
                          cy="23"
                          r="13"
                          stroke="#FDE047"
                          strokeWidth="1.8"
                          fill="none"
                          initial={{ scale: 0.7, opacity: 0.85 }}
                          animate={{ scale: 1.45, opacity: 0 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.75, repeat: Infinity }}
                          style={{ transformOrigin: '7px 23px' }}
                        />
                      )}
                    </AnimatePresence>

                    {/* Signature Iron Man Repulsor / Scan Beam from Open Palm */}
                    {showRepulsorBeam && (
                      <polygon
                        points="12,18 92,0 92,46 12,28"
                        fill={`url(#${ids.scanBeam})`}
                      />
                    )}
                  </motion.g>
                </g>
              </motion.g>
            </g>

            {/* SCULPTED CHEST ARMOR & ARC-REACTOR CORE */}
            <g>
              <rect
                x="84"
                y="134"
                width="92"
                height="66"
                rx="24"
                fill={`url(#${ids.armor})`}
                stroke="#38BDF8"
                strokeWidth="2.5"
              />
              {/* Segmented Armor Panel Lines */}
              <path d="M94 152 L106 152 M154 152 L166 152" stroke="#94A3B8" strokeWidth="1.4" strokeLinecap="round" />
              {/* Champagne-Gold Collar Seam */}
              <path
                d="M98 137 Q130 147 162 137"
                stroke={`url(#${ids.gold})`}
                strokeWidth="4"
                strokeLinecap="round"
                fill="none"
              />
              {/* Waist Thruster Belt */}
              <rect x="92" y="188" width="76" height="9" rx="4.5" fill="#0F172A" stroke="#22D3EE" strokeWidth="1.5" />
              <circle cx="130" cy="192.5" r="3" fill="#FBBF24" />

              {/* Glowing Chest Arc-Core */}
              <motion.circle
                cx="130"
                cy="151"
                r="7.5"
                fill="#061224"
                stroke={cfg.coreColor}
                strokeWidth="2.2"
                animate={reducedMotion ? undefined : { scale: cfg.coreScale }}
                transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
                style={{ transformOrigin: '130px 151px' }}
              />
              <circle cx="130" cy="151" r="3.5" fill={cfg.coreColor} />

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

            {/* HELMET & VISOR ASSEMBLY (Composed Cursor Tracking + Pose Tilt) */}
            <motion.g
              style={{
                x: reducedMotion ? 0 : headTrackX,
                y: reducedMotion ? 0 : headTrackY,
                rotate: reducedMotion ? 0 : headTrackRotate,
                transformOrigin: '130px 126px',
              }}
            >
              <motion.g
                animate={{ rotate: cfg.headTilt }}
                transition={{ type: 'spring', stiffness: 190, damping: 18 }}
                style={{ transformOrigin: '130px 126px' }}
              >
                {/* Top Beacon Antenna */}
                <g transform="translate(130 34)">
                  <motion.g
                    animate={
                      reducedMotion
                        ? undefined
                        : poseKey === 'surprised'
                          ? { rotate: [-12, 12, -6, 6, 0] }
                          : poseKey === 'repulsor'
                            ? { rotate: [-14, 14, -14] }
                            : { y: [0, -2, 0] }
                    }
                    transition={{
                      duration: poseKey === 'repulsor' ? 0.6 : poseKey === 'surprised' ? 0.45 : 2.2,
                      repeat: poseKey === 'surprised' ? 0 : Infinity,
                      ease: 'easeInOut',
                    }}
                    style={{ transformOrigin: '0px 0px' }}
                  >
                    <line x1="0" y1="0" x2="0" y2="-18" stroke="#94A3B8" strokeWidth="4" strokeLinecap="round" />
                    <circle
                      cx="0"
                      cy="-22"
                      r="7"
                      fill={poseKey === 'repulsor' || isTurbo ? '#FDE047' : '#22D3EE'}
                      stroke="#FDE68A"
                      strokeWidth="2"
                    />
                  </motion.g>
                </g>

                {/* Ear-Pods (Pulse on Speech) */}
                <motion.circle
                  cx="62"
                  cy="84"
                  r="12.5"
                  fill="#0EA5E9"
                  stroke={`url(#${ids.gold})`}
                  strokeWidth="2.5"
                  animate={isSpeaking && !reducedMotion ? { scale: [1, 1.14, 1] } : { scale: 1 }}
                  transition={{ duration: 0.35, repeat: Infinity }}
                  style={{ transformOrigin: '62px 84px' }}
                />
                <motion.circle
                  cx="198"
                  cy="84"
                  r="12.5"
                  fill="#0EA5E9"
                  stroke={`url(#${ids.gold})`}
                  strokeWidth="2.5"
                  animate={isSpeaking && !reducedMotion ? { scale: [1, 1.14, 1] } : { scale: 1 }}
                  transition={{ duration: 0.35, repeat: Infinity }}
                  style={{ transformOrigin: '198px 84px' }}
                />

                {/* Rounded Pearl-White Helmet Shell */}
                <rect
                  x="64"
                  y="32"
                  width="132"
                  height="104"
                  rx="48"
                  fill={`url(#${ids.helmet})`}
                  stroke={`url(#${ids.gold})`}
                  strokeWidth="3"
                />

                {/* Crystal-Clear Obsidian OLED Visor */}
                <rect
                  x="78"
                  y="52"
                  width="104"
                  height="66"
                  rx="28"
                  fill={`url(#${ids.visor})`}
                  stroke="#38BDF8"
                  strokeWidth="2"
                />
                <path
                  d="M92 60 Q118 56 138 59"
                  stroke="rgba(255,255,255,0.24)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  fill="none"
                />

                {/* Dynamic Serious/Tactical Expressions inside Visor */}
                <motion.g
                  style={{
                    x: reducedMotion ? 0 : pupilX,
                    y: reducedMotion ? 0 : pupilY,
                  }}
                >
                  {isBlinking ? (
                    <>
                      <line x1="95" y1="81" x2="115" y2="81" stroke="#38BDF8" strokeWidth="3.5" strokeLinecap="round" />
                      <line x1="145" y1="81" x2="165" y2="81" stroke="#38BDF8" strokeWidth="3.5" strokeLinecap="round" />
                    </>
                  ) : visorMood === 'celebrate' ? (
                    <>
                      <path d="M95 75 L115 78 L113 85 L97 85 Z" fill="#FDE047" />
                      <path d="M165 75 L145 78 L147 85 L163 85 Z" fill="#FDE047" />
                    </>
                  ) : visorMood === 'tease' ? (
                    <>
                      <path d="M95 73 Q105 69 115 74" stroke="#FBBF24" strokeWidth="2.8" strokeLinecap="round" fill="none" />
                      <path d="M145 69 Q155 62 165 70" stroke="#FBBF24" strokeWidth="2.8" strokeLinecap="round" fill="none" />
                      <rect x="96" y="78" width="18" height="6" rx="3" fill="#FBBF24" />
                      <rect x="146" y="78" width="18" height="6" rx="3" fill="#FBBF24" />
                    </>
                  ) : visorMood === 'surprised' ? (
                    <>
                      <circle cx="105" cy="80" r="9.5" fill="#38BDF8" />
                      <circle cx="102" cy="77" r="3" fill="#FFFFFF" />
                      <circle cx="155" cy="80" r="9.5" fill="#38BDF8" />
                      <circle cx="152" cy="77" r="3" fill="#FFFFFF" />
                    </>
                  ) : visorMood === 'repulsor' ? (
                    <>
                      {/* Tactical Lock-On Visor Optics */}
                      <path d="M94 74 L115 78 L114 84 L96 84 Z" fill="#22D3EE" />
                      <circle cx="108" cy="80" r="2.2" fill="#FFFFFF" />
                      <path d="M166 74 L145 78 L146 84 L164 84 Z" fill="#22D3EE" />
                      <circle cx="152" cy="80" r="2.2" fill="#FFFFFF" />
                    </>
                  ) : (
                    <>
                      {/* Default Serious Iron Man Tactical Optics */}
                      <path d="M94 75 L115 78 L113 85 L96 85 Z" fill="#38BDF8" />
                      <path d="M98 77 L111 79 L110 83 L99 83 Z" fill="#E0F2FE" />
                      <path d="M166 75 L145 78 L147 85 L164 85 Z" fill="#38BDF8" />
                      <path d="M162 77 L149 79 L150 83 L161 83 Z" fill="#E0F2FE" />
                    </>
                  )}

                  {/* Composed Tactical Mouth Line (Neutral by default, never constant grinning) */}
                  {visorMood === 'surprised' ? (
                    <circle cx="130" cy="102" r="4.5" stroke="#F472B6" strokeWidth="2.8" fill="none" />
                  ) : visorMood === 'tease' ? (
                    <path d="M119 101 Q131 105 141 98" stroke="#FBBF24" strokeWidth="3" strokeLinecap="round" fill="none" />
                  ) : visorMood === 'repulsor' ? (
                    <g>
                      <circle cx="122" cy="102" r="2.2" fill="#A78BFA" />
                      <circle cx="130" cy="102" r="2.2" fill="#38BDF8" />
                      <circle cx="138" cy="102" r="2.2" fill="#FDE047" />
                    </g>
                  ) : visorMood === 'celebrate' ? (
                    <path d="M118 99 Q130 106 142 99" stroke="#22D3EE" strokeWidth="3.2" strokeLinecap="round" fill="none" />
                  ) : (
                    <line x1="120" y1="101" x2="140" y2="101" stroke="#38BDF8" strokeWidth="2.8" strokeLinecap="round" />
                  )}
                </motion.g>
              </motion.g>
            </motion.g>
          </motion.g>
        </svg>
      </Wrapper>
    </div>
  );
}
