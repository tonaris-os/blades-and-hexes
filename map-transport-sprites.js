import { isoTilemap } from './map-isometric-tilemap.js';
import { offscreenSurface } from './map-render-viewport.js';
import { paintSceneTile,sceneFrame } from './map-scene-sprites.js';
import { path } from './map-vfx-drawing.js';

const left=-268,top=-236,width=536,height=407;
const cache=new Map(),pending=new Set();
const iso=(x,y,z=0)=>isoTilemap.worldToScreen(x,y,undefined,z);
const outline=[[-6.45,-2.05],[-5.45,-3.2],[-3.4,-3.65],[2.9,-3.65],[4.55,-3.4],
  [5.7,-2.67],[7.1,-1.46],[8.92,0],[7.1,1.46],[5.7,2.67],[4.55,3.4],
  [2.9,3.65],[-3.4,3.65],[-5.45,3.2],[-6.45,2.05]];
const darkWood=['#100e17','#36221f','#70462b','#a67444'];
const oak=['#2c1d1b','#634127','#a57648','#c4985e'];
const edge='#422b24';

function layer(draw){
  const canvas=offscreenSurface(width,height),c=canvas.getContext('2d');
  c.translate(-left,-top);c.lineJoin='round';c.lineCap='round';
  draw(c);
  return canvas;
}

function shade(c,from,to,colors){
  const g=c.createLinearGradient(...from,...to);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  return g;
}

function poly(c,points,fill,stroke=null,lineWidth=1){
  path(c,points,stroke,lineWidth,fill);
}

function plane(c,points,fill,stroke=null,lineWidth=1){
  poly(c,points.map(point=>iso(...point)),fill,stroke,lineWidth);
}

function rope(c,a,b,color='#655444',width=1){
  path(c,[a,b],color,width);
}

function hull(c,air,smuggler){
  const plank=smuggler?['#211b22','#402c2d','#584438','#78604b']:air?
    ['#10232c','#32444a','#53676b','#7d8981']:darkWood;
  function level(index,z){
    const [x,y]=outline[index],narrow=Math.min(1,-z/49);
    return iso(x*(1-.08*narrow),y*(1-.34*narrow),z);
  }
  const visible=outline.slice(7).map((_,i)=>i+7).concat(0);
  for(let i=0;i<visible.length-1;i++){
    const a=visible[i],b=visible[i+1];
    const upper=level(a,0),lower=level(a,-45);
    poly(c,[upper,level(b,0),level(b,-42),lower],
      shade(c,lower,upper,plank),'#221a20',1.6);
    for(const z of [-5,-13,-22,-31,-38]){
      rope(c,level(a,z),level(b,z),'#140f18a8',1);
      rope(c,level(a,z-1.4),level(b,z-1.4),air?'#a2b3a849':'#c794614d',.85);
    }
    for(const t of [.16,.34,.67,.82]){
      const p=level(a,-10),q=level(b,-10);
      const x=p[0]+(q[0]-p[0])*t,y=p[1]+(q[1]-p[1])*t;
      c.fillStyle=air?'#deb97d':'#c79960';c.fillRect(x-.8,y-.8,1.6,1.6);
    }
    rope(c,level(a,-44),level(b,-42),air?'#788780':'#171e25',2.5);
  }
  for(const x of [-4.5,-2.7,-.9,.9,2.7,4.5]){
    const [px,py]=iso(x,x===4.5?3.17:3.41,-21);
    c.save();c.translate(px,py);c.transform(1,-.5,0,1,0,0);
    if(air){
      c.fillStyle='#987349';c.fillRect(-8,-5,16,10);
      c.fillStyle='#62bfac';c.fillRect(-5,-2.5,10,5);
      rope(c,[-4,-2],[4,-2],'#caffdf',1);
    }else{
      c.fillStyle='#a47849';c.fillRect(-7,-5,14,10);
      c.fillStyle='#201717';c.fillRect(-5.5,-3.3,11,7.1);
      rope(c,[-5.7,4.3],[5.8,4.3],'#d1a375',1);
    }
    c.restore();
  }
}

function deck(c,smuggler){
  const rim=outline.map(([x,y])=>iso(x,y));
  poly(c,rim,smuggler?'#5c4940':'#957049','#2c2020',2);
  c.save();
  c.beginPath();rim.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.clip();
  for(let y=-4;y<=4;y++)for(let x=8;x>=-7;x--){
    const [sx,sy]=iso(x,y);
    paintSceneTile(c,'deck-planks',sx,sy,(x&1)|((y&1)<<1));
  }
  c.fillStyle=shade(c,iso(-5,-2),iso(5,3),['#2c1c257a','#f3c48634','#261c24a0']);
  c.fillRect(left,top,width,height);
  c.restore();
}

