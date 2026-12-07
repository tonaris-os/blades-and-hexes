import { heroHeadingOf, paintHero } from './map-hero-art.js';
import { additive,groundScale } from './map-vfx-drawing.js';

const tau=Math.PI*2;
const clamp=(v)=>Math.max(0,Math.min(1,v));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>1-(1-clamp(t))**3;
const roles={
  taoist:['#5e2413','#efab42','#fff09d'], greatsword:['#473333','#e39964','#fff2ce'],
  samurai:['#651624','#fa682b','#ffe596'], knight:['#62431e','#efba56','#fff4be'],
  mage:['#28446b','#67bcf7','#e5faff'], hexer:['#321e45','#bf88ec','#e9d9fd'],
  priest:['#79553a','#edd094','#fff6dc'], alchemist:['#285048','#70dcac','#e7ffe3'],
  archer:['#34594d','#c7e677','#f4ffcc'], berserker:['#3c306b','#a283ff','#e5dfff'],
  ninja:['#241d3d','#7b82cb','#dce1ff'],
};
const elements={
  fire:['#7b2216','#fb742d','#fff0ae'], ice:['#244c78','#7bd6ff','#effdff'],
  thunder:['#473278','#a79bff','#f8eeff'], wind:['#285641','#88d7ac','#efffe7'],
  water:['#1d4662','#5aaedf','#e3fbff'], radiant:['#87591e','#f6cf78','#fff8d9'], toxin:['#234a37','#a0d661','#f2ffc7'],
  curse:['#3c224f','#b88ad7','#fbe6ff'], stone:['#4d3931','#c0926d','#ffe2b2'],
};
const styleElements={
  waves:'fire',emberCoat:'fire',meteor:'fire',blast:'fire',blizzard:'ice',frostBolt:'ice',frostRing:'ice',
  thunder:'thunder',chainbolt:'thunder',pierce:'wind',rapidShot:'wind',arrowRain:'wind',
  heal:'radiant',blessing:'radiant',judgment:'radiant',exorcism:'radiant',holyNova:'radiant',
  poison:'toxin',acid:'toxin',bone:'curse',bind:'curse',hexburst:'curse',lifeSiphon:'curse',spires:'stone',sundering:'stone',
};

