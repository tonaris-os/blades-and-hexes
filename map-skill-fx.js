import { paintPixelSkill } from './map-pixel-battle.js';
import { paintPhysicalSwing } from './map-strike-effects.js';
import { paintElementContact, paintElementMotion, paintTaoistRitual } from './map-element-effects.js';
import { paintSkillAnticipation, paintClassSkill, paintConfirmedSkillImpacts } from './map-skill-cels.js';
import { additive,groundScale } from './map-vfx-drawing.js';
import { skillVFX } from './map-vfx-manager.js';
export { paintKnightFieldEffects } from './map-knight-fx.js';

const TAU=Math.PI*2;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
function path(c,points,fill=false) {
  c.beginPath(); points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  if(fill){c.closePath();c.fill();}else c.stroke();
}
function ellipse(c,x,y,rx,ry,color,fill=false) {
  c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,TAU);
  if(fill){c.fillStyle=color;c.fill();}else{c.strokeStyle=color;c.stroke();}
}
function dash(c,a,b,width,color){
  c.lineWidth=width;c.strokeStyle=color;path(c,[a,b]);
}
function spark(c,x,y,t,color,n=13,stretch=1) {
  c.lineWidth=1.4;c.strokeStyle=color;
  for(let i=0;i<n;i++){
    const a=i*2.399, r=(6+(i%7)*4)*(t*.87+.1);
    const u=Math.cos(a),v=Math.sin(a)*stretch;
    path(c,[[x+u*r,y+v*r],[x+u*(r+5),y+v*(r+5)-t*4]]);
  }
}
function glow(c,x,y,size,color) {
  const g=c.createRadialGradient(x,y,1,x,y,size);
  g.addColorStop(0,color+'ac');g.addColorStop(.35,color+'72');g.addColorStop(1,color+'00');
  additive(c,ctx=>{ctx.fillStyle=g;ctx.fillRect(x-size,y-size,2*size,2*size);});
}
function seal(c,x,y,size,color,t) {
  c.lineWidth=1.5;
  ellipse(c,x,y,size,size*groundScale,color);
  ellipse(c,x,y,size*.81,size*.81*groundScale,color);
  for(let i=0;i<8;i++){
    const a=i*TAU/8+t*.48;
    const dx=Math.cos(a),dy=Math.sin(a)*groundScale;
    dash(c,[x+dx*size*.68,y+dy*size*.68],[x+dx*size,y+dy*size],1.5,color);
  }
}
function beam(c,x,y,color,t) {
  const column=c.createLinearGradient(x,y-110,x,y+8);
  column.addColorStop(0,color+'00');column.addColorStop(.45,color+'a1');column.addColorStop(.92,'#fffce9');
  c.fillStyle=column;c.fillRect(x-5-t*10,y-111,10+t*20,117);
  ellipse(c,x,y,15+t*20,6+t*9,color);
}
function bolt(c,x,y,color,seed,t) {
  const zig=[[x+seed*2-15,y-126],[x+9+(seed%3)*4,y-98],[x-13,y-78],[x+13,y-60],[x-7-seed,y-34],[x,y]];
  c.lineJoin='round';c.shadowBlur=13;c.shadowColor=color;
  c.strokeStyle=color;c.lineWidth=5+2*t;path(c,zig);
  c.shadowBlur=0;c.strokeStyle='#fffbed';c.lineWidth=1.5;path(c,zig);
}
function shield(c,x,y,w,h,color,reverse=false) {
  c.save();c.translate(x,y);c.strokeStyle=color;c.fillStyle=reverse?'#b0734e7f':'#eecf728a';c.lineWidth=1.5;
  path(c,[[-w*.5,-h*.37],[0,-h*.51],[w*.5,-h*.37],[w*.44,h*.17],[w*.22,h*.37],[0,h*.5],[-w*.22,h*.37],[-w*.44,h*.17]],true);
  c.stroke();dash(c,[0,-h*.33],[0,h*.25],1.3,color);
  dash(c,[-w*.26,-h*.14],[w*.26,-h*.14],1.3,color);
  c.restore();
}
function slash(c,x,y,angle,t,color,width=34) {
  c.save();c.translate(x,y);c.rotate(angle);
  c.shadowBlur=10;c.shadowColor=color;
  c.fillStyle=color;
  c.beginPath();c.moveTo(-width*.6,-width*.6);c.quadraticCurveTo(width*1.05,0,-width*.58,width*.58);
  c.quadraticCurveTo(width*.49,0,-width*.6,-width*.6);c.fill();
  c.shadowBlur=0;c.strokeStyle='#ffffef';c.lineWidth=1.25;
  c.beginPath();c.moveTo(-width*.6,-width*.6);c.quadraticCurveTo(width*1.05,0,-width*.58,width*.58);c.stroke();
  c.restore();
}
function arrow(c,x,y,a,color,scale=1){
  c.save();c.translate(x,y);c.rotate(a);c.scale(scale,scale);c.strokeStyle=color;c.lineWidth=2.1;
  path(c,[[-21,0],[8,0],[2,-4]]);path(c,[[8,0],[2,4]]);c.restore();
}
function dart(c,x,y,angle,which,color,t) {
  c.save();c.translate(x,y);c.rotate(angle);
  if(which==='seals'){
    c.rotate(t*2);c.fillStyle=color;c.fillRect(-4,-10,8,20);c.strokeStyle='#a12a26';c.lineWidth=1.5;
    path(c,[[0,-7],[0,7],[-2,4],[2,1],[-2,-2],[2,-4]]);
  } else if(which==='shuriken'){
    c.rotate(t*8);c.fillStyle=color;
    path(c,Array.from({length:8},(_,i)=>{const a=i*TAU/8;return [Math.cos(a)*(i%2?3:10),Math.sin(a)*(i%2?3:10)];}),true);
  } else {
    c.rotate(t*6);c.fillStyle='#c4dcfa';c.fillRect(-11,-6,22,12);c.fillStyle='#f5e9bf';c.fillRect(-3,3,6,16);
  }
  c.restore();
}
function face(c,x,y,a,color,kind,t){
  c.save();c.translate(x,y);c.rotate(a*.40);
  const dragon=kind==='dragons', ghost=kind==='ghost', lion=kind==='lion';
  const size=dragon?20:lion?35:24;
  c.scale(ghost?1.05:1,ghost?1.35:1);
  c.fillStyle=color+'92';c.strokeStyle='#fff8e0';c.lineWidth=1.1;
  if(lion){
    const corners=Array.from({length:16},(_,i)=>{const ang=i*TAU/16,r=(i%2?.73:1)*size;return [Math.cos(ang)*r,Math.sin(ang)*r];});
    path(c,corners,true);ellipse(c,3,-2,size*.61,size*.53,'#eea43a',true);
    const jaw=6+8*Math.sin(t*Math.PI);
    ellipse(c,10,8,size*.41,jaw,'#573229',true);
    c.fillStyle='#ffffdf';path(c,[[0,2],[6,3],[3,11]],true);path(c,[[15,2],[20,3],[17,10]],true);
  } else if(dragon) {
    c.strokeStyle=color+'a0';c.lineWidth=9;c.beginPath();
    c.moveTo(-7,1);c.bezierCurveTo(-25,-20,-42,17,-62,8);c.stroke();
    c.fillStyle=color+'bd';path(c,[[-22,4],[-13,-13],[-11,-21],[-2,-13],[12,-9],[21,0],[13,7],[1,5],[-5,12],[-17,10]],true);
    c.strokeStyle='#fff5da';c.lineWidth=1.2;path(c,[[4,-1],[16,1],[7,5]]);
  } else {
    path(c,[[-21,4],[-17,-14],[-19,-29],[-7,-21],[9,-22],[21,-29],[18,-12],[22,7],[10,19],[0,12],[-12,19]],true);
    c.fillStyle='#241637';path(c,[[-13,-5],[-4,-2],[-14,0]],true);path(c,[[12,-5],[4,-2],[14,0]],true);
  }
  c.fillStyle='#fff3cd';c.fillRect(dragon?4:-8,-5,4,2);if(!dragon)c.fillRect(8,-5,4,2);
  c.restore();
}

