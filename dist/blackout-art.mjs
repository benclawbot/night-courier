// Original illustrated plates for Night Courier / Blackout Run.
// Screen-space effects follow simulation time, so pause also freezes the print.
const W=360, H=560, TAU=2*Math.PI;
const ink='#070f28', paper='#fff6cf', ice='#6afcff', gold='#ffbd35', red='#ff4f46';
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(n,b));
const random=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);

function surface(src,w,h,paint) {
  const cv=src.ownerDocument?.createElement('canvas') ?? new OffscreenCanvas(w,h);
  cv.width=w; cv.height=h;
  paint(cv.getContext('2d'));
  return cv;
}
function poly(c,color,pts,edge,width=1) {
  c.beginPath(); c.moveTo(pts[0],pts[1]);
  for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
  c.closePath(); c.fillStyle=color; c.fill();
  if(edge){ c.strokeStyle=edge;c.lineWidth=width;c.stroke(); }
}
function dot(c,x,y,r,color) {
  c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=color;c.fill();
}
function rect(c,x,y,w,h,color) {
  c.fillStyle=color;c.fillRect(x,y,w,h);
}
function ring(c,x,y,r,color,w=1,a=0,b=TAU) {
  c.beginPath();c.arc(x,y,r,a,b);c.lineWidth=w;c.strokeStyle=color;c.stroke();
}
function line(c,x,y,u,v,color,width=1) {
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
function gleam(c,x,y,r,color) {
  poly(c,color,[x-r,y,x-.2*r,y-.23*r,x,y-1.5*r,x+.2*r,y-.23*r,x+r,y,x+.2*r,y+.23*r,x,y+1.5*r,x-.2*r,y+.23*r]);
}
function glow(c,x,y,r,col) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');
  rect(c,x-r,y-r,r*2,r*2,g);
}
function label(c,x,y,text,col,size) {
  c.font='900 '+size+'px "Arial Black", system-ui, "DejaVu Sans", sans-serif';
  c.textAlign='center';c.textBaseline='middle';c.fillStyle=col;c.fillText(text,x,y);
}

// Large-format planet with atmospheric rim, drifting ink bands and night-side lights.
function planet(c,rand,p) {
  c.save(); c.translate(358,533); c.rotate(-.66);
  const r=160;
  glow(c,0,0,r+44,p[3]+'a0');
  ring(c,0,0,r+17,p[3]+'44',.65);
  ring(c,0,0,r+12,p[3]+'66',1.5,3.1,5.4);
  ring(c,0,0,r+1,p[3]+'8f',2.5);
  c.beginPath();c.arc(0,0,r,0,TAU);c.clip();
  const g=c.createLinearGradient(0,-r,0,27);
  g.addColorStop(0,p[3]); g.addColorStop(.08,p[2]); g.addColorStop(.65,p[0]);g.addColorStop(1,ink);
  rect(c,-r,-r,2*r,2*r,g);
  for(let i=0;i<150;i++){
    const y=-r+rand()*185,x=-r+rand()*230;
    c.strokeStyle=rand()<.44?'#050d2a44':p[3]+'27';
    c.lineWidth=.3+rand()**3*7;
    c.beginPath(); c.moveTo(x,y); c.bezierCurveTo(x+10,y+6,x+27,y-10,x+25+rand()*125,y-rand()*10); c.stroke();
  }
  dot(c,18,39,r,'#06132dac');ring(c,18,39,r,'#030c2966',8);
  for(let i=0;i<290;i++){
    const x=rand()*2*r-r,y=rand()*r-r;
    if(Math.hypot(x-18,y-39)<r && Math.sin(.08*x)*Math.cos(.08*y)>.18) {
      rect(c,x,y,1.4,.6,'#ffc88cb5');rect(c,x+2.5,y+.4,.5,.5,'#ff7d5155');
    }
  }
  for(let x=-340;x<300;x+=2.4) line(c,x,-r,x+115,r,'#010c2970',.65);
  c.restore();
}

