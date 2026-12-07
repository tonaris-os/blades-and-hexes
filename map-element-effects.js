import { getHeroRole } from './map-hero-roles.js';
import { heroHeadingOf, heroMotionFrame, paintHero } from './map-hero-art.js';

const PI=Math.PI, TAU=PI*2, clip=x=>Math.max(0,Math.min(1,x));
const mix=(a,b,t)=>a+(b-a)*t;
const round=x=>1-(1-clip(x))**3;
const palettes={
  fire:['#66241c','#f45d2b','#ffc352','#fff1bd'],
  ice:['#24517c','#59b7f0','#b4e8ff','#f2fcff'],
  thunder:['#42206e','#8d6df0','#8be8ff','#f9fbff'],
  wind:['#21554b','#5cab91','#b5e9ce','#effff1'],
  water:['#184672','#388fbc','#88d9f0','#f1ffff'],
  shadow:['#191a2a','#594b93','#bdaee8','#f0eaff'],
};
export function elementLook(e){
  if(e.id==='samurai-cast-8')return 'water';
  if(e.id==='ninja-cast-9')return 'wind';
  if(e.style==='ghost'&&e.role==='ninja')return 'shadow';
  if(['shuriken','smoke'].includes(e.style)&&e.role==='ninja')return e.style==='shuriken'?'wind':'shadow';
  if(e.style==='meteor'&&e.role==='mage'||e.style==='waves'&&e.role==='samurai'||e.style==='blast'&&e.role==='berserker')return 'fire';
  if(['blizzard','frostBolt','frostRing'].includes(e.style))return 'ice';
  if(e.style==='thunder'||e.style==='chainbolt')return 'thunder';
  if(e.style==='boomerang')return 'wind';
}
function ink(c,points,stroke,width=1,fill){
  c.beginPath();
  points.forEach(([x,y],i)=>c[i?'lineTo':'moveTo'](x,y));
  if(fill){c.closePath();c.fillStyle=fill;c.fill();}
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke();}
}
function arc(c,x,y,rx,ry,start,end,color,width,tilt=0){
  c.beginPath();c.ellipse(x,y,rx,ry,tilt,start,end);c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
function halo(c,x,y,r,color,alpha='70'){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color+alpha);g.addColorStop(.42,color+'31');g.addColorStop(1,color+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
function flame(c,x,y,tilt,scale,k){
  const p=palettes.fire;
  c.save();c.translate(x,y);c.rotate(tilt);c.scale(scale,scale);
  const g=c.createLinearGradient(-36,0,18,0);
  g.addColorStop(0,p[0]+'05');g.addColorStop(.30,p[0]);g.addColorStop(.56,p[1]);g.addColorStop(.81,p[2]);g.addColorStop(1,p[3]);
  c.beginPath();c.moveTo(15,0);
  c.bezierCurveTo(10,-8,-7,-13,-17,-8);
  c.bezierCurveTo(-29,-5-k*4,-36,-13,-49,-8);
  c.bezierCurveTo(-36,-4,-38,-2,-29,1);
  c.bezierCurveTo(-43,4,-43,8,-56,8);
  c.bezierCurveTo(-36,17,-22,8,-18,7);
  c.bezierCurveTo(-6,14,7,11,15,0);
  c.fillStyle=g;c.fill();
  c.beginPath();c.moveTo(14,0);c.bezierCurveTo(4,-6,-9,0,-24,-2);c.bezierCurveTo(-12,3,-4,9,14,0);
  c.fillStyle=p[3];c.fill();
  c.restore();
}
function cold(c,x,y,height,p){
  const r=height*.38;
  ink(c,[[x-r,y],[x-r*.68,y-height*.55],[x+r*.21,y-height],[x+r*.98,y-height*.65],[x+r*.60,y-1]],p[2],1.3,p[1]);
  ink(c,[[x,y-1],[x+r*.1,y-height*.58],[x+r*.21,y-height],[x+r*.98,y-height*.65]],null,1,p[2]);
  ink(c,[[x-r,y],[x+r*.1,y-height*.58],[x+r*.60,y-1]],p[0],1.2,p[0]+'a8');
  ink(c,[[x+r*.11,y-height*.58],[x+r*.21,y-height],[x+r*.45,y-height*.74]],p[3],1.15);
}
function fork(c,x,y,p,seed,phase){
  const offset=Math.sin(seed*2.41)*18;
  const nodes=[[x+offset+19,y-137],[x+offset-8,y-119],[x+12,y-94],[x-10,y-75],[x+8,y-57],[x-5,y-37],[x+2,y-18],[x,y]];
  const breadth=1-clip(phase);
  ink(c,nodes,p[0]+'a2',11*breadth+2);
  ink(c,nodes,p[1],6*breadth+.9);
  ink(c,nodes,p[2],2.7*breadth+.7);
  ink(c,nodes,p[3],1.1);
  for(let i=1;i<5;i++){
    const [a,b]=nodes[i], dir=(i+seed)%2?1:-1;
    const len=8+i*3;
    ink(c,[[a,b],[a+dir*len,b+5],[a+dir*len*1.2,b+14],[a+dir*len*1.65,b+12]],p[2]+'ad',.85+breadth*.6);
  }
}
function droplets(c,x,y,r,p,t,count,vertical=1){
  for(let i=0;i<count;i++){
    const angle=i*2.39996, d=r*(.30+(i%6)*.125)*round(t);
    const dx=Math.cos(angle),dy=Math.sin(angle)*.45;
    const px=x+d*dx,py=y+d*dy-Math.sin(Math.PI*t)*(10+i%4*7)*vertical+t*t*9;
    const size=(3+i%4)*(1-t)+.6;
    ink(c,[[px-size*dx,py-size*dy],[px+.8,py-size*.38],[px+size*dx,py+size*dy],[px-1,py+size*.37]],null,1,p[i%5===0?3:2]);
  }
}
function billow(c,x,y,r,p,t){
  for(let i=0;i<9;i++){
    const a=i*2.4,d=r*(.32+i%5*.16)*round(t), xx=x+Math.cos(a)*d,yy=y+Math.sin(a)*d*.41-t*(6+i%3)*5;
    const size=7+i%4*2+t*13;
    const g=c.createRadialGradient(xx-size*.40,yy-size*.53,0,xx,yy,size);
    g.addColorStop(0,p[2]+'70');g.addColorStop(.5,p[1]+'76');g.addColorStop(1,p[0]+'22');
    c.beginPath();c.moveTo(xx-size,yy);
    for(let j=0;j<7;j++){
      const b=(j+1)*TAU/7+Math.PI, m=b-TAU/14;
      c.quadraticCurveTo(xx+Math.cos(m)*size*1.4,yy+Math.sin(m)*size*.95,xx+Math.cos(b)*size,yy+Math.sin(b)*size*.71);
    }
    c.closePath();c.fillStyle=g;c.fill();
  }
}

export function paintElementMotion(c,e,project,now,hero){
  const element=elementLook(e), elapsed=now-e.release;
  if(!element||elapsed<0)return;
  const p=palettes[element];
  const t=clip(elapsed/Math.max(1,e.ends-e.release));
  const [x,y]=project(e.origin.x,e.origin.y), [tx,ty]=project((e.aimTarget??e.target).x,(e.aimTarget??e.target).y);
  const [hx,hy]=hero?project(hero.x,hero.y):[x,y];
  const a=Math.atan2(ty-y,tx-x);
  c.save();c.lineCap='round';c.lineJoin='round';
  c.globalAlpha=.83*clip((1-t)*2.5);
  if(e.style==='waves'&&e.flight){
    for(let i=0;i<(e.hits??1);i++){
      const q=(elapsed-i*e.hitInterval)/e.flight;
      if(q<0||q>1.08)continue;
      const q0=clip(q),offset=(i%3-1)*13*Math.sin(Math.PI*q0);
      const px=mix(x,tx,q0)-Math.sin(a)*offset,py=mix(y,ty,q0)-25+Math.cos(a)*offset*.45;
      for(let j=0;j<6;j++){
        const b=a+(j-2.5)*.31,d=24+j%3*6;
        flame(c,px+Math.cos(b)*d*.54,py+Math.sin(b)*d,a+(j-2.5)*.24,.47+j%3*.12,q);
      }
    }
  }else if(e.style==='meteor'&&element==='fire'){
    const [gx,gy]=project(e.target.x,e.target.y);
    for(let i=0;i<3;i++){
      const q=(elapsed+205-i*e.hitInterval)/215;
      if(q<0||q>1.07)continue;
      const u=clip(q),sx=gx+(i-1)*25+(1-u)*53,sy=gy-7-(1-u)*125+Math.sin(i)*12;
      halo(c,sx,sy,31,p[1],'70');
      flame(c,sx,sy,1.94,1.29,q);
    }
  }else if(element==='water'||(element==='wind'&&e.id==='ninja-cast-9')){
    for(let i=0;i<6;i++){
      const q=clip(t*1.8-i*.075),r=15+round(q)*43;
      const phase=t*1.64+i*.52;
      arc(c,hx,hy-5-i*3,r,r*.34,phase,phase+2.66,p[0]+'b8',8*(1-q*.67),i*.034);
      arc(c,hx,hy-7-i*3,r,r*.34,phase+.04,phase+2.33,p[1],4.4*(1-q*.62),i*.034);
      arc(c,hx,hy-8-i*3,r-2,r*.34,phase+.27,phase+1.91,p[3]+'cc',1.1,i*.034);
    }
    droplets(c,hx,hy-9,50,p,t,24,element==='water'?1.18:.53);
  }else if(e.role==='ninja'&&e.style==='ghost'){
    const role=getHeroRole('ninja'),facing=heroHeadingOf((e.aimTarget??e.target).x-e.origin.x,(e.aimTarget??e.target).y-e.origin.y);
    if(elapsed<385)billow(c,x,y-5,27,p,clip(elapsed/385));
    for(let i=0;i<3;i++){
      const q=(elapsed-i*66)/322;
      if(q<0||q>=1)continue;
      const move=round(q), sidestep=(i-1)*24*Math.sin(Math.PI*move);
      const sx=mix(x,tx,move)-Math.sin(a)*sidestep,sy=mix(y,ty,move)+Math.cos(a)*sidestep*.53;
      c.save();c.globalAlpha*=.47*(1-q*.85);
      c.filter='brightness(1.28) saturate(.72)';
      paintHero(c,role,sx,sy,{facing,marker:false,action:'skill',frame:heroMotionFrame('skill',q,1),scale:.83});
      c.restore();
      for(let j=0;j<4;j++)ink(c,[[sx-j*6*Math.cos(a),sy-15+j*4],[sx-(18+j*8)*Math.cos(a),sy-14+j*4-(18+j*8)*Math.sin(a)*.48]],p[2]+'a0',.85);
    }
  }else if(e.role==='ninja'&&e.style==='smoke'){
    billow(c,x,y-18,52,p,clip(t*1.65));
    if(elapsed<360)droplets(c,x,y-12,39,p,clip(elapsed/360),18,.7);
  }else if(e.role==='ninja'&&e.style==='shuriken'&&e.flight){
    for(let i=0;i<3;i++){
      const q=(elapsed-i*e.hitInterval)/e.flight;
      if(q<0||q>1)continue;
      const bend=(i-1)*19*Math.sin(Math.PI*q);
      const px=mix(x,tx,q)-Math.sin(a)*bend,py=mix(y,ty,q)-25+Math.cos(a)*bend;
      const r=13+q*3;
      arc(c,px,py,r,r*.71,q*9,q*9+3.0,p[3],1.5,a);
      arc(c,px,py,r+4,r*.78,q*9+PI,q*9+4.88,p[2]+'a8',1.1,a);
    }
  }
  c.restore();
}

export function paintElementContact(c,e,project,now){
  const element=elementLook(e);
  if(!element||element==='shadow'||element==='wind'||element==='water')return;
  const p=palettes[element];
  for(const pulse of (e.pulses??[]).slice(-3)){
    if(pulse.support)continue;
    const age=now-pulse.at, lifetime=element==='ice'?640:element==='fire'?510:255;
    if(age<0||age>lifetime)continue;
    const t=age/lifetime;
    for(const target of pulse.targets.slice(0,6)){
      const [x,y]=project(target.x,target.y);
      c.save();c.globalAlpha=clip((1-t)*1.6)*.85;c.lineCap='round';c.lineJoin='round';
      if(element==='ice'){
        const r=19+round(t)*17;
        if(t<.75){
          for(let i=0;i<5;i++){
            const a=i*TAU/5+pulse.index*.71;
            const h=(9+i%3*7)*round(age/135)*(1-t*.55);
            cold(c,x+Math.cos(a)*r*.76,y+Math.sin(a)*r*.35,h,p);
          }
        }
        arc(c,x,y,r,r*.34,0,TAU,p[2]+'88',1.1);
        droplets(c,x,y-10,35,p,t,17,1.05);
      }else if(element==='fire'){
        if(age<210){
          halo(c,x,y-17,31+round(t)*21,p[1],'a3');
          for(let i=0;i<7;i++){
            const a=i*2.4+pulse.index*.13,r=9+round(t)*21;
            flame(c,x+Math.cos(a)*r,y-10+Math.sin(a)*r*.40,-1.91+Math.cos(a)*.68,.78-i%4*.10,t*4);
          }
        }
        arc(c,x,y,16+round(t)*32,5+round(t)*12,0,TAU,p[1]+'98',1.5);
        droplets(c,x,y-7,43,p,t,18,1.45);
      }else{
        if(t<.68)fork(c,x,y-13,p,pulse.index,t);
        const r=8+round(t)*26;
        for(let i=0;i<6;i++){
          const a=i*TAU/6+pulse.index*.44,u=Math.cos(a),v=Math.sin(a)*.52;
          ink(c,[[x,y-5],[x+u*r*.52+4,y+v*r*.52-8],[x+u*r*.8-3,y+v*r*.72],[x+u*r,y+v*r]],p[2],1.2);
        }
        if(t<.32)halo(c,x,y-14,28,p[2],'a3');
      }
      c.restore();
    }
  }
}

const ritualSkills=new Set(['taoist-cast-1','taoist-cast-2','taoist-cast-3','taoist-cast-4','taoist-cast-5','taoist-cast-8','taoist-cast-9']);
const gold=['#51231e','#ae5930','#e6aa53','#fff0ad'];

function ritePaper(c,x,y,angle,size,phase){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);
  const bend=Math.sin(phase*9)*2.8;
  const wax=c.createLinearGradient(-6,0,8,0);
  wax.addColorStop(0,'#8f4f27');wax.addColorStop(.35,'#e1a850');wax.addColorStop(.77,'#f6d780');wax.addColorStop(1,'#fff3be');
  ink(c,[[-6,-14],[7,-14],[7+bend,14],[-6+bend,13]],'#6b3523',.8,wax);
  ink(c,[[-3,-9],[4,-9],[-.5,-3],[4,0],[-3,5],[1,9]],'#952724',1.3);
  ink(c,[[-1,-10],[-1,5],[3,8]],'#ba452e',.9);
  c.restore();
}
function ritualSeal(c,x,y,r,t,opacity){
  c.save();c.globalAlpha*=opacity;
  const points=[];
  for(let i=0;i<8;i++){const a=i*TAU/8-.2;points.push([x+Math.cos(a)*r,y+Math.sin(a)*r*.37]);}
  ink(c,[...points,points[0]],'#462720',5.2);
  ink(c,[...points,points[0]],'#e6a953',1.7);
  arc(c,x,y,r*.82,r*.297,0,TAU,'#f9d884',.95);
  arc(c,x,y,r*.57,r*.205,-t,TAU-t,'#a34c2ac8',1.6);
  for(let i=0;i<points.length;i++){
    const a=i*TAU/8-.2, dx=Math.cos(a),dy=Math.sin(a)*.37;
    const [px,py]=points[i];
    for(let line=0;line<3;line++){
      const offset=(line-1)*4;
      ink(c,[[px+dx*offset-dy*9,py+dy*offset+dx*3],[px+dx*offset+dy*9,py+dy*offset-dx*3]],line===1&&i%2?'#b7582e':'#ffe293',1.2);
    }
  }
  c.restore();
}
export function paintTaoistRitual(c,e,project,now){
  if(!ritualSkills.has(e.id))return;
  const elapsed=now-e.release;
  const warm=clip((now-e.starts)/Math.max(1,e.release-e.starts));
  const q=elapsed<0?warm:clip(elapsed/720);
  if(elapsed>750)return;
  const [x,y]=project(e.origin.x,e.origin.y);
  const [tx,ty]=project(e.target.x,e.target.y);
  c.save();c.lineJoin='round';c.lineCap='round';
  c.globalAlpha=elapsed<0?.15+warm*.7:clip(1-q*.93);

  if(e.id==='taoist-cast-1'||e.id==='taoist-cast-8'){
    const wide=24+round(warm)*30;
    ritualSeal(c,tx,ty,wide,q,1);
    for(let i=0;i<5;i++){
      const a=i*TAU/5+q*.8, px=tx+Math.cos(a)*wide*.85,py=ty+Math.sin(a)*wide*.33;
      const fall=elapsed<0?0:clip((elapsed-i*105)/210);
      if(fall>=.99)continue;
      ritePaper(c,px,py-14+fall*11,Math.sin(i+q*4)*.43,.69+fall*.28,q+i*.4);
      if(elapsed>=0&&fall>0)halo(c,px,py-4,10,gold[2]);
    }
  }else if(e.id==='taoist-cast-2'||e.id==='taoist-cast-3'){
    ritualSeal(c,x,y,29+round(warm)*23,q,1);
    const summoning=e.id==='taoist-cast-2', amount=summoning?2:11;
    for(let i=0;i<amount;i++){
      const a=i*TAU/amount+.57,r=20+round(q)*((summoning?14:45));
      const px=x+Math.cos(a)*r,py=y+Math.sin(a)*r*.42;
      if(summoning){
        const lid=elapsed<0?0:round(elapsed/315);
        c.save();c.translate(px,py);c.rotate(Math.sin(a)*.18);
        const h=17-lid*7;
        ink(c,[[-13,1],[-14,-7],[-8,-17],[8,-17],[14,-7],[13,1]],'#a2653b',1.3,'#30251d');
        ink(c,[[-10,-9-h*lid],[-6,-16-h*lid],[6,-16-h*lid],[10,-9-h*lid],[9,-2-h*lid],[-9,-2-h*lid]],'#dec780',.9,'#795039');
        c.restore();
      }
      ritePaper(c,px,py-7-q*21,a*.35,summoning?.70:.43,q+i*.43);
    }
  }else{
    ritualSeal(c,x,y,18+round(warm)*17,q,.77);
    if(elapsed<0)ritePaper(c,x+8,y-31-warm*12,-.27+warm*.20,.78+warm*.12,warm);
    for(const pulse of (e.pulses??[]).slice(-3)){
      const t=(now-pulse.at)/355;
      if(t<0||t>1)continue;
      for(const point of pulse.targets.slice(0,5)){
        const [px,py]=project(point.x,point.y);
        for(let i=0;i<5;i++){
          const b=i*TAU/5+.32,r=13+round(t)*22;
          ritePaper(c,px+Math.cos(b)*r,py-24+Math.sin(b)*r*.43,b+t*.6,.43+Math.sin(Math.PI*t)*.17,t);
        }
      }
    }
  }
  c.restore();
}
