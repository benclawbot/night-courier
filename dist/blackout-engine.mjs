// Blackout Run | fixed-step, dependency-free playfield. Units are 360 × 560, seconds.
const HZ = 120, DT = 1 / HZ, TAU = Math.PI * 2;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const point = ({ x, y }) => ({ x, y });
const mult = n => n >= 10 ? 3 : n >= 6 ? 2 : 1;

const PERKS = {
  trail:  ['Long fuse',   '+140 trail length for wider loops.'],
  shield: ['Ghost shell', 'Block the next hit. Keep your cargo.'],
  magnet: ['Magnet',      'Grab loot from 9 units farther away.'],
  boost:  ['Afterburn',   '+14 speed. Outrun the next wave.'],
  surge:  ['EMP echo',    'Every loop also stuns nearby drones.'],
  repair: ['Patch kit',   'Recover one lost hull point.'],
  bounty: ['Inside job',  '+$50 per looped gem before multipliers.']
};

// Each vault has its own theft routes. Mirror & rotate the caches, not the HUD.
function makeVault(room, random, spawn) {
  const mirror = room > 1 && random() < .5;
  const u = x => mirror ? 360 - x : x;
  const gem = (x, y) => spawn(u(x), y);
  const ring = (x, y, r, n, rotation = random() * TAU) => {
    for (let i = 0; i < n; i++) {
      const a = rotation + i * TAU / n;
      gem(x + r * Math.cos(a), y + r * Math.sin(a));
    }
  };
  const layout = (room - 1) % 5;
  let door = 180;
  switch (layout) {
    case 0: // Three straight, a circle of six, two optional high-value detours.
      [416, 375, 334].forEach(y => gem(180, y));
      ring(180, 250, 43, 6, 0);
      for (const x of [65, 295]) {
        gem(x, 155); gem(x - 21, 122); gem(x + 21, 122);
      }
      break;
    case 1: // A zigzag of two loopable vaults.
      door = 84;
      ring(96, 367, 39, 5); ring(256, 207, 46, 7);
      gem(154, 300); gem(187, 266); gem(128, 149);
      break;
    case 2: // Split-level twin lanes. Players can take either side or both.
      door = 256;
      for (const x of [88, 272]) {
        for (let i = 0; i < 4; i++) gem(x, 395 - i * 42);
        ring(x, 184, 36, 5);
      }
      gem(180, 238);
      break;
    case 3: // A dense, high-reward diamond with a lure on each flank.
      door = 70;
      for (let row = -2; row <= 2; row++) {
        const half = 2 - Math.abs(row);
        for (let col = -half; col <= half; col++) gem(180 + col * 36, 267 + row * 34);
      }
      ring(63, 392, 24, 3); ring(292, 131, 24, 3);
      break;
    case 4: // Horse-shoe route around an empty centre.
      door = 275;
      ring(288, 393, 33, 4); ring(81, 394, 39, 5);
      ring(92, 182, 49, 7);
      gem(65, 286); gem(175, 152); gem(218, 131);
      break;
  }
  return { x: u(door), y: 68, r: 29, open: false };
}

// Projection onto a trail segment, clamped even at the moving end of the fuse.
function project(p, a, b) {
  const vx = b.x - a.x, vy = b.y - a.y;
  const t = clamp(((p.x - a.x) * vx + (p.y - a.y) * vy) / (vx * vx + vy * vy || 1), 0, 1);
  const x = a.x + t * vx, y = a.y + t * vy;
  return { x, y, d2: (p.x - x) ** 2 + (p.y - y) ** 2 };
}