function polygon(ctx,xy,color,edge,width=1) {
  ctx.beginPath();
  for(let i=0;i<xy.length;i++) ctx[i?'lineTo':'moveTo'](xy[i][0],xy[i][1]);
  if(color){ctx.closePath();ctx.fillStyle=color;ctx.fill();}
  if(edge){ctx.strokeStyle=edge;ctx.lineWidth=width;ctx.stroke();}
}
function oval(ctx,x,y,w,h,color,width=1,start=0,end=tau) {
  ctx.beginPath();ctx.ellipse(x,y,Math.max(.01,w),Math.max(.01,h),0,start,end);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
}
function lozenge(ctx,x,y,r,color) {
  polygon(ctx,[[x,y-r],[x+r*.46,y],[x,y+r],[x-r*.46,y]],color);
}
function flare(ctx,x,y,r,color) {
  const gradient=ctx.createRadialGradient(x,y,0,x,y,r);
  gradient.addColorStop(0,color+'b0');gradient.addColorStop(.45,color+'39');gradient.addColorStop(1,color+'00');
  additive(ctx,c=>{c.fillStyle=gradient;c.fillRect(x-r,y-r,r*2,r*2);});
}
function rune(ctx,x,y,r,p,phase,style) {
  oval(ctx,x,y,r,r*groundScale,p[0],3);
  oval(ctx,x,y,r,r*groundScale,p[1],1.4);
  oval(ctx,x,y,r*.79,r*.79*groundScale,p[1],.8);
  const n=style==='runes'?8:style==='cross'?4:6;
  for(let i=0;i<n;i++){
    const a=i*tau/n+phase, u=Math.cos(a),v=Math.sin(a)*groundScale;
    const bx=x+r*u*.89,by=y+r*v*.89;
    polygon(ctx,[[bx-4,by+2],[bx,by-2],[bx+4,by+2]],null,p[2],1);
    const b=a+(style==='cross'?Math.PI:2.3);
    polygon(ctx,[[x+u*r*.70,y+v*r*.70],[x+Math.cos(b)*r*.70,y+Math.sin(b)*r*.70*groundScale]],null,p[1],.65);
  }
}
function chips(ctx,x,y,p,t,count=13,wide=1) {
  for(let i=0;i<count;i++){
    const a=i*2.39996, d=(5+((i*13)%31))*ease(t);
    const u=Math.cos(a)*wide,v=Math.sin(a)*.52;
    const px=x+u*d,py=y+v*d-(3+i%5)*Math.sin(Math.PI*t);
    if(i%3===0)lozenge(ctx,px,py,(2+i%4)*(1-t)+.45,p[i%2+1]);
    else polygon(ctx,[[px,py],[px-u*(6-i%4)*(1-t),py-v*(6-i%4)*(1-t)]],null,p[i%2+1],1);
  }
}
function bladeArc(ctx,x,y,a,w,p,depth=.68) {
  ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.globalCompositeOperation='lighter';
  const grad=ctx.createLinearGradient(-w*.8,w*.25,w*.55,0);
  grad.addColorStop(0,p[0]+'00');grad.addColorStop(.55,p[0]+'aa');grad.addColorStop(1,p[1]);
  ctx.beginPath();ctx.moveTo(-w*.57,-w*depth);ctx.quadraticCurveTo(w*1.33,0,-w*.53,w*depth);
  ctx.quadraticCurveTo(w*.37,0,-w*.57,-w*depth);ctx.fillStyle=grad;ctx.fill();
  ctx.beginPath();ctx.moveTo(-w*.57,-w*depth);ctx.quadraticCurveTo(w*1.33,0,-w*.53,w*depth);
  ctx.strokeStyle=p[2];ctx.lineWidth=1.4;ctx.stroke();
  ctx.restore();
}
function tracers(ctx,x,y,a,p,q,count=6) {
  ctx.save();ctx.translate(x,y);ctx.rotate(a);
  for(let i=0;i<count;i++){
    const dx=-(i+1)*5,dy=Math.sin(i*19+q*8)*(2+i*1.35);
    polygon(ctx,[[dx,dy],[dx-5-i*2,dy+Math.sin(i)*2]],null,p[i%2+1],(count-i)*.25+.5);
  }
  ctx.restore();
}
function projectile(ctx,x,y,a,p,style,q) {
  ctx.save();ctx.translate(x,y);ctx.rotate(a);
  if(style==='dragons'){
    ctx.beginPath();ctx.moveTo(-61,11);ctx.bezierCurveTo(-43,29,-40,-28,-13,0);ctx.lineWidth=12;ctx.strokeStyle=p[0]+'c0';ctx.stroke();
    ctx.beginPath();ctx.moveTo(-58,8);ctx.bezierCurveTo(-39,19,-35,-24,-9,-3);ctx.lineWidth=5;ctx.strokeStyle=p[1];ctx.stroke();
    for(let i=0;i<7;i++){const k=-i*6;lozenge(ctx,k-16,Math.sin(i*.8+q*5)*7,3.5,p[2]+'d0');}
    polygon(ctx,[[-19,6],[-21,-7],[-14,-9],[-12,-21],[-6,-13],[4,-14],[13,-8],[28,-3],[23,3],[13,4],[25,9],[19,12],[1,7],[-9,12]],p[1],p[0],2);
    polygon(ctx,[[5,-5],[14,-4],[10,0]],p[2]);polygon(ctx,[[19,2],[23,2],[21,6]],p[2]);
    polygon(ctx,[[9,-9],[22,-13],[30,-10],[39,-17]],null,p[2],1.1);
    polygon(ctx,[[-8,2],[-18,19],[-30,14],[-36,20]],null,p[1],2);
  }else if(style==='seals'){
    ctx.rotate(Math.sin(q*10)*.2);
    polygon(ctx,[[-15,-6],[12,-7],[16,6],[-12,7]],p[2],p[1],1.4);
    polygon(ctx,[[-8,-4],[-5,3],[-2,-2],[1,4],[5,-4],[8,2]],null,'#9b2927',1.5);
    polygon(ctx,[[9,3],[8,-4],[12,-1]],null,'#a03227',1);
  }else if(style==='shuriken'){
    ctx.rotate(q*13);
    const star=Array.from({length:8},(_,i)=>{const b=i*tau/8,r=i%2?4:12;return [r*Math.cos(b),r*Math.sin(b)];});
    polygon(ctx,star,p[1],p[2],.9);
    polygon(ctx,[[0,-9],[2,-1],[0,0]],p[2]);lozenge(ctx,0,0,2,p[0]);
  }else if(style==='pierce'||style==='rapidShot'){
    polygon(ctx,[[-31,1],[10,1]],null,p[2],1.85);
    polygon(ctx,[[6,-4],[17,1],[6,5],[8,1]],p[1],p[2],.8);
    polygon(ctx,[[-33,-4],[-23,-2],[-20,1],[-23,4],[-34,5],[-29,1]],p[1],p[0],.85);
  }else if(style==='frostBolt'){
    polygon(ctx,[[-19,0],[-12,-8],[8,-5],[19,0],[8,7],[-8,5]],p[1],p[2],1);
    polygon(ctx,[[-12,-8],[-4,1],[18,0],[-8,5]],null,p[2],1);
  }else{
    polygon(ctx,[[-12,-4],[-4,-8],[4,-6],[7,-9],[11,-6],[9,-3],[11,3],[5,8],[-7,6]],p[1],p[2],1.1);
    polygon(ctx,[[-7,2],[6,-1],[5,6],[-5,6]],'#447554');
  }
  ctx.restore();
}
function crestShield(ctx,x,y,width,height,p,back=false) {
  ctx.save();ctx.translate(x,y);ctx.scale(width,height);
  polygon(ctx,[[-.5,-.42],[-.33,-.48],[0,-.52],[.33,-.48],[.5,-.42],[.46,.12],[.26,.39],[0,.53],[-.26,.39],[-.46,.12]],p[0]+'b8',p[2],.045);
  polygon(ctx,[[-.40,-.36],[0,-.44],[.40,-.36],[.35,.11],[.16,.33],[0,.41],[-.16,.33],[-.35,.11]],p[1]+(back?'55':'95'),p[1],.055);
  polygon(ctx,back?[[0,-.34],[0,.23]]:[[-.20,-.13],[0,.11],[.20,-.13]],null,p[2],.08);
  ctx.restore();
}
function iceShard(ctx,x,y,r,p) {
  polygon(ctx,[[x-r*.38,y],[x-r*.31,y-r*.72],[x+r*.05,y-r],[x+r*.42,y-r*.56],[x+r*.37,y]],p[1],p[2],1);
  polygon(ctx,[[x-r*.31,y-r*.72],[x,y-r*.54],[x+r*.42,y-r*.56],[x,y]],null,p[0],1);
}
function smoke(ctx,x,y,r,p,phase,count=12) {
  for(let i=0;i<count;i++){
    const a=i*2.399, d=r*(.18+(i%5)*.13)*ease(phase);
    const px=x+Math.cos(a)*d,py=y+Math.sin(a)*d*.40-phase*(i%5)*7;
    const s=(5+i%5)*(1+phase*2.1);
    const edge=Array.from({length:8},(_,j)=>{const b=j*tau/8;return [px+Math.cos(b)*s,py+Math.sin(b)*s*.64];});
    polygon(ctx,edge,p[i%4===0?1:0]+(i%4===0?'56':'8c'),p[1]+'4e',.65);
  }
}
function holy(ctx,x,y,r,p,phase,type,groundManaged=false) {
  ctx.save();ctx.globalCompositeOperation='lighter';
  const grad=ctx.createLinearGradient(x,y-113,x,y+5);
  grad.addColorStop(0,p[1]+'00');grad.addColorStop(.72,p[1]+'88');grad.addColorStop(1,p[2]);
  polygon(ctx,[[x-7,y-112],[x+7,y-112],[x+19*(1-phase),y],[x-19*(1-phase),y]],grad);
  const h=y-57-phase*15;
  polygon(ctx,[[x-3,h-15],[x+3,h-15],[x+3,h-4],[x+15,h-4],[x+15,h+1],[x+3,h+1],[x+3,h+21],[x-3,h+21],[x-3,h+1],[x-15,h+1],[x-15,h-4],[x-3,h-4]],p[2],p[1],1.15);
  if(type==='heal'||type==='blessing')for(const side of [-1,1]) {
    polygon(ctx,[[x+side*8,h+8],[x+side*42,h-13],[x+side*34,h+2],[x+side*22,h+14],[x+side*39,h+5],[x+side*25,h+20],[x+side*10,h+24]],p[1]+'a0',p[2],1);
  }
  if(!groundManaged)rune(ctx,x,y,r,p,phase*.4,'cross');
  ctx.restore();
}
function bowl(ctx,x,y,p,phase) {
  polygon(ctx,[[x-28,y-12],[x-22,y+2],[x-12,y+8],[x+12,y+8],[x+22,y+2],[x+28,y-12]],p[0],p[1],1.1);
  oval(ctx,x,y-12,28,7,p[2],1.6);
  for(let j=0;j<4;j++){
    const x0=x+(j-1.5)*9, h=12+phase*21+j%2*8;
    polygon(ctx,[[x0,y-10],[x0+4,y-h*.7],[x0-5,y-h],[x0+2,y-h*1.35]],null,p[1],2);
  }
}
function mask(ctx,x,y,p,t,kind) {
  ctx.save();ctx.translate(x,y);
  if(kind==='lion'){
    const mane=Array.from({length:20},(_,i)=>{const a=i*tau/20,r=i%2?23:31;return [Math.cos(a)*r,Math.sin(a)*r];});
    polygon(ctx,mane,p[1]+'cb',p[0],1.7);
    polygon(ctx,[[-19,-10],[-11,-21],[12,-21],[20,-10],[16,9],[10,15],[-11,15],[-17,8]],p[2],p[0],1.8);
    const jaw=4+15*Math.sin(Math.PI*clamp(t*1.3));
    polygon(ctx,[[-12,3],[14,3],[12,jaw+5],[-2,jaw+9],[-12,jaw+3]],p[0],p[1],1);
    for(const i of [-1,1]){
      polygon(ctx,[[i*4,3],[i*11,3],[i*8,10]],'#fff7e4');
      polygon(ctx,[[i*5,-9],[i*12,-11],[i*10,-6]],p[0]);
    }
  }else{
    polygon(ctx,[[-26,6],[-24,-13],[-30,-32],[-15,-25],[-12,-20],[0,-25],[12,-20],[15,-25],[30,-32],[24,-13],[26,6],[18,14],[8,11],[0,22],[-8,11],[-18,14]],p[0]+'b9',p[1],2);
    for(const i of [-1,1])polygon(ctx,[[i*6,-4],[i*18,-9],[i*13,-3]],p[2]);
    polygon(ctx,[[-10,8],[-3,10],[0,7],[3,10],[10,8]],null,p[1],2.6);
  }
  ctx.restore();
}

