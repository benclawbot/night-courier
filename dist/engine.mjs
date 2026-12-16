// Night Courier: a deterministic, one-button flight model in 360 x 620 world units.
// The two ends of each transfer are the inner common tangent of equal orbits.
// The postal hoop bisects it; the launch stays perfectly straight up to the hoop.
// Beyond it a cubic flight assist rejoins the next orbit without a snap.
const STEP = 1 / 120, R = 51, PI = Math.PI, TAU = 2 * PI;
const STOPS = 15;
export const SECTORS = ['Midnight Post', 'Tidal Relay', 'Solar Return'];
const clamp = (a, lo, hi) => Math.min(hi, Math.max(lo, a));
const wrap = a => a - TAU * Math.floor((a + PI) / TAU);
const inc = c => Math.min(c + 1, 5);
const { sin, cos, atan2, hypot } = Math;

function makeRoute(seed) {
  const nodes = [], intro = [[119,0,32],[241,-219,28],[126,-446,33],[224,-657,30]];
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  return function next() {
    const id = nodes.length, dir = id % 2 === 0 ? 1 : -1;
    const [x,y,r] = intro[id] || [
      Math.round(180 - dir * (36 + rand() * 52)),
      nodes[id-1].y - 190 - Math.round(rand() * 57),
      27 + Math.round(rand() * 8)
    ];
    const node = {id,x,y,r,orbitR:R,dir};
    nodes.push(node);
    return node;
  };
}

function contact(node, heading) {
  return {
    x: node.x + node.dir * R * sin(heading),
    y: node.y - node.dir * R * cos(heading),
    angle: heading,
  };
}

function transfer(from, to, sector) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const angle = atan2(dy, dx);
  const tangent = angle + from.dir * Math.asin(2 * R / hypot(dx,dy));
  return {
    angle, tangent, midX: (from.x+to.x)/2, midY: (from.y+to.y)/2,
    nx:-sin(angle), ny:cos(angle), end:contact(to,tangent),
    r: [0,46,40,35][sector]
  };
}

// Cubic Bézier with explicit in/out directions.
function course(from,to,a,b,speed) {
  const d = hypot(to.x-from.x,to.y-from.y);
  return {
    x: from.x, y: from.y,
    ax: from.x + a*cos(from.angle), ay: from.y + a*sin(from.angle),
    bx: to.x - b*cos(to.angle), by: to.y - b*sin(to.angle),
    end: to, duration: Math.max(.25,d / speed), elapsed: 0
  };
}

// A straight retry can cut right through a moon. Spiral around the near side
// instead, pulling the courier inward early to keep the entire arc on-screen.
function returnCourse(player,node,entry) {
  const dx=player.x-node.x, dy=player.y-node.y;
  const start=atan2(dy,dx), radius=hypot(dx,dy);
  const turn=wrap(atan2(entry.y-node.y,entry.x-node.x)-start);
  return {start,radius,turn,elapsed:0,
    duration:clamp((radius-R+R*Math.abs(turn))/240,.4,1)};
}

function recover(player,node,path) {
  const u=Math.min(1,(path.elapsed+=STEP)/path.duration), v=1-u;
  const a=path.start+path.turn*u*u*(3-2*u);
  const x=cos(a), y=sin(a);
  const limit=x>0 ? (344-node.x)/x : x<0 ? (16-node.x)/x : Infinity;
  const r=Math.min(limit,R+(path.radius-R)*v*v);
  const px=node.x+r*x, py=node.y+r*y;
  player.vx=(px-player.x)/STEP;
  player.vy=(py-player.y)/STEP;
  player.angle=atan2(player.vy,player.vx);
  player.x=px;player.y=py;
  return u>=1;
}

