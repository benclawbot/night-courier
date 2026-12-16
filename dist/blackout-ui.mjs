import { createHeist } from './blackout-engine.mjs';
import { createBlackoutRenderer } from './blackout-art.mjs';
import { createBlackoutAudio } from './blackout-audio.mjs';

const $ = id => document.getElementById(id);
const set = (id, value) => {
  const element = $(id);
  if (element.textContent !== String(value)) element.textContent = String(value);
};
const read = key => {
  try { return localStorage.getItem('night-courier.' + key); } catch { return null; }
};
const store = (key, value) => {
  try { localStorage.setItem('night-courier.' + key, String(value)); } catch { /* Private mode. */ }
};
const money = n => '$' + n.toLocaleString('en-US');
const vault = n => 'Vault ' + String(n).padStart(2, '0');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const touch = matchMedia('(pointer:coarse)');
const canvas = $('flight');
const view = createBlackoutRenderer(canvas);
const audio = createBlackoutAudio();
const arena = $('arena');
const stick = $('stick');
const keys = new Set();
const directions = {
  ArrowLeft:[-1,0], KeyA:[-1,0], ArrowRight:[1,0], KeyD:[1,0],
  ArrowDown:[0,1], KeyS:[0,1], ArrowUp:[0,-1], KeyW:[0,-1]
};

const recordKey = 'blackout.best';
const storedBest = Number(read(recordKey));
let best = Number.isSafeInteger(storedBest) && storedBest > 0 ? storedBest : 0;
let beforeRun = best;
let game = createHeist({ best });
let phase, lastFrame, pointer, moving = false, outroUntil = 0;
let notice = '', until = 0, fresh = true;
let muted = read('muted') === 'true';

function applySound() {
  audio.setMuted(muted);
  $('sound').setAttribute('aria-pressed', String(!muted));
  $('sound').title = muted ? 'Enable sound' : 'Mute sound';
}
applySound();
$('sound').addEventListener('click', () => {
  muted = !muted;
  applySound();
  store('muted', muted);
  if (!muted) {
    audio.unlock();
    audio.play('resume');
  }
});

// Stamped pictograms help identify recurring choices between vaults.
const icons = {
  trail:'M4 22C19 32 37 9 24 5S0 16 16 22Q27 26 30 16M23 17L30 15L31 22',
  shield:'M16 2L28 7V15Q27 24 16 30Q5 24 4 15V7ZM10 15L14 19L22 11',
  magnet:'M6 4V18A10 10 0 0 0 26 18V4H19V18A3 3 0 0 1 13 18V4ZM6 10H13M19 10H26',
  boost:'M4 5L16 16L4 27M16 5L28 16L16 27',
  surge:'M16 8L11 18H17L15 24L22 14H16ZM6 9Q1 16 6 23M26 9Q31 16 26 23',
  repair:'M12 3H20V12H29V20H20V29H12V20H3V12H12Z',
  bounty:'M4 10L16 3L28 10V23L16 30L4 23ZM4 10L16 17L28 10M16 17V30M10 7L22 14V20'
};
function offer(perks) {
  const cards = $('cards');
  cards.replaceChildren();
  for (const p of perks) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.perk = p.id;
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox', '0 0 32 32');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    for (const [attr, value] of Object.entries({
      d:icons[p.id], fill:'none', stroke:'currentColor', 'stroke-width':2.5,
      'stroke-linejoin':'round', 'stroke-linecap':'round'
    })) path.setAttribute(attr, value);
    svg.append(path);
    const copy = document.createElement('span');
    const heading = document.createElement('b');
    const description = document.createElement('small');
    heading.textContent = p.name;
    description.textContent = p.desc;
    copy.append(heading, description);
    button.append(svg, copy);
    button.addEventListener('click', () => choose(p.id));
    cards.append(button);
  }
}

function showSheet(s) {
  const perk = phase === 'perk', paused = phase === 'paused';
  $('decisions').hidden = perk;
  $('cards').hidden = !perk;
  $('resume').hidden = $('restart').hidden = !paused;
  $('retry').hidden = paused;
  if (perk) {
    const last = s.lastBank;
    set('kicker', vault(s.room) + '  /  ' + last.cargo + ' cargo ×' + last.mult);
    set('verdict', '+' + money(last.payout) + ' banked');
    set('advice', money(s.cash) + ' safe. Pick a perk for ' + vault(s.room + 1) + '.');
    offer(s.perks);
  } else if (paused) {
    set('kicker', vault(s.room) + '  /  ' + money(s.cash) + ' banked');
    set('verdict', 'Paused');
    set('advice', 'Drag, use WASD or the arrows. Loop gold and drones, then fly through the lit exit to bank.');
  } else {
    set('kicker', vault(s.room) + '  /  ' + (s.cash > beforeRun ? 'New best!' : 'Best ' + money(best)));
    set('verdict', money(s.cash) + ' banked');
    const missed = s.payout > 0 ? money(s.payout) + ' left behind. ' : '';
    set('advice', missed + (s.cash === 0 ? 'Take 3 gold straight to the exit for a quick first score.' :
      s.lassoed + ' gold looped · ' + s.shorted + ' drones caught.'));
  }
  set('announce', $('verdict').textContent + '. ' + $('advice').textContent);
  (perk ? $('cards').firstElementChild : $(paused ? 'resume' : 'retry')).focus({ preventScroll:true });
}

