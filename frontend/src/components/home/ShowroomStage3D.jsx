import React, { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, OrbitControls, Sparkles as DreiSparkles } from '@react-three/drei';
import { Box, Cpu, Orbit, RotateCw } from 'lucide-react';
import { HomeActionButton, HOME_CLIP_SHAPES } from './HomeActionButton';

class WebGLErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function detectWebGL() {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

function SculptureCore({ mode, reducedMotion, pointerRef }) {
  const groupRef = useRef(null);
  const outerRingRef = useRef(null);
  const innerRingRef = useRef(null);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    if (!groupRef.current) return;

    if (!reducedMotion) {
      groupRef.current.rotation.y += dt * 0.38;
      groupRef.current.rotation.x += (pointerRef.current.y * 0.35 - groupRef.current.rotation.x) * 0.06;
      groupRef.current.rotation.z += (pointerRef.current.x * -0.22 - groupRef.current.rotation.z) * 0.06;
    }

    if (outerRingRef.current && !reducedMotion) {
      outerRingRef.current.rotation.z += dt * 0.45;
      outerRingRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.6) * 0.35 + 0.5;
    }

    if (innerRingRef.current && !reducedMotion) {
      innerRingRef.current.rotation.y -= dt * 0.55;
      innerRingRef.current.rotation.z = Math.cos(state.clock.elapsedTime * 0.5) * 0.4;
    }
  });

  const satellites = useMemo(
    () => [
      [1.85, 0.55, 0.25],
      [-1.75, -0.45, 0.45],
      [0.35, -1.65, -0.55],
      [-0.55, 1.55, -0.45],
    ],
    []
  );

  return (
    <Float
      speed={reducedMotion ? 0 : 1.6}
      rotationIntensity={reducedMotion ? 0 : 0.25}
      floatIntensity={reducedMotion ? 0 : 0.45}
    >
      <group ref={groupRef}>
        {mode === 'prism' && (
          <>
            <mesh castShadow receiveShadow>
              <icosahedronGeometry args={[1.05, 0]} />
              <meshPhysicalMaterial
                color="#22d3ee"
                emissive="#0e7490"
                emissiveIntensity={0.35}
                metalness={0.25}
                roughness={0.12}
                clearcoat={1}
                clearcoatRoughness={0.08}
                reflectivity={0.95}
              />
            </mesh>
            <mesh scale={1.24}>
              <icosahedronGeometry args={[1.05, 0]} />
              <meshBasicMaterial color="#a78bfa" wireframe transparent opacity={0.48} />
            </mesh>
          </>
        )}

        {mode === 'orbital' && (
          <>
            <mesh castShadow>
              <torusKnotGeometry args={[0.78, 0.24, 140, 24, 2, 3]} />
              <meshPhysicalMaterial
                color="#a78bfa"
                emissive="#4c1d95"
                emissiveIntensity={0.42}
                metalness={0.68}
                roughness={0.18}
                clearcoat={1}
              />
            </mesh>
            <mesh>
              <octahedronGeometry args={[0.42, 0]} />
              <meshStandardMaterial color="#fbbf24" emissive="#d97706" emissiveIntensity={0.55} metalness={0.8} roughness={0.2} />
            </mesh>
          </>
        )}

        {mode === 'lattice' && (
          <>
            <mesh>
              <dodecahedronGeometry args={[0.98, 0]} />
              <meshPhysicalMaterial
                color="#34d399"
                emissive="#065f46"
                emissiveIntensity={0.38}
                metalness={0.5}
                roughness={0.15}
                clearcoat={0.9}
              />
            </mesh>
            <mesh scale={1.32}>
              <octahedronGeometry args={[1.02, 1]} />
              <meshBasicMaterial color="#38bdf8" wireframe transparent opacity={0.42} />
            </mesh>
          </>
        )}

        {/* Dual orbital rings */}
        <mesh ref={outerRingRef}>
          <torusGeometry args={[1.62, 0.032, 16, 96]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.65} metalness={0.85} roughness={0.15} />
        </mesh>

        <mesh ref={innerRingRef}>
          <torusGeometry args={[1.36, 0.025, 16, 80]} />
          <meshStandardMaterial color="#f59e0b" emissive="#b45309" emissiveIntensity={0.55} metalness={0.85} roughness={0.2} />
        </mesh>

        {/* Floating geometric satellite nodes */}
        {satellites.map((pos, idx) => (
          <mesh key={idx} position={pos}>
            <octahedronGeometry args={[0.13, 0]} />
            <meshStandardMaterial
              color={idx % 2 === 0 ? '#67e8f9' : '#f472b6'}
              emissive={idx % 2 === 0 ? '#06b6d4' : '#db2777'}
              emissiveIntensity={0.7}
              metalness={0.7}
              roughness={0.2}
            />
          </mesh>
        ))}
      </group>
    </Float>
  );
}

function StageFallback({ isDark }) {
  return (
    <div
      className={`flex h-full min-h-[290px] flex-col items-center justify-center gap-3 p-6 text-center ${
        isDark ? 'bg-[#070d20]/90 text-cyan-200' : 'bg-cyan-50/80 text-indigo-950'
      }`}
    >
      <div className="relative flex h-24 w-24 items-center justify-center">
        <div className="absolute inset-0 animate-spin rounded-full border border-dashed border-cyan-400/50" style={{ animationDuration: '12s' }} />
        <div className="h-14 w-14 rotate-45 border-2 border-violet-400/80 bg-gradient-to-br from-cyan-400/30 to-violet-500/30 shadow-[0_0_24px_rgba(34,211,238,0.35)]" />
      </div>
      <div className="text-xs font-semibold uppercase tracking-widest text-cyan-400">
        2D Telemetry Fallback Active
      </div>
      <p className="max-w-xs text-xs opacity-80">
        Hardware WebGL is unavailable in this browser context. Showroom telemetry remains active.
      </p>
    </div>
  );
}

