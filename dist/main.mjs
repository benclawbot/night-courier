import { createGame, SECTORS as routes } from './engine.mjs';
import { createRenderer } from './art.mjs';
import { createAudio } from './audio.mjs';

const el = id => document.getElementById(id);
const text = (node, value) => {
  const str = String(value);
  if (node.textContent !== str) node.textContent = str;
};
const read = key => {
  try { return localStorage.getItem('night-courier.' + key); } catch { return null; }
};
const save = (key, value) => {
  try { localStorage.setItem('night-courier.' + key, String(value)); } catch { /* Session scores still work. */ }
};

const canvas = el('flight');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let best = Math.max(0, Number(read('best')) || 0);
let lastRecord = best;
let muted = read('muted') === 'true';
let phase;
let heldBy = null;
let lastFrame;
let noticeUntil = 0;

const game = createGame({ best });
const view = createRenderer(canvas);
const audio = createAudio();

function applySound() {
  audio.setMuted(muted);
  el('sound').setAttribute('aria-pressed', String(!muted));
  el('sound').title = muted ? 'Enable sound' : 'Mute';
}
applySound();
el('sound').addEventListener('click', event => {
  muted = !muted;
  save('muted', muted);
  applySound();
  // A mouse click on mute shouldn't redirect the next keyboard launch.
  if (event.detail && phase === 'play') canvas.focus({ preventScroll: true });
  if (!muted) {
    audio.unlock();
    audio.play('resume');
  }
});

function changeScreen(s) {
  const playing = s.phase === 'play', paused = s.phase === 'paused';
  document.body.dataset.phase = phase = s.phase;
  audio.setActive(playing && !document.hidden);
  if (!playing) heldBy = null;
  el('intro').hidden = el('departure').hidden = phase !== 'title';
  el('hud').hidden = el('pause').hidden = !playing;
  el('hint').hidden = el('notice').hidden = true;
  noticeUntil = 0;
  el('intermission').hidden = phase === 'title' || playing;
  canvas.tabIndex = playing ? 0 : -1;
  if (phase === 'title') {
    el('personal').hidden = !best;
    text(el('best'), best);
  } else if (playing) {
    canvas.focus({ preventScroll: true });
  } else {
    const won = phase === 'won';
    const record = !paused && s.score > lastRecord;
    text(el('verdict'), paused ? 'Paused' : won ? 'Delivered!' : 'Shift over');
    text(el('number'), '0' + s.sector + '/03');
    text(el('sector'), routes[s.sector - 1]);
    text(el('total'), s.score);
    text(el('count'), s.delivered);
    text(el('record'), best);
    text(el('bestLabel'), record ? 'New best' : 'Best');
    el('record').classList.toggle('new', record);
    text(el('advice'), paused ? 'Hold to orbit. Release on gold to fly through the ring.' :
      won ? 'All routes complete. Thread the center of each ring for a bigger streak.' :
      'Aim for the center of each ring to build your streak.');
    el('resume').hidden = el('restart').hidden = !paused;
    el('retry').hidden = paused;
    text(el('announce'), el('verdict').textContent + '. Score: ' + s.score + '.');
    el(paused ? 'resume' : 'retry').focus({ preventScroll: true });
  }
}

function updateHUD(s) {
  text(el('score'), String(s.score).padStart(5, '0'));
  text(el('combo'), '×' + s.combo);
  text(el('delivered'), s.delivered);
  text(el('goal'), '/' + s.goal);
  const hull = el('hull');
  if (hull.dataset.value !== String(s.hull)) {
    hull.dataset.value = s.hull;
    hull.setAttribute('aria-label', s.hull + ' hull points');
    [...hull.children].forEach((pip, index) => pip.classList.toggle('lost', index >= s.hull));
  }

  const hint = el('hint');
  const ready = s.held && s.orbit?.ready;
  const message = ready ? 'Release now!' : s.orbit && !s.held ? 'Hold to keep swinging' :
    s.orbit ? 'Release on gold' : s.hint || (s.held ? 'Keep holding' : 'Hold to orbit');
  if (hint.textContent !== message) {
    text(hint, message);
    hint.dataset.tone = ready ? 'go' : 'wait';
    if (s.tutorial && !ready) text(el('announce'), message);
  }
  hint.hidden = false;
  if (s.time >= noticeUntil) el('notice').hidden = true;
}