function screen(s) {
  const playing = s.phase === 'play', title = s.phase === 'title';
  phase = document.body.dataset.phase = s.phase;
  audio.setActive(playing && !document.hidden);
  if (!playing) clearSteering();
  $('lobby').hidden = !title;
  arena.hidden = title;
  arena.inert = !playing;
  $('overlay').hidden = playing || title;
  if (title) {
    $('personal').hidden = best === 0;
    set('best', money(best));
  } else if (playing) {
    canvas.focus({preventScroll:true});
  } else {
    showSheet(s);
  }
}

function feedback(s, e) {
  audio.play(e.type, e);
  let message, buzz;
  switch (e.type) {
    case 'bank': buzz = [12,48,20]; break;
    case 'hit':
      message = e.value ? 'Hit! Recover the ' + e.value + ' dropped gold.' : 'Hit! Loop the drones to catch them.';
      buzz = 35;
      break;
    case 'shield':
      message = 'Shield used. Cargo safe.';
      buzz = 12;
      break;
    case 'loop':
      message = e.value ? 'Loop! +' + e.value + ' cargo' + (e.shorted ? ' · ' + e.shorted + ' drones caught' : '') :
        'Empty loop. Keep gold inside your trail.';
      if (e.value) buzz = 17;
      break;
    case 'warning':
      if (s.room === 1 && s.roomTime < 6 && !s.shorted) message = 'Drones! Trap them in your loop.';
      break;
    case 'unlock': buzz = 9; break;
  }
  if (buzz && !motion.matches && !document.hidden && !muted) {
    try { navigator.vibrate?.(buzz); } catch { /* Haptics may be blocked by the browser. */ }
  }
  if (message && s.phase === 'play') {
    notice = message;
    until = s.time + 1.55;
    set('announce', message);
  }
}

function hud(s) {
  set('score', money(s.cash));
  set('mult', '×' + s.mult);
  set('cargo', s.cargo);
  set('room', vault(s.room));
  const hull = $('hull');
  const health = s.player.hull + ' hull, ' + s.player.shield + ' shields';
  if (hull.getAttribute('aria-label') !== health) {
    hull.setAttribute('aria-label', health);
    [...hull.querySelectorAll('i')].forEach((pip, i) => pip.classList.toggle('lost', i >= s.player.hull));
    hull.querySelector('em').hidden = !s.player.shield;
  }
  $('heat').style.setProperty('--cold', (100 - Math.round(s.heat * 100)) + '%');
  $('exit').classList.toggle('open', s.exit.open);
  set('exit', s.exit.open ? 'Exit open · ' + money(s.payout) : (3 - s.cargo) + ' to open exit');
  set('risk', s.cargo < 6 ? '6 gold for ×2' : s.cargo < 10 ? '10 gold for ×3' : '×3 max');
  const help = !moving
    ? (touch.matches ? 'Drag anywhere to steer.' : 'Drag anywhere, WASD or arrows to steer.')
    : s.time < until ? notice
    : s.lassoed + s.shorted === 0 ? 'Circle the gold, then cross your glowing trail.'
    : s.exit.open ? 'Fly into the exit to bank, or risk another loop.'
    : 'Loop gold or drones to open the exit.';
  set('hint', help);
}

// No clock or chase before the first movement in each vault.
function sync(s, now = performance.now()) {
  if (s.best > best) {
    best = s.best;
    store(recordKey, best);
  }
  if (phase !== s.phase) {
    screen(s);
    outroUntil = phase === 'perk' || phase === 'over' ? now + 1250 : 0;
    if (phase === 'perk') set('score', money(s.cash));
  }
  const events = game.drainEvents();
  for (const e of events) feedback(s, e);
  if (phase === 'play') {
    audio.setHeat(s.heat);
    hud(s);
  }
  if (phase !== 'title') view.draw(s, {reducedMotion:motion.matches, timestamp:now, events});
  fresh = false;
}
function nextVault(s) {
  moving = false;
  lastFrame = undefined;
  until = 0;
  sync(s);
}
function start() {
  audio.unlock();
  beforeRun = best;
  nextVault(game.start(Math.floor(Math.random() * 0x100000000)));
}
function choose(id) {
  if (phase !== 'perk') return;
  audio.unlock();
  nextVault(game.choose(id));
}
function pause() {
  if (phase === 'play') sync(game.pause());
}
function resume() {
  if (phase !== 'paused') return;
  audio.unlock();
  lastFrame = undefined;
  sync(game.resume());
}
for (const id of ['start','retry','restart']) $(id).addEventListener('click', start);
$('pause').addEventListener('click', pause);
$('resume').addEventListener('click', resume);
$('home').addEventListener('click', () => {
  game = createHeist({ best });
  sync(game.snapshot());
  $('start').focus({preventScroll:true});
});

