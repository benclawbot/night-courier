// A tiny sample bank made entirely from sine sweeps and filtered paper noise.
// Generate each stamp once on first use, not on every frame or every delivery.
const RATE = 24000;
const TAU = Math.PI * 2;
const aliases = new Map([['latch', 'capture'], ['release', 'launch'], ['damage', 'hit']]);
const uiCues = new Set(['start', 'pause', 'resume', 'cancel', 'over', 'won']);
const pitchSteps = [0, 2, 4, 7, 9];
const lengths = {
  start: .66, capture: .23, launch: .35, delivery: .56, perfect: .87,
  spark: .21, graze: .19, miss: .35, hit: .38, sector: .82, over: .92,
  won: 1.26, cancel: .16, pause: .23, resume: .23
};

function makeCue(ctx, name) {
  const buf = ctx.createBuffer(1, Math.ceil(RATE * lengths[name]), RATE);
  const pcm = buf.getChannelData(0);
  let seed = 308173;
  function layer(time, duration, level, from, to = from, attack = .003) {
    const offset = Math.round(time * RATE);
    const n = Math.min(Math.floor(duration * RATE), pcm.length - offset);
    let phase = 0, low = 0, high = 0;
    for (let i = 0; i < n; i++) {
      const tail = 1 - i / n, tail2 = tail * tail;
      const env = Math.min(1, i / (RATE * attack)) * tail2 * tail;
      let sample;
      if (from === 0) {
        // A short band of textured noise, not an unfiltered burst.
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        low += (seed / 2147483648 - 1 - low) * to;
        high += (low - high) * .085;
        sample = low - high;
      } else {
        phase += TAU / RATE * (to + (from - to) * tail2 * tail2);
        sample = Math.sin(phase);
      }
      pcm[offset + i] += level * env * sample;
    }
  }
  function bell(t, hz, gain, span) {
    layer(t, span, gain, hz);
    layer(t, span * .66, gain * .33, hz * 2.003);
    layer(t, span * .28, gain * .13, hz * 3.013);
  }
  function notes(frequencies, interval, level, duration, t0 = 0) {
    frequencies.forEach((hz, i) => bell(t0 + i * interval, hz, level, duration));
  }
  switch (name) {
    case 'capture':
      layer(0, .18, .29, 710, 218);
      bell(.032, 330, .16, .19);
      break;
    case 'launch':
      layer(0, .21, .24, 135, 620);
      layer(.012, .32, .35, 0, .48, .031);
      layer(.035, .2, .14, 236, 836);
      break;
    case 'delivery':
    case 'perfect':
      // Double paper-slap transient followed by a pitched seal.
      layer(0, .14, .32, 205, 74);
      layer(0, .071, .39, 0, .71);
      layer(.037, .08, .28, 0, .46);
      notes([330, 494, 660], .066, .22, .4, .012);
      if (name === 'perfect') {
        bell(.21, 831, .16, .43);
        bell(.271, 988, .17, .57);
      }
      break;
    case 'spark':
      bell(0, 660, .16, .18);
      bell(.044, 988, .1, .15);
      break;
    case 'graze':
      layer(0, .17, .23, 0, .52, .02);
      layer(.01, .17, .14, 844, 499);
      break;
    case 'hit':
      layer(0, .29, .45, 188, 52);
      layer(.006, .36, .46, 0, .44);
      layer(.03, .28, .19, 250, 94);
      break;
    case 'miss':
      layer(0, .32, .19, 373, 164);
      layer(.046, .28, .12, 248, 110);
      break;
    case 'start':
      notes([165, 247, 330, 494], .076, .21, .41);
      break;
    case 'sector':
      notes([440, 494, 660, 880], .084, .16, .39, .16);
      break;
    case 'over':
      notes([370, 330, 247, 165], .13, .22, .52);
      break;
    case 'won':
      notes([247, 330, 494, 660, 988, 1320], .115, .2, .68);
      break;
    case 'cancel':
      layer(0, .15, .14, 355, 198);
      break;
    case 'pause':
    case 'resume':
      notes(name === 'pause' ? [440, 330] : [330, 440], .046, .14, .17);
      break;
  }
  return buf;
}

export function createAudio() {
  let ctx, master, bed, active = true, muted = false, unavailable = false;
  const samples = new Map(), voices = new Set();
  const fade = (node, value) => node.gain.setTargetAtTime(value, ctx.currentTime, .009);

  function stopVoice(voice) {
    voices.delete(voice);
    fade(voice.gain, 0);
    voice.source.stop(ctx.currentTime + .045);
  }
  function silence() {
    for (const voice of voices) stopVoice(voice);
  }
  function sync() {
    if (!ctx || unavailable || ctx.state === 'closed') return;
    fade(master, muted ? 0 : .75);
    if (!active || muted) {
      silence();
      if (bed) {
        fade(bed.gain, 0);
        for (const source of bed.osc) source.stop(ctx.currentTime + .05);
        bed = null;
      }
    } else if (!bed) {
      // Slightly detuned harmonics create a slow, breathing radio carrier.
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(master);
      const osc = [110, 164.81, 220.2, 329.41].map(f => {
        const o = ctx.createOscillator();
        o.frequency.value = f;
        o.connect(gain);
        o.start();
        return o;
      });
      gain.gain.setTargetAtTime(.009, ctx.currentTime, .35);
      bed = {gain, osc};
    }
  }
  function unlock() {
    if (unavailable || muted) return Promise.resolve(false);
    try {
      if (!ctx || ctx.state === 'closed') {
        samples.clear();
        voices.clear();
        bed = null;
        const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Context) return Promise.resolve(false);
        ctx = new Context({latencyHint: 'interactive'});
        master = ctx.createGain();
        master.gain.value = .75;
        master.connect(ctx.destination);
        sync();
      }
      if (ctx.state === 'running') return Promise.resolve(true);
      return ctx.resume().then(() => ctx.state === 'running', () => false);
    } catch {
      // The game should work even with Web Audio disabled or unavailable.
      unavailable = true;
      return Promise.resolve(false);
    }
  }
  function play(name, options = {}) {
    name = aliases.get(name) || name;
    if (!ctx || unavailable || muted || ctx.state === 'closed' ||
        (!active && !uiCues.has(name)) || !Object.hasOwn(lengths, name)) return;
    try {
      if (name === 'start') silence();
      if (!samples.has(name)) samples.set(name, makeCue(ctx, name));
      if (voices.size >= 6) stopVoice(voices.values().next().value);
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = samples.get(name);
      const combo = Math.min(5, Math.max(1, Math.floor(Number(options?.combo) || 1)));
      const semitones = ['spark', 'delivery', 'perfect'].includes(name) ? pitchSteps[combo - 1] : 0;
      source.playbackRate.value = 2 ** (semitones / 12) * (.991 + Math.random() * .018);
      gain.gain.value = 1;
      source.connect(gain);
      gain.connect(master);
      const voice = {source, gain};
      source.onended = () => {
        voices.delete(voice);
        source.disconnect();
        gain.disconnect();
      };
      source.start();
      voices.add(voice);
    } catch {
      // An interrupted audio session must never interrupt flight.
    }
  }
  return {
    unlock, play,
    setMuted(value) {
      if (muted === !!value) return;
      muted = !!value;
      sync();
    },
    setActive(value) {
      if (active === !!value) return;
      active = !!value;
      sync();
    }
  };
}