// Sectional observation gantry. Fine details live exclusively on the cached plate.
function gantry(c,r,p,rand) {
  ring(c,0,0,r,ink,12);
  ring(c,0,0,r+4,p[3]+'58',1);
  ring(c,0,0,r-3,p[3]+'33',2.4);
  c.save(); c.rotate(-.33);
  for(let i=0;i<60;i++){
    c.rotate(TAU/60);
    rect(c,-6,-r-2,12,4,p[1]+'80');rect(c,5,-r-2,.7,4,p[3]+'77');
    if(i%5!==0)continue;
    const lit=rand()<.4?'#ff8d65':'#9cefff';
    poly(c,'#09122b',[-19,-r-6,-12,-r-11,15,-r-11,19,-r-6,19,-r+5,11,-r+9,-13,-r+9,-19,-r+3],p[3]+'61',.7);
    rect(c,-14,-r-6,27,3,p[2]);
    for(let j=-13;j<13;j+=3.1)rect(c,j,-r-6,1.1,2.8,ink);
    rect(c,-11,-r+3,17,.7,p[1]); rect(c,9,-r+1,4,1.5,lit+'9c');
    if(i%15!==0) continue;
    rect(c,-6,-r-24,13,15,ink);rect(c,-4,-r-23,9,14,p[2]);
    for(let j=0;j<4;j++)rect(c,-3,-r-21+j*3,8,1.3,ink);
    line(c,0,-r-17,0,-r-37,p[3]+'88',.9);
    dot(c,0,-r-37,1,lit);glow(c,0,-r-37,5,lit+'80');
  }
  c.restore();
}
const inks=[
  ['#0a112d','#2a4872','#652f59','#ff9560'],
  ['#130f30','#514285','#344e84','#66cdde'],
  ['#140d20','#69395a','#5b3866','#ffad58'],
  ['#0c1429','#2b567b','#453879','#afa3ff']
];
function press(canvas,w,h,room){
  const p=inks[(room-1)%inks.length], rand=random(187+room);
  return surface(canvas,w,h,c=>{
    c.scale(w/W,h/H);rect(c,0,0,W,H,p[0]);
    glow(c,97,128,270,p[1]+'a5');glow(c,344,463,380,p[2]+'d8');
    c.save(); c.rotate(-.37); for(let j=0;j<48;j++) {
      const x=-230+rand()*470,y=rand()*760;
      line(c,x,y,x+rand()*100,y,p[3]+'19',.4);
    } c.restore();
    for(let i=0;i<655;i++){
      const x=rand()*W,y=rand()*H,r=.3+rand()**6;
      if(i%31===0)gleam(c,x,y,1.2+r,'#e0f9ffbb');
      else dot(c,x,y,r*.64,i%6===0?'#ffcfa6b0':'#b5dfff8a');
    }
    planet(c,rand,p);
    c.save(); c.translate(180,260);
    // Tempered tiles under the wake give a fixed visual reference for steering.
    c.save(); c.beginPath(); c.arc(0,0,198,0,TAU); c.clip();
    c.rotate(.44);
    for(let x=-216;x<216;x+=36) for(let y=-216;y<216;y+=36){
      poly(c,rand()>.5?'#0d142b1a':'#63799e09',
        [x+3,y,x+36,y,x+36,y+33,x+33,y+36,x,y+36,x,y+3],'#b0caff10',.68);
      line(c,x+1,y+3,x+3,y+1,'#d7e5ff45',.85);
      if(rand()<.25) for(let n=0;n<3;n++)line(c,x+22+3*n,y+32,x+25+3*n,y+29,'#a4d5ff2d',1.15);
    }
    c.restore();
    for(let i=1;i<=9;i++)ring(c,0,0,36*i,'#92d6fa24',.48);
    for(let j=0;j<72;j++){
      c.rotate(TAU/72);
      if(j%6===0)line(c,0,-23,0,-318,'#9eccfe15',.66);
      line(c,0,-144,0,j%6?-141:-136,'#a0d2ef51',.7);
      line(c,0,-71,0,-74,'#a0d2ef3d',.8);
    }
    gantry(c,202,p,rand);
    c.restore();
    c.save(); c.translate(-19,12);c.rotate(-.56); c.scale(1,.42);
    for(let i=0;i<4;i++)ring(c,0,0,114+i*4,p[3]+'58',i===1?4:1);
    c.restore();
    dot(c,0,0,76,ink);ring(c,0,0,76,p[3]+'8c',1.5);
    for(let i=0;i<44;i++)ring(c,0,0,76-i*1.52,p[1]+'bc',.9,0,.3+1.22*i/42);
    glow(c,0,38,67,p[3]+'32');
    // Thin lettering plate: colored press dots rather than runtime noise.
    c.fillStyle='#0a092650';
    for(let y=0;y<H;y+=3.1)for(let x=(y%5);x<W;x+=3.1) {
      const r=.35+.72*rand();
      c.fillRect(x,y,r,r);
    }
    for(const side of [0,1]){
      c.save(); if(side){c.translate(W,H); c.rotate(Math.PI);}
      rect(c,0,0,1.5,H,'#7290bb70');
      for(let j=0;j<H;j+=14)rect(c,0,j,j%70?3:7,.9,'#a5d8ff72');
      for(let j=0;j<14;j++)line(c,6+j*6,0,1+j*6,5,p[3]+'9a',2);
      line(c,4,39,4,6,p[3]+'aa'); c.restore();
    }
  });
}

