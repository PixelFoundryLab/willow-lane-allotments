// Small sounds, synthesized with the Web Audio API — no audio files to ship. A soft
// blip for planting, a splash for watering, a pop for harvesting, a chime for coins.
// The context is created lazily on the first sound (browsers need a gesture first),
// and everything is guarded so a missing audio device never breaks the game.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context !== null) return context;
    try {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    } catch {
      return null;
    }
    return context;
  }

  function tone(freq, dur, type, gainValue, when = 0) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(gainValue, ctx.currentTime + when);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + when);
      osc.stop(ctx.currentTime + when + dur);
    } catch {
      // Sound is garnish: never let it stop the game.
    }
  }

  return {
    plant() { tone(520, 0.12, 'sine', 0.12); tone(780, 0.1, 'sine', 0.08, 0.06); },
    water() { tone(300, 0.2, 'sine', 0.1); tone(240, 0.25, 'sine', 0.08, 0.08); },
    harvest() { tone(660, 0.1, 'triangle', 0.14); tone(880, 0.14, 'triangle', 0.12, 0.07); },
    coin() { tone(990, 0.09, 'square', 0.05); tone(1320, 0.16, 'square', 0.05, 0.08); },
    error() { tone(180, 0.15, 'sawtooth', 0.06); },
    dayEnd() { tone(392, 0.15, 'sine', 0.1); tone(523, 0.15, 'sine', 0.1, 0.12); tone(659, 0.25, 'sine', 0.1, 0.24); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
  };
}