function rail(c,points,air,far=false){
  const base=far?'#463022':air?'#455758':'#69452e';
  for(let i=0;i<points.length-1;i++){
    const [x,y]=points[i],[nx,ny]=points[i+1];
    plane(c,[[x,y,0],[nx,ny,0],[nx,ny,6],[x,y,6]],base,'#301f22',1.15);
    rope(c,iso(x,y,6),iso(nx,ny,6),far?'#ad835a':'#d1a773',1.1);
    rope(c,iso(x,y,14),iso(nx,ny,14),'#62482e',3.1);
    rope(c,iso(x,y,15),iso(nx,ny,15),air?'#b99d70':'#e0b484',1);
    const count=Math.max(1,Math.round(Math.hypot(nx-x,ny-y)*1.45));
    for(let j=0;j<count;j++){
      const t=j/count,px=x+(nx-x)*t,py=y+(ny-y)*t;
      rope(c,iso(px,py,3),iso(px,py,15),'#503322',3.4);
      rope(c,iso(px,py,9),iso(px,py,16),'#bf915c',1.25);
      if(j===count-1)continue;
      const a=iso(px,py,11),b=iso(px+(nx-x)/count,py+(ny-y)/count,11);
      c.beginPath();c.moveTo(...a);c.quadraticCurveTo((a[0]+b[0])/2,(a[1]+b[1])/2+3,...b);
      c.strokeStyle='#c5a679a2';c.lineWidth=.8;c.stroke();
    }
  }
}

function box(c,x,y,w,d,z,h,colors=oak){
  const a=[x,y,z],b=[x+w,y,z],f=[x,y+d,z],q=[x+w,y+d,z];
  const high=([x,y,z])=>[x,y,z+h];
  plane(c,[a,f,high(f),high(a)],colors[0],edge);
  plane(c,[f,q,high(q),high(f)],colors[1],edge);
  plane(c,[high(a),high(b),high(q),high(f)],colors[3],edge);
  return [f,q];
}

function barrel(c,x,y){
  const [px,py]=iso(x,y);
  c.save();c.translate(px,py);
  poly(c,[[-7,-13],[7,-13],[8,-7],[7,-1],[0,2],[-7,-1],[-8,-7]],
    shade(c,[-8,0],[8,0],['#413024','#b78657','#674229']),'#3a271f');
  for(const y of [-10,-4])rope(c,[-7,y],[7,y+1],'#373b38',1.7);
  c.beginPath();c.ellipse(0,-13,7.1,3.3,0,0,Math.PI*2);
  c.fillStyle='#a67149';c.fill();c.strokeStyle='#4b3424';c.stroke();c.restore();
}

function fittings(c){
  box(c,2.5,-2.9,.66,.82,0,11);
  box(c,3.23,-2.88,.63,.65,0,8);
  for(const [x,y] of [[-.5,-2.83],[-1.2,-2.79],[4.25,-2.35]])barrel(c,x,y);
  box(c,1.25,-1.48,1.12,.88,0,3,['#362720','#5a402b','#936944','#826344']);
  for(let i=0;i<5;i++)rope(c,iso(1.3+i*.21,-1.44,3.4),iso(1.3+i*.21,-.65,3.4),'#352720',1);
  const [px,py]=iso(-2.25,-2.74);
  for(let i=0;i<4;i++){
    c.beginPath();c.ellipse(px,py,3+i*1.8,1.65+i*.62,-.34,0,Math.PI*2);
    c.strokeStyle=i%2?'#d3b181':'#614731';c.lineWidth=1.15;c.stroke();
  }
}

function lantern(c,x,y,z){
  const [px,py]=iso(x,y,z);
  rope(c,[px,py-3],[px,py+2],'#45311e',2);
  poly(c,[[px-4,py+2],[px+4,py+2],[px+3,py+11],[px-3,py+11]],'#fbbb6d','#6c492a',2);
  rope(c,[px,py+2],[px,py+10],'#8a5d31',1);
  rope(c,[px-3,py+3],[px+3,py+3],'#ffdfab',1);
}