// Raised aperture. An open lock moves its eight beveled shutters out of the way.
function vault(c,e,t,amount,s,reduced) {
  if(!e)return;
  const col=e.open?ice:'#c0cbe5', r=e.r||29;
  c.save(); c.translate(e.x,e.y); c.scale(r/29,r/29);
  if(e.open) {
    const q=reduced?.5:(t*.85)%1;
    glow(c,0,0,56,'#27e9fd9f');
    c.save();c.globalAlpha=1-q;ring(c,0,0,31+q*15,ice,2-.8*q);c.restore();
  }
  dot(c,0,2,35,ink); ring(c,0,0,32,'#485775',2);
  ring(c,0,0,28,'#293955',4);dot(c,0,0,26,e.open?'#082245':'#0e1934');
  c.save(); c.rotate(.29*amount);
  for(let i=0;i<8;i++) {
    c.rotate(TAU/8);
    const y=-11-10*amount;
    poly(c,i%2?'#445874':'#384c66',[-11,-26,10.75,-26,4.5,y,-4.5,y],ink,.95);
    line(c,-4.5,y,4.5,y,col,.75);line(c,-9,-24,7,-24,'#77839a',.7);
    dot(c,-5,-27,1,ink); dot(c,-5,-27,.45,col);
  } c.restore();
  ring(c,0,0,29,col,1.1);
  for(let i=0;i<3;i++){
    const a=TAU*i/3-Math.PI/2;
    ring(c,0,0,32.5,s.cargo>i?(e.open?col:gold):'#506080',3,a+.075,a+TAU/3-.075);
  }
  if(e.open){
    for(let i=0;i<3;i++) {
      const y=-13+(i*9+(reduced?0:27-(t*22)%27))%27;
      c.globalAlpha=(1-Math.abs(y)/16)*.92;
      poly(c,ice,[-9,y,-9,y+4,0,y,9,y+4,9,y,0,y-5]);
    }
    c.globalAlpha=1;
  } else {
    ring(c,0,-5,4.3,paper,2.25,Math.PI,TAU);
    rect(c,-5.4,-5.5,2.2,4,paper);rect(c,3.2,-5.5,2.2,4,paper);
    rect(c,-7,-3.7,14,10.5,paper); dot(c,0,0,1.8,ink);rect(c,-1,0,2,4,ink);
  }
  const text=e.open?'BANK':Math.max(0,3-s.cargo)+' TO OPEN';
  const w=e.open?20:29;
  poly(c,e.open?ice:ink,[-w+2,24,w,24,w-2,38,-w,38],col,.8);
  label(c,0,31,text,e.open?ink:paper,e.open?10:8.8);
  c.restore();
}
function gem(c) {
  glow(c,0,0,21,'#f79d25a6');
  poly(c,'#ff9c32',[0,-9.2,8.3,-4,8.3,4.3,0,9.4,-8.3,4.3,-8.3,-4],ink,2.1);
  poly(c,'#ffdd58',[0,-8.6,7.7,-4,7.7,4.2,0,8.7,-7.7,4.2,-7.7,-4],paper,1.15);
  poly(c,paper,[0,-8,7,-4,0,-1,-7,-4]);
  poly(c,'#e97f20',[.8,.4,7,-3.4,7,3.6,.8,7.5]);
  line(c,-4.5,-2.5,2.6,-6,'#ffb22a',1.3);
  line(c,-4,-2.7,-4,2.7,'#be6b2f',1.2);
  line(c,-3,-2.3,-3,2.8,'#fff8b5',.8);
}