// Relative dragging: a moving anchor keeps turns responsive after long swipes.
// A second contact cannot take control or release the original finger's stick.
function steer() {
  let x = 0, y = 0;
  if (pointer) {
    x = pointer.x;
    y = pointer.y;
  } else {
    for (const code of keys) {
      x += directions[code][0];
      y += directions[code][1];
    }
    x = Math.sign(x);
    y = Math.sign(y);
  }
  if (x || y) moving = true;
  game.steer(x, y);
}
function dropPointer() {
  const id = pointer?.id;
  pointer = null;
  stick.hidden = true;
  if (id !== undefined && arena.hasPointerCapture?.(id)) arena.releasePointerCapture(id);
}
function clearSteering() {
  keys.clear();
  dropPointer();
  game.steer(0,0);
}
function drag(e) {
  if (e.pointerId !== pointer?.id || phase !== 'play') return;
  const dx = e.clientX - pointer.cx, dy = e.clientY - pointer.cy;
  const len = Math.hypot(dx,dy), radius = 38;
  const speed = Math.min(1, Math.max(0, (len - 4) / (radius - 4)));
  pointer.x = len ? speed * dx / len : 0;
  pointer.y = len ? speed * dy / len : 0;
  if (len > radius) {
    pointer.cx = e.clientX - pointer.x * radius;
    pointer.cy = e.clientY - pointer.y * radius;
  }
  stick.style.transform = 'translate(' + (pointer.cx-radius) + 'px,' + (pointer.cy-radius) + 'px)';
  stick.firstElementChild.style.transform = 'translate(' + pointer.x*radius + 'px,' + pointer.y*radius + 'px)';
  steer();
}
arena.addEventListener('pointerdown', e => {
  if (phase !== 'play' || pointer || e.button !== 0 || e.target.closest('button')) return;
  e.preventDefault();
  audio.unlock();
  pointer = { id:e.pointerId, cx:e.clientX, cy:e.clientY, x:0, y:0 };
  try { arena.setPointerCapture(e.pointerId); } catch { /* Window listeners still handle releases. */ }
  stick.hidden = false;
  drag(e);
});
window.addEventListener('pointermove', drag);
window.addEventListener('pointerup', e => {
  if (e.pointerId !== pointer?.id) return;
  dropPointer();
  steer();
});
for (const event of ['pointercancel','lostpointercapture']) {
  window.addEventListener(event, e => { if (pointer?.id === e.pointerId) pause(); });
}
arena.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('keydown', e => {
  if (e.metaKey || e.altKey || e.ctrlKey) return;
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (phase !== 'play' && phase !== 'paused') return;
    e.preventDefault();
    if (!e.repeat) phase === 'paused' ? resume() : pause();
  } else if (phase === 'play' && directions[e.code]) {
    e.preventDefault();
    if (!e.repeat) {
      keys.add(e.code);
      steer();
    }
  } else if (phase === 'perk' && /^Digit[123]$/.test(e.code)) {
    e.preventDefault();
    if (!e.repeat) $('cards').children[Number(e.code.at(-1)) - 1].click();
  } else if ((e.code === 'Space' || e.code === 'Enter') && !e.target.closest?.('button,a')) {
    if (phase === 'title' || phase === 'over') {
      e.preventDefault();
      if (!e.repeat) start();
    }
  }
});
window.addEventListener('keyup', e => { if (keys.delete(e.code)) steer(); });
for (const event of ['blur','pagehide']) window.addEventListener(event, pause);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
  lastFrame = undefined;
  fresh = true;
});
window.addEventListener('resize', () => {
  if (pointer) pause();
  fresh = true;
});
motion.addEventListener?.('change', () => { fresh = true; });

function frame(now) {
  const dt = lastFrame === undefined ? 0 : Math.min(.065,Math.max(0,(now - lastFrame)/1000));
  lastFrame = now;
  if (!document.hidden) {
    if (phase === 'play' && moving) sync(game.step(dt), now);
    else if (fresh || (now < outroUntil && !motion.matches)) sync(game.snapshot(), now);
  }
  requestAnimationFrame(frame);
}
sync(game.snapshot());
requestAnimationFrame(frame);
