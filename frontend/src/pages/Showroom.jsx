import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import confetti from 'canvas-confetti';
import {
  Bot,
  Compass,
  Hand,
  Headphones,
  Mic,
  MicOff,
  Moon,
  Radio,
  Send,
  ShieldCheck,
  Sparkles,
  Sun,
  CheckCircle2,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { CommandPanel, CommandStatTile, hudInputCls } from '../components/CommandHUD';
import { HomeActionButton, HOME_CLIP_SHAPES } from '../components/home/HomeActionButton';
import JarvisMascotCard from '../components/showroom/JarvisMascotCard';
import JarvisCommsDeck from '../components/showroom/JarvisCommsDeck';
import { playJarvisChirp } from '../components/showroom/jarvisAudio';
import {
  DANCE_SEQUENCES,
  EXPRESSIONS,
  GAME_MISS_ROASTS,
  POKE_REACTIONS,
  ROAST_LINES,
  TOUR_STEPS,
  TRUST_PILLARS,
  answerJarvisQuestion,
} from '../components/showroom/jarvisBrain';

const BEST_SCORE_KEY = 'jarvis-dealbox-best-score';

function createDealTarget() {
  const onLeft = Math.random() > 0.5;
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    kind: Math.random() > 0.38 ? 'box' : 'orb',
    x: onLeft ? 10 + Math.random() * 20 : 70 + Math.random() * 20,
    y: 18 + Math.random() * 62,
    createdAt: Date.now(),
  };
}