function glider(c,p,t,reduced) {
  c.save();
  // Keep the illustrated wingtips on the page at the two hard x limits.
  c.translate(clamp(p.x,20,W-20),p.y);c.rotate(p.angle??-Math.PI/2);
  if(p.invuln>0||p.shield) {
    ring(c,0,0,20,p.shield?gold:paper,1.7);
    ring(c,0,0,23,ice,1.2,t*3,t*3+3);
    dot(c,0,0,20,p.shield?'#ffcc4935':'#aaffff37');
  }
  const thrust=Math.min(1,Math.hypot(p.vx??180,p.vy??0)/180);
  const burn=reduced?0:Math.sin(36*t)*3+(1-thrust)*8;
  if(!reduced&&thrust>.32)for(let i=0;i<5;i++){
    const u=(t*2.9+i*.628)%1,x=-6-u*34;
    const y=(i%2?1:-1)*(12+i*2.3-u*5);
    c.globalAlpha=(1-u)*thrust*.68;line(c,x,y,x-5-i,y+(i%2?-1:1),ice,.8);
  }
  c.globalAlpha=1;
  glow(c,-9,0,24,'#54eeff9f');
  poly(c,'#00a8ff',[-9,-5,-29+burn,0,-9,5]);
  poly(c,paper,[-9,-2.6,-22+burn*.6,0,-9,2.6]);
  poly(c,paper,[-14,-12,17,0,-14,12,-10,0],ink,3.3);
  poly(c,'#ffffff',[-14,-12,17,0,-8,-2]);
  poly(c,'#78abc4',[-14,-12,-4,-5,-8,-2,-10,0]);
  poly(c,'#5990ac',[-14,12,-10,0,15,0,-6,3]);
  poly(c,'#ffffff',[-14,12,-8,4,17,0]);
  poly(c,red,[-14,12,-10,7,.5,6]);
  poly(c,red,[-14,-12,-9,-7,1,-6]);
  poly(c,paper,[-10,-2.6,15,0,-10,2.6,-13,0],ink,.95);
  poly(c,ink,[-6,-1,-1,-1.5,5,.1,-2,1.45,-6,1]);line(c,-5,0,0,0,ice,.95);
  c.restore();
}
function threat(c,d,p,t,reduced) {
  const r=d.r||11;
  const course=d.target??p;
  const a=d.dash>0?Math.atan2(d.vy,d.vx):Math.atan2(course.y-d.y,course.x-d.x);
  if(d.windup>0&&d.target){
    c.save(); c.setLineDash([5,5]); c.lineDashOffset=-t*31;
    line(c,d.x,d.y,d.target.x,d.target.y,'#ff7a689f',2); c.restore();
  }
  c.save();c.translate(clamp(d.x,r+4,W-r-4),d.y);
  if(d.telegraph>0) {
    const q=clamp(d.telegraph,0,1);
    dot(c,0,0,17,'#b6124055');
    ring(c,0,0,19,'#ff4b4890',1.2);
    ring(c,0,0,19,reduced?red:'#ff7357',3,-1.57,-1.57+TAU*(1-q));
    for(let i=0;i<4;i++){
      c.rotate(TAU/4);
      const y=-15-(reduced?0:q*2);
      poly(c,red,[0,y,-4,y-5,4,y-5]);
    }
    poly(c,red,[0,-13,13,10,-13,10],ink,2);label(c,0,2,'!',ink,15);
    c.restore();return;
  }
  c.rotate(a); c.scale(r/11,r/11);
  glow(c,0,0,27,'#ff155797');
  const ram=d.kind==='ram', skater=d.kind==='skater';
  if(ram) {
    ring(c,0,0,16,'#ff5f59',1.9,1.9,4.4);
    for(const s of [-1,1])poly(c,red,[-7,12*s,7,13*s,13,6*s,4,9*s],ink,1);
  }
  if(skater)for(const s of [-1,1])line(c,-9,7*s,-21,10*s,'#fb5d9b',1.9);
  poly(c,skater?'#ff437e':red,[15,0,-10,-12,-7,-4,-11,0,-7,4,-10,12],ink,2.7);
  poly(c,'#a00a38',[14,0,-10,12,-7,4,-10,0]);
  poly(c,'#ffb380',[15,0,-10,-12,-4,-7]);
  poly(c,'#f4423c',[14,0,-10,12,-3,6]);
  poly(c,ink,[9,0,-6,-7,-2,-1,-6,7]);
  dot(c,0,0,3.8,ink);dot(c,.8,0,2.6,red);dot(c,1.2,0,1.55,'#fffbea');
  if(d.windup>0)ring(c,0,0,17,'#ffb5a1',1.7);
  c.restore();
}
function path(c,points,close=false) {
  c.beginPath();c.moveTo(points[0].x,points[0].y);
  for(let i=1;i<points.length;i++)c.lineTo(points[i].x,points[i].y);
  if(close)c.closePath();
}
function stroke(c,col,w) {c.lineWidth=w;c.strokeStyle=col;c.stroke();}
function tether(c,trail,p,t,reduced) {
  if(!trail||trail.length<2)return;
  c.save(); c.lineJoin='round';c.lineCap='round';
  path(c,trail);
  stroke(c,'#03172daa',10);stroke(c,'#00b8ff40',11);stroke(c,'#1fcdff80',7);
  stroke(c,'#3ce8ff',3.8);stroke(c,'#c5ffff',1.3);
  c.setLineDash([2,13]);c.lineDashOffset=t*28;stroke(c,'#ffffff',2.6);
  c.setLineDash([]);
  const tail=trail[0];
  let eligible=null, closest=54,back=0,area2=0;
  for(let i=trail.length-2;i>=0;i--){
    const q=trail[i], next=trail[i+1];back+=Math.hypot(next.x-q.x,next.y-q.y);
    area2+=(q.x-p.x)*(next.y-p.y)-(q.y-p.y)*(next.x-p.x);
    if(back<92)continue;
    const dist=Math.hypot(p.x-q.x,p.y-q.y);
    // A straight reversal cannot be banked: never light it as a valid loop.
    if(Math.abs(area2)<1280||Math.abs(area2)*TAU<.18*(back+dist)**2)continue;
    if(dist<closest){closest=dist;eligible=q;}
  }
  if(back>26){
    dot(c,tail.x,tail.y,6.8,ink);ring(c,tail.x,tail.y,5.5,ice,2.1);
    dot(c,tail.x,tail.y,2,'#fff');ring(c,tail.x,tail.y,9+Math.sin(t*6),'#82fafc88',1);
  }
  if(eligible){
    c.setLineDash([2,5]);c.lineDashOffset=-t*18;
    line(c,eligible.x,eligible.y,p.x,p.y,'#fff1b9',2.2);c.setLineDash([]);
    ring(c,eligible.x,eligible.y,9+(reduced?0:Math.sin(t*11)*2),gold,2);
    gleam(c,eligible.x,eligible.y,4,paper);
  }
  c.restore();
}
function stencil(c,loop,reduced) {
  if(!loop||loop.points?.length<3||loop.age>.76)return;
  const f=clamp(loop.age/.76);
  c.save();c.lineJoin='round';c.globalAlpha=(1-f)**1.5;
  path(c,loop.points,true);
  c.fillStyle=reduced?'#61edff44':f<.1?'#fffbd0af':'#16defca1';c.fill();
  stroke(c,'#3de4fe99',8);stroke(c,paper,2.4);c.clip();
  let minX=360,maxX=0,minY=560,maxY=0;
  for(const q of loop.points){
    minX=Math.min(minX,q.x);maxX=Math.max(maxX,q.x);
    minY=Math.min(minY,q.y);maxY=Math.max(maxY,q.y);
  }
  c.beginPath();const dy=maxY-minY;
  for(let x=minX;x<maxX+dy;x+=5){
    c.moveTo(x,maxY);c.lineTo(x-dy,minY);
  }
  stroke(c,'#bbfffba3',1.6);
  if(!reduced)rect(c,minX,minY-10+(dy+10)*f,maxX-minX,7,'#ffffffce');
  c.restore();
}
function burst(c,age,radius,qty,color) {
  for(let i=0;i<qty;i++){
    const a=i*2.4,d=radius*(1-(1-age)**3)*(.4+.6*(i*37%17)/17);
    const x=Math.cos(a)*d,y=Math.sin(a)*d;
    if(i%4===0)gleam(c,x,y,(1-age)*5.5,i%8?paper:color);
    else line(c,x,y,x*(.8+.17*age),y*(.8+.17*age),i%3?color:paper,(i%2+1)*1.25);
  }
}
function effects(c,fx,elapsed,s,chip,reduced) {
  const {type,x,y,value,items=[]}=fx;
  const bank=type==='bank', capture=type==='loop', hit=type==='hit', short=type==='short';
  const u=clamp(elapsed/(bank?1.25:capture?.88:short?.61:.44));
  if(u>=1||!Number.isFinite(x+y))return;
  const color=hit?red:bank||short||type==='snare'||type==='unlock'?ice:gold;
  c.save(); c.translate(x,y);
  c.globalAlpha=clamp((1-u)*2);
  if(!reduced) {
    const radius=bank?155:capture?90:short?49:hit?37:23;
    ring(c,0,0,4+radius*(1-(1-u)**2),color,2.4*(1-u));
    burst(c,u,radius*1.2,bank?46:capture?34:short?19:10,color);
    if(bank||capture){
      ring(c,0,0,9+radius*u,paper,1.5*(1-u));
      glow(c,0,0,42*(1-u),'#fff8b955');
      const f=Math.min(1,u*1.7)**2;
      if(f<1)for(const q of items) {
        const tx=q.x-x,ty=q.y-y;
        const dx=tx+(s.player.x-x-tx)*f+ty*Math.sin(f*Math.PI)*.34;
        const dy=ty+(s.player.y-y-ty)*f-tx*Math.sin(f*Math.PI)*.34;
        line(c,dx,dy,tx,ty,'#ffe579ae',2);
        const r=17-9*f;
        c.drawImage(chip,dx-r,dy-r,r*2,r*2);
      }
    }
  }
  if((capture&&value>0)||short||bank||(hit&&value>0)){
    const text=bank?'BANK  +$'+value:short?'SHORT!':hit?'−'+value:'+'+value;
    const size=bank?17:short?12:22;
    const yy=clamp(y-(reduced?22:9+32*u),15,H-16)-y;
    const gutter=bank?85:short?34:30;
    const xx=clamp(x,gutter,W-gutter)-x;
    c.translate(xx,yy);c.rotate(-.095);
    if(!reduced&&capture){const z=1+Math.sin(Math.min(1,u*3.4)*Math.PI)*.38;c.scale(z,z);}
    c.font='900 '+size+'px system-ui, "DejaVu Sans", sans-serif';c.lineJoin='round';
    c.textAlign='center';c.textBaseline='middle';c.strokeStyle=ink;c.lineWidth=5;
    c.strokeText(text,0,0);c.fillStyle=color;c.fillText(text,0,0);
  }
  c.restore();
}

