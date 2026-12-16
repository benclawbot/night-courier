// Blackout Run: original D-minor chase score and foley. Each cue is printed to
// one reusable Web Audio buffer, even when the player scoops a dozen parcels.
const RATE = 24000, TAU = 2 * Math.PI, STEP = .12; // 125 BPM, sixteenth notes
const scale = [146.83,174.61,220,261.63,293.66,349.23,440,523.25,587.33,698.46,880,1046.5];
const pickupPitch = [0,2,3,5,7,10,12].map(s => 2 ** (s/12));
const clamp = (value, max = 1) => Math.max(0, Math.min(max, Number(value) || 0));
const duration = {
  beat: 64*STEP, chase: 64*STEP, start: .64, pickup: .21, unlock: .48,
  loop: 1, empty: .24, short: .34, warning: .54, hit: .47, shield: .4,
  bank: 1.38, choose: .45, room: .52, over: 1.06, pause: .21, resume: .21
};
const menuCues = new Set(['start', 'bank', 'choose', 'over', 'pause', 'resume']);
const aliases = {loot:'pickup', damage:'hit', drone:'warning', perk:'choose'};

function render(ctx, type, level) {
  const stereo = type === 'loop' || type === 'bank';
  const buffer = ctx.createBuffer(stereo ? 2 : 1, Math.round(RATE * duration[type]), RATE);
  const left = buffer.getChannelData(0), right = stereo && buffer.getChannelData(1);
  let seed = 807523;
  // A zero pitch routes filtered noise instead. Long attacks give us reverse
  // swells without having to reverse buffers or start more live oscillators.
  function layer(t, span, gain, f0, f1 = f0, attack = .002, pan = 0) {
    const start = Math.round(t * RATE);
    const n = Math.min(left.length - start, Math.round(span * RATE));
    const peak = Math.min(n-1, Math.round(attack * RATE));
    let phase = 0, air = 0, body = 0;
    for (let i = 0; i < n; ++i) {
      const decay = (n - i) / (n - peak);
      const env = i < peak ? i / peak : decay * decay;
      let value;
      if (f0) {
        const fall = 1 - i / n, glide = fall * fall;
        phase += TAU / RATE * (f1 + (f0 - f1) * glide * glide);
        value = Math.sin(phase);
      } else {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        air += (seed / 2147483648 - 1 - air) * f1;
        body += (air - body) * .095;
        value = air - body;
      }
      const sample = value * env * gain;
      left[start+i] += sample * (1 - pan);
      if (right) right[start+i] += sample * (1 + pan);
    }
  }
  function key(t, note, gain, span = .31, pan = 0) {
    const f = scale[note];
    layer(t, span, gain, f * 1.018, f, .003, pan);
    layer(t, span * .41, gain * .32, f * 2.01, f * 2, .001, pan);
    layer(t, .021, gain * .45, 0, .72, .001, pan);
  }
  function stamp(t, strength) {
    layer(t,.32,.4*strength,224,73.4);
    layer(t,.086,.43*strength,0,.62);
    layer(t+.026,.069,.25*strength,0,.42);
    layer(t+.034,.17,.21*strength,180,146.8);
  }
  switch (type) {
    case 'beat':
      for (let i=0; i<32; i+=4) {
        const t = i*STEP, f = [73.42,73.42,87.31,65.41,73.42,73.42,55,65.41][i/4];
        layer(t,.25,.45,151,54);
        layer(t,.025,.15,0,.64);
        layer(t+.24,.216,.29,f);
        layer(t+.24,.15,.17,2*f);
        if (i%8) layer(t,.125,.24,0,.51);
      }
      left.copyWithin(left.length/2,0,left.length/2);
      [1,6,11,14,17,22,27,30,33,38,43,46,49,52,55,59,62].forEach((s,i) =>
        key(s*STEP,[4,6,5,3,4,6,2,3,4,6,8,5,6,5,4,2,3][i],.12,.22));
      break;
    case 'chase':
      // This sync-locked second stem opens as pursuit heat increases.
      for (let i=0; i<32; i++) {
        if (i%4) layer(i*STEP,.043,i%4===2 ? .23 : .095,0,.83);
        if (i%4===3) layer(i*STEP,.1,.2,185,110);
      }
      [0,3,7,10,12,15,16,19,23,26,28,29,30].forEach((s,i) =>
        key(s*STEP,[2,4,2,6,5,3,2,4,2,7,6,5,3][i],.135,.16));
      left.copyWithin(left.length/2,0,left.length/2);
      [54,56,58,59,60,61,62,63].forEach((s,i) => layer(s*STEP,.077,.115+i*.022,0,.46));
      break;
    case 'room':
      // "choose" fires on the very same tick, so it supplies the high notes.
      layer(0,.34,.18,0,.39,.15);
      key(.17,4,.115,.32);
      break;
    case 'start':
      [0,2,4,6].forEach((note,i) => key(i*.065,note,.17,.32));
      layer(0,.34,.25,0,.39,.17);
      break;
    case 'pickup':
      key(0,4,.185,.16);
      key(.034,6,.09,.17);
      break;
    case 'unlock':
      [6,8,9].forEach((note,i) => key(.07 + .069*i,note,.135,.27));
      break;
    case 'empty':
      layer(0,.22,.25,0,.28,.063);
      layer(0,.16,.105,185,146.8,.02);
      break;
    case 'loop': {
      // Vacuum -> alternating left/right collection cascade -> signed seal.
      const n = 2 + level, end = .17 + .028 * n;
      layer(0,end+.03,.52,0,.53,end*.72);
      layer(0,end,.135,95,440,end*.61);
      for (let i=0; i<n; i++) {
        const p = i/(n-1);
        key(.014 + (end-.056)*(1-(1-p)**1.28),Math.round(p*Math.min(10,n+3)),.16,.195,(i%2 ? .38 : -.38)*(1-p));
      }
      stamp(end,.92);
      key(end,4,.16,.49);
      key(end+.03,6,.13,.44);
      if (level>=4) key(end+.065,8,.14,.42);
      break;
    }
    case 'bank': {
      const end = .295 + level*.087;
      stamp(0,.87);
      for (let i=0; i<level; i++) {
        layer(.125+i*.087,.074,.22,0,.82);
        key(.125+i*.087,4+i,.2,.25,i%2 ? .26 : -.26);
      }
      layer(.14,end-.08,.44,0,.46,end-.16);
      stamp(end,.84);
      [0,2,4,6,8].forEach((note,i) => key(end+i*.025,note,.14,.66,(i-2)*.17));
      if (level>=2) key(end+.234,9,.11,.45,.32);
      if (level>=3) key(end+.324,11,.084,.42,-.35);
      break;
    }
    case 'short':
      [0,.048,.083].forEach((t,i) => layer(t,.08,.32,0,.86-i*.18));
      layer(0,.32,.175,980,125);
      break;
    case 'warning':
      for (const t of [0,.203]) {
        layer(t,.285,.105,314,214,.037);
        layer(t,.28,.078,317,221,.04);
        layer(t,.233,.16,0,.29,.056);
      }
      break;
    case 'hit':
      layer(0,.38,.45,261,56);
      layer(.007,.28,.45,0,.6);
      layer(.046,.397,.2,317,88);
      break;
    case 'shield':
      layer(0,.22,.23,0,.68);
      layer(.018,.34,.21,185,659);
      key(.046,6,.145,.32);
      break;
    case 'choose':
      [2,4,7].forEach((note,i) => key(i*.046,note,.17,.34));
      break;
    case 'over':
      stamp(0,.74);
      [5,4,2,0].forEach((note,i) => key(.09+i*.138,note,.185,.53));
      break;
    case 'pause':
    case 'resume':
      key(0,type==='pause'?5:2,.12,.12);
      key(.068,type==='pause'?2:5,.105,.14);
  }
  return buffer;
}

