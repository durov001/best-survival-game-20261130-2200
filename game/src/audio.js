// All sound is synthesized with WebAudio — no audio files. Short oscillator
// and noise bursts for chops, pickups and crafting, a crackling fire loop,
// and a quiet two-oscillator drone that deepens at night. Created lazily on
// the first user gesture; M toggles mute.

export function createAudio() {
  let ctx = null;
  let master = null;
  let droneGain = null;
  let fireGain = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      // Night drone: two detuned low oscillators through a slow filter.
      droneGain = ctx.createGain();
      droneGain.gain.value = 0.0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      const o1 = ctx.createOscillator();
      o1.type = 'sine';
      o1.frequency.value = 55;
      const o2 = ctx.createOscillator();
      o2.type = 'sine';
      o2.frequency.value = 55.7;
      o1.connect(filter);
      o2.connect(filter);
      filter.connect(droneGain);
      droneGain.connect(master);
      o1.start();
      o2.start();
      // Fire crackle: a looping noise buffer, quiet, gated by fireGain.
      fireGain = ctx.createGain();
      fireGain.gain.value = 0.0;
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i += 1) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 900;
      src.connect(bp);
      bp.connect(fireGain);
      fireGain.connect(master);
      src.start();
    } catch {
      ctx = null;
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, low) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = low || 900;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t0);
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    chop() { noise(0.09, 0.35, 700); tone(140, 0.08, 'triangle', 0.25, 70); },
    mine() { tone(950, 0.06, 'square', 0.12, 500); noise(0.05, 0.2, 2400); },
    pickup() { tone(660, 0.09, 'sine', 0.25, 990); },
    eat() { tone(300, 0.1, 'sine', 0.3, 180); tone(420, 0.08, 'sine', 0.2, 240); },
    craft() { tone(523, 0.12, 'sine', 0.25); setTimeout(() => tone(784, 0.16, 'sine', 0.25), 90); },
    build() { noise(0.18, 0.3, 500); tone(180, 0.15, 'triangle', 0.25, 90); },
    hurt() { tone(220, 0.18, 'sawtooth', 0.3, 90); noise(0.12, 0.25, 500); },
    gloomlingHit() { tone(180, 0.1, 'square', 0.2, 60); noise(0.08, 0.22, 1200); },
    gloomlingDie() { tone(320, 0.35, 'sawtooth', 0.25, 40); noise(0.3, 0.2, 600); },
    wallHit() { noise(0.1, 0.25, 400); tone(120, 0.1, 'triangle', 0.2, 60); },
    nightfall() { tone(98, 0.7, 'sine', 0.3, 49); tone(147, 0.7, 'sine', 0.18, 73); },
    dawn() { tone(392, 0.25, 'sine', 0.2, 587); tone(587, 0.3, 'sine', 0.18, 784); },
    denied() { tone(160, 0.12, 'square', 0.18, 120); },
    /** 0 = day, 1 = full night: the drone swells and the fire crackles. */
    setNight(amount, nearFire) {
      if (!ensure()) return;
      if (droneGain) droneGain.gain.setTargetAtTime(muted ? 0 : amount * 0.12, ctx.currentTime, 0.4);
      if (fireGain) fireGain.gain.setTargetAtTime(muted ? 0 : (nearFire ? 0.05 : 0.012), ctx.currentTime, 0.4);
    },
  };
}
