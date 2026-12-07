// All sound is synthesized in code with WebAudio — no audio files. The
// context is created on the first user gesture (browsers demand that), and
// every effect is a short burst of oscillators and filtered noise.

export function makeAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let crowdNodes = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
    }
    return ctx;
  }

  /** Call from any key or pointer handler so sound unlocks. */
  function unlock() {
    const c = ensure();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
  }

  function noiseBuffer(seconds) {
    const c = ensure();
    if (!c) return null;
    const buffer = c.createBuffer(1, Math.ceil(c.sampleRate * seconds), c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function burst(filterFreq, seconds, peak) {
    const c = ensure();
    if (!c || muted) return;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(seconds);
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const gain = c.createGain();
    const now = c.currentTime;
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    src.connect(filter).connect(gain).connect(master);
    src.start(now);
    src.stop(now + seconds);
  }

  function tone(freq, seconds, type, peak, slideTo) {
    const c = ensure();
    if (!c || muted) return;
    const osc = c.createOscillator();
    osc.type = type;
    const now = c.currentTime;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
    const gain = c.createGain();
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    osc.connect(gain).connect(master);
    osc.start(now);
    osc.stop(now + seconds);
  }

  return {
    unlock,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      if (muted) this.stopCrowd();
      return muted;
    },
    kick(power) {
      tone(150, 0.12, 'sine', 0.5, 55);
      burst(900, 0.07, 0.25 * Math.min(1, power));
    },
    pass() {
      tone(220, 0.08, 'sine', 0.25, 110);
    },
    bounce() {
      burst(500, 0.05, 0.12);
    },
    whistle(blasts) {
      const c = ensure();
      if (!c || muted) return;
      // A referee whistle: a high square wave with a fast tremolo, blown in
      // short blasts (one for kickoff, three for full time).
      for (let b = 0; b < blasts; b += 1) {
        const start = c.currentTime + b * 0.35;
        const osc = c.createOscillator();
        osc.type = 'square';
        osc.frequency.value = 2350;
        const trem = c.createOscillator();
        trem.frequency.value = 32;
        const tremGain = c.createGain();
        tremGain.gain.value = 900;
        trem.connect(tremGain).connect(osc.frequency);
        const gain = c.createGain();
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.16, start + 0.03);
        gain.gain.setValueAtTime(0.16, start + 0.22);
        gain.gain.linearRampToValueAtTime(0.0001, start + 0.28);
        osc.connect(gain).connect(master);
        osc.start(start);
        trem.start(start);
        osc.stop(start + 0.3);
        trem.stop(start + 0.3);
      }
    },
    cheer() {
      // The crowd roar: a swell of band-passed noise that rises and falls.
      const c = ensure();
      if (!c || muted) return;
      const src = c.createBufferSource();
      src.buffer = noiseBuffer(2.6);
      src.loop = true;
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 700;
      filter.Q.value = 0.4;
      const gain = c.createGain();
      const now = c.currentTime;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.5, now + 0.35);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 2.6);
      src.connect(filter).connect(gain).connect(master);
      src.start(now);
      src.stop(now + 2.7);
    },
    startCrowd() {
      const c = ensure();
      if (!c || muted || crowdNodes) return;
      const src = c.createBufferSource();
      src.buffer = noiseBuffer(2);
      src.loop = true;
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 500;
      filter.Q.value = 0.35;
      const gain = c.createGain();
      gain.gain.value = 0.05;
      src.connect(filter).connect(gain).connect(master);
      src.start();
      crowdNodes = { src, gain };
    },
    stopCrowd() {
      if (!crowdNodes) return;
      try {
        crowdNodes.src.stop();
      } catch {
        /* already stopped */
      }
      crowdNodes = null;
    },
    setCrowdLevel(level) {
      if (crowdNodes) crowdNodes.gain.gain.value = 0.03 + 0.09 * level;
    },
  };
}