function stern(c,air){
  const colors=air?['#203038','#526565','#637775','#ae9a77']:oak;
  box(c,-6.34,-2.24,1.02,4.48,0,26,colors);
  box(c,-6.42,-2.36,1.19,4.72,26,3,colors);
  for(let i=0;i<7;i++)rope(c,iso(-6.39,-2.28+i*.73,29.4),iso(-5.25,-2.28+i*.73,29.4),'#725437',.8);
  for(let i=0;i<3;i++)box(c,-5.02-i*.13,-.58,.25+i*.18,1.16,i*2,2.5,colors);
  for(const y of [-1.48,-.05,1.38]){
    const [px,py]=iso(-6.37,y,14);
    c.save();c.translate(px,py);c.transform(1,.5,0,1,0,0);
    c.fillStyle='#bb915e';c.fillRect(-8,-6,16,12);
    c.fillStyle=air?'#457d86':'#4d3229';c.fillRect(-6.2,-4.3,12.4,8.4);
    c.fillStyle=air?'#98c9bd':'#e4a862';c.fillRect(-5.1,-3.4,10.2,6.4);
    rope(c,[0,-3.2],[0,2.8],'#785641',1);
    rope(c,[-5.2,0],[5.1,0],'#785641',1);
    c.restore();
  }
  for(const y of [-2.22,2.22])lantern(c,-6.43,y,21);
  const wheel=iso(-5.72,-.25,39);
  rope(c,wheel,iso(-5.72,-.25,29),'#5e452e',3.5);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    rope(c,wheel,[wheel[0]+Math.cos(a)*7,wheel[1]+Math.sin(a)*8],'#be945f',1.5);
  }
  c.beginPath();c.ellipse(...wheel,6.2,7.2,-.28,0,Math.PI*2);c.strokeStyle='#714f33';c.lineWidth=1.9;c.stroke();

  for(let y=-2.28;y<2.35;y+=.38){
    rope(c,iso(-6.42,y,29),iso(-6.42,y,38),'#855e40',1.9);
    rope(c,iso(-6.42,y,32),iso(-6.42,y+.14,34),'#c7a06a',1.2);
  }
  rope(c,iso(-6.43,-2.34,38),iso(-6.43,2.34,38),'#c69e67',2.4);
}

function fabricGrain(c,x,y,w,h){
  for(let i=0;i<240;i++){
    const p=(i*1093%997)/997,q=(i*1687%991)/991;
    c.fillStyle=i%3?'#392a2540':'#ffe8bd65';
    c.fillRect(x+p*w,y+q*h,1+i%3,.7);
  }
}

function sail(c,base,height,span,palette){
  const head=iso(base,0,height);
  const a=iso(base,-span,height-10),b=iso(base,span,height-16);
  const d=iso(base+.24,span*.88,height-61),e=iso(base+.24,-span*.72,height-62);
  const middle=(a[0]+b[0])/2;
  rope(c,iso(base,-span-.15,height-9),iso(base,span+.17,height-16),'#493025',3.7);
  c.beginPath();c.moveTo(...a);
  c.quadraticCurveTo(middle,Math.min(a[1],b[1])-2,...b);
  c.bezierCurveTo(b[0]+11,b[1]+12,d[0]+16,d[1]-6,...d);
  c.quadraticCurveTo(middle+17,Math.max(d[1],e[1])+19,...e);
  c.quadraticCurveTo(a[0]+10,a[1]+31,...a);
  c.fillStyle=shade(c,a,[b[0],d[1]],palette);c.fill();
  c.strokeStyle='#795a48';c.lineWidth=1.65;c.stroke();
  c.save();c.clip();
  fabricGrain(c,a[0],Math.min(a[1],b[1]),b[0]-a[0]+11,90);
  for(const t of [.18,.38,.62,.83]){
    const x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t;
    const end=[e[0]+(d[0]-e[0])*t,e[1]+(d[1]-e[1])*t+6];
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+13,y+23,...end);
    c.strokeStyle='#7455565c';c.lineWidth=1;c.stroke();
  }
  c.restore();
  rope(c,head,[head[0],head[1]-9],'#9b6d42',2.3);
  poly(c,[[head[0],head[1]-8],[head[0]+22,head[1]-13],[head[0]+17,head[1]-5],[head[0],head[1]+1]],
    palette[3],'#554234',.8);
}