// Even-odd fill, with a small allowance at the boundary for a thumb-drawn loop.
function enclosed(p, polygon) {
  let inside = false;
  for (let i = 1; i < polygon.length; i++) {
    const a = polygon[i - 1], b = polygon[i];
    if (project(p, a, b).d2 <= 16) return true;
    if ((a.y > p.y) !== (b.y > p.y) &&
        p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

function closeLoop(trail) {
  const head = trail.at(-1);
  // Search newest to oldest so a figure eight cashes the lobe just drawn.
  for (let i = trail.length - 2; i >= 0; i--) {
    const a = trail[i], b = trail[i + 1];
    const perimeter = head.s - a.s;
    if (perimeter < 90) continue;
    if (Math.abs(a.x - head.x) > 17 || Math.abs(a.y - head.y) > 17) continue;
    const crossing = project(head, a, b);
    if (crossing.d2 > 100) continue;
    const ring = [point(crossing), ...trail.slice(i + 1).map(point), point(crossing)];
    let twiceArea = 0;
    for (let j = 1; j < ring.length; j++) {
      const p = ring[j - 1], q = ring[j];
      twiceArea += p.x * q.y - q.x * p.y;
    }
    const area = Math.abs(twiceArea) * .5;
    // A reversal, accidental hook or wobble on the same line is not a loop.
    if (area >= Math.max(640, 5.2 * perimeter) && area * 4 * Math.PI >= .18 * perimeter * perimeter) return ring;
  }
  return null;
}

export function createHeist({ best: previous = 0, seed = 0x48315354 } = {}) {
  let best = Number.isFinite(previous) ? Math.max(0, Math.floor(previous)) : 0;
  let phase, room, cash, cargo, extra, lastBank, perks, powers, player, loot, drones, exit;
  let trail, loop, loops, direct, lassoed, shorted, heat, nextSpawn, wave;
  let rng, ticks, roomTicks, accumulator, serial, events, pending;
  let dx = 0, dy = 0;
  const random = () => ((rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0) / 4294967296);
  const payout = () => (100 * cargo + extra) * mult(cargo);
  const speed = () => 180 + powers.boost * 14;
  const trailLimit = () => 560 + powers.trail * 140;

  function emit(type, at = player, value = 0, detail = {}) {
    const e = { id: ++serial, type, ...point(at), value, time: ticks * DT,
      room, heat, cargo, mult: mult(cargo), ...detail };
    events.push(e);
    pending.push(e);
    if (events.length > 24) events.shift();
    if (pending.length > 64) pending.shift();
  }

  function spawnGem(x, y, cooldown = 0) {
    loot.push({ id: ++serial, x, y, r: 7, value: 1, cooldown });
  }

  function enterRoom() {
    room++;
    roomTicks = accumulator = wave = cargo = extra = dx = dy = 0;
    player = { x: 180, y: 455, r: 10, angle: -Math.PI / 2,
      hull: player?.hull ?? 3, shield: player?.shield ?? 0, invuln: 0, vx: 0, vy: 0 };
    trail = [{ ...point(player), s: 0 }];
    loop = null;
    loot = []; drones = []; perks = [];
    heat = Math.min(.48, .08 * (room - 1));
    exit = makeVault(room, random, spawnGem);
    nextSpawn = room === 1 ? 5 : Math.max(.35, 2.45 - .52 * (room - 2));
  }

  function reset(useSeed) {
    rng = Number(useSeed) >>> 0;
    ticks = serial = room = cash = loops = direct = lassoed = shorted = 0;
    player = lastBank = null;
    powers = { trail: 0, magnet: 0, boost: 0, bounty: 0, surge: 0 };
    events = []; pending = [];
    enterRoom();
  }

  function start(useSeed = seed) {
    reset(useSeed);
    phase = 'play';
    emit('start');
    return snapshot();
  }

  function steer(x, y) {
    const length = Math.hypot(x, y);
    if (phase !== 'play' || !Number.isFinite(length) || length < .001) {
      dx = dy = 0;
      return;
    }
    dx = x / Math.max(1, length);
    dy = y / Math.max(1, length);
  }

  function addCargo(n) {
    cargo += n;
    if (!exit.open && cargo >= 3) {
      exit.open = true;
      emit('unlock', exit);
    }
  }

  function capture(points) {
    const items = loot.filter(g => g.cooldown === 0 && enclosed(g, points));
    const victims = drones.filter(d => enclosed(d, points));
    loot = loot.filter(g => !items.includes(g));
    drones = drones.filter(d => !victims.includes(d));
    const count = items.length;
    loop = { points, age: 0, count, shorted: victims.length };
    loops++;
    lassoed += count;
    shorted += victims.length;
    extra += powers.bounty * 50 * count;
    addCargo(count + victims.length);
    if (powers.surge) {
      for (const d of drones) {
        if (distance(d, player) <= 120 + 20 * powers.surge) {
          d.stun = 1.35;
          d.vx = d.vy = d.windup = d.dash = 0;
          d.target = null;
        }
      }
    }
    for (const d of victims) emit('short', d, 1);
    const center = { x: 0, y: 0 };
    for (const p of points) { center.x += p.x / points.length; center.y += p.y / points.length; }
    emit('loop', center, count + victims.length, { items, count, points, shorted: victims.length });
    trail = [{ ...point(player), s: 0 }];
  }

  function drawTrail(length) {
    const head = trail.at(-1), prev = trail.at(-2);
    const sample = { ...point(player), s: head.s + length };
    // Coalesce straight segments, but retain exact corners even at low speed.
    if (prev && sample.s - prev.s <= 5 && distance(prev, sample) >= .996 * (sample.s - prev.s)) {
      trail[trail.length - 1] = sample;
    } else trail.push(sample);
    const tail = sample.s - trailLimit();
    while (trail[1].s <= tail) trail.shift();
    if (trail[0].s < tail) {
      const a = trail[0], b = trail[1], f = (tail - a.s) / (b.s - a.s);
      trail[0] = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, s: tail };
    }
    const points = closeLoop(trail);
    if (points) capture(points);
  }

  function movePlayer() {
    const x = player.x, y = player.y;
    player.x = clamp(x + dx * speed() * DT, 14, 346);
    player.y = clamp(y + dy * speed() * DT, 28, 532);
    player.vx = (player.x - x) * HZ; player.vy = (player.y - y) * HZ;
    player.invuln = Math.max(0, player.invuln - DT);
    const moved = Math.hypot(player.x - x, player.y - y);
    if (moved > .00001) {
      player.angle = Math.atan2(player.vy, player.vx);
      drawTrail(moved);
    }
    for (let i = loot.length - 1; i >= 0; i--) {
      const gem = loot[i];
      gem.cooldown = Math.max(0, gem.cooldown - DT);
      if (gem.cooldown || distance(gem, player) > player.r + gem.r + 2 + 9 * powers.magnet) continue;
      loot.splice(i, 1);
      direct++;
      addCargo(gem.value);
      emit('pickup', gem, gem.value);
    }
  }

  function spawnDrone(guard = null, delay = 1.1) {
    const rim = [[22, 97], [338, 97], [22, 263], [338, 263], [22, 480], [338, 480], [180, 521]];
    const far = rim.map(([x, y]) => ({x, y})).filter(p => distance(p, player) > 170 &&
      (!exit.open || distance(p, exit) > 68));
    const free = far.filter(p => !drones.some(d => distance(d, p) < 58));
    const sites = free.length ? free : far;
    const pos = guard ?? sites[Math.floor(random() * sites.length)];
    const cycle = ['hunter', 'skater', 'hunter', 'ram', 'skater', 'ram'];
    const kind = guard ? 'hunter' : cycle[(wave++ + room - 1) % cycle.length];
    const d = { id: ++serial, ...pos, r: kind === 'ram' ? 14 : 11, kind, vx: 0, vy: 0,
      telegraph: delay, stun: 0, snared: false, dash: 0, windup: 0, target: null, cooldown: .5 };
    drones.push(d);
    emit('warning', d, 0, { kind });
  }

  function chase(d) {
    if (d.telegraph > 0 || d.stun > 0) {
      d.telegraph = Math.max(0, d.telegraph - DT);
      d.stun = Math.max(0, d.stun - DT);
      return;
    }
    const pace = Math.min(154, 56 + 42 * heat + 9 * (room - 1));
    if (d.windup > 0) {
      d.windup = Math.max(0, d.windup - DT);
      if (!d.windup) {
        const length = distance(d, d.target) || 1;
        d.vx = (d.target.x - d.x) * 330 / length;
        d.vy = (d.target.y - d.y) * 330 / length;
        d.dash = Math.min(1.2, (length + 48) / 330);
        d.target = null;
      }
      return;
    }
    if (d.dash > 0) {
      d.dash = Math.max(0, d.dash - DT);
      if (!d.dash) { d.vx = d.vy = 0; d.cooldown = 1.65; }
    } else {
      d.cooldown = Math.max(0, d.cooldown - DT);
      if (d.kind === 'ram' && !d.cooldown && distance(d, player) < 280) {
        d.target = point(player);
        d.windup = .78;
        d.vx = d.vy = 0;
        return;
      }
      const skate = d.kind === 'skater';
      const lead = skate ? .42 : 0;
      const vx = player.x - d.x + player.vx * lead, vy = player.y - d.y + player.vy * lead;
      const scale = pace * (skate ? 1.2 : d.kind === 'ram' ? .68 : 1) / (Math.hypot(vx, vy) || 1);
      const turn = DT * (skate ? 3.2 : 8);
      d.vx += (vx * scale - d.vx) * turn;
      d.vy += (vy * scale - d.vy) * turn;
    }
    d.x = clamp(d.x + d.vx * DT, 14, 346);
    d.y = clamp(d.y + d.vy * DT, 28, 532);
    // A hunter crossing the wake gets caught once. Exclude the last 24 units:
    // the ship's nose isn't a shield, and repeatedly circling cannot stun-lock it.
    if (!d.snared && distance(d, player) > 26) {
      const end = trail.at(-1).s - 24;
      for (let i = 1; i < trail.length && trail[i].s <= end; i++) {
        const a = trail[i - 1];
        if (Math.abs(d.x - a.x) > 9 || Math.abs(d.y - a.y) > 9) continue;
        if (project(d, a, trail[i]).d2 > 9) continue;
        d.snared = true;
        d.stun = .75;
        d.dash = d.vx = d.vy = 0;
        emit('snare', d, 0, { droneId: d.id });
        break;
      }
    }
  }

  function collide() {
    if (player.invuln) return;
    const index = drones.findIndex(d => !d.telegraph && !d.stun && distance(d, player) <= player.r + d.r - 2);
    if (index < 0) return;
    drones.splice(index, 1);
    player.invuln = 1.5;
    if (player.shield > 0) {
      player.shield--;
      emit('shield');
      return;
    }
    player.hull--;
    const loss = Math.ceil(cargo / 3);
    cargo -= loss;
    extra = Math.max(0, extra - loss * 50 * powers.bounty);
    exit.open = cargo >= 3;
    const heading = Math.atan2(280 - player.y, 180 - player.x);
    for (let i = 0; i < loss; i++) {
      const angle = heading + (i - (loss - 1) / 2) * .55;
      spawnGem(clamp(player.x + 64 * Math.cos(angle), 21, 339),
        clamp(player.y + 64 * Math.sin(angle), 42, 517), .5);
    }
    emit('hit', player, loss, { hull: player.hull });
    if (!player.hull) {
      phase = 'over';
      dx = dy = 0;
      emit('over', player, cash);
    }
  }

  function bank() {
    const amount = payout();
    cash += amount;
    best = Math.max(cash, best);
    lastBank = { cargo, mult: mult(cargo), payout: amount, room };
    phase = 'perk';
    dx = dy = 0;
    emit('bank', exit, amount);
    const options = ['shield', 'bounty', 'trail'];
    if (powers.magnet < 2) options.push('magnet');
    if (powers.boost < 3) options.push('boost');
    if (powers.surge < 3) options.push('surge');
    if (player.hull < 3) options.push('repair');
    for (let i = options.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }
    const offered = room === 1 ? ['trail', 'shield', 'magnet'] : options.slice(0, 3);
    perks = offered.map(id => ({ id, name: PERKS[id][0], desc: PERKS[id][1] }));
  }

  function choose(id) {
    if (phase !== 'perk' || !perks.some(p => p.id === id)) return snapshot();
    if (id === 'repair') player.hull++;
    else if (id === 'shield') player.shield++;
    else powers[id]++;
    emit('choose', player, 0, { perk: id });
    enterRoom();
    phase = 'play';
    emit('room');
    // From vault four the route to the bank has two visible sentries. Their
    // staggered warnings leave a clear runway; neither spawns on the player.
    if (room >= 4) {
      const side = random() < .5 ? -1 : 1;
      spawnDrone({ x: 180 + side * 76, y: 207 }, .92);
      spawnDrone({ x: 180 - side * 76, y: 177 }, 1.19);
      nextSpawn = 2.75;
    }
    return snapshot();
  }

  function tick() {
    ticks++;
    const elapsed = ++roomTicks * DT;
    if (loop && (loop.age += DT) > .72) loop = null;
    movePlayer();
    if (exit.open && distance(exit, player) <= exit.r) {
      bank();
      return;
    }
    heat = Math.min(1, .08 * (room - 1) + elapsed / 24 + cargo * .026);
    if (elapsed >= nextSpawn && drones.length < 6) {
      spawnDrone();
      nextSpawn = elapsed + Math.max(1.25, 4.8 - heat * 3.3 - .2 * (room - 1));
    }
    for (const drone of drones) chase(drone);
    collide();
  }

  function step(dt) {
    if (phase === 'play' && Number.isFinite(dt) && dt > 0) {
      // Never fast-forward a whole chase after a suspended tab wakes up.
      accumulator += Math.min(.25, dt);
      while (accumulator + 1e-10 >= DT && phase === 'play') {
        accumulator -= DT;
        tick();
      }
    }
    return snapshot();
  }
  function pause() {
    if (phase === 'play') { phase = 'paused'; dx = dy = 0; }
    return snapshot();
  }
  function resume() {
    if (phase === 'paused') phase = 'play';
    return snapshot();
  }
  function drainEvents() {
    const out = pending;
    pending = [];
    return out;
  }
  function snapshot() {
    return {
      phase, room, cash, cargo, best, mult: mult(cargo), payout: payout(), heat,
      time: ticks * DT, roomTime: roomTicks * DT, player: { ...player }, exit: { ...exit },
      trail: trail.map(point), trailLimit: trailLimit(), speed: speed(), direct, lassoed, shorted, loops,
      loot: loot.map(g => ({ ...g })), drones: drones.map(d => ({ ...d, target: d.target && point(d.target) })),
      perks: perks.map(p => ({ ...p })), powers: { ...powers }, lastBank: lastBank && { ...lastBank },
      events: events.slice(), loop: loop && { ...loop, points: loop.points.map(point) }
    };
  }
  reset(seed);
  phase = 'title';
  return { start, steer, step, pause, resume, choose, snapshot, drainEvents };
}
