// Synthesized Web Audio API cartoon chirps, boops, and chimes for Jarvis.
// Zero external audio file dependencies.

let sharedCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function playTone(ctx, freq, startOffset, duration, type = 'sine', gainPeak = 0.08, endFreq = null) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== null) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/**
 * Play a cute synthesized cartoon sound effect for Jarvis.
 * @param {'hello'|'highfive'|'roast'|'win'|'orb'|'dance'|'poke'|'step'} type
 * @param {boolean} muted
 */
export function playJarvisChirp(type = 'hello', muted = false) {
  if (muted) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    switch (type) {
      case 'highfive':
        playTone(ctx, 523.25, 0, 0.11, 'triangle', 0.09, 659.25);
        playTone(ctx, 659.25, 0.09, 0.12, 'triangle', 0.09, 783.99);
        playTone(ctx, 1046.5, 0.19, 0.22, 'sine', 0.1);
        break;
      case 'win':
        playTone(ctx, 523.25, 0, 0.1, 'triangle', 0.08);
        playTone(ctx, 659.25, 0.09, 0.1, 'triangle', 0.08);
        playTone(ctx, 783.99, 0.18, 0.1, 'triangle', 0.09);
        playTone(ctx, 1046.5, 0.27, 0.28, 'sine', 0.11);
        break;
      case 'orb':
        playTone(ctx, 740, 0, 0.08, 'sine', 0.08, 1180);
        playTone(ctx, 1180, 0.07, 0.12, 'triangle', 0.07, 1480);
        break;
      case 'roast':
        playTone(ctx, 440, 0, 0.09, 'sawtooth', 0.04, 330);
        playTone(ctx, 360, 0.1, 0.13, 'triangle', 0.06, 520);
        break;
      case 'poke':
        playTone(ctx, 620, 0, 0.07, 'sine', 0.08, 920);
        playTone(ctx, 880, 0.07, 0.1, 'sine', 0.07, 540);
        break;
      case 'dance':
        playTone(ctx, 493.88, 0, 0.09, 'triangle', 0.07);
        playTone(ctx, 587.33, 0.1, 0.09, 'triangle', 0.07);
        playTone(ctx, 739.99, 0.2, 0.14, 'sine', 0.08);
        break;
      case 'step':
        playTone(ctx, 580, 0, 0.08, 'sine', 0.06, 760);
        break;
      case 'hello':
      default:
        playTone(ctx, 480, 0, 0.09, 'sine', 0.07, 720);
        playTone(ctx, 720, 0.09, 0.14, 'triangle', 0.07, 880);
        break;
    }
  } catch {
    // Ignore audio errors on restricted environments
  }
}