function rigging(c,smuggler){
  const masts=[{x:3.74,h:124,w:1.48},{x:.15,h:165,w:1.84},{x:-3.02,h:118,w:1.49}];
  const canvas=smuggler?['#856876','#645769','#403b53','#644454']:['#767186','#d4b897','#f4dfb5','#a2614b'];
  for(const {x,h,w} of masts){
    const top=iso(x,0,h),base=iso(x,.04,0);
    for(const [tx,ty] of [[x-.8,-3.1],[x+.7,2.85]])rope(c,iso(tx,ty,7),top,'#514638b8',.9);
    rope(c,base,top,'#3b2724',7);
    rope(c,[base[0]-1.5,base[1]],[top[0]-1.12,top[1]],'#9a7148',2.2);
    sail(c,x,h,w,canvas);
  }
  const bow=iso(8.5,0,8),tip=iso(10.58,0,23),fore=iso(3.74,0,98);
  rope(c,iso(8.52,0,-16),iso(8.88,0,11),'#624034',5.1);
  rope(c,iso(8.57,0,-5),iso(8.9,0,11),'#dab07e',1.45);
  rope(c,bow,tip,'#3f2922',6);
  rope(c,[bow[0],bow[1]-1.5],[tip[0],tip[1]-1.5],'#b4905f',2.15);
  rope(c,fore,tip,'#594a40',1.2);
  const end=iso(5.63,.25,38);
  c.beginPath();c.moveTo(...fore);c.lineTo(...tip);c.quadraticCurveTo(tip[0]-15,tip[1]+6,...end);
  c.quadraticCurveTo(end[0]-7,end[1]-9,...fore);c.closePath();
  c.fillStyle=shade(c,fore,tip,canvas.slice(0,3));c.fill();c.strokeStyle='#76584b';c.stroke();
}

function airRig(c){
  for(const [x,y] of [[-4,-2.8],[-3,2.6],[3,-2.65],[4,2.55]])
    rope(c,iso(x,y,12),iso(x,0,119),'#544b43',2.2);
  const [x,y]=iso(0,0,153);
  c.save();c.translate(x,y);c.rotate(-.43);
  c.beginPath();c.ellipse(0,0,164,49,0,0,Math.PI*2);
  c.fillStyle=shade(c,[0,-49],[0,49],['#e0bf7e','#c29562','#617b79','#2e4259']);
  c.fill();c.strokeStyle='#403643';c.lineWidth=2.3;c.stroke();
  c.save();c.clip();
  for(let i=-4;i<=4;i++){
    const x=i*33;c.beginPath();c.moveTo(x-12,-52);c.quadraticCurveTo(x+25,-6,x-5,52);
    c.strokeStyle=i%2?'#754c48a0':'#d8bf7cbe';c.lineWidth=i%2?20:5;c.stroke();
    c.beginPath();c.moveTo(x-10,-55);c.quadraticCurveTo(x+27,-6,x-3,53);
    c.strokeStyle='#f8d79e8c';c.lineWidth=1;c.stroke();
  }
  fabricGrain(c,-162,-50,324,100);
  c.restore();
  c.beginPath();c.ellipse(0,-14,143,26,0,3.28,6.1);
  c.strokeStyle='#ffe7ae9e';c.lineWidth=1.4;c.stroke();
  c.restore();
}

function airEngine(c,x,y){
  const [px,py]=iso(x,y,-15);
  c.save();c.translate(px,py);
  poly(c,[[-13,1],[-8,-9],[12,-11],[18,-4],[11,7],[-9,9]],
    shade(c,[-1,12],[0,-10],['#182735','#896e4e','#d0ac74']),'#2c282c',1.3);
  c.beginPath();c.ellipse(-8,0,6,8,-.4,0,Math.PI*2);
  c.fillStyle='#64d2b9';c.fill();c.strokeStyle='#26363c';c.stroke();
  rope(c,[-9,0],[5,-3],'#d0ffdb',1.4);
  c.restore();
}

export function warmTransportSprites(kind,onReady){
  if(cache.has(kind)||pending.has(kind)||!sceneFrame('deck-planks'))return;
  pending.add(kind);
  const bake=()=>{
    pending.delete(kind);
    transportSprites(kind);
    onReady?.();
  };
  if(globalThis.requestIdleCallback)requestIdleCallback(bake,{timeout:100});
  else setTimeout(bake,16);
}

export function transportSprites(kind,{cachedOnly=false}={}){
  let art=cache.get(kind);
  if(art||cachedOnly)return art;
  if(!sceneFrame('deck-planks'))return null;
  const air=kind==='airship',smuggler=kind==='smuggler';
  art={
    left,top,width,height,
    hull:layer(c=>{
      hull(c,air,smuggler);deck(c,smuggler);rail(c,outline.slice(0,8),air,true);
      stern(c,air);fittings(c);
      if(air){airEngine(c,-4.65,-2.4);airEngine(c,-3.12,3.25);}
      if(air)airRig(c);else rigging(c,smuggler);
    }),
    rail:layer(c=>rail(c,[...outline.slice(7),outline[0]],air)),
  };
  cache.set(kind,art);
  return art;
}
