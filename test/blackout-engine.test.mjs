import assert from 'node:assert/strict';
import test from 'node:test';
import { createHeist } from '../dist/blackout-engine.mjs';

// All scenarios use real steering. One tick covers 1.5 world units at full speed.
function fly(game, x, y, ticks) {
  game.steer(x, y);
  for (let i = 0; i < ticks; i += 10) game.step(Math.min(10, ticks - i) / 120);
  return game.snapshot();
}

test('release stops immediately; analog input, diagonals and invalid input are bounded', () => {
  const h = createHeist();
  assert.equal(h.step(.2).phase, 'title');
  const start = h.start().player;
  const a = fly(h, 3, 4, 40).player;
  assert.ok(Math.abs(a.x - start.x - 36) < 1e-8);
  assert.ok(Math.abs(a.y - start.y - 48) < 1e-8);
  const b = fly(h, 0, -.5, 40).player;
  assert.equal(a.y - b.y, 30);
  assert.equal(fly(h, 0, 0, 120).player.y, b.y);
  assert.equal(fly(h, NaN, -1, 120).player.y, b.y);
  assert.equal(h.step(Infinity).player.y, b.y);
});

test('a real thumb loop closes within 9 units, vacuuming just its enclosed gems', () => {
  const h = createHeist();
  h.start();
  fly(h, 0, -1, 93);
  fly(h, -1, 0, 43);
  fly(h, 0, -1, 87);
  fly(h, 1, 0, 87);
  fly(h, 0, 1, 87);
  const before = fly(h, -1, 0, 37);
  assert.equal(before.player.x, 190.5);
  assert.equal(before.direct, 3);
  assert.equal(before.loops, 0);
  const s = h.step(1 / 120);
  assert.equal(s.player.x, 189);
  assert.equal(s.loop.count, 6);
  assert.equal(s.lassoed, 6);
  assert.equal(s.cargo, 9);
  assert.equal(s.payout, 1800);
  assert.equal(s.trail.length, 1);
  assert.deepEqual(s.loop.points[0], s.loop.points.at(-1));
  const burst = h.drainEvents().find(e => e.type === 'loop');
  assert.equal(burst.items.length, 6);
  for (const g of burst.items) assert.equal(s.loot.some(l => l.id === g.id), false);
  assert.equal(h.drainEvents().length, 0);
  assert.equal(fly(h, 0, 0, 95).loop, null);
});

test('reversals, wobbles and revisiting an expired tail do not trigger loops', () => {
  const h = createHeist();
  h.start();
  fly(h, -1, 0, 80);
  fly(h, 0, -1, 5);
  fly(h, 1, 0, 80);
  assert.equal(fly(h, -1, 0, 80).loops, 0);
  h.start();
  fly(h, 0, -1, 175);
  fly(h, -1, 0, 102);
  fly(h, 0, 1, 175);
  const s = fly(h, 1, 0, 102);
  assert.equal(s.loops, 0);
  const length = s.trail.reduce((sum, p, i, t) => i === 0 ? 0 :
    sum + Math.hypot(p.x - t[i-1].x, p.y - t[i-1].y), 0);
  assert.ok(Math.abs(length - s.trailLimit) < 1e-8);
  assert.deepEqual(fly(h, 0, 0, 48).trail, s.trail);
});

test('the first alarm telegraphs for a full second; a wake snare buys exactly one reprieve', () => {
  const h = createHeist();
  h.start();
  fly(h, 0, -1, 60);
  fly(h, -1, 0, 80);
  fly(h, 0, 1, 60);
  fly(h, 1, 0, 40);
  assert.equal(fly(h, 0, 0, 359).drones.length, 0);
  const d = h.step(1 / 120).drones[0];
  assert.ok(d.telegraph >= 1);
  const later = fly(h, 0, 0, 120).drones[0];
  assert.equal(later.x, d.x);
  assert.equal(later.y, d.y);
  let caught;
  for (let i = 0; i < 600 && !caught; i++) caught = h.step(1/120).drones.find(g => g.snared);
  assert.equal(caught.id, d.id);
  assert.equal(caught.stun, .75);
  assert.equal(fly(h, 0, 0, 88).drones[0].x, caught.x);
  assert.ok(fly(h, 0, 0, 25).drones[0].x < caught.x);
  const end = fly(h, 0, 0, 2400);
  const events = h.drainEvents();
  assert.equal(events.filter(e => e.type === 'snare' && e.droneId === d.id).length, 1);
  assert.equal(end.phase, 'over');
  const hits = events.filter(e => e.type === 'hit');
  assert.equal(hits.length, 3);
  assert.deepEqual(hits.map(e => e.value), [1, 1, 0]);
  assert.equal(end.loot.length, 15);
  for (let i = 1; i < hits.length; i++) assert.ok(hits[i].time - hits[i-1].time >= 1.5);
});

test('direct deposit is atomic, pauses indefinitely, then offers a real longer fuse', () => {
  const h = createHeist({ best: 70 });
  h.start();
  const s = fly(h, 0, -1, 250);
  assert.equal(s.cash, 300);
  assert.equal(s.phase, 'perk');
  assert.deepEqual(h.choose('not-a-perk'), s);
  assert.deepEqual(fly(h, 1, 1, 3000), s);
  assert.deepEqual(h.pause(), s);
  assert.equal(h.choose('trail').trailLimit, s.trailLimit + 140);
  const after = h.choose('shield');
  assert.equal(after.player.shield, 0);
  assert.equal(after.room, 2);
  assert.equal(after.cash, 300);
  assert.equal(after.cargo, 0);
  assert.equal(h.start().best, 300);
});

test('same seed gives the same moving pursuit, independent of the frame batch size', () => {
  function scenario(hz, seed) {
    const h = createHeist({seed});
    h.start();
    for (const [x, y, seconds] of [[0,-1,1],[0,0,5],[1,0,.5],[0,0,3]]) {
      h.steer(x, y);
      for (let i = 0; i < hz * seconds; i++) h.step(1 / hz);
    }
    return h.snapshot();
  }
  const expected = scenario(60, 7);
  assert.deepEqual(scenario(30, 7), expected);
  assert.deepEqual(scenario(144, 7), expected);
  assert.notDeepEqual(scenario(60, 999).drones, expected.drones);
});

test('a quick-bank streak reaches two telegraphed sentries in vault four, never on the runway', () => {
  const h = createHeist({ seed: 7 });
  let s = h.start();
  for (let i = 0; i < 160 && s.room < 4; i++) {
    if (s.phase === 'perk') {
      s = h.choose(s.perks[0].id);
      continue;
    }
    const dist = p => Math.hypot(p.x - s.player.x, p.y - s.player.y);
    const goal = s.exit.open ? s.exit : s.loot.reduce((a, b) => dist(a) < dist(b) ? a : b);
    s = fly(h, goal.x - s.player.x, goal.y - s.player.y, 12);
  }
  assert.equal(s.room, 4);
  assert.equal(s.drones.length, 2);
  assert.ok(s.drones.every(d => d.telegraph > .9 && s.player.y - d.y > 200));
  assert.ok(s.drones[0].telegraph < s.drones[1].telegraph);
  const later = fly(h, 0, 0, 96);
  assert.deepEqual(later.drones.map(d => d.x), s.drones.map(d => d.x));
  assert.ok(later.drones.every(d => d.telegraph > 0));
});