function inferLook(e) {
  if(e.id==='samurai-cast-8')return elements.water;
  if(e.id==='ninja-cast-9')return elements.wind;
  if(e.id==='mage-cast-8')return elements.ice;
  if(e.role==='knight')return roles.knight;
  if(e.role==='taoist')return e.style==='thunder'?['#764022','#eda746','#fff4c5']:roles.taoist;
  if(e.role==='samurai'&&['dragons','lion','waves','emberCoat'].includes(e.style))return roles.samurai;
  if(e.role==='berserker'&&e.style==='blast')return ['#6d201b','#fa6c35','#fff0af'];
  if(e.role==='greatsword'&&e.style==='meteor')return roles.greatsword;
  return elements[styleElements[e.style]]??roles[e.role]??roles.mage;
}

export function paintSkillAnticipation(ctx,e,project,now,groundManaged=false) {
  const [x,y]=project(e.origin.x,e.origin.y), [tx,ty]=project(e.target.x,e.target.y);
  const q=clamp((now-e.starts)/Math.max(1,e.release-e.starts)), p=inferLook(e);
  ctx.save();ctx.globalAlpha=.13+q*.65;
  if((e.kind==='pool'||e.kind==='selfRing')&&!groundManaged)rune(ctx,tx,ty,21+18*ease(q),p,q*.7,e.role==='mage'||e.role==='taoist'?'runes':'cross');
  if(['greatsword','samurai','knight','berserker','ninja','archer'].includes(e.role)){
    const a=Math.atan2(ty-y,tx-x);
    oval(ctx,x,y,15+q*9,6+q*3,p[1],1.5);
    tracers(ctx,x+Math.cos(a)*18,y-27+Math.sin(a)*10,a,p,q,4);
    lozenge(ctx,x+Math.cos(a)*19,y-29+Math.sin(a)*9,3+q*2,p[2]);
  }else{
    if(!groundManaged)rune(ctx,x,y,13+q*15,p,-q*.6,'runes');
    flare(ctx,x,y-31,11+q*11,p[1]);
    for(let i=0;i<5;i++){const a=i*2.4+q*3;lozenge(ctx,x+Math.cos(a)*(17-q*9),y-33+Math.sin(a)*9,2.5+i%2,p[i%2+1]);}
  }
  if(e.style==='acid'&&e.id==='alchemist-cast-1'&&q>.31){
    const v=clamp((q-.31)/.69), bx=mix(x,tx,v), by=mix(y-26,ty-5,v)-Math.sin(Math.PI*v)*31;
    ctx.globalAlpha=.92;
    projectile(ctx,bx,by,v*tau,p,'forgeBurst',v);
  }
  ctx.restore();
}