function sampleTrail(t) {
  const path=[];
  const sweep=5.8+.3*Math.sin(t);
  for(let i=0;i<=70;i++){
    const a=Math.PI/2+i*sweep/70;
    path.push({x:180+67*Math.cos(a),y:250+64*Math.sin(a),angle:a+Math.PI*.5});
  }
  return path;
}
function heatLights(c,heat,t,damage) {
  c.save();
  for(let j=0;j<2;j++) {
    if(j){c.translate(W,H);c.rotate(Math.PI);}
    if(heat>.3 || damage>0){
      c.globalAlpha=clamp(damage+.45*(heat-.3)*(.9+.1*Math.cos(5*t)));
      const glow=c.createLinearGradient(0,0,39,0);
      glow.addColorStop(0,red);glow.addColorStop(1,red+'00');
      rect(c,0,0,39,H,glow);
    }
    c.globalAlpha=.88;
    for(let i=0;i<13;i++) {
      const y=339-i*10;
      poly(c,i<13*heat?red:'#405379',[1,y,5,y-3,5,y+3,1,y+6]);
    }
  }
  c.restore();
}

export function createBlackoutRenderer(canvas) {
  const c=canvas.getContext('2d',{alpha:false});
  const chip=surface(canvas,126,126,ctx=>{ctx.scale(3,3);ctx.translate(21,21);gem(ctx);});
  let current='', background, lastPhase, freezeTime=0;
  function map(clientX,clientY) {
    const rect=canvas.getBoundingClientRect();
    const scale=Math.min(rect.width/W,rect.height/H)||1;
    return {x:(clientX-rect.left-rect.width/2)/scale+W/2,y:(clientY-rect.top-rect.height/2)/scale+H/2};
  }
  function draw(s,{reducedMotion=false,timestamp=performance.now(),events=[]}={}) {
    const w=canvas.clientWidth||canvas.width,h=canvas.clientHeight||canvas.height;
    if(!w||!h)return;
    const dpr=Math.min(globalThis.devicePixelRatio||1,2,1800/Math.max(w,h));
    const width=Math.round(w*dpr),height=Math.round(h*dpr);
    const room=s.room||1;
    const zoom=Math.min(width/W,height/H);
    const key=width+':'+height+':'+room;
    if(current!==key){
      if(canvas.width!==width)canvas.width=width;
      if(canvas.height!==height)canvas.height=height;
      background=press(canvas,Math.round(W*zoom),Math.round(H*zoom),room);
      current=key;
    }
    if(lastPhase!==s.phase){lastPhase=s.phase;freezeTime=timestamp;}
    const title=s.phase==='title',reduced=reducedMotion;
    const now=(s.time||0)+(s.phase==='perk'||s.phase==='over'?Math.max(0,timestamp-freezeTime)*.001:0);
    const t=reduced?0:title?timestamp*.001:now;
    const trail=title?sampleTrail(t):s.trail;
    const p=title?trail.at(-1):s.player;
    const fx=s.events?.length?s.events:events;
    let damage=0,opened=1;
    for(const event of fx) {
      if(event.room&&event.room!==room) continue;
      if(event.type==='unlock')opened=clamp((now-event.time)*3.8);
      if(event.type==='hit')damage=clamp(1-(now-event.time)*2.4);
    }
    c.save(); c.setTransform(1,0,0,1,0,0);rect(c,0,0,width,height,ink);
    c.setTransform(zoom,0,0,zoom,(width-W*zoom)/2,(height-H*zoom)/2);
    c.beginPath();c.rect(0,0,W,H);c.clip();c.drawImage(background,0,0,W,H);
    c.lineJoin='round';c.lineCap='round';
    heatLights(c,s.heat||0,t,damage);
    vault(c,s.exit,t,s.exit?.open?(reduced?1:1-(1-opened)**3):0,s,reduced);
    stencil(c,s.loop,reduced);
    tether(c,trail,p,t,reduced);
    for(const q of s.loot||[]){
      const flicker=(t*.65+(Number(q.id)||0)*.618)%1;
      c.globalAlpha=q.cooldown>0?.6+.21*Math.sin(31*t):1;
      c.drawImage(chip,q.x-21,q.y-21,42,42);
      if(!reduced&&flicker<.24)gleam(c,q.x-4,q.y-6,4*Math.sin(Math.PI*flicker/.24),'#fffef0');
    }
    c.globalAlpha=1;
    for(const d of s.drones||[]) {
      if(d.stun>0){
        ring(c,d.x,d.y,d.r+5,'#4ee7ff50',1.7);
        ring(c,d.x,d.y,d.r+5,ice,2,-Math.PI*.5,TAU*clamp(d.stun/.75)-Math.PI*.5);
        c.globalAlpha=.43;
      }
      threat(c,d,p,t,reduced);c.globalAlpha=1;
      if(d.stun>0)poly(c,ice,[d.x-1,d.y-8,d.x-5,d.y+1,d.x,d.y+1,d.x-2,d.y+8,d.x+5,d.y-2,d.x+1,d.y-2,d.x+5,d.y-8],ink,1);
    }
    if(title)threat(c,{x:258,y:323,kind:'hunter',r:11},p,t,reduced);
    glider(c,p,t,reduced);
    for(const e of fx){
      const age=now-e.time;
      if(age<0||age>1.25||e.room&&e.room!==room)continue;
      switch(e.type){
        case 'hit':case 'shield':case 'loop':case 'pickup':case 'short':case 'snare':case 'bank':case 'unlock':
          effects(c,e,age,s,chip,reduced);
      }
    }
    c.restore();
  }
  return {draw,map};
}
