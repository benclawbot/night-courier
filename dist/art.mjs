// Night Courier • a two-colour press, a little bad registration, and the night sky.
// All illustration is original Canvas geometry. Print plates are cached, not
// redrawn on the hot path. World: 360 × 620, +Y down, angles clockwise from +X.
const TAU = Math.PI * 2, PI = Math.PI;
const ink = '#0b1634', cream = '#fff1cd', coral = '#ff644b', gold = '#ffcf62', aqua = '#67e6e1';
const plates = [
  {accent:coral, rim:'#ffc585', ocean:'#a53750', shadow:'#502344', sky:'#09162f', mist:'#2e5280', dark:'#141738', secondary:aqua},
  {accent:'#45dedf', rim:'#c8ffdd', ocean:'#147598', shadow:'#262959', sky:'#0a1138', mist:'#564499', dark:'#191445', secondary:'#ff89a7'},
  {accent:'#ffb143', rim:'#fff5ad', ocean:'#da5549', shadow:'#66203e', sky:'#1e102f', mist:'#944156', dark:'#310f30', secondary:'#76e4f0'},
];
const rnd = seed => () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0) / 4294967296);
const wrap = (n,m) => (n%m+m)%m;
const clamp = (x,a,b) => Math.min(b,Math.max(a,x));
function surface(source,w,h) {
  const c=source.ownerDocument?.createElement('canvas') ?? new OffscreenCanvas(w,h);
  c.width=w; c.height=h;
  return c;
}
function disc(c,x,y,r,color) {
  c.fillStyle=color; c.beginPath(); c.arc(x,y,r,0,TAU); c.fill();
}
function arc(c,x,y,r,col,l,a=0,b=TAU) {
  c.beginPath(); c.arc(x,y,r,a,b); c.strokeStyle=col; c.lineWidth=l; c.stroke();
}
function oval(c,rx,ry,a,b,col,l) {
  c.beginPath(); c.ellipse(0,0,rx,ry,0,a,b); c.strokeStyle=col; c.lineWidth=l; c.stroke();
}
function shape(c,col,pts,line,l=1) {
  c.fillStyle=col; c.beginPath(); c.moveTo(pts[0],pts[1]);
  for(let i=2;i<pts.length;i+=2) c.lineTo(pts[i],pts[i+1]);
  c.closePath(); c.fill();
  if(line) {c.strokeStyle=line;c.lineWidth=l;c.stroke();}
}
function rule(c,x,y,xx,yy,col,l=1) {
  c.beginPath(); c.moveTo(x,y); c.lineTo(xx,yy); c.strokeStyle=col; c.lineWidth=l; c.stroke();
}
function halo(c,x,y,r,col) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');
  c.fillStyle=g; c.fillRect(x-r,y-r,r*2,r*2);
}
function star(c,x,y,r,col) {
  const h=r*.21, v=r*1.36;
  shape(c,col,[x-r,y,x-h,y-h,x,y-v,x+h,y-h,x+r,y,x+h,y+h,x,y+v,x-h,y+h]);
}
// A cratered planet etched in three screen directions. All coordinates here
// are local, with a radius of 100; the plate has a clear 8% border.
function makeMoon(src,p,seed,size) {
  const canvas=surface(src,size,size), c=canvas.getContext('2d'), rand=rnd(418+seed);
  c.translate(size/2,size/2); c.scale(size/216,size/216);
  disc(c,-1.2,1,101,p.secondary); disc(c,1,0,101,p.rim);
  c.save(); c.beginPath(); c.arc(0,0,100,0,TAU); c.clip();
  disc(c,0,0,101,p.accent);
  c.rotate(-.39-seed*.05);
  // Wind-bent coastlines; fine stripes with longer strokes in the interior.
  for(let i=0;i<61;i++) {
    const y=rand()*189-94,x=rand()*160-100,w=15+rand()*106;
    c.fillStyle=i%4 ? p.ocean+'50' : p.rim+'85';
    c.beginPath(); c.moveTo(x,y);
    c.bezierCurveTo(x+w*.32,y+11,x+w*.57,y-5,x+w,y-7);
    c.bezierCurveTo(x+w*.7,y-6+rand()*10,x+w*.3,y+7+rand()*6,x,y); c.fill();
  }
  for(let i=0;i<27;i++) {
    const x=rand()*176-88, y=rand()*180-90, r=2+rand()**3*16;
    c.save(); c.translate(x,y); c.rotate(.56+Math.atan2(y,x)*.25); c.scale(1,.72);
    disc(c,0,.9,r,p.rim+'90'); disc(c,0,0,r,p.ocean+'b0');
    disc(c,-.5,-r*.21,r*.82,p.accent+'b6');
    arc(c,0,0,r+2,p.ocean+'5e',.45,.2,1.9);
    c.restore();
  }
  // Ink terminator: offset eclipse, a darker half-tone shadow and a thin rim.
  c.beginPath(); c.arc(37,55,105,0,TAU); c.fillStyle=p.ocean+'bd'; c.fill();
  c.beginPath(); c.arc(50,60,99,0,TAU); c.fillStyle=p.shadow+'e8'; c.fill();
  for(let y=-102;y<102;y+=2.8) for(let x=-102;x<102;x+=2.8) {
    const d=Math.hypot(x-50,y-60);
    if (d>124 && y<-54) continue;
    const r = d<99 ? .97+.3*Math.sin(x*.045) : Math.max(.19,1.42-(d-99)*.049);
    disc(c,x,y,r,d<99 ? ink+'9b' : p.shadow+'91');
  }
  for(let i=0;i<1100;i++) {
    const x=rand()*204-102,y=rand()*204-102;
    c.fillStyle=i%5===0 ? cream+'75' : ink+'4e';
    c.fillRect(x,y,rand()*.8+.18,rand()*.5+.25);
  }
  for(let i=0;i<42;i++) {
    const x=rand()*165-100,y=rand()*200-100;
    rule(c,x,y,x+rand()*26,y+.1,p.rim+'5c',.23+rand()*.38);
  }
  arc(c,0,0,98,p.rim,.66,2.8,5.74);
  arc(c,0,0,99,cream,1.9,3.14,5.0);
  arc(c,0,0,96,p.accent,1.1,.5,2.3);
  c.restore();
  return canvas;
}
// A folded triangular postal glider. Its gold registration dot and airmail
// checkers stay on the near wing as the craft banks.
function glider(c,x,y,ang,s,t,accent=coral,thrust=1) {
  c.save(); c.translate(x,y); c.rotate(ang); c.scale(s,s); c.lineJoin='round';
  const length=thrust*(19+2.4*Math.sin(t*35));
  shape(c,coral,[-11,-7,-11,7,-19-length,2,-23,0,-28-length,-3]);
  shape(c,gold,[-13,-5,-13,5,-20-length*.56,1,-18,0,-20-length*.9,-2]);
  shape(c,cream,[-17,-3,-17,3,-31,0]);
  shape(c,cream,[-29,-25,40,0,-29,25,-19,1],ink,3.1);
  shape(c,'#ffffff',[-29,-25,40,0,-16,-5]);
  shape(c,'#769dbb',[-29,-25,-4,-10,-16,-5,-19,1]);
  shape(c,'#2c5078',[-19,1,-16,-5,40,0,-17,5]);
  shape(c,'#8ac3c8',[-19,1,15,2,-29,25]);
  shape(c,'#40768b',[-19,1,-10,4,-29,25]);
  shape(c,cream,[-29,25,-8,4,40,0],ink,.8);
  shape(c,'#ffffff',[-29,25,-8,4,7,3]);
  shape(c,accent,[-27,24,-22,19,9,10]);
  shape(c,accent,[-29,-25,-17,-21,-9,-13,-20,-17]);
  shape(c,ink,[-22,-16,-16,-14,-10,-9,-16,-10]);
  shape(c,cream,[-25,-2,-14,-6,33,0,-14,4,-25,2],ink,1.4);
  shape(c,gold,[-25,-1,5,-1,-18,2,-25,2]);
  shape(c,ink,[-7,-2,1,-3,12,-.5,2,1,-7,1]);
  shape(c,aqua,[-6,-1,1,-2,7,-.7,-4,-.3]);
  shape(c,coral,[-24,-2,-20,-3,-20,3,-24,2]);
  if(s>.73) {
    for(let i=0;i<4;i++) {
      const a=-13+i*4.5,b=13-i*1.65;
      shape(c,i%2?ink:coral,[a,b,a+2.9,b-1,a+4,b-3.5,a+1,b-2.5]);
    }
    disc(c,-1,-7.9,2.5,ink);disc(c,-1,-7.9,1.6,gold);
    rule(c,7,-6,17,-3.5,ink,.6);
    rule(c,-9,5.3,19,1.9,'#e6af66',.54);
    rule(c,-15,-3.8,-8,-3.5,coral,.95);
  }
  c.restore();
}
function skyPlate(src,width,height,p,hero) {
  const w=width,h=height, m=Math.min(w,h),rand=rnd(840);
  const paper=surface(src,w,h),c=paper.getContext('2d');
  const fill=c.createLinearGradient(0,0,0,h);
  fill.addColorStop(0,p.sky);fill.addColorStop(.58,p.dark);fill.addColorStop(1,p.sky);
  c.fillStyle=fill;c.fillRect(0,0,w,h);
  halo(c,w*.68,h*.49,m*1.07,p.mist+(hero?'b9':'68'));
  halo(c,w*.13,h*.73,m*.65,p.ocean+(hero?'61':'23'));
  // Print impression, cached in a small tile to avoid reading the main canvas.
  const tex=surface(src,196,196), g=tex.getContext('2d'), im=g.createImageData(196,196);
  for(let i=0;i<im.data.length;i+=4) {
    const value=rand()<.5?0:245;
    im.data[i]=im.data[i+1]=im.data[i+2]=value;
    im.data[i+3]=rand()*(hero?23:16);
  }
  g.putImageData(im,0,0);c.fillStyle=c.createPattern(tex,'repeat');c.fillRect(0,0,w,h);
  c.save();c.translate(w*.75,h*.75); c.rotate(-.47);
  for(let i=0;i<120;i++) {
    const x=(rand()-.6)*w*2,y=(rand()-.65)*h*1.8;
    if(i%4===0)rule(c,x,y,x+rand()*m*.3,y,p.secondary+'27',.6);
    else rule(c,x,y,x+rand()*m*.13,y,cream+'1c',.65);
  }
  c.restore();
  const n=Math.min(2200,Math.ceil(w*h/900));
  for(let i=0;i<n;i++) {
    const x=rand()*w,y=rand()*h;
    const r=m*.0028*(.17+rand()**4);
    c.globalAlpha=.22+rand()*.64;
    disc(c,x,y,Math.max(.45,r),i%4?cream:p.secondary);
  }
  c.globalAlpha=1;
  return paper;
}
function drawMapLines(c,x,y,r,col) {
  c.save(); c.translate(x,y); c.rotate(-.41);
  c.setLineDash([r*.018,r*.045]);oval(c,r*1.99,r*.78,0,TAU,col+'61',.75);
  c.setLineDash([]);oval(c,r*2.17,r*.87,0,TAU,col+'43',.55);
  for(let a=-1.41;a<.15;a+=.035){
    const s=Math.cos(a),d=Math.sin(a);
    rule(c,s*2.17*r,d*.87*r,s*2.20*r,d*.9*r,col+'77',.65);
  }
  c.restore();
}
function drawHero(c,world,moon,moon2,t) {
  const {w,h}=world,wide=w/h>1.05;
  const d=Math.min(w,h), x=w*(wide?.68:.575), y=h*(wide?.49:.53);
  const r=Math.min(d*(wide?.34:.375),h*.184+(wide?h*.16:0));
  const mx=x+r*.22,my=y+r*.13;
  c.save(); c.translate(mx,my); c.scale(r/100,r/100);
  halo(c,0,0,162,coral+'78');
  drawMapLines(c,0,0,100,cream);
  c.save();c.rotate(-.36);
  oval(c,158,36,PI,TAU,aqua,2.3);
  oval(c,150,33,PI,TAU,cream,1.4);
  oval(c,141,33,PI,TAU,gold,4.5);
  c.restore();
  c.drawImage(moon,-108,-108,216,216);
  c.save();c.rotate(-.36);
  oval(c,158,36,0,PI,aqua,2.3);
  oval(c,150,33,0,PI,cream,1.4);
  oval(c,141,33,0,PI,gold,4.5);
  oval(c,146,32,.13,2.16,cream,.65);
  c.restore();
  c.drawImage(moon2,-151,69,46,46);
  // The post route sweeps through the foreground; lines meet at the nozzle.
  const sx=-20+2.5*Math.sin(t*1.32), sy=-14+2.7*Math.sin(t*1.33+.56);
  const a=-.61+.032*Math.sin(t*1.3), ship=1.65;
  const tx=sx-21*ship*Math.cos(a),ty=sy-21*ship*Math.sin(a);
  for(const [dy,width,color] of [[3,28,ink],[0,24,coral],[0,14,gold],[0,6,cream],[-19,1,cream],[20,1.5,coral]]) {
    c.beginPath();c.moveTo(-360,148+dy); c.bezierCurveTo(-243,20+dy,-148,93+dy,tx,ty+dy*.5);
    c.strokeStyle=color;c.lineWidth=width; c.stroke();
  }
  const rand=rnd(5304);
  for(let i=0;i<90;i++) {
    const progress=wrap(rand()+t*(.2+rand()*.45),1);
    const xx=tx-progress*226, yy=ty+73*(1-Math.exp(-progress*2.3))+(rand()-.5)*(22+progress*64);
    const length=rand()*16;
    rule(c,xx,yy,xx-length,yy+length*(1-progress)*.6,[cream,gold,coral,aqua][i%4],.25+rand()*1.32);
  }
  c.globalCompositeOperation='lighter';
  halo(c,tx-16,ty+9,35,coral+'b5');
  c.globalCompositeOperation='source-over';
  glider(c,sx,sy,a,ship,t,coral);
  c.save(); c.translate(sx,sy); c.rotate(a);
  for (const [xx,yy,len] of [[-95,-31,46],[-120,-42,72],[-53,-47,22],[-77,48,53],[-135,55,27],[-7,40,9]]) {
    rule(c,xx,yy,xx-len,yy,cream+'a8',.6);
  }
  c.restore();
  // Satellite and fast-moving dust echo the tiny game's flight direction.
  for(const [xx,yy,rr] of [[69,-108,4],[-96,-57,3],[76,93,5],[-10,112,3],[34,-118,1.4],[-130,-38,2]]) {
    star(c,xx,yy,rr*(1+.16*Math.sin(t*2+xx)),cream);
  }
  c.restore();
}