export function paintClassSkill(ctx,e,project,now,currentHero,groundManaged=false) {
  const p=inferLook(e), [ox,oy]=project(e.origin.x,e.origin.y), [tx,ty]=project(e.target.x,e.target.y);
  const [ax,ay]=project((e.aimTarget??e.target).x,(e.aimTarget??e.target).y);
  const [hx,hy]=currentHero?project(currentHero.x,currentHero.y):[ox,oy];
  const a=Math.atan2(ay-oy,ax-ox);
  const elapsed=now-e.release,t=clamp(elapsed/Math.max(1,e.ends-e.release));
  const radius=e.radius?Math.max(28,Math.min(77,Math.abs(project(e.target.x+e.radius,e.target.y)[0]-tx)*.85)):34;
  const pulses=e.pulses??[];
  const recent=pulses.at(-1);
  const hit=recent?now-recent.at:Infinity;
  const contact=recent?.targets[0]??e.aimTarget??e.target;
  const [cx,cy]=project(contact.x,contact.y);
  const style=e.style;
  ctx.save();
  ctx.lineJoin='round';ctx.lineCap='round';ctx.globalAlpha=clamp((1-t)*2.8);
  if(['dragons','waves','seals','pierce','shuriken','frostBolt','rapidShot','forgeBurst'].includes(style)&&e.flight){
    const n=e.hits??1;
    for(let i=0;i<n;i++){
      const q=(elapsed-i*e.hitInterval)/e.flight;
      if(q<0||q>1.06)continue;
      const v=clamp(q), f=(i%3-1)*13*Math.sin(Math.PI*v);
      const x=mix(ox,ax,v)-Math.sin(a)*f,y=mix(oy,ay,v)-25+Math.cos(a)*f*.45;
      tracers(ctx,x,y,a,p,v,style==='waves'?11:6);
      if(style==='waves'){
        bladeArc(ctx,x,y,a,34+i%3*6,p,.88);
        for(let j=0;j<7;j++)lozenge(ctx,x+Math.sin(i+j)*17,y+(j-3)*5,2+j%3,p[j%2+1]);
      }else {
        if(e.id==='mage-cast-8'){tracers(ctx,x-4,y+6,a,elements.fire,v,8);flare(ctx,x,y+3,15,elements.fire[1]);}
        projectile(ctx,x,y,a,p,style,v);
      }
    }
  }else if(style==='summon'||style==='spiritRing'){
    const count=style==='summon'?2:11;
    if(!groundManaged)rune(ctx,ox,oy,style==='summon'?32:radius,p,-elapsed/710,'runes');
    for(let i=0;i<count;i++){
      const q=clamp((elapsed-i*28)/390);
      if(q<=0)continue;
      const b=i*tau/count+.4,d=ease(q)*(style==='summon'?26:radius*.98);
      const x=ox+Math.cos(b)*d,y=oy+Math.sin(b)*d*.48;
      ctx.save();ctx.globalAlpha*=Math.sin(Math.PI*q)*.86;
      flare(ctx,x,y-10,17,p[1]);
      if(style==='spiritRing')paintHero(ctx,{id:'jiangshi'},x,y,{scale:.57,facing:heroHeadingOf(Math.cos(b),Math.sin(b)),action:'attack',frame:Math.min(4,Math.floor(q*5)),marker:false});
      projectile(ctx,x,y-24,Math.PI*.5,p,'seals',q);
      chips(ctx,x,y-6,p,q,6);
      ctx.restore();
    }
  }else if(e.id==='samurai-cast-8'||e.id==='ninja-cast-9'){
    const p0=e.id==='samurai-cast-8'?elements.water:elements.wind;
    for(let i=0;i<4;i++){
      const q=clamp(t*1.65-i*.08),r=12+q*33;
      oval(ctx,hx,hy-5-i*4,r,r*.34,p0[1],2-q,.12+i*.6,2.85+i*.6);
      oval(ctx,hx,hy-5-i*4,r+2,r*.34,p0[2],.85,.28+i*.6,1.75+i*.6);
    }
    chips(ctx,hx,hy-10,p0,t,21,1.35);
  }else if(style==='dome'){
    const r=54, y=hy-3;
    const g=ctx.createRadialGradient(hx,y,2,hx,y,r);
    g.addColorStop(0,p[1]+'07');g.addColorStop(.82,p[1]+'21');g.addColorStop(1,p[1]+'82');
    function shieldLayer(front){
      for(let i=0;i<3;i++){
        const b=elapsed/500+i*tau/3, depth=Math.sin(b);
        if((depth>=0)!==front)continue;
        crestShield(ctx,hx+Math.cos(b)*r,y+depth*13-18,16+Math.abs(depth)*14,37,p,!front);
      }
    }
    shieldLayer(false);
    ctx.beginPath();ctx.arc(hx,y,r,Math.PI,tau);ctx.closePath();ctx.fillStyle=g;ctx.fill();ctx.strokeStyle=p[2];ctx.lineWidth=1.5;ctx.stroke();
    oval(ctx,hx,y,r,r*.23,p[1],1.35);
    oval(ctx,hx-3,y-5,r*.86,r*.84,p[1]+'64',.85,Math.PI*1.12,Math.PI*1.75);
    shieldLayer(true);
  }else if(style==='boomerang'||style==='hammerReturn'){
    const swing=style==='boomerang'?1:5;
    const gap=e.hitInterval??112;
    const travelTime=e.flight||220;
    for(let i=0;i<swing;i++){
      const prog=(elapsed-i*gap)/travelTime;
      if(prog<0||prog>2.12)continue;
      const q=prog<=1?prog:1-(prog-1)/1.12, side=Math.sin(prog*Math.PI)*21;
      const x=mix(ox,ax,q)-Math.sin(a)*side,y=mix(oy,ay,q)-25+Math.cos(a)*side*.55;
      tracers(ctx,x,y,a+(prog>1?Math.PI:0),p,prog,10);
      if(swing===1){ctx.save();ctx.translate(x,y);ctx.rotate(a);crestShield(ctx,0,0,29,13,p);ctx.restore();}
      else{
        ctx.save();ctx.translate(x,y);ctx.rotate(a+i*.6+prog*1.9);
        polygon(ctx,[[-15,-8],[-11,-12],[13,-12],[17,-7],[17,6],[11,10],[-13,9]],p[0],p[2],1.5);
        polygon(ctx,[[-4,7],[3,7],[5,28],[-3,28]],'#9d7252',p[1],1);
        polygon(ctx,[[-11,-10],[-1,-1],[6,-6],[12,3]],null,p[1],1.9);
        ctx.restore();
      }
    }
  }else if(style==='shout'&&e.role==='knight'){
    if(elapsed<470){
      ctx.save();ctx.translate(ox,oy-42);ctx.scale(Math.cos(a)<0?-1:1,1);
      polygon(ctx,[[-19,26],[-16,15],[-19,1],[-16,-12],[-8,-24],[5,-26],[13,-20],[18,-12],[16,-8],[23,-5],[19,-1],[15,2],[23,6],[19,13],[11,16],[6,26]],p[0]+'a8',p[2],1.4);
      polygon(ctx,[[9,-9],[17,-9],[14,-5]],p[2]);polygon(ctx,[[15,3],[22,6],[17,10]],'#302019');
      ctx.restore();
    }
    for(let i=0;i<3;i++){
      const q=clamp((elapsed-i*96)/430),r=16+ease(q)*(radius-10);
      oval(ctx,ox,oy-7,r,r*.38,p[1]+(q>.78?'61':'aa'),1.9);
    }
  }else if(style==='net'){
    if(groundManaged){ctx.restore();return true;}
    const q=ease(elapsed/285), r=radius*(.26+.68*q);
    oval(ctx,tx,ty,r,r*groundScale,p[2],1.3);
    for(let i=-4;i<=4;i++){
      const u=i/4;
      polygon(ctx,[[tx+u*r,ty-r*.24],[tx-u*r,ty+r*.22]],null,p[1],1);
      polygon(ctx,[[tx-r*.94,ty+u*r*.21],[tx+r*.94,ty+u*r*.19]],null,p[2]+'b0',1);
    }
  }else if(style==='emberCoat'&&e.role==='samurai'){
    for(let i=0;i<11;i++){
      const b=i*2.4-t*3, r=17+ease(t)*14, x=hx+Math.cos(b)*r,y=hy+Math.sin(b)*r*.38-t*(25+i%3*9)-12;
      polygon(ctx,[[x-5,y+6],[x-6,y-1],[x+3,y-14],[x+2,y-5],[x+8,y-8],[x+6,y+4],[x,y+9]],p[1]+'b0',p[2],.85);
    }
    oval(ctx,hx,hy,25+t*17,8+t*4,p[1],2);
  }else if(style==='chains'){
    for(const point of e.points??[]){
      const [x,y]=project(point.x,point.y),q=hit<130?1:clamp(1-(hit-130)/320);
      const dx=(x-ox)*q,dy=(y-oy)*q;
      const n=Math.min(24,Math.max(4,Math.ceil(Math.hypot(dx,dy)/7)));
      for(let k=1;k<=n;k++){
        const u=k/n;ctx.save();ctx.translate(ox+dx*u,oy+dy*u-23);ctx.rotate(Math.atan2(dy,dx));oval(ctx,0,0,4.6,k%2?2.7:1.5,'#111418',2.9);oval(ctx,0,0,4.6,k%2?2.7:1.5,'#a0a6a6',.75);ctx.restore();
      }
      ctx.save();ctx.translate(ox+dx,oy+dy-23);ctx.rotate(Math.atan2(dy,dx));
      polygon(ctx,[[-4,-3],[7,-4],[10,2],[5,8],[.5,5],[4,3]],'#15171b','#b0b7b6',1);
      ctx.restore();
    }
  }else if(style==='lion'||style==='ghost'&&e.role==='samurai'){
    if(style==='lion'&&hit<415)mask(ctx,cx,cy-35,p,clamp(hit/415),'lion');
    if(style==='ghost'){
      if(elapsed<320)mask(ctx,mix(ox,ax,ease(elapsed/320)),mix(oy,ay,ease(elapsed/320))-57,['#301632','#df6b86','#ffdabc'],elapsed/320,'oni');
      if(hit<180)bladeArc(ctx,cx,cy-22,a+recent.index*2.35,38,p);
    }
  }else if((style==='ghost'||style==='smoke')&&e.role==='ninja'){
    for(let j=0;j<5;j++){
      const q=clamp(elapsed/(165+j*38)); const x=mix(ox,ax,q),y=mix(oy,ay,q);
      smoke(ctx,x,y-8,24,p,clamp(t*1.7),5);
      if(style==='ghost')bladeArc(ctx,x,y-17,a+(j%2?1.35:-.9),16+j*3,p,.52);
    }
  }else if(style==='thunder'||style==='chainbolt'){
    if(!groundManaged&&(e.role==='mage'||e.role==='taoist')&&elapsed<420)rune(ctx,tx,ty,radius*.75,p,elapsed/950,'runes');
    if(hit<180){
      if(style==='chainbolt')for(const point of recent.targets.slice(1,6)){
        const [x,y]=project(point.x,point.y);
        polygon(ctx,[[cx,cy-13],[(cx+x)/2+9,(cy+y)/2-26],[x,y-13]],null,p[2],1.8);
      }
    }
  }else if(['blizzard','meteor','arrowRain'].includes(style)&&e.role!=='greatsword'){
    const releaseBefore=Math.max(0,elapsed+150);
    if(!groundManaged&&style!=='arrowRain')rune(ctx,tx,ty,radius,p,elapsed*.001,'runes');
    for(let j=0;j<(style==='arrowRain'?17:12);j++){
      const q=(releaseBefore-j*48)/(177+j%4*39);
      const b=j*2.399,d=radius*(.32+j%5*.12),x=tx+Math.cos(b)*d,y=ty+Math.sin(b)*d*groundScale;
      if(q<0||q>1.18)continue;
      const v=clamp(q),ox=x+(1-v)*(style==='meteor'?52:18),oy=y-(1-v)*(85+j%4*15);
      if(style==='blizzard'){iceShard(ctx,ox,oy,8+j%4*4,p);if(q>.93)iceShard(ctx,x,y,13,p);}
      else if(style==='meteor'){flare(ctx,ox,oy,18+j%4,p[1]);polygon(ctx,[[ox-6,oy+4],[ox-10,oy-7],[ox+38*(1.17-v),oy-37*(1.28-v)],[ox+10,oy+7]],p[1]);lozenge(ctx,ox,oy+1,5,p[2]);}
      else projectile(ctx,ox,oy,1.12,p,'rapidShot',v);
    }
  }else if(['heal','judgment','exorcism','blessing','holyNova'].includes(style)&&e.role==='priest'){
    holy(ctx,e.kind==='self'?hx:tx,e.kind==='self'?hy:ty,radius*.83,p,t,style,groundManaged);
  }else if(style==='poison'||style==='bone'||style==='bind'||style==='hexburst'||style==='lifeSiphon'&&e.role==='hexer'){
    if(!groundManaged)rune(ctx,tx,ty,radius*.81,p,t*.6,'runes');
    smoke(ctx,tx,ty-10,radius,p,t,style==='poison'?19:11);
    if(style==='bone'){
      polygon(ctx,[[tx-13,ty-27],[tx-15,ty-40],[tx-7,ty-48],[tx+8,ty-48],[tx+15,ty-40],[tx+13,ty-28],[tx+7,ty-25],[tx+6,ty-21],[tx-7,ty-21],[tx-8,ty-26]],'#ebdec3',p[1],1.4);
      for(const side of [-1,1])lozenge(ctx,tx+side*6,ty-37,4,p[0]);
    }
    if(style==='lifeSiphon'||style==='poison')bowl(ctx,ox,oy-23,p,t);
  }else if(style==='acid'||style==='spires'||style==='crystal'){
    if(!groundManaged)rune(ctx,tx,ty,radius*.64,p,elapsed/800,style==='crystal'?'runes':'cross');
    if(style==='acid'){
      for(let i=0;i<12;i++){const b=i*2.399,d=radius*.68*ease(t);lozenge(ctx,tx+d*Math.cos(b),ty+d*groundScale*Math.sin(b)-Math.sin(t*Math.PI)*((i%5)+3)*6,3+i%4,p[i%2+1]);}
      smoke(ctx,tx,ty,radius*.54,p,t);
    }else{
      for(let i=0;i<6;i++){
        if(elapsed<i*42)continue;
        const q=ease((elapsed-i*42)/170), b=i*2.39;
        const x=style==='spires'?mix(ox,ax,(i+1)/6):hx+Math.cos(b)*27,y=style==='spires'?mix(oy,ay,(i+1)/6):hy+Math.sin(b)*13;
        iceShard(ctx,x,y,(22+i%4*8)*q,p);
      }
    }
  }else if(style==='frostRing'){
    if(!groundManaged)rune(ctx,tx,ty,radius*.96,p,-t,'runes');
    for(let i=0;i<13;i++){
      const b=i*tau/13, d=radius*.82*ease(t*3);
      iceShard(ctx,tx+Math.cos(b)*d,ty+Math.sin(b)*d*groundScale,(14+i%4*6)*ease(t*3),p);
    }
  }else if(style==='blast'&&e.role==='berserker'){
    if(hit<185){
      const q=hit/185,dx=(recent.index%3-1)*10,dy=-12-(recent.index%2)*14;
      flare(ctx,cx+dx,cy+dy,43*(.65+q),p[1]);
      polygon(ctx,Array.from({length:16},(_,i)=>{const b=i*tau/16,r=(i%2?13:37)*(.72+q*.45);return [cx+dx+Math.cos(b)*r,cy+dy+Math.sin(b)*r*.78];}),p[1]+'ab',p[2],1);
      smoke(ctx,cx+dx,cy+dy,27,p,q,6);
    }
  }else if(e.role==='greatsword' && ['cleave','sundering','rush','circular','meteor'].includes(style)){
    const q=clamp(elapsed/355), x=mix(ox,ax,ease(q)),y=mix(oy,ay,ease(q))-24;
    if(style==='sundering'||style==='meteor'){
      for(let i=0;i<6;i++){
        const v=(i+1)/6, px=mix(ox,ax,v),py=mix(oy,ay,v);
        if(v>q+.25)continue;
        polygon(ctx,[[px-12,py+7],[px-6,py-1],[px+3,py-19*(1-q*.7)],[px+9,py-2],[px+15,py+2]],p[0],p[1],1);
      }
    }
    bladeArc(ctx,style==='circular'?ox:x,style==='circular'?oy-25:y,a+(style==='circular'?q*tau:0),43+q*17,p,.62);
    chips(ctx,x,y+16,p,q,20,1.6);
  }else {ctx.restore();return false;}
  ctx.restore();return true;
}