function steer(player,path) {
  path.elapsed += STEP;
  const u = Math.min(1,path.elapsed/path.duration), v=1-u;
  const {x,y,ax,ay,bx,by,end} = path;
  player.x = v*v*v*x + 3*v*v*u*ax + 3*v*u*u*bx + u*u*u*end.x;
  player.y = v*v*v*y + 3*v*v*u*ay + 3*v*u*u*by + u*u*u*end.y;
  player.vx = 3*(v*v*(ax-x)+2*u*v*(bx-ax)+u*u*(end.x-bx))/path.duration;
  player.vy = 3*(v*v*(ay-y)+2*u*v*(by-ay)+u*u*(end.y-by))/path.duration;
  player.angle = atan2(player.vy, player.vx);
  return u >= 1;
}

export function createGame({best: previous=0,seed=0x4e494748}={}) {
  let phase='title', mode, runId=0, startId=0, serial=0, ticks, clock, bank;
  let best=Number.isFinite(previous) ? Math.max(0,Math.floor(previous)) : 0;
  let sector, delivered, hull, combo, score, invuln, stamps, perfects;
  let nodes, behind, next, source, leg, gate, hazards, sparks, angle, held, entry;
  let player, cameraY, path, shot, retried, pauseLatch, events=[], pending=[];

  function emit(type,value=0,at=player) {
    const e = {id: ++serial, time:clock, type, x:at.x, y:at.y, value, combo, sector};
    events.push(e);
    pending.push(e);
    if(events.length>32) events.shift();
    if(pending.length>64) pending.shift();
    return e.id;
  }

  function setLeg() {
    source=nodes[0];
    leg=transfer(source,nodes[1],sector);
    gate={id:source.id,r:leg.r,angle:leg.angle,x:leg.midX,y:leg.midY};
    hazards=sector>1 ? [{id:source.id,x:0,y:0,r:sector===2?10:13}] : [];
    sparks=[{id:source.id,x:0,y:0,r:5}];
    drift();
  }

  function drift() {
    // Gate motion locks on launch. The gold window therefore predicts *actual* hits.
    const w=clock*(sector===2 ? 1.45 : 1.9)+source.id*2.3;
    const drift=[0,0,11,17][sector]*sin(w);
    const {nx,ny,midX,midY,tangent} = leg;
    gate.x=midX+nx*drift;
    gate.y=midY+ny*drift;
    if(hazards.length) {
      const h=hazards[0];
      const side=source.id%4<2 ? 1 : -1;
      const a=side*(gate.r+h.r+8+5*cos(w*1.6));
      h.x=gate.x+nx*a;
      h.y=gate.y+ny*a;
    }
    if(sparks.length) {
      const s=sparks[0];
      // Keep the bright postage spark on the outgoing leg, clear of the hoop.
      const a=source.id%3 ? 13*source.dir : 0;
      s.x=gate.x-33*cos(tangent)+nx*a;
      s.y=gate.y-33*sin(tangent)+ny*a;
    }
  }

  function reset() {
    bank=ticks=clock=score=delivered=invuln=stamps=perfects=0;
    sector=combo=1; hull=3;
    held=retried=pauseLatch=false;
    pending=[];events=[];
    next=makeRoute((seed>>>0)+runId);
    nodes=Array.from({length:4},next);
    behind=[];
    setLeg();
    entry=contact(source,-PI/2-.68);
    player={...entry,vx:0,vy:0};
    cameraY=source.y-425;
    mode='wait';
  }

  function start() {
    runId++;
    reset();
    phase='play';
    mode='approach';
    player={x:entry.x-62*cos(entry.angle), y:entry.y-62*sin(entry.angle),angle:entry.angle,vx:0,vy:0};
    path=course(player,entry,24,12,139);
    startId=emit('start');
  }

  function latch() {
    mode='orbit';
    angle=wrap(entry.angle-source.dir*PI/2);
    swing();
    emit('latch');
  }

  function swing() {
    player.x=source.x+R*cos(angle);player.y=source.y+R*sin(angle);
    player.angle=wrap(angle+source.dir*PI/2);
    const speed=R*angularSpeed();
    player.vx=speed*cos(player.angle);player.vy=speed*sin(player.angle);
  }

  function aim() {
    const {nx,ny}=leg, dx=gate.x-player.x, dy=gate.y-player.y;
    const vx=cos(player.angle), vy=sin(player.angle);
    const along=vx*ny-vy*nx;
    const distance=along>.001 ? (dx*ny-dy*nx)/along : Infinity;
    const offset=Number.isFinite(distance) ? nx*(distance*vx-dx)+ny*(distance*vy-dy) : Infinity;
    const ready=Math.abs(offset)<=gate.r;
    const len=ready?distance:Math.min(distance,102);
    return {distance,offset,ready,perfect:Math.abs(offset)<=gate.r/3,
      aimX:player.x+vx*len,aimY:player.y+vy*len};
  }

  // Solve the launch alignment for a given point on the hoop face.
  function orbitAt(offset) {
    const x=gate.x-source.x+offset*leg.nx, y=gate.y-source.y+offset*leg.ny;
    return atan2(y,x)-source.dir*Math.acos(R/hypot(x,y));
  }

  function angularSpeed() {
    if(delivered===0) return 1.74;
    return 2.06 + .045*delivered;
  }

  function launch() {
    const {distance,offset,ready,perfect}=aim();
    const {angle,x,y}=player, dx=cos(angle), dy=sin(angle);
    // A wide miss is sent to the return lane before reaching a screen edge.
    const wide = Math.abs(offset)>gate.r+29;
    const edge = dx>0 ? (344-x)/dx : dx<0 ? (16-x)/dx : Infinity;
    const length=wide ? Math.min(71,edge,distance) : distance;
    const hazard=hazards[0];
    const separation=hazard ? Math.abs(offset - (hazard.x-gate.x)*leg.nx - (hazard.y-gate.y)*leg.ny) - hazard.r : Infinity;
    const speed=155+5*delivered;
    shot={x,y,dx,dy,ready,perfect,wide,length,speed,travel:0,separation};
    player.vx=dx*speed;player.vy=dy*speed;
    mode='flight';
    emit('release');
  }

  function arrive() {
    Object.assign(player,entry,{vx:0,vy:0});
    if(held) latch();
    else mode='wait';
  }

  function fly() {
    const s=shot;
    s.travel=Math.min(s.length,s.travel+STEP*s.speed);
    player.x=s.x+s.dx*s.travel;player.y=s.y+s.dy*s.travel;
    // Don't let a bad launch farm sparks by repeatedly retrying a single gate.
    if(s.ready && sparks.length && hypot(sparks[0].x-player.x,sparks[0].y-player.y)<13) {
      const star=sparks.pop();
      if(++stamps===3) { combo=inc(combo);stamps=0; }
      emit('spark',stamps,star);
    }
    if(s.travel<s.length) return;
    if(!s.ready) {
      combo=1; stamps=0;
      if(delivered===0 || s.wide || s.separation<=0) {
        if(!delivered) {
          retried=true;emit('miss');
        } else if(invuln<=0) {
          hull--; invuln=1.2;
          emit('damage',hull);
          if(hull===0) {phase='over'; held=false; emit('over',score);return;}
        }
        mode='return';
        path=returnCourse(player,source,entry);
        return;
      }
      emit('miss');
    } else {
      if(s.separation<17) {
        score+=25*combo; emit('graze',25*combo);
      }
      const points=100*combo;
      score+=points;best=Math.max(score,best);
      delivered++;
      if(s.perfect) { combo=inc(combo);perfects++; }
      emit(s.perfect?'perfect':'delivery',points);
      if(delivered===STOPS) { phase='won'; held=false;emit('won',score);return; }
      if(delivered%5===0) {sector++;emit('sector',sector);}
    }

    const end=leg.end;
    const d=hypot(end.x-player.x,end.y-player.y);
    path=course(player,end,d*.26,d*.4,s.speed*(s.perfect?1.28:1));
    mode='assist';entry=end;
    // Leave the last landmarks in the shot until the camera has passed them.
    behind.unshift(nodes.shift());
    if(behind.length>2) behind.pop();
    nodes.push(next());
    setLeg();
  }

  function step() {
    clock=++ticks*STEP;
    invuln=Math.max(0,invuln-STEP);
    switch(mode) {
      case 'approach': case 'assist':
        drift();
        if(steer(player,path)) arrive();
        break;
      case 'return':
        drift();
        if(recover(player,source,path)) arrive();
        break;
      case 'wait': drift(); break;
      case 'orbit': {
        // A paused gesture must be reacquired, never treated as an intentional release.
        if(pauseLatch) break;
        drift();
        let delta=angularSpeed()*STEP;
        if(!delivered) {
          const remaining=wrap(orbitAt(0)-angle)*source.dir;
          // Slow, then hold dead centre on the very first delivery only.
          if(remaining>=-1e-8 && remaining<.36) delta=Math.min(delta*.5,Math.max(0,remaining));
        }
        angle=wrap(angle+source.dir*delta);
        swing();
        break;
      }
      case 'flight':fly();break;
    }
    const targetY=source.y-425;
    cameraY+=(targetY-cameraY)*(1-Math.exp(-STEP*5.2));
  }

  function update(dt) {
    if(phase!=='play' || !Number.isFinite(dt) || dt<=0) return;
    // The UI pauses on visibility loss. A stalled foreground mustn't skip a gate.
    bank+=Math.min(.25,dt);
    while(bank+1e-10>=STEP && phase==='play') { step();bank-=STEP; }
  }

  function press() {
    if(phase==='title'||phase==='over'||phase==='won') start();
    if(phase!=='play'||held) return;
    held=true;
    if(mode==='wait') latch();
    if(mode==='orbit') pauseLatch=false;
  }

  function release() {
    if(!held||phase!=='play') return;
    held=false;
    if(mode==='orbit') launch();
  }

  function pause() {
    if(phase!=='play') return;
    pauseLatch=mode==='orbit';
    held=false;
    phase='paused';
  }

  function resume() { if(phase==='paused') phase='play'; }
  function drainEvents() {const drained=pending; pending=[];return drained;}

  function snapshot() {
    const active=phase==='play';
    const locked=mode==='orbit';
    let orbit=null;
    if(locked) {
      const {ready,perfect,aimX,aimY}=aim();
      const goodMin=orbitAt(-gate.r),goodMax=orbitAt(gate.r);
      orbit={id:source.id,x:source.x,y:source.y,r:R,angle,dir:source.dir,ready,perfect,aimX,aimY,
        goodMin,goodMax:goodMin+wrap(goodMax-goodMin)};
    }
    let hint='',tutorial='';
    if(active) {
      if(mode==='wait'||(locked&&!held)) {
        tutorial='hold'; hint='Hold to orbit';
      } else if(locked && !delivered) {
        tutorial='release';hint=orbit.ready?'Release now!':'Release on gold';
      } else if(!delivered && retried && mode==='return') {
        tutorial='retry';hint='Try again on gold';
      }
    }
    const preview=locked?orbit:(mode==='flight'?shot:null);
    return {
      runId,startId,phase,mode,time:clock,player:{...player},cameraY,
      score,best,combo,stamps,perfects,delivered,deliveries:delivered,goal:STOPS,sector,
      hull,lives:hull,invuln,held,hint,tutorial,canLatch:mode==='wait'||(locked&&!held),
      nodes:nodes.concat(behind),targetId:source.id,orbit,
      gate:{...gate,ready:!!preview?.ready,perfect:!!preview?.perfect},
      hazards:hazards.map(h=>({...h})),sparks:sparks.map(s=>({...s})),events:events.slice()
    };
  }

  reset();
  return {update,start,press,release,cancel:pause,pause,resume,snapshot,drainEvents};
}
