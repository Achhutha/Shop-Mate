import { useEffect, useState } from 'react';
import { ArrowRight, Volume2, VolumeX } from 'lucide-react';
import { CommandPanel } from '../CommandHUD';
import { HomeActionButton, HOME_CLIP_SHAPES } from '../home/HomeActionButton';
import { FOLLOW_UP_CHIPS } from './jarvisBrain';

const BADGE_TINTS = {
  cyan: 'border-cyan-400/45 bg-cyan-500/15 text-cyan-200',
  violet: 'border-violet-400/45 bg-violet-500/15 text-violet-200',
  amber: 'border-amber-400/45 bg-amber-500/15 text-amber-200',
  emerald: 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200',
  rose: 'border-rose-400/45 bg-rose-500/15 text-rose-200',
};

const LIGHT_BADGE_TINTS = {
  cyan: 'border-cyan-300 bg-cyan-100 text-cyan-900',
  violet: 'border-violet-300 bg-violet-100 text-violet-900',
  amber: 'border-amber-300 bg-amber-100 text-amber-900',
  emerald: 'border-emerald-300 bg-emerald-100 text-emerald-900',
  rose: 'border-rose-300 bg-rose-100 text-rose-900',
};

const WAVE_BARS = [0.35, 0.85, 0.55, 1.0, 0.65, 0.9, 0.45, 0.75];

export default function JarvisCommsDeck({
  reply,
  replyKey,
  isDark,
  muted,
  onToggleMute,
  onFollowUp,
  onSpeakingChange,
  reducedMotion,
}) {
  const fullText = reply?.text || '';
  const [displayedText, setDisplayedText] = useState(fullText);

  useEffect(() => {
    if (reducedMotion || !fullText) {
      setDisplayedText(fullText);
      onSpeakingChange?.(false);
      return undefined;
    }

    setDisplayedText('');
    onSpeakingChange?.(true);
    let idx = 0;
    const stepMs = 16;

    const timer = window.setInterval(() => {
      idx += 2;
      if (idx >= fullText.length) {
        setDisplayedText(fullText);
        onSpeakingChange?.(false);
        window.clearInterval(timer);
      } else {
        setDisplayedText(fullText.slice(0, idx));
      }
    }, stepMs);

    return () => {
      window.clearInterval(timer);
      onSpeakingChange?.(false);
    };
  }, [fullText, replyKey, reducedMotion, onSpeakingChange]);

  const isTyping = displayedText.length < fullText.length;
  const variant = reply?.variant || 'cyan';
  const badgeCls = isDark
    ? BADGE_TINTS[variant] || BADGE_TINTS.cyan
    : LIGHT_BADGE_TINTS[variant] || LIGHT_BADGE_TINTS.cyan;

  return (
    <CommandPanel variant={variant} isDark={isDark} innerClassName="p-5 sm:p-6">
      {/* Top Comms Header: Kinetic Emote Badge + Audio Waveform + Mute */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <span
          style={{ clipPath: HOME_CLIP_SHAPES.skewTrigger }}
          className={`inline-flex items-center border px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider ${badgeCls}`}
        >
          {reply?.badge || '[STATUS: READY TO PLAY 🤖]'}
        </span>

        <div className="flex items-center gap-3">
          {/* Audio Waveform / Chirp Visualizer Bars */}
          <div className="flex h-5 items-end gap-0.5" aria-hidden="true">
            {WAVE_BARS.map((h, i) => (
              <span
                key={i}
                className={`w-1 rounded-full transition-all duration-150 ${
                  isDark ? 'bg-cyan-400' : 'bg-indigo-600'
                } ${isTyping && !reducedMotion ? 'animate-pulse' : 'opacity-40'}`}
                style={{
                  height: isTyping ? `${Math.round(h * 18)}px` : '4px',
                  animationDelay: `${i * 75}ms`,
                }}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute Jarvis sounds' : 'Mute Jarvis sounds'}
            title={muted ? 'Unmute Jarvis chirps' : 'Mute Jarvis chirps'}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
              isDark
                ? 'border-cyan-400/30 bg-slate-900/80 text-cyan-200 hover:border-cyan-300/60'
                : 'border-indigo-300 bg-indigo-50 text-indigo-800 hover:bg-indigo-100'
            }`}
          >
            {muted ? <VolumeX className="h-3.5 w-3.5 text-rose-400" /> : <Volume2 className="h-3.5 w-3.5 text-emerald-400" />}
            <span>{muted ? 'Muted' : 'Sound On'}</span>
          </button>
        </div>
      </div>

      {/* Typewriter Message Body */}
      <div className="mt-4 min-h-[76px]">
        <p className={`text-sm leading-relaxed sm:text-base ${isDark ? 'text-cyan-50' : 'text-indigo-950'}`}>
          {displayedText}
          {isTyping && (
            <span
              aria-hidden="true"
              className={`ml-1 inline-block h-4 w-1.5 animate-pulse align-middle ${
                isDark ? 'bg-cyan-300' : 'bg-indigo-600'
              }`}
            />
          )}
        </p>
      </div>

      {/* Optional Route CTA */}
      {reply?.actionTo && reply?.actionLabel && (
        <div className="mt-3">
          <HomeActionButton to={reply.actionTo} shape="angledRight" variant={variant} size="xs" isDark={isDark}>
            <span>{reply.actionLabel}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </HomeActionButton>
        </div>
      )}

      {/* Quick Follow-Up Reaction Chips */}
      <div className={`mt-4 border-t pt-3.5 ${isDark ? 'border-cyan-400/15' : 'border-indigo-200/80'}`}>
        <p className={`mb-2 text-[10px] font-bold uppercase tracking-widest ${isDark ? 'text-violet-300/75' : 'text-indigo-600'}`}>
          Quick Reactions
        </p>
        <div className="flex flex-wrap gap-2">
          {FOLLOW_UP_CHIPS.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => onFollowUp(chip.id)}
              style={{ clipPath: HOME_CLIP_SHAPES.skewTrigger }}
              className={`border px-3 py-1 text-xs font-semibold transition ${
                isDark
                  ? 'border-cyan-400/25 bg-slate-900/75 text-cyan-200 hover:border-cyan-300/60 hover:bg-cyan-500/15'
                  : 'border-indigo-200 bg-indigo-50/90 text-indigo-900 hover:border-indigo-400 hover:bg-indigo-100'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>
    </CommandPanel>
  );
}