export function paintConfirmedSkillImpacts(ctx,e,project,now,groundManaged=false) {
  if(e.strikeType)return;
  const p=inferLook(e);
  for(const impact of (e.pulses??[]).slice(-4)){
    const t=(now-impact.at)/272;
    if(t<0||t>=1)continue;
    for(const point of impact.targets.slice(0,12)){
      const [x,y]=project(point.x,point.y);
      ctx.save();ctx.globalAlpha=(1-t)*.91;
      if(impact.support){
        if(!groundManaged)rune(ctx,x,y,14+ease(t)*19,p,t*.2,'cross');
        for(let j=0;j<5;j++)lozenge(ctx,x+(j-2)*8,y-t*34-5-j%2*6,2.5,p[2]);
      }else{
        if(t<.36){flare(ctx,x,y-22,23+t*18,p[1]);lozenge(ctx,x,y-22,8*(1-t),p[2]);}
        chips(ctx,x,y-21,p,t,e.role==='berserker'?20:14,e.role==='archer'?1.54:1);
        if(['poison','acid','hexburst'].includes(e.style))smoke(ctx,x,y-3,22,p,t,6);
        else if(e.style==='bloodX'){
        polygon(ctx,[[x-26,y-49],[x+25,y-8]],null,'#a72b2e',4.6*(1-t)+1);
        polygon(ctx,[[x+26,y-49],[x-25,y-8]],null,'#eca18e',4.1*(1-t)+1);
      }
      else if(['blizzard','frostBolt','frostRing'].includes(e.style))iceShard(ctx,x,y,22*ease(t),p);
        else if(['cleave','sundering','blast','meteor'].includes(e.style))oval(ctx,x,y,7+t*34,3+t*10,p[1],1.7);
      }
      ctx.restore();
    }
  }
}