export default function Showroom() {
  const { isDark, toggleTheme } = useTheme();
  const rootRef = useRef(null);

  const reducedMotion = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
  }, []);

  const [muted, setMuted] = useState(false);
  const [expression, setExpression] = useState(EXPRESSIONS.IDLE_HAPPY);
  const [danceMode, setDanceMode] = useState('idle');
  const [chestLabel, setChestLabel] = useState('JARVIS');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [highFivePulse, setHighFivePulse] = useState(0);
  const [pokePulse, setPokePulse] = useState(0);

  const [replyKey, setReplyKey] = useState(0);
  const [reply, setReply] = useState({
    text: "Welcome to my Showroom & Playground! I'm Jarvis—part 3D mascot, part Shopmate tour guide, and 100% ready to high-five, dance, or roast your shopping hesitation. Tap any button or poke my visor!",
    badge: '[STATUS: READY TO PLAY 🤖]',
    variant: 'cyan',
  });

  // Mini-Game State: Catch the Deal-Box
  const [gameActive, setGameActive] = useState(false);
  const [gameTimeLeft, setGameTimeLeft] = useState(20);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestScore, setBestScore] = useState(() => {
    try {
      return Number(localStorage.getItem(BEST_SCORE_KEY) || 0);
    } catch {
      return 0;
    }
  });
  const [dealTargets, setDealTargets] = useState([]);

  // Site Tour State
  const [tourActive, setTourActive] = useState(false);
  const [tourIndex, setTourIndex] = useState(0);

  // Ask Jarvis Anything + Optional Speech Recognition
  const [question, setQuestion] = useState('');
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef(null);
  const danceTimeoutRef = useRef(null);

  const speechSupported = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  }, []);

  const pushReply = useCallback((nextReply) => {
    setReply(nextReply);
    setReplyKey((k) => k + 1);
  }, []);

  const triggerDance = useCallback(
    (mode, nextExpr = EXPRESSIONS.EXCITED_STARS, durationMs = 2600) => {
      if (danceTimeoutRef.current) window.clearTimeout(danceTimeoutRef.current);
      setDanceMode(mode);
      if (nextExpr) setExpression(nextExpr);
      if (durationMs > 0) {
        danceTimeoutRef.current = window.setTimeout(() => {
          setDanceMode('idle');
          setExpression(EXPRESSIONS.IDLE_HAPPY);
        }, durationMs);
      }
    },
    []
  );

  // GSAP entrance choreography
  useEffect(() => {
    if (!rootRef.current || reducedMotion) return undefined;
    const ctx = gsap.context(() => {
      gsap.from('.showroom-stagger', {
        y: 18,
        opacity: 0,
        duration: 0.65,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
    }, rootRef);
    return () => ctx.revert();
  }, [reducedMotion]);

  useEffect(() => {
    return () => {
      if (danceTimeoutRef.current) window.clearTimeout(danceTimeoutRef.current);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  // Confetti helper
  const fireConfetti = useCallback(() => {
    if (reducedMotion) return;
    try {
      confetti({
        particleCount: 55,
        spread: 68,
        origin: { y: 0.62 },
        colors: ['#22d3ee', '#a78bfa', '#fbbf24', '#34d399'],
      });
    } catch {
      // ignore if canvas-confetti fails
    }
  }, [reducedMotion]);

  // High-Five Jarvis
  const handleHighFive = useCallback(() => {
    playJarvisChirp('highfive', muted);
    setHighFivePulse((p) => p + 1);
    setChestLabel('HIGH FIVE!!');
    triggerDance('highfive', EXPRESSIONS.EXCITED_STARS, 2400);
    fireConfetti();
    pushReply({
      text: "SLAP! Solid high-five, legend! My circuits are officially buzzing—let's hunt some deals or launch Catch the Deal-Box!",
      badge: '[MOOD: HYPED 🎉]',
      variant: 'emerald',
    });
  }, [muted, triggerDance, fireConfetti, pushReply]);

  // Poke Jarvis Visor (cycles naughty-cute reactions)
  const handlePokeJarvis = useCallback(() => {
    playJarvisChirp('poke', muted);
    setChestLabel('BOOPED!');
    setPokePulse((p) => {
      const next = p + 1;
      const line = POKE_REACTIONS[(next - 1) % POKE_REACTIONS.length];
      pushReply({
        text: line,
        badge: '[ALERT: BOOPED! 😲]',
        variant: 'rose',
      });
      return next;
    });
    triggerDance('tease', EXPRESSIONS.SURPRISED_O, 2000);
  }, [muted, triggerDance, pushReply]);

  // Dance & Trick Button Handler
  const handleDanceButton = useCallback(
    (seq) => {
      playJarvisChirp(seq.id === 'tease' ? 'roast' : 'dance', muted);
      setChestLabel(seq.id === 'tease' ? 'CHEEKY MODE' : 'DANCE PARTY');
      triggerDance(seq.id, seq.expression, 3000);

      if (seq.id === 'tease') {
        const line = ROAST_LINES[Math.floor(Math.random() * ROAST_LINES.length)];
        pushReply({
          text: line,
          badge: '[MODE: CHEEKY ROAST ⚡]',
          variant: 'amber',
        });
      } else {
        pushReply({
          text: `Engaging ${seq.label}! Watch those hover-boots go—10/10 style points from the Shopmate judges!`,
          badge: `[TRICK: ${seq.label.toUpperCase()} ${seq.emoji}]`,
          variant: seq.variant,
        });
      }
    },
    [muted, triggerDance, pushReply]
  );

  // Deal-Box Mini-Game Loop
  const startGame = useCallback(() => {
    playJarvisChirp('win', muted);
    setScore(0);
    setCombo(0);
    setGameTimeLeft(20);
    setGameActive(true);
    setChestLabel('GAME ON!');
    setExpression(EXPRESSIONS.EXCITED_STARS);
    setDealTargets([createDealTarget(), createDealTarget(), createDealTarget()]);
    pushReply({
      text: "Catch the Deal-Box is LIVE! Click the floating gold Deal-Boxes & emerald ₹999 Orbs around me before the 20s clock runs out!",
      badge: '[GAME: ARENA LIVE 📦]',
      variant: 'amber',
    });
  }, [muted, pushReply]);

  const stopGame = useCallback(
    (finished = false) => {
      setGameActive(false);
      setDealTargets([]);
      setChestLabel('READY TO PLAY!');
      if (finished) {
        playJarvisChirp('win', muted);
        triggerDance('groove', EXPRESSIONS.EXCITED_STARS, 3200);
        fireConfetti();
        setBestScore((prev) => {
          const nextBest = Math.max(prev, score);
          try {
            localStorage.setItem(BEST_SCORE_KEY, String(nextBest));
          } catch {
            // ignore
          }
          return nextBest;
        });
        pushReply({
          text: `TIME'S UP! You scored ${score} points! ${
            score >= 60
              ? "Certified Deal-Hunting Legend! Even my gyro-antenna is impressed!"
              : "Nice reflexes! Hit Play Again to beat your high score!"
          }`,
          badge: `[SCORE: ${score} PTS 🏆]`,
          variant: 'emerald',
        });
      }
    },
    [muted, score, triggerDance, fireConfetti, pushReply]
  );

  useEffect(() => {
    if (!gameActive) return undefined;
    const timer = window.setInterval(() => {
      setGameTimeLeft((prev) => {
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    // Expire missed targets every 900ms and tease slow clickers
    const expiryTimer = window.setInterval(() => {
      const now = Date.now();
      setDealTargets((prev) => {
        const expired = prev.filter((t) => now - t.createdAt > 3600);
        if (expired.length === 0) return prev;
        setCombo(0);
        setChestLabel('TOO SLOW!');
        setExpression(EXPRESSIONS.TEASING_SMIRK);
        const roast = GAME_MISS_ROASTS[Math.floor(Math.random() * GAME_MISS_ROASTS.length)];
        pushReply({
          text: roast,
          badge: '[MODE: CHEEKY TEASE 😏]',
          variant: 'amber',
        });
        const kept = prev.filter((t) => now - t.createdAt <= 3600);
        while (kept.length < 3) kept.push(createDealTarget());
        return kept;
      });
    }, 900);

    return () => {
      window.clearInterval(timer);
      window.clearInterval(expiryTimer);
    };
  }, [gameActive, pushReply]);

  useEffect(() => {
    if (gameActive && gameTimeLeft === 0) {
      stopGame(true);
    }
  }, [gameActive, gameTimeLeft, stopGame]);

  const handleCatchTarget = useCallback(
    (target) => {
      if (!gameActive) return;
      playJarvisChirp('orb', muted);
      const pts = target.kind === 'orb' ? 15 : 10;
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      setScore((s) => {
        const nextScore = s + pts + Math.min(nextCombo * 2, 10);
        setBestScore((b) => Math.max(b, nextScore));
        return nextScore;
      });
      setChestLabel(`COMBO x${nextCombo}`);
      triggerDance(nextCombo % 3 === 0 ? 'spin' : 'groove', EXPRESSIONS.EXCITED_STARS, 1200);
      if (nextCombo % 4 === 0) fireConfetti();

      setDealTargets((prev) => [
        ...prev.filter((item) => item.id !== target.id),
        createDealTarget(),
      ]);
    },
    [gameActive, muted, combo, triggerDance, fireConfetti]
  );

  // Site Tour Controls
  const openTourStep = useCallback(
    (index) => {
      const clamped = (index + TOUR_STEPS.length) % TOUR_STEPS.length;
      const step = TOUR_STEPS[clamped];
      setTourActive(true);
      setTourIndex(clamped);
      playJarvisChirp('step', muted);
      setChestLabel('TOUR GUIDE');
      triggerDance(step.dance, step.expression, 2400);
      pushReply({
        text: step.text,
        badge: step.badge,
        variant: step.variant,
        actionLabel: step.actionLabel,
        actionTo: step.actionTo,
      });
    },
    [muted, triggerDance, pushReply]
  );

  // Ask Jarvis Anything
  const submitQuestion = useCallback(
    (qText) => {
      const res = answerJarvisQuestion(qText);
      playJarvisChirp(res.dance === 'tease' ? 'roast' : 'hello', muted);
      setChestLabel('SHOPMATE AI');
      triggerDance(res.dance || 'wave', res.expression, 2400);
      pushReply(res);
    },
    [muted, triggerDance, pushReply]
  );

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (!question.trim()) {
      submitQuestion('');
      return;
    }
    submitQuestion(question);
    setQuestion('');
  };

  // Optional Browser Speech Recognition
  const toggleVoiceInput = () => {
    if (!speechSupported) return;
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    try {
      const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      const rec = new SpeechRec();
      rec.lang = 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        setListening(false);
        if (transcript) {
          setQuestion(transcript);
          submitQuestion(transcript);
        }
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  // Quick Follow-Up Chips
  const handleFollowUp = useCallback(
    (chipId) => {
      if (chipId === 'roast') {
        submitQuestion('roast me');
      } else if (chipId === 'dance') {
        const randomDance = DANCE_SEQUENCES[Math.floor(Math.random() * 4)];
        handleDanceButton(randomDance);
      } else if (chipId === 'tour') {
        openTourStep(0);
      } else if (chipId === 'deals') {
        submitQuestion('shipping deals');
      }
    },
    [submitQuestion, handleDanceButton, openTourStep]
  );

  // Trust Pillar Interaction
  const handleTrustPillar = useCallback(
    (pillar) => {
      playJarvisChirp('hello', muted);
      setChestLabel(pillar.value.toUpperCase());
      triggerDance(pillar.dance, pillar.expression, 2400);
      pushReply({
        text: pillar.reply,
        badge: pillar.badge,
        variant: pillar.variant,
      });
    },
    [muted, triggerDance, pushReply]
  );

  const pillarIcons = {
    quality: CheckCircle2,
    secure: ShieldCheck,
    support: Headphones,
  };

  return (
    <div ref={rootRef} className="relative pb-28">
      {/* Command Showroom Ambient Mesh & Subtle Depth Grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-4 -top-6 bottom-0 -z-10 overflow-hidden"
      >
        <div
          className="absolute inset-0 opacity-35"
          style={{
            backgroundImage: isDark
              ? 'linear-gradient(to right, rgba(34,211,238,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(139,92,246,0.06) 1px, transparent 1px)'
              : 'linear-gradient(to right, rgba(79,70,229,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(14,165,233,0.06) 1px, transparent 1px)',
            backgroundSize: '44px 44px',
            maskImage: 'radial-gradient(ellipse at 50% 20%, black 40%, transparent 80%)',
          }}
        />
        <div
          className="absolute -top-24 left-1/4 h-80 w-80 rounded-full blur-[110px]"
          style={{ background: isDark ? 'rgba(34, 211, 238, 0.14)' : 'rgba(56, 189, 248, 0.2)' }}
        />
        <div
          className="absolute top-32 right-1/5 h-96 w-96 rounded-full blur-[120px]"
          style={{ background: isDark ? 'rgba(139, 92, 246, 0.16)' : 'rgba(167, 139, 250, 0.22)' }}
        />
      </div>

      {/* Top Showroom Telemetry Bar */}
      <div className="showroom-stagger mb-4 flex flex-wrap items-center justify-between gap-3">
        <div
          style={{ clipPath: HOME_CLIP_SHAPES.angledRight }}
          className={`inline-flex items-center gap-2 border-l-2 border-cyan-400 px-3.5 py-1.5 text-[11px] font-semibold tracking-wide ${
            isDark ? 'bg-[#091229]/90 text-cyan-200' : 'bg-indigo-50/95 text-indigo-900'
          }`}
        >
          <Radio className="h-3.5 w-3.5 animate-pulse text-emerald-400" />
          <span className="font-bold text-amber-400">JARVIS ARENA:</span>
          <span>Interactive 3D Mascot &amp; Shopmate Guide Online</span>
        </div>

        <HomeActionButton
          onClick={toggleTheme}
          shape="chamferedHex"
          variant={isDark ? 'amber' : 'violet'}
          size="xs"
          isDark={isDark}
          ariaLabel="Toggle showroom theme"
        >
          {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          <span>{isDark ? 'Light Deck' : 'Obsidian Deck'}</span>
        </HomeActionButton>
      </div>

      {/* Hero Header */}
      <section
        style={{ clipPath: HOME_CLIP_SHAPES.notchedCorner }}
        className="showroom-stagger relative bg-gradient-to-br from-cyan-400/55 via-violet-500/45 to-amber-400/50 p-[1.5px] shadow-[0_0_50px_rgba(34,211,238,0.14)]"
      >
        <div
          style={{ clipPath: HOME_CLIP_SHAPES.notchedCorner }}
          className={`relative overflow-hidden px-5 py-6 sm:px-8 sm:py-8 ${
            isDark
              ? 'bg-gradient-to-br from-[#060b1e]/98 via-[#0b102b]/95 to-[#120b29]/98 text-cyan-100'
              : 'bg-gradient-to-br from-slate-50/98 via-cyan-50/95 to-indigo-50/98 text-indigo-950'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span
                style={{ clipPath: HOME_CLIP_SHAPES.angledRight }}
                className={`inline-flex items-center gap-2 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.18em] ${
                  isDark
                    ? 'bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-400/30'
                    : 'bg-indigo-100 text-indigo-900 ring-1 ring-indigo-300'
                }`}
              >
                <Bot className="h-3.5 w-3.5 text-amber-400" />
                <span>3D Mascot &amp; Play Arena</span>
              </span>
              <h1
                className={`mt-3 text-2xl font-extrabold tracking-tight sm:text-4xl ${
                  isDark
                    ? 'bg-gradient-to-r from-cyan-200 via-violet-200 to-amber-200 bg-clip-text text-transparent'
                    : 'text-indigo-950'
                }`}
              >
                JARVIS&apos;S SHOWROOM &amp; PLAYGROUND
              </h1>
              <p className={`mt-2 max-w-2xl text-sm sm:text-base ${isDark ? 'text-violet-200/85' : 'text-indigo-900/80'}`}>
                Meet Jarvis—your playful 3D Shopmate guide! High-five him, catch floating Deal-Boxes,
                trigger zero-G robot tricks, or ask him how to score ₹999 free shipping.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <HomeActionButton
                onClick={handleHighFive}
                shape="angledRight"
                variant="emerald"
                size="md"
                isDark={isDark}
              >
                <Hand className="h-4 w-4" />
                <span>High-Five Jarvis!</span>
              </HomeActionButton>

              <HomeActionButton
                onClick={() => openTourStep(0)}
                shape="angledLeft"
                variant="violet"
                size="md"
                isDark={isDark}
              >
                <Compass className="h-4 w-4" />
                <span>Take the Site Tour</span>
              </HomeActionButton>
            </div>
          </div>
        </div>
      </section>

      {/* Main Arena Grid: Compact Mascot Stage (Left) + Comms & Controls (Right) */}
      <div className="showroom-stagger mt-6 grid items-start gap-6 lg:grid-cols-[0.95fr_1.05fr]">
        {/* Left: Compact Cartoon Jarvis Stage & Mini-Game HUD */}
        <JarvisMascotCard
          isDark={isDark}
          expression={expression}
          danceMode={danceMode}
          chestLabel={chestLabel}
          isSpeaking={isSpeaking}
          highFivePulse={highFivePulse}
          pokePulse={pokePulse}
          reducedMotion={reducedMotion}
          dealTargets={dealTargets}
          gameActive={gameActive}
          gameTimeLeft={gameTimeLeft}
          score={score}
          combo={combo}
          bestScore={bestScore}
          onStartGame={startGame}
          onStopGame={() => stopGame(false)}
          onCatchTarget={handleCatchTarget}
          onPokeJarvis={handlePokeJarvis}
          onQuickTrick={(id) => {
            if (id === 'highfive') {
              handleHighFive();
              return;
            }
            const seq = DANCE_SEQUENCES.find((s) => s.id === id);
            if (seq) handleDanceButton(seq);
          }}
        />

        {/* Right: Comms & Reaction Deck + Ask Jarvis + Interactive Site Tour */}
        <div className="flex flex-col gap-5">
          <JarvisCommsDeck
            reply={reply}
            replyKey={replyKey}
            isDark={isDark}
            muted={muted}
            onToggleMute={() => setMuted((m) => !m)}
            onFollowUp={handleFollowUp}
            onSpeakingChange={setIsSpeaking}
            reducedMotion={reducedMotion}
          />

          {/* Ask Jarvis Anything */}
          <CommandPanel variant="violet" isDark={isDark} innerClassName="p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className={`text-sm font-extrabold uppercase tracking-wider ${isDark ? 'text-violet-200' : 'text-indigo-950'}`}>
                Ask Jarvis Anything
              </h2>
              <span className={`text-[11px] ${isDark ? 'text-cyan-300/75' : 'text-indigo-600'}`}>
                Shipping • Deals • Roasts • AI Search
              </span>
            </div>

            <form onSubmit={handleFormSubmit} className="mt-3 flex gap-2">
              <input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask e.g. 'How do I get free shipping?' or 'Roast me!'"
                className={hudInputCls(isDark, 'flex-1')}
              />
              {speechSupported && (
                <button
                  type="button"
                  onClick={toggleVoiceInput}
                  aria-label={listening ? 'Stop voice input' : 'Ask with voice'}
                  title={listening ? 'Listening… click to stop' : 'Speak to Jarvis'}
                  className={`inline-flex shrink-0 items-center justify-center rounded-lg border px-3 transition ${
                    listening
                      ? 'border-rose-400 bg-rose-500/20 text-rose-300 animate-pulse'
                      : isDark
                        ? 'border-cyan-400/30 bg-slate-900/80 text-cyan-200 hover:border-cyan-300/60'
                        : 'border-indigo-300 bg-indigo-50 text-indigo-800'
                  }`}
                >
                  {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </button>
              )}
              <HomeActionButton type="submit" shape="angledRight" variant="cyan" size="sm" isDark={isDark}>
                <Send className="h-3.5 w-3.5" />
                <span>Ask</span>
              </HomeActionButton>
            </form>
          </CommandPanel>

          {/* Interactive Guided Site Tour Panel */}
          <CommandPanel variant="emerald" isDark={isDark} innerClassName="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-emerald-400" />
                <h2 className={`text-sm font-extrabold uppercase tracking-wider ${isDark ? 'text-emerald-200' : 'text-emerald-900'}`}>
                  Shopmate Interactive Tour
                </h2>
              </div>
              <span className={`text-xs font-bold ${isDark ? 'text-cyan-300' : 'text-indigo-700'}`}>
                Step {tourIndex + 1} / {TOUR_STEPS.length}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {TOUR_STEPS.map((step, idx) => (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => openTourStep(idx)}
                  style={{ clipPath: HOME_CLIP_SHAPES.skewTrigger }}
                  className={`border px-2.5 py-2 text-left text-[11px] font-bold transition ${
                    tourActive && tourIndex === idx
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                      : isDark
                        ? 'border-cyan-400/20 bg-slate-900/70 text-cyan-200/80 hover:border-cyan-300/50'
                        : 'border-indigo-200 bg-indigo-50 text-indigo-900 hover:bg-indigo-100'
                  }`}
                >
                  {step.title}
                </button>
              ))}
            </div>

            <div className="mt-3 flex items-center justify-between gap-2">
              <HomeActionButton
                onClick={() => openTourStep(tourIndex - 1)}
                shape="angledLeft"
                variant="violet"
                size="xs"
                isDark={isDark}
              >
                <span>Prev Step</span>
              </HomeActionButton>
              <HomeActionButton
                onClick={() => openTourStep(tourIndex + 1)}
                shape="angledRight"
                variant="emerald"
                size="xs"
                isDark={isDark}
              >
                <span>Next Step</span>
              </HomeActionButton>
            </div>
          </CommandPanel>
        </div>
      </div>

      {/* Upgraded Interactive Trust Pillars */}
      <section className="showroom-stagger mt-8">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className={`text-lg font-extrabold uppercase tracking-wider sm:text-xl ${isDark ? 'text-cyan-100' : 'text-indigo-950'}`}>
            Shopmate Trust Pillars <span className="text-xs font-semibold opacity-70">(Click to ask Jarvis!)</span>
          </h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {TRUST_PILLARS.map((pillar) => {
            const Icon = pillarIcons[pillar.id] || ShieldCheck;
            return (
              <button
                key={pillar.id}
                type="button"
                onClick={() => handleTrustPillar(pillar)}
                onMouseEnter={() => {
                  setExpression(pillar.expression);
                  setChestLabel(pillar.value.toUpperCase());
                }}
                className="text-left transition-transform duration-200 hover:-translate-y-1 focus:outline-none"
              >
                <CommandStatTile
                  label={pillar.label}
                  value={pillar.value}
                  sub={pillar.sub}
                  icon={Icon}
                  variant={pillar.variant}
                  isDark={isDark}
                />
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