function drawGate(c,g,t,col) {
  const r=g.r,hot=g.ready, wire=hot?gold:col;
  c.save(); c.translate(g.x,g.y); c.rotate(g.angle+PI/2);
  if (hot) {
    halo(c,0,0,r*1.64,gold+'61');
    c.fillStyle=gold+'33'; c.fillRect(-r,-7,2*r,14);
  }
  c.scale(1,.28);
  arc(c,0,0,r,ink,13);
  arc(c,0,0,r,wire,hot?9:6);
  arc(c,0,0,r,cream,hot?2.8:1.8,.4,PI-.4);
  c.scale(1,1/.28);
  c.setLineDash([1,4]);rule(c,-r,0,r,0,wire,1.4); c.setLineDash([]);
  for (const sign of [-1,1]) {
    c.save();c.translate(sign*r,0);
    shape(c,ink,[-4,-9,4,-9,6,0,4,9,-4,9,-6,0],wire,1.2);
    rule(c,-3,-3,3,-3,wire,2); rule(c,-3,3,3,3,wire,2);
    halo(c,0,0,14,wire+'80');
    c.restore();
  }
  if(hot) star(c,(g.perfect?0:Math.sin(t*2.2)*r*.15),0,5+(g.perfect?2:0),cream);
  else arc(c,0,0,2.4,wire,1.15);
  c.restore();
}