export function createBlackoutAudio() {
  const cache = new Map(), voices = new Set();
  let ctx, master, beat, chase, lastShort, heat = 0, muted = false, active = false;
  const hidden = () => !!globalThis.document?.hidden;
  function sample(type, level = 0) {
    const id = type+level;
    if (!cache.has(id)) cache.set(id,render(ctx,type,level));
    return cache.get(id);
  }
  function start(buffer, rate = 1, volume = 1, loop = false, when = 0) {
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    source.loop = loop;
    gain.gain.value = volume;
    source.connect(gain);
    gain.connect(master);
    const voice = {source,gain};
    source.onended = () => {
      voices.delete(voice);
      source.disconnect();
      gain.disconnect();
    };
    source.start(when);
    if (!loop) voices.add(voice);
    return voice;
  }
  function stop(voice) {
    if (!voice) return;
    voices.delete(voice);
    try {
      voice.gain.gain.setTargetAtTime(0,ctx.currentTime,.005);
      voice.source.stop(ctx.currentTime + .025);
    } catch { /* The browser may have already ended this session. */ }
  }
  function silence() {
    voices.forEach(stop);
    stop(beat);
    stop(chase);
    beat = chase = null;
  }
  function sync() {
    if (!ctx || !active || muted || hidden() || ctx.state === 'closed') return silence();
    if (beat) return;
    try {
      const a = sample('beat'), b = sample('chase'), t = ctx.currentTime + .01;
      beat = start(a,1,.275,true,t);
      chase = start(b,1,heat * .32,true,t);
    } catch { silence(); }
  }
  function setHeat(value) {
    const next = Math.round(clamp(value)*24)/24;
    if (next === heat) return;
    heat = next;
    chase?.gain.gain.setTargetAtTime(heat * .32,ctx.currentTime,.095);
  }
  async function unlock() {
    if (muted || hidden()) return false;
    try {
      if (!ctx || ctx.state === 'closed') {
        const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Context) return false;
        silence();
        cache.clear();
        ctx = new Context({latencyHint:'interactive'});
        master = ctx.createGain();
        master.gain.value = .72;
        master.connect(ctx.destination);
      }
      if (ctx.state !== 'running') await ctx.resume();
      sync();
      return ctx.state === 'running';
    } catch { return false; }
  }
  function play(type, event = {}) {
    if (!ctx || muted || hidden() || ctx.state === 'closed') return;
    if (Object.hasOwn(aliases,type)) type = aliases[type];
    if (!Object.hasOwn(duration,type) || type === 'beat' || type === 'chase' ||
        (!active && !menuCues.has(type))) return;
    try {
      if (type === 'start' || type === 'bank' || type === 'over') voices.forEach(stop);
      if (type === 'start' || type === 'room') {
        lastShort = undefined;
        setHeat(0);
      }
      if (event.heat != null) setHeat(event.heat);
      if (type === 'short' && event.time != null) {
        // One electric crack for a group of drones, not N identical peaks.
        if (lastShort === event.time) return;
        lastShort = event.time;
      }
      const n = Math.floor(clamp(event.count != null ? event.count + (event.shorted || 0) : event.value,8));
      if (type === 'loop' && !n) type = 'empty';
      const level = type === 'bank' ? Math.max(1,Math.floor(clamp(event.mult,3))) : type === 'loop' ? n : 0;
      let rate = 1;
      if (type === 'pickup') rate = pickupPitch[Math.floor(clamp((event.cargo ?? event.count ?? 1)-1,6))];
      if (type === 'warning') rate = (event.kind === 'ram' ? .77 : event.kind === 'skater' ? 1.23 : 1) + heat * .14;
      if (voices.size >= 7) stop(voices.values().next().value);
      start(sample(type,level),rate);
    } catch { /* A failed audio cue must not stop a run. */ }
  }
  // Pausing is managed by the shell, but bank/over tails must stop on blur too.
  const onHide = () => { if (hidden()) silence(); };
  globalThis.addEventListener?.('blur',silence);
  globalThis.addEventListener?.('pagehide',silence);
  globalThis.document?.addEventListener('visibilitychange',onHide);
  return {
    unlock, play, setHeat,
    setMuted(value) { if (muted !== !!value) { muted = !!value; sync(); } },
    setActive(value) { if (active !== !!value) { active = !!value; sync(); } },
    dispose() {
      silence();
      globalThis.removeEventListener?.('blur',silence);
      globalThis.removeEventListener?.('pagehide',silence);
      globalThis.document?.removeEventListener('visibilitychange',onHide);
      cache.clear();
      if (ctx && ctx.state !== 'closed') ctx.close?.().catch(() => {});
      ctx = master = null;
    }
  };
}
