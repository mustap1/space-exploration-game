// All sound is synthesized with WebAudio: no audio files, nothing fetched.
// A soft pad hums under everything, thrust is filtered noise, and each event
// (scan tick, discovery chime, alarm, dock clunk) has its own small voice.
export function createAudio() {
  let ctx = null;
  let master = null;
  let padNodes = null;
  let thrustNodes = null;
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
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
      startPad();
      return true;
    } catch {
      return false;
    }
  }

  function startPad() {
    // Two detuned triangle waves through a low-pass: the Reach's quiet drone.
    const gain = ctx.createGain();
    gain.gain.value = 0.05;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const o1 = ctx.createOscillator();
    o1.type = 'triangle';
    o1.frequency.value = 55;
    const o2 = ctx.createOscillator();
    o2.type = 'triangle';
    o2.frequency.value = 55 * 1.5;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    o1.connect(filter);
    o2.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    o1.start();
    o2.start();
    lfo.start();
    padNodes = { gain };
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  return {
    /** Call from any user gesture: browsers need one before sound may start. */
    unlock() {
      ensure();
    },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.5;
    },
    get muted() {
      return muted;
    },
    setThrust(on) {
      if (!ensure()) return;
      if (on && !thrustNodes) {
        const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 240;
        filter.Q.value = 0.8;
        const g = ctx.createGain();
        g.gain.value = 0.0;
        g.gain.linearRampToValueAtTime(0.12, ctx.currentTime + 0.15);
        src.connect(filter);
        filter.connect(g);
        g.connect(master);
        src.start();
        thrustNodes = { src, g };
      } else if (!on && thrustNodes) {
        const { src, g } = thrustNodes;
        g.gain.linearRampToValueAtTime(0.0, ctx.currentTime + 0.12);
        src.stop(ctx.currentTime + 0.2);
        thrustNodes = null;
      }
    },
    scanTick(progress) {
      tone(880 + progress * 660, 0.07, 'sine', 0.12);
    },
    discovery() {
      // A rising three-note chime: a find worth remembering.
      tone(523.25, 0.22, 'sine', 0.16);
      setTimeout(() => tone(659.25, 0.22, 'sine', 0.16), 90);
      setTimeout(() => tone(783.99, 0.4, 'sine', 0.18), 180);
    },
    mineTick() {
      tone(180 + Math.random() * 60, 0.05, 'square', 0.05);
    },
    alarm() {
      tone(220, 0.18, 'sawtooth', 0.1, 180);
    },
    dock() {
      tone(140, 0.25, 'sine', 0.2, 90);
      setTimeout(() => tone(392, 0.3, 'sine', 0.14), 120);
    },
    flareWarn() {
      tone(440, 0.15, 'square', 0.08);
      setTimeout(() => tone(440, 0.15, 'square', 0.08), 220);
    },
    win() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
        setTimeout(() => tone(f, 0.5, 'sine', 0.16), i * 140),
      );
    },
    lose() {
      tone(330, 0.7, 'sawtooth', 0.12, 110);
    },
  };
}