function feedback(s, event) {
  const { type } = event;
  if (type === 'start') lastRecord = best;
  audio.play(type, { combo: s.combo });
  if (!motion.matches && (type === 'damage' || type === 'perfect')) {
    navigator.vibrate?.(type === 'perfect' ? 12 : 25);
  }
  if (s.phase !== 'play') return;
  const status = {
    delivery: 'Delivered', perfect: 'Perfect!', miss: 'Off course',
    graze: 'Close call!', damage: 'Hull hit', sector: routes[s.sector - 1]
  }[type];
  if (!status) return;
  const notice = el('notice');
  text(notice, status);
  notice.hidden = false;
  noticeUntil = s.time + .85;
  notice.classList.remove('show');
  void notice.offsetWidth;
  notice.classList.add('show');
}

function sync() {
  const s = game.snapshot();
  if (s.score > best) {
    best = s.score;
    save('best', best);
  }
  if (phase !== s.phase) changeScreen(s);
  if (phase === 'play') updateHUD(s);
  for (const event of game.drainEvents()) feedback(s, event);
  return s;
}
function start() {
  heldBy = null;
  audio.unlock();
  game.start();
  lastFrame = undefined;
  sync();
}
function pause(interrupted = false) {
  if (phase !== 'play') return;
  heldBy = null;
  if (interrupted) game.cancel();
  if (game.snapshot().phase === 'play') game.pause();
  sync();
  if (!interrupted) audio.play('pause');
}
function resume() {
  if (phase !== 'paused') return;
  audio.unlock();
  game.resume();
  lastFrame = undefined;
  sync();
  audio.play('resume');
}
for (const id of ['start', 'retry', 'restart']) el(id).addEventListener('click', start);
el('resume').addEventListener('click', resume);
el('pause').addEventListener('click', () => pause());

// One physical input owns the entire hold. Losing it must not launch a parcel.
function down(id) {
  if (heldBy !== null || phase === 'paused') return;
  if (phase !== 'play') lastFrame = undefined;
  heldBy = id;
  audio.unlock();
  game.press();
  sync();
}
function up(id) {
  if (heldBy !== id) return;
  heldBy = null;
  game.release();
  sync();
}

canvas.addEventListener('pointerdown', event => {
  if (event.button !== 0 || heldBy !== null || phase === 'paused') return;
  event.preventDefault();
  try { canvas.setPointerCapture(event.pointerId); } catch { /* Releasing on window also works. */ }
  down(event.pointerId);
});
window.addEventListener('pointerup', e => up(e.pointerId));
for (const name of ['pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(name, e => {
    if (heldBy === e.pointerId) pause(true);
  });
}
canvas.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Space') {
    if (e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible')) return;
    e.preventDefault();
    if (!e.repeat) down('space');
  } else if (e.code === 'Escape' || e.code === 'KeyP') {
    e.preventDefault();
    if (!e.repeat) phase === 'paused' ? resume() : pause();
  }
});
window.addEventListener('keyup', e => { if (e.code === 'Space') up('space'); });
window.addEventListener('blur', () => pause(true));
window.addEventListener('pagehide', () => pause(true));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause(true);
  lastFrame = undefined;
});

let dirty = true;
window.addEventListener('resize', () => { dirty = true; });
motion.addEventListener?.('change', () => { dirty = true; });
let drawnPhase;
function frame(now) {
  const dt = lastFrame === undefined ? 0 : Math.max(0, Math.min(.065, (now - lastFrame) / 1000));
  lastFrame = now;
  const animated = phase === 'play' || (phase === 'title' && !motion.matches);
  if (!document.hidden && (dirty || animated || phase !== drawnPhase)) {
    if (phase === 'play') game.update(dt);
    const s = sync();
    view.draw(s, { reducedMotion: motion.matches, timestamp: now });
    drawnPhase = phase;
    dirty = false;
  }
  requestAnimationFrame(frame);
}
sync();
requestAnimationFrame(frame);
