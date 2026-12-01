// Emberfall Vale — tiny synthesised sounds. One clear job: every blip the game
// makes, from one WebAudio oscillator, with no audio files at all. Sound only
// starts after the first click or key, the way browsers require.
export function createAudio() {
  const audio = { ctx: null, enabled: true, lastPlay: 0 };

  function ensure() {
    if (audio.ctx) return audio.ctx;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audio.ctx = new Ctx();
    } catch {
      return null;
    }
    return audio.ctx;
  }

  function tone(freq, seconds, type, volume, slideTo) {
    if (!audio.enabled) return;
    const ctx = ensure();
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;
    if (now - audio.lastPlay < 0.02) return;
    audio.lastPlay = now;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  return {
    unlock() {
      const ctx = ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume();
    },
    chop() { tone(180, 0.09, 'square', 0.08, 90); },
    pickup() { tone(660, 0.1, 'sine', 0.1, 990); },
    eat() { tone(420, 0.12, 'sine', 0.09, 300); },
    craft() { tone(520, 0.16, 'triangle', 0.1, 780); },
    hurt() { tone(140, 0.22, 'sawtooth', 0.12, 60); },
    swing() { tone(300, 0.08, 'sawtooth', 0.06, 520); },
    wolfDie() { tone(220, 0.3, 'sawtooth', 0.1, 50); },
    dawn() { tone(392, 0.4, 'sine', 0.08, 587); },
    win() { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.1), i * 140)); },
  };
}
