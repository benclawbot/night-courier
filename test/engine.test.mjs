import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../dist/engine.mjs';

function until(g, predicate, hz=60) {
  for (let n=0;n<8*hz;n++) {
    const s=g.snapshot();
    if (predicate(s)) return s;
    g.update(1/hz);
  }
  assert.fail('Timeout: '+g.snapshot().mode);
}

test('safe approach, no premature launch and tutorial waits at dead center', () => {
  const g=createGame({best:725});
  assert.equal(g.snapshot().phase,'title');
  g.start();
  g.press(); g.release();
  const s=until(g,s=>s.canLatch);
  assert.equal(s.tutorial,'hold');
  g.press();
  for(let i=0;i<30;i++)g.update(.2);
  const q=g.snapshot();
  assert.ok(q.orbit.perfect);
  assert.ok(Math.hypot(q.orbit.aimX-q.gate.x,q.orbit.aimY-q.gate.y)<1e-6);
  g.release();
  assert.equal(g.snapshot().score,0);
  const end=until(g,s=>s.delivered);
  assert.equal(end.score,100);
  assert.equal(end.best,725);
  assert.equal(end.combo,2);
  assert.ok(end.nodes.some(m=>m.id===q.targetId));
  assert.deepEqual(g.drainEvents().map(e=>e.type),['start','latch','release','spark','perfect']);
  assert.deepEqual(g.drainEvents(),[]);
});

test('interrupted hold pauses safely and requires a new press to continue',()=>{
  const g=createGame();g.press();
  const a=until(g,s=>s.orbit);
  g.cancel();g.release();g.update(.2);
  assert.equal(g.snapshot().time,a.time);
  assert.equal(g.snapshot().phase,'paused');
  g.resume();g.release();g.update(.2);
  assert.deepEqual(g.snapshot().player,a.player);
  g.press();g.update(.1);
  assert.notDeepEqual(g.snapshot().player,a.player);
});

test('free retry then three bad launches end a run, new run keeps best',()=>{
  const g=createGame();g.press();
  until(g,s=>s.orbit);
  g.release();
  until(g,s=>s.mode==='return');
  assert.equal(g.snapshot().hull,3);
  g.press();
  until(g,s=>s.orbit?.perfect);g.release();
  until(g,s=>s.delivered===1);
  for(let i=2;i>=0;i--) {
    g.press();
    until(g,s=>s.orbit && !s.invuln && s.player.vy>60);
    g.release();
    const s=until(g,s=>s.hull===i);
    assert.equal(s.combo,1);
    assert.equal(s.delivered,1);
    assert.equal(s.score,100);
    if(i) until(g,s=>{
      for(const m of s.nodes)assert.ok(Math.hypot(m.x-s.player.x,m.y-s.player.y)>m.r+14);
      return s.canLatch;
    });
  }
  assert.equal(g.snapshot().phase,'over');
  g.press();
  const s=g.snapshot();
  assert.equal(s.phase,'play');
  assert.equal(s.runId,2);
  assert.equal(s.best,100);
  assert.equal(s.score,0);
  assert.equal(s.hull,3);
});

test('deterministic fixed step across different update rates',()=>{
  function simulate(hz) {
    const g=createGame({seed:18});g.press();
    for(let i=0;i<hz;i++)g.update(1/hz);
    g.release();
    for(let i=0;i<hz;i++)g.update(1/hz);
    return g.snapshot();
  }
  assert.deepEqual(simulate(30),simulate(120));
});

for(const hz of [24,30,60,120]) test('novice pilot can win with 148ms reaction time at '+hz+'Hz',()=>{
  const g=createGame();g.press();
  let delay=0, prediction, points=0;
  const sectors=[];
  for(let i=0;i<60*hz;i++) {
    const s=g.snapshot();
    const o=s.orbit;
    if(o) {
      const turn=2*Math.PI;
      assert.equal(((o.angle-o.goodMin)%turn+turn)%turn<=o.goodMax-o.goodMin,o.ready);
      if(o.ready && (delay+=1/hz)>.148) {
        prediction=o; delay=0;g.release();g.press();
      }
    }
    for(const e of g.drainEvents()){
      if(e.type==='sector')sectors.push(e.value);
      if(['delivery','perfect'].includes(e.type)){
        assert.ok(Math.hypot(prediction.aimX-e.x,prediction.aimY-e.y)<1e-6);
        assert.equal(e.type==='perfect',prediction.perfect);
        points+=e.value;
      }
      if(e.type==='graze')points+=e.value;
    }
    assert.ok(s.player.x>=15 && s.player.x<=345);
    assert.ok(s.player.y-s.cameraY>0 && s.player.y-s.cameraY<620);
    if(s.phase!=='play')break;
    g.update(1/hz);
  }
  const s=g.snapshot();
  assert.equal(s.phase,'won');
  assert.deepEqual(sectors,[2,3]);
  assert.equal(s.delivered,15);
  assert.equal(s.score,points);
  assert.equal(s.hull,3);
  assert.equal(s.combo,5);
});