const MODES = [
  { id: 'prism', label: 'Prism Core', icon: Box, variant: 'cyan' },
  { id: 'orbital', label: 'Orbital Torus', icon: Orbit, variant: 'violet' },
  { id: 'lattice', label: 'Quantum Lattice', icon: Cpu, variant: 'emerald' },
];

export default function ShowroomStage3D({ spotlight, isDark = true }) {
  const [mode, setMode] = useState('prism');
  const [webglReady, setWebglReady] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const pointerRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    setWebglReady(detectWebGL());
    if (typeof window !== 'undefined' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      setReducedMotion(mq.matches);
      const onChange = (e) => setReducedMotion(e.matches);
      mq.addEventListener?.('change', onChange);
      return () => mq.removeEventListener?.('change', onChange);
    }
    return undefined;
  }, []);

  const handlePointerMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointerRef.current = {
      x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
      y: -(((e.clientY - rect.top) / rect.height) * 2 - 1),
    };
  };

  const handlePointerLeave = () => {
    pointerRef.current = { x: 0, y: 0 };
  };

  return (
    <div
      style={{ clipPath: HOME_CLIP_SHAPES.notchedCorner }}
      className="relative bg-gradient-to-br from-cyan-400/50 via-violet-500/45 to-amber-400/45 p-[1.5px] shadow-[0_0_40px_rgba(34,211,238,0.16)]"
    >
      <div
        style={{ clipPath: HOME_CLIP_SHAPES.notchedCorner }}
        className={`relative overflow-hidden p-4 sm:p-5 ${
          isDark ? 'bg-[#060b1d]/95 text-cyan-100' : 'bg-slate-50/95 text-indigo-950'
        }`}
      >
        {/* Top HUD Bar */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-amber-400">
              <RotateCw className="h-3 w-3" />
              <span>{spotlight?.badge || '3D STUDIO STAGE'}</span>
            </span>
            <h3 className={`text-sm font-bold sm:text-base ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
              {spotlight?.title || 'Interactive Object Telemetry'}
            </h3>
          </div>
          <span
            style={{ clipPath: HOME_CLIP_SHAPES.skewTrigger }}
            className={`px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ${
              isDark ? 'bg-cyan-500/15 text-cyan-300' : 'bg-indigo-100 text-indigo-800'
            }`}
          >
            Drag to Orbit
          </span>
        </div>

        {/* 3D Canvas Viewport */}
        <div
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          style={{ clipPath: HOME_CLIP_SHAPES.angledLeft }}
          className={`relative h-[280px] w-full overflow-hidden border sm:h-[310px] ${
            isDark
              ? 'border-cyan-400/20 bg-[radial-gradient(circle_at_50%_45%,rgba(34,211,238,0.14),rgba(13,18,40,0.95)_70%)]'
              : 'border-indigo-300/60 bg-[radial-gradient(circle_at_50%_45%,rgba(56,189,248,0.18),rgba(238,242,255,0.95)_75%)]'
          }`}
        >
          {webglReady ? (
            <WebGLErrorBoundary fallback={<StageFallback isDark={isDark} />}>
              <Suspense fallback={<StageFallback isDark={isDark} />}>
                <Canvas
                  dpr={[1, 1.75]}
                  camera={{ position: [0, 0.2, 4.4], fov: 44 }}
                  gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
                >
                  <ambientLight intensity={0.65} />
                  <directionalLight position={[4, 5, 4]} intensity={1.6} color="#a5f3fc" />
                  <pointLight position={[-4, -2, 3]} intensity={1.8} color="#c084fc" />
                  <pointLight position={[3, -3, -2]} intensity={1.4} color="#fbbf24" />
                  <SculptureCore mode={mode} reducedMotion={reducedMotion} pointerRef={pointerRef} />
                  {!reducedMotion && (
                    <DreiSparkles count={28} scale={4.2} size={1.6} speed={0.35} color="#67e8f9" opacity={0.55} />
                  )}
                  <OrbitControls
                    enableZoom={false}
                    enablePan={false}
                    rotateSpeed={0.75}
                    dampingFactor={0.08}
                  />
                </Canvas>
              </Suspense>
            </WebGLErrorBoundary>
          ) : (
            <StageFallback isDark={isDark} />
          )}
        </div>

        {/* Mode Switcher Tabs (Home-exclusive clipped buttons) */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {MODES.map((m) => {
              const Icon = m.icon;
              return (
                <HomeActionButton
                  key={m.id}
                  onClick={() => setMode(m.id)}
                  shape="chamferedHex"
                  variant={m.variant}
                  size="xs"
                  isDark={isDark}
                  active={mode === m.id}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{m.label}</span>
                </HomeActionButton>
              );
            })}
          </div>
          <p className={`text-[11px] ${isDark ? 'text-violet-200/80' : 'text-indigo-900/75'}`}>
            {spotlight?.desc || 'Drag to orbit or switch sculptural cores.'}
          </p>
        </div>
      </div>
    </div>
  );
}
