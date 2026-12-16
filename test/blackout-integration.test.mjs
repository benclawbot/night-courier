// No state injection. Run a few player routes on the actual game clock using
// only the public controls and compare what the player can take to the bank.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHeist} from '../dist/blackout-engine.mjs';

const UP=[0,-1], LEFT=[-1,0], RIGHT=[1,0], DOWN=[0,1];
const ring=[[UP,.775],[LEFT,.36],[UP,.725],[RIGHT,.725],[DOWN,.725],[LEFT,.365]];
const routes=[
  [[UP,2.3]],
  [...ring,[UP,1.6]],
  [...ring,[UP,.85],[LEFT,.64],[RIGHT,.64],[UP,.8]],
];

function attempt(route,hz,seed) {
  const game=createHeist({seed});
  game.start(seed);
  const first=game.snapshot();
  let elapsed=0;
  const events=[];
  for (const [[x,y],duration] of route) {
    game.steer(x,y);
    for (let f=0;f<Math.round(hz*duration);f++) {
      game.step(1/hz);
      elapsed+=1/hz;
      events.push(...game.drainEvents());
      if(game.snapshot().phase!=='play') break;
    }
    game.steer(0,0);
    if(game.snapshot().phase!=='play') break;
  }
  const end=game.snapshot();
  assert.equal(end.phase,'perk','arrived at an unlocked exit before losing hull');
  assert.ok(elapsed<20,'the first decision is reachable in under 20 seconds');
  assert.equal(events.filter(e=>e.type==='bank').length,1);
  return {game,first,end,events,elapsed};
}

for (const hz of [30,60,120]) test('steering trades an early bank for ×2 or ×3 at '+hz+' Hz',()=>{
  const [safe,loop,stretch]=routes.map(route=>attempt(route,hz,7));
  assert.ok(!safe.events.some(e=>e.type==='loop'));
  assert.ok(loop.events.some(e=>e.type==='loop'));
  assert.equal(loop.end.lassoed,6,'only the centre cluster is enclosed');
  assert.equal(loop.end.loot.length,6,'both distant caches remain');
  assert.ok(safe.elapsed<loop.elapsed && loop.elapsed<stretch.elapsed);
  assert.ok(safe.end.cash<loop.end.cash && loop.end.cash<stretch.end.cash);
  for(const [i,{end,events}] of [safe,loop,stretch].entries()) {
    const bank=events.find(e=>e.type==='bank');
    assert.equal(bank.mult,i+1);
    assert.equal(end.cash,bank.cargo*bank.mult*100);
  }
});

test('an unbanked detour risks a real hit, but a previous bank survives and retry keeps the record',()=>{
  const {game,end}=attempt(routes[2],60,7);
  game.choose('shield');
  const {player,loot,speed}=game.snapshot();
  const dx=loot[0].x-player.x, dy=loot[0].y-player.y;
  game.steer(dx,dy);
  for(let i=0;i<Math.round(60*Math.hypot(dx,dy)/speed);i++)game.step(1/60);
  game.steer(0,0);
  const carrying=game.snapshot().cargo;
  assert.ok(carrying>0);
  // Linger long enough for the first pursuer to consume the shield and the
  // following pursuers to deplete hull. No timer, collision or power overrides.
  for(let i=0;i<60*60 && game.snapshot().phase==='play';i++)game.step(1/60);
  const events=game.drainEvents();
  assert.equal(events.find(e=>e.type==='shield')?.cargo,carrying);
  assert.equal(events.filter(e=>e.type==='hit').length,player.hull);
  const caught=game.snapshot();
  assert.equal(caught.phase,'over');
  assert.equal(caught.cash,end.cash);
  game.start(7);
  const retry=game.snapshot();
  assert.equal(retry.phase,'play');
  assert.equal(retry.room,1);
  assert.equal(retry.cash,0);
  assert.equal(retry.cargo,0);
  assert.equal(retry.best,end.cash);
  assert.equal(retry.player.shield,0);
});

test('every first-room offer from the same seed leads to a fresh playable room and keeps the bank',()=>{
  const {end}=attempt(routes[1],60,17);
  assert.ok(end.perks.length>=2);
  assert.equal(new Set(end.perks.map(p=>p.id)).size,end.perks.length);
  for (const {id} of end.perks) {
    const {game,first}=attempt(routes[1],60,17);
    game.choose(id);
    const s=game.snapshot();
    assert.equal(s.phase,'play');
    assert.equal(s.room,first.room+1);
    assert.equal(s.cash,end.cash);
    assert.equal(s.cargo,0);
    assert.notDeepEqual(s.loot.map(p=>[p.x,p.y]),first.loot.map(p=>[p.x,p.y]));
    game.steer(-1,0);
    for(let n=0;n<12;n++) game.step(1/60);
    assert.ok(game.snapshot().player.x<s.player.x);
  }
});

test('rotating the stick can short a pursuer without clearing a second drone outside the loop',()=>{
  const game=createHeist({seed:999});
  game.start();
  game.steer(0,-1);
  for(let i=0;i<60;i++)game.step(1/60);
  game.steer(0,0);
  for(let i=0;i<300;i++)game.step(1/60);
  // A 50-unit-radius circle travelled at 180 u/s turns by .06 radians each frame.
  const radius=d=>Math.hypot(d.x-180,d.y-325);
  let s=game.snapshot();
  for(let f=1;f<=600 && !s.shorted;f++){
    const previous=s;
    game.steer(Math.cos(f*.06),Math.sin(f*.06));
    s=game.step(1/60);
    if(!s.shorted)continue;
    const inside=previous.drones.filter(d=>radius(d)<50);
    const outside=previous.drones.filter(d=>radius(d)>100);
    assert.equal(inside.length,1);
    assert.ok(outside.length);
    assert.deepEqual(s.drones.map(d=>d.id),outside.map(d=>d.id));
    assert.equal(s.cargo,previous.cargo+1);
    assert.equal(s.player.hull,3);
  }
  assert.equal(s.shorted,1);
});

test('pause and release never leak a held direction into the next run',()=>{
  const game=createHeist({seed:2});
  game.start(2);
  const start=game.snapshot();
  game.steer(1,0);
  for(let i=0;i<20;i++)game.step(1/60);
  game.pause();
  game.steer(0,0);
  const frozen=game.snapshot();
  assert.equal(frozen.phase,'paused');
  assert.ok(frozen.player.x>start.player.x);
  for(let i=0;i<240;i++)game.step(1/60);
  assert.equal(game.snapshot().time,frozen.time);
  assert.deepEqual(game.snapshot().player,frozen.player);
  game.resume();
  for(let i=0;i<30;i++)game.step(1/60);
  assert.equal(game.snapshot().player.x,frozen.player.x);
  game.pause();
  game.start(2);
  assert.equal(game.snapshot().phase,'play');
  for(let i=0;i<30;i++) game.step(1/60);
  assert.equal(game.snapshot().player.x,start.player.x);
});