function drawOrbit(c,s,node,p,t) {
  const orb=s.orbit, r=node.orbitR||orb?.r||node.r*1.95;
  const col=orb?.ready ? gold : p.secondary;
  const pulse=1+Math.sin(t*5)*.018;
  if (orb) {
    arc(c,node.x,node.y,r,ink,5);
    arc(c,node.x,node.y,r,col+'87',1.35);
    if(Number.isFinite(orb.goodMin)&&Number.isFinite(orb.goodMax)){
      const a=orb.goodMin,b=orb.goodMax;
      arc(c,node.x,node.y,r,gold+'49',12,a,b);
      arc(c,node.x,node.y,r,gold,orb.ready?5:3.75,a,b);
      for(const ang of [a,b]) {
        const xx=Math.cos(ang),yy=Math.sin(ang);
        rule(c,node.x+(r-7)*xx,node.y+(r-7)*yy,node.x+(r+7)*xx,node.y+(r+7)*yy,cream,1.4);
      }
    }
    const x=s.player.x, y=s.player.y;
    rule(c,node.x,node.y,x,y,col+'c0',1.5);
    arc(c,node.x,node.y,r+5,col+'92',1,orb.angle-.095,orb.angle+.095);
    const dx=orb.aimX-x,dy=orb.aimY-y, d=Math.hypot(dx,dy);
    for (let n=15+wrap(t*32,8);n<d;n+=8) {
      disc(c,x+dx*n/d,y+dy*n/d,orb.ready?2.3:1.5,orb.ready?gold:cream+'db');
    }
    if(orb.ready) {
      halo(c,x,y,43,gold+'91');
      arc(c,orb.aimX,orb.aimY,5.5*pulse,cream,1.3);
    }
  } else {
    c.setLineDash([3,4]); arc(c,node.x,node.y,r,col+'ac',1.3); c.setLineDash([]);
    if (s.canLatch) {
      rule(c,node.x,node.y,s.player.x,s.player.y,col+'9e',1.25);
      arc(c,node.x,node.y,r*pulse,col,2.2);
      arc(c,node.x,node.y,r*(1+wrap(t,1)*.35),col+alphaHex(1-wrap(t,1)),1.4);
    }
    for(let j=0;j<4;j++){
      const a=t*.47+j*PI/2;
      arc(c,node.x,node.y,r,col,2.8,a,a+.18);
    }
  }
}
function alphaHex(alpha) {return Math.round(clamp(alpha,0,1)*255).toString(16).padStart(2,'0');}
function asteroid(c,a,t) {
  c.save(); c.translate(a.x,a.y); c.rotate(t*.48+Number(a.id||0)); c.scale(a.r/12,a.r/12);
  halo(c,0,0,24,'#ff482962');
  shape(c,'#602644',[-11,-4,-5,-11,5,-10,12,-2,9,7,-1,12,-11,7],coral,2);
  shape(c,'#ca4855',[-11,-4,-5,-11,5,-10,-3,-4,-11,7]);
  disc(c,2,3,3.6,ink);disc(c,5,-4,1.75,ink);
  arc(c,0,0,15,coral,1.3,0,1);
  arc(c,0,0,15,coral,1.3,PI,PI+1);
  c.restore();
}
function drawBurst(c,ev,age,p) {
  const large=ev.type==='perfect'||ev.type==='delivery'||ev.type==='damage';
  const col=ev.type==='damage'||ev.type==='miss'?coral:
            ev.type==='latch'||ev.type==='graze'?p.secondary:gold;
  const rate=large?.55:.33, f=age/rate;
  if(f<0||f>=1)return;
  c.save(); c.translate(ev.x,ev.y); c.globalAlpha=1-f;
  const r=(large?54:25)*(1-(1-f)**3);
  arc(c,0,0,r+3,col,1.4+2*(1-f));
  if(large) {
    halo(c,0,0,58,col+'9e');
    arc(c,0,0,r*.77+3,cream,1);
  }
  // Torn pieces of a stamp, not just a particle halo.
  const rand=rnd(ev.id*194);
  for(let i=0;i<(large?22:8);i++){
    const a=rand()*TAU, dd=r*(.65+rand()*.83);
    c.save(); c.translate(Math.cos(a)*dd,Math.sin(a)*dd+f*f*8);
    c.rotate(a+f*rand()*7);
    c.fillStyle=i%3===2?cream:col;
    c.fillRect(-2,-1,rand()*6+2,rand()*2+1);
    c.restore();
  }
  c.restore();
}
function drawRibbon(c,path,time,accent) {
  if(path.length<2)return;
  c.save();c.lineCap='round';
  for(let i=1;i<path.length;i++) {
    const a=path[i-1], b=path[i],q=clamp(1-(time-a.t)/.45,0,1);
    if(q<=0) continue;
    c.globalAlpha=q*.85;
    rule(c,a.x,a.y,b.x,b.y,accent,1+q*7);
    c.globalAlpha=q*q;
    rule(c,a.x,a.y,b.x,b.y,gold,.5+q*3.5);
    if(q>.67)rule(c,a.x,a.y,b.x,b.y,cream,1.1);
  }
  c.restore();
}
export function createRenderer(canvas) {
  const c=canvas.getContext('2d',{alpha:false});
  let key='',paper,moons=[],skyW=0,skyH=0,scale=1,run=null,trail=[],last=-1;
  const starRandom=rnd(375);
  const dust=Array.from({length:70},()=>[starRandom(),starRandom(),starRandom(),starRandom()]);
  let prevW=0,prevH=0;
  function draw(s, opts={}) {
    const w=Math.round(canvas.clientWidth || canvas.width), h=Math.round(canvas.clientHeight || canvas.height);
    if(!w || !h) return;
    const dpr=Math.min(2,globalThis.devicePixelRatio||1,2304/Math.max(w,h));
    const cw=Math.round(w*dpr), ch=Math.round(h*dpr), hero=s.phase==='title';
    const reduced=!!opts.reducedMotion;
    const t=reduced?0:(hero?(opts.timestamp??performance.now())*.001:s.time);
    const sec=hero?1:clamp(s.sector||1,1,3), p=plates[sec-1];
    if(cw!==prevW||ch!==prevH) {
      canvas.width=prevW=cw;canvas.height=prevH=ch;
      scale=Math.min(w/360,h/620);
      skyW=w/scale;skyH=h/scale;
    }
    const nextKey=[cw,ch,hero,sec].join('/');
    if(key!==nextKey) {
      key=nextKey;
      paper=skyPlate(canvas,cw,ch,p,hero);
      if (!moons[sec-1]) moons[sec-1]=makeMoon(canvas,p,sec-1,sec===1?640:320);
      if (!moons[sec%3]) moons[sec%3]=makeMoon(canvas,plates[sec%3],sec%3,sec%3===0?640:320);
    }
    c.setTransform(1,0,0,1,0,0);
    c.drawImage(paper,0,0);
    c.setTransform(cw/w,0,0,ch/h,0,0);
    const cam=s.cameraY??0;
    for(let i=0;i<dust.length;i++) {
      const [u,v,k,a]=dust[i],x=u*w,y=wrap(v*h-cam*scale*(.08+k*.27),h);
      const r=(hero?Math.min(w,h)/390:scale)*(.55+k*.9)*(.94+.25*Math.sin(a*TAU+t*1.6));
      if(i%7===0) star(c,x,y,2.3*r,(i%2?cream:p.secondary)+'cf');
      else disc(c,x,y,r,(i%2?cream:p.secondary)+'af');
    }
    if(hero) {
      drawHero(c,{w,h},moons[0],moons[1],t);
      return;
    }
    c.setTransform(cw/skyW,0,0,ch/skyH,cw/2-180*cw/skyW,ch/2-310*ch/skyH);
    // Distant atlas crescents stay in the margins on wide screens.
    const side=(skyW-360)*.5;
    if(side>18) {
      c.save();c.globalAlpha=.38;
      for(const sign of [-1,1]) {
        const rr=Math.min(244,side*.87);
        const x=180+sign*(180+side+rr*.24),y=sign===1?452:150;
        drawMapLines(c,x,y,rr,cream);
        c.drawImage(moons[sign===1?sec-1:sec%3],x-rr,y-rr,rr*2,rr*2);
      }
      c.restore();
    }
    c.translate(0,-cam);
    const ship=s.player;
    if (run!==s.runId||last>s.time) {trail=[];last=-1;run=s.runId;}
    if (s.time>last && !reduced) {
      const prev=trail.at(-1);
      if (prev&&Math.hypot(prev.x-ship.x,prev.y-ship.y)>48) trail=[];
      trail.push({x:ship.x,y:ship.y,t:s.time});
      while(trail.length>38||trail[0].t<s.time-.45)trail.shift();
      last=s.time;
    }
    const nodes=s.nodes||[];
    for (const m of nodes) {
      if(m.y<cam-140||m.y>cam+745)continue;
      const active=m.id===s.targetId;
      if (active) drawOrbit(c,s,m,p,t);
      const r=m.r*1.08;
      c.save(); c.translate(m.x,m.y);
      if(active) halo(c,0,0,r*1.95,p.accent+'88');
      else { c.globalAlpha=.69; arc(c,0,0,m.orbitR||m.r*2,p.secondary+'81',1); }
      c.rotate(Math.sin(Number(m.id)||0)*.5);
      c.drawImage(moons[active?sec-1:sec%3],-r,-r,2*r,2*r);
      c.restore();
    }
    if (s.gate) drawGate(c,s.gate,t,p.secondary);
    for(const a of s.hazards||[]) asteroid(c,a,t);
    for(const a of s.sparks||[]) {
      const r=clamp(a.r||5,4,7);
      halo(c,a.x,a.y,r*2.1,gold+'61');
      star(c,a.x,a.y,r*(.93+.13*Math.sin(t*5+a.x)),gold);
      disc(c,a.x,a.y,r*.31,cream);
    }
    if (!reduced) drawRibbon(c,trail,s.time,p.accent);
    for(const ev of s.events||[]) {
      if(!reduced && s.time-ev.time<.56 && Number.isFinite(ev.x) && Number.isFinite(ev.y) &&
        ['latch','release','delivery','perfect','miss','graze','spark','damage'].includes(ev.type))
        drawBurst(c,ev,s.time-ev.time,p);
    }
    if(s.invuln>0) {
      halo(c,ship.x,ship.y,36,coral+'83');
      arc(c,ship.x,ship.y,20,coral,1.9);
    }
    const heading=ship.angle??Math.atan2(ship.vy,ship.vx);
    const shipScale=.52; // 36-world-unit silhouette, with outlined paper folds
    glider(c,ship.x,ship.y,heading,shipScale,t,coral,s.orbit?.ready?1.55:.8);
    c.setTransform(1,0,0,1,0,0);
  }
  return {draw};
}