export function paintSkillEffects(c, effects, project, now, currentHero, managed=false) {
  for(const e of effects) {
    if(managed&&skillVFX[e.id])continue;
    const [ox,oy]=project(e.origin.x,e.origin.y),[tx,ty]=project(e.target.x,e.target.y);
    const a=Math.atan2(ty-oy,tx-ox);
    const [rx,ry]=e.radius ? project(e.target.x + e.radius*.7,e.target.y+e.radius*.7) : [tx+28,ty];
    const size=clamp(Math.hypot(rx-tx,ry-ty),23,128);
    if(!managed)paintTaoistRitual(c,e,project,now);
    const motionDrawn=paintPhysicalSwing(c,e,project,now,currentHero);
    const elapsed=now-e.release;
    if(elapsed<0) {
      additive(c,ctx=>paintSkillAnticipation(ctx,e,project,now,managed));
      if(elapsed>=-150&&['meteor','blizzard','arrowRain'].includes(e.style))paintClassSkill(c,e,project,now,currentHero,managed);
      continue;
    }
    const standalone=['dome','summon','smoke'].includes(e.style)||e.style==='emberCoat'&&e.role==='samurai';
    if(e.kind==='self'&&e.category==='support'&&!standalone)continue;
    if(paintClassSkill(c,e,project,now,currentHero,managed)){
      additive(c,ctx=>{
        paintElementMotion(ctx,e,project,now,currentHero);
        paintElementContact(ctx,e,project,now);
        paintConfirmedSkillImpacts(ctx,e,project,now,managed);
      });
      continue;
    }
    if(!motionDrawn)paintPixelSkill(c,e,project,now,currentHero);
    const t=clamp(elapsed/(e.ends-e.release)), flash=1-t;
    c.save();c.lineCap='round';c.lineJoin='round';
    c.globalAlpha=clamp(flash*2.0);
    const [hx,hy]=currentHero ? project(currentHero.x,currentHero.y) : [ox,oy];
    switch(e.style) {
      case 'sundering': {
        const targets=e.points?.length?e.points:[e.target];
        for(const target of targets){
          const [x,y]=project(target.x,target.y);
          slash(c,x,y-24,a+t*1.2,t,e.color,42);
          spark(c,x,y-12,t,e.color,15);
        }
        break;
      }
      case 'bastion': {
        seal(c,hx,hy,30+7*Math.sin(t*TAU),e.color,t);
        for(let i=0;i<4;i++){
          const p=t*TAU+i*TAU/4;
          const x=hx+Math.cos(p)*30,y=hy+Math.sin(p)*9-22;
          shield(c,x,y,16,24,e.color,Math.sin(p)<0);
        }
        break;
      }
      case 'sigilWard': {
        seal(c,tx,ty,size*.88,e.color,t);
        for(let i=0;i<8;i++){
          const p=t*3+i*TAU/8;
          const x=tx+Math.cos(p)*size*.66,y=ty+Math.sin(p)*size*.25-15;
          dart(c,x,y,p,'seals',e.color,t);
        }
        break;
      }
      case 'manaWell': {
        seal(c,hx,hy,32,e.color,t);
        for(let i=0;i<11;i++){
          const p=i*2.4+t*7,x=hx+Math.cos(p)*28;
          const y=hy+Math.sin(p)*10-(t*110+i*6)%64;
          glow(c,x,y,7+i%3*2,e.color);
        }
        break;
      }
      case 'lifeSiphon': {
        const w=(1-t)*1.5;
        c.beginPath();c.moveTo(tx,ty-30);c.quadraticCurveTo((hx+tx)/2,Math.min(hy,ty)-68,hx,hy-30);
        c.lineWidth=2+w;c.strokeStyle=e.color;c.stroke();
        glow(c,hx+(tx-hx)*(1-t),hy+(ty-hy)*(1-t)-34,19,e.color);
        break;
      }
      case 'holyNova': {
        seal(c,tx,ty,size*(.45+t*.6),e.color,t);
        for(let i=0;i<7;i++){
          const p=i*TAU/7+t*1.2,x=tx+Math.cos(p)*size*.55,y=ty+Math.sin(p)*size*.24;
          glow(c,x,y-24,18,e.color);
          dash(c,[x,y-45],[x,y-11],2,e.color);
        }
        break;
      }
      case 'frostBolt':
      case 'rapidShot':
      case 'forgeBurst': {
        const count=e.kind==='self'?0:Math.min(e.hits??1,3);
        for(let i=0;i<count;i++){
          const travel=clamp((elapsed-i*e.hitInterval)/320);
          if(travel<=0)continue;
          const x=ox+(tx-ox)*travel,y=oy+(ty-oy)*travel-25;
          if(e.style==='rapidShot')arrow(c,x,y,a,e.color,1.12);
          else {
            glow(c,x,y,19,e.color);
            spark(c,x,y,t,e.color,9);
          }
        }
        if(!count)seal(c,hx,hy,35,e.color,t);
        break;
      }
      case 'emberCoat': {
        seal(c,hx,hy,31,e.color,t);
        if(!e.buff)spark(c,tx,ty-21,t,e.color,13);
        break;
      }
      case 'boomerang':
      case 'hammerReturn': {
        const period=e.style==='boomerang'?1:5;
        const side=Math.floor(t*period)%2?1:-1;
        const q=Math.sin((t*period%1)*Math.PI);
        const d=t*period*TAU;
        const x=ox+(tx-ox)*q+Math.sin(d)*Math.sin(a)*22*side;
        const y=oy+(ty-oy)*q-Math.sin(d)*Math.cos(a)*17*side-24;
        c.strokeStyle=e.color;c.lineWidth=1.5;
        for(let i=0;i<3;i++){c.beginPath();c.ellipse(x-q*11,y+(i-1)*5,21-i*4,5+i*3,a,.22,2.6);c.stroke();}
        if(e.style==='boomerang') shield(c,x,y,24,10,e.color);
        else {dart(c,x,y,a,'hammer',e.color,t*period);spark(c,x,y,t,e.color,5);}
        break;
      }
      case 'dome': {
        c.globalAlpha=clamp(flash*4)*.83;
        const r=48, y=hy-4;
        const g=c.createRadialGradient(hx,y,5,hx,y,r);
        g.addColorStop(0,'#e4bd4516');g.addColorStop(.87,'#f4db6a2d');g.addColorStop(1,'#ffea7a91');
        c.strokeStyle=e.color;c.fillStyle=g;c.lineWidth=1.3;
        c.beginPath();c.arc(hx,y,r,Math.PI,TAU);c.closePath();c.fill();c.stroke();
        ellipse(c,hx,y,r,r*.25,e.color);
        for(let i=0;i<3;i++){
          const dir=t*TAU*1.6+i*TAU/3;
          const x=hx+Math.cos(dir)*r, y2=y+Math.sin(dir)*r*.30;
          shield(c,x,y2-7,14+10*Math.abs(Math.sin(dir)),29,e.color,Math.sin(dir)<0);
        }
        break;
      }
      case 'chains':
        for(const target of e.points??[]){
          const [x,y]=project(target.x,target.y),end=Math.sin(Math.PI*Math.min(1,t*1.13));
          for(let i=0;i<13;i++){
            const q=end*i/12,cx=ox+(x-ox)*q,cy=oy-25+(y-oy)*q;
            ellipse(c,cx,cy,4,2.2,i%2?'#b3adbd':'#5d5668');
          }
          const ex=ox+(x-ox)*end,ey=oy-25+(y-oy)*end;
          c.strokeStyle='#302c39';c.lineWidth=2;path(c,[[ex-4,ey-4],[ex+5,ey-3],[ex+4,ey+4],[ex,ey+6],[ex-4,ey+1]]);
        }
        break;
      case 'dragons':
      case 'waves':
      case 'seals':
      case 'pierce':
      case 'shuriken':
      case 'rush': {
        const total=e.style==='dragons'?9:e.style==='waves'||e.style==='shuriken'?3:1;
        for(let i=0;i<total;i++){
          const travel=(elapsed-i*(e.hitInterval??112))/320;
          if(travel<=0||travel>1.13) continue;
          const q=clamp(travel);
          const b=(i-(total-1)/2)*(e.style==='dragons'?4:8);
          const x=ox+(tx-ox)*q+Math.sin(a)*b;
          const y=oy+(ty-oy)*q-Math.cos(a)*b-24-i%2*6;
          if(e.style==='dragons') face(c,x,y,a,e.color,'dragons',t);
          else if(e.style==='waves'||e.style==='rush') slash(c,x,y,a,q,e.color,30+i*5);
          else if(e.style==='pierce') arrow(c,x,y,a,e.color,1.7);
          else dart(c,x,y,a,e.style,e.color,q);
        }
        if(e.points?.length) for(const target of e.points) {
          const [x,y]=project(target.x,target.y);spark(c,x,y-20,t,e.color,6);
        }
        break;
      }
      case 'lion':
      case 'ghost':
        if(e.style==='lion') face(c,tx,ty-35,a,e.color,'lion',t);
        else face(c,ox+(tx-ox)*t,oy+(ty-oy)*t-51,a,e.color,'ghost',t);
        for(const pt of e.points?.length?e.points:[e.target]){
          const [x,y]=project(pt.x,pt.y);
          slash(c,x,y-22,a+t*6,t,e.color,27+t*8);
          spark(c,x,y-22,t,e.color);
        }
        break;
      case 'thunder':
      case 'chainbolt':
        seal(c,tx,ty,size*.63,e.color,t);
        for(let i=0;i<(e.style==='thunder'?Math.min(e.hits??2,5):3);i++){
          const shift=(i-1.4)*11;
          bolt(c,tx+shift,ty-7+Math.cos(i)*5,e.color,i,t);
        }
        if(e.style==='chainbolt') for(const pt of e.points??[]) { const [x,y]=project(pt.x,pt.y); dash(c,[tx,ty-17],[x,y-22],3,e.color); }
        glow(c,tx,ty-12,31,e.color);
        break;
      case 'meteor':
      case 'blizzard':
      case 'arrowRain':
        seal(c,tx,ty,size*.88,e.color,t);
        for(let i=0;i<11;i++){
          const j=t*2.7+i*.239, q=j%1, x=tx+Math.cos(i*2.4)*size*(.36+i%3*.18), y=ty+Math.sin(i)*size*.29;
          if(e.style==='arrowRain') arrow(c,x,y-100*(1-q),.87,e.color,.81);
          else {
            const dx=(1-q)*(e.style==='meteor'?35:14),dy=(1-q)*104;
            glow(c,x+dx,y-dy,11+q*9,e.color);
            dash(c,[x+dx*1.28,y-dy-28],[x+dx,y-dy],e.style==='meteor'?4:2,e.color);
          }
          if(q>.67)spark(c,x,y,q,e.color,5,.45);
        }
        break;
      case 'heal':
      case 'judgment':
      case 'exorcism':
      case 'blessing':
        seal(c,e.kind==='self'?hx:tx,e.kind==='self'?hy:ty,size*.73,e.color,t);
        beam(c,e.kind==='self'?hx:tx,e.kind==='self'?hy:ty,e.color,t);
        c.strokeStyle='#fff9e4';c.lineWidth=2.5;
        path(c,[[tx,ty-60],[tx,ty-20]]);path(c,[[tx-12,ty-44],[tx+12,ty-44]]);
        spark(c,tx,ty-31,t,e.color,12);
        break;
      case 'summon':
      case 'spiritRing':
        seal(c,ox,oy,size*.75,e.color,t);
        for(let i=0;i<(e.style==='summon'?2:11);i++){
          const q=i*2.39996, r=(e.style==='summon'?30:size*.95)*t+5;
          const x=ox+Math.cos(q)*r,y=oy+Math.sin(q)*r*.48;
          c.fillStyle='#748daaa9';
          path(c,[[x-9,y],[x-6,y-22],[x+7,y-23],[x+10,y]],true);
          ellipse(c,x,y-27,5,6,'#b4be9e',true);
          c.fillStyle='#f6db74';c.fillRect(x-1,y-31,4,10);
          glow(c,x,y-11,16,e.color);spark(c,x,y-3,t,e.color,4,.5);
        }
        break;
      case 'bone':
      case 'poison':
      case 'bind':
      case 'hexburst':
      case 'acid':
      case 'smoke': {
        const center=e.style==='smoke'?[hx,hy]:[tx,ty];
        seal(c,...center,size*.75,e.color,t);
        for(let i=0;i<12;i++){
          const angle=i*2.399+t,q=(i%4)*.20+.26;
          const x=center[0]+Math.cos(angle)*size*q*t;
          const y=center[1]+Math.sin(angle)*size*q*.46-t*(19+i%5*6);
          glow(c,x,y,9+i%4*3,e.color);
          if(i%2===0) ellipse(c,x,y,3+i%3,2+i%2,e.color);
        }
        if(e.style==='bone'){
          ellipse(c,tx,ty-31,9,10,'#f0e4c6',true);
          for(const s of [-1,1]) ellipse(c,tx+s*3.2,ty-33,2.3,2.7,'#382150',true);
        }
        break;
      }
      case 'net':
      case 'frostRing':
      case 'crystal':
        for (let i=0;i<4;i++) ellipse(c,tx,ty,(i+1)*size*.20*(.65+t),(i+1)*size*.09*(.65+t),e.color);
        for(let i=0;i<9;i++){
          const a=i*TAU/9;
          dash(c,[tx,ty],[tx+Math.cos(a)*size*.84,ty+Math.sin(a)*size*.38],1,e.color);
        }
        break;
      case 'spires':
        for(let i=1;i<=5;i++){
          const x=ox+(tx-ox)*i/5,y=oy+(ty-oy)*i/5;
          c.fillStyle='#9e8c77';path(c,[[x-13,y+3],[x-6,y-18],[x-2,y-34],[x+11,y-17],[x+15,y+3]],true);
          dash(c,[x-2,y-34],[x+3,y+2],2,'#f5e0b9');
        }
        break;
      case 'bloodX':
        dash(c,[tx-31,ty-57],[tx+28,ty-8],5,e.color);
        dash(c,[tx+30,ty-56],[tx-27,ty-4],5,'#fcb4a0');
        spark(c,tx,ty-32,t,e.color,22);
        break;
      case 'blast':
        for(let i=0;i<7;i++){
          const a=i*2.399, x=tx+Math.cos(a)*size*.52*t, y=ty+Math.sin(a)*size*.35*t-9;
          glow(c,x,y,27-t*9,e.color);
          spark(c,x,y,t,e.color,9);
        }
        ellipse(c,tx,ty,size*(.35+t),size*(.14+t*.48),e.color);
        break;
      case 'shout':
        for(let i=1;i<=3;i++) ellipse(c,ox,oy-12,(t+i*.2)*size,(t+i*.2)*size*.43,e.color);
        break;
      case 'circular':
        ellipse(c,ox,oy-22,size*(.5+t),size*(.2+t*.25),e.color);spark(c,ox,oy,t,e.color);break;
      default:
        if(!motionDrawn)slash(c,tx,ty-22,a,t,e.color,31);
        if(e.points?.length)spark(c,tx,ty-20,t,e.color,16);
    }
    c.restore();
    additive(c,ctx=>{
      paintElementMotion(ctx,e,project,now,currentHero);
      paintElementContact(ctx,e,project,now);
      paintConfirmedSkillImpacts(ctx,e,project,now);
    });
  }
}

export function paintEmberBoon(c,x,y,facing,action,now,color){
  const dir=facing*TAU/64, reach=action==='attack'||action==='skill'?24:17;
  const handX=x+Math.cos(dir)*reach,handY=y-23+Math.sin(dir)*reach*.46;
  const tipX=handX+Math.cos(dir)*17,tipY=handY+Math.sin(dir)*8-14;
  c.save();c.lineCap='round';
  glow(c,handX,handY,14,color);
  dash(c,[handX,handY],[tipX,tipY],2.8,color);
  dash(c,[handX,handY],[tipX,tipY],.8,'#fff0bf');
  for(let i=0;i<8;i++){
    const step=(now/670+i/8)%1, p=i*2.4;
    const px=handX+(tipX-handX)*step+Math.cos(p)*7*step;
    const py=handY+(tipY-handY)*step-Math.sin(p)*5-8*step;
    c.globalAlpha=1-step;
    c.fillStyle=i%3?color:'#ffdb9b';
    c.fillRect(px,py,i%3?2:3,2);
  }
  c.restore();
}
