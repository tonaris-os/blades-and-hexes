import { additive,circle,diamond,ease,glow,ground,path,TAU,unit } from './map-vfx-drawing.js';
import { offscreenSurface } from './map-render-viewport.js';

const white='#fffafd',gold='#ffda8c',purple='#c78aff',green='#a8f566',ice='#a6edff';
const point=(r,a)=>[Math.cos(a)*r,Math.sin(a)*r];
const runeTextures=new Map();

export function energyStroke(c,points,color,width){
  const alpha=c.globalAlpha;
  c.beginPath();
  c.moveTo(...points[0]);
  for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
  c.strokeStyle=color;
  c.globalAlpha=alpha*.22;c.lineWidth=width*3.6;c.stroke();
  c.globalAlpha=alpha*.81;c.lineWidth=width*1.45;c.stroke();
  c.strokeStyle=white;
  c.globalAlpha=alpha;c.lineWidth=Math.max(.6,width*.49);c.stroke();
}

function polygon(c,count,r,turn,color,width){
  path(c,Array.from({length:count+1},(_,i)=>point(r,turn+i*TAU/count)),color,width);
}

function runeRing(c,r,turn,tint,inner){
  c.save();c.rotate(turn);
  circle(c,0,0,r,tint,1.6);
  circle(c,0,0,r*(inner?.87:.92),inner?tint+'b0':white,.55);
  for(let index=0;index<8;index++){
    const a=index*TAU/8, length=r*(index%2?.11:.18), at=r*(inner?.77:1);
    c.save();c.rotate(a);c.translate(at,0);
    path(c,[[-length,-length*.66],[0,0],[-length,length*.66],[-length*.54,0],[length*.28,0]],index%2?tint:white,.72);
    c.restore();
  }
  if(inner)polygon(c,4,r*.68,Math.PI/4,tint,1);
  else for(const turn of [0,Math.PI/4])polygon(c,4,r*.85,turn,tint,.7);
  c.restore();
}

function paintRotatingRunes(c,r,turn,tint,inner){
  const key=tint+(inner?'i':'o');
  let canvas=runeTextures.get(key);
  if(!canvas){
    canvas=offscreenSurface(152,152);
    const paint=canvas.getContext('2d');
    paint.translate(76,76);
    paint.scale(1.5,1.5);
    runeRing(paint,43,0,tint,inner);
    if(runeTextures.size>=48)runeTextures.delete(runeTextures.keys().next().value);
    runeTextures.set(key,canvas);
  }
  const halfSize=r*76/(43*1.5);
  c.save();
  c.rotate(turn);
  c.drawImage(canvas,-halfSize,-halfSize,halfSize*2,halfSize*2);
  c.restore();
}

export function paintCastSigil(c,x,y,profile,line,now,reduced=false){
  const t=line.warmup, since=now-line.release;
  const life=since<0?(.28+ease(t)*.47):.72*(1-unit(since/175));
  if(life<=0||now<line.start)return;
  const radius=(profile.power>=2?39:31)*(.66+.34*ease(t));
  const turn=reduced?0:(now-line.start)*.0038;
  ground(c,x,y,layer=>additive(layer,ctx=>{
    ctx.globalAlpha*=life;
    glow(ctx,0,0,radius*1.38,profile.tint,.35);
    paintRotatingRunes(ctx,radius,turn,profile.tint,false);
    paintRotatingRunes(ctx,radius*.63,-turn*.85,profile.tint,true);
    diamond(ctx,0,0,4+t*2,white);
  }));
}

function forks(c,r,seed,tint,frost,dense){
  const count=frost?6:7;
  for(let i=0;i<count;i++){
    const a=i*TAU/count+seed,root=point(r*.12,a),knee=point(r*.55,a+.12);
    const line=[root,point(r*.32,a-.08),knee,point(r*.72,a-.11),point(r,a+.02)];
    if(dense){
      energyStroke(c,line,tint,frost?.85:1.35);
      path(c,[knee,point(r*.82,a+.31),point(r*.91,a+.30)],tint,.8);
    }else path(c,line,tint,frost?.85:1.35);
  }
  if(frost)polygon(c,6,r*.79,seed,ice,.95);
}

function shieldSeal(c,r,color){
  path(c,[[-r*.37,-r*.46],[0,-r*.59],[r*.37,-r*.46],[r*.31,r*.14],[0,r*.56],[-r*.31,r*.14],[-r*.37,-r*.46]],color,1.8);
  energyStroke(c,[[0,-r*.39],[0,r*.36]],color,1.7);
  energyStroke(c,[[-r*.24,-r*.16],[r*.24,-r*.16]],color,1.5);
}

function lotus(c,r,bloom){
  for(let i=0;i<8;i++){
    c.save();c.rotate(i*TAU/8);
    c.beginPath();c.moveTo(0,0);
    c.quadraticCurveTo(r*.50,-r*.27,r*bloom,0);
    c.quadraticCurveTo(r*.50,r*.27,0,0);
    c.strokeStyle=i%2?gold:white;c.lineWidth=1.1;c.stroke();
    c.restore();
  }
}

const rings=new Set(['steel','dragonCuts','bloodCuts','ember','thunder','fireStar','arrowRain','wind','crystal','arcLance']);
const seals=new Set(['holyChains','holySeal','boneSeal','trigram','healing']);
const pools=new Set(['poison','acid']);

export function paintContactGround(c,x,y,e,now,quality=2){
  const t=unit((now-e.start)/(e.end-e.start)), r=e.radius;
  const {kind,tint,mark}=e, a=e.seed;
  if(!mark&&!rings.has(kind)&&!seals.has(kind)&&!pools.has(kind)&&kind!=='frost')return;
  ground(c,x,y,ctx=>{
    if(mark||pools.has(kind)){
      ctx.save();ctx.globalAlpha*=1-t;
      const color=pools.has(kind)?(kind==='acid'?'#547421':'#342440'):mark==='ice'?'#1a415c':'#170e13';
      glow(ctx,0,0,r*1.26,color,.96);
      ctx.restore();
    }
    additive(ctx,layer=>{
      layer.globalAlpha*=1-t;
      if(rings.has(kind)){
        const radius=r*(.29+ease(t*2)*.77);
        if(quality)glow(layer,0,0,radius,tint,.22);
        circle(layer,0,0,radius,tint,2.2*(1-t)+.55);
        circle(layer,0,0,radius*.89,white,.65);
      }
      if(mark||kind==='frost'||kind==='thunder'){
        const hue=mark==='ice'||kind==='frost'?ice:tint;
        forks(layer,r*(.6+.4*ease(t*2)),a,hue,hue===ice,quality>0);
      }
      if(seals.has(kind)){
        const size=r*(.65+.35*ease(t*3));
        glow(layer,0,0,size,tint,.19);
        circle(layer,0,0,size,tint,1.15);
        if(kind==='healing')lotus(layer,size,.67+.31*ease(t*3));
        else if(kind==='trigram')runeRing(layer,size,a+t,gold,true);
        else if(kind==='boneSeal')polygon(layer,6,size*.87,a,purple,1);
        else shieldSeal(layer,size,gold);
      }
      if(pools.has(kind)){
        glow(layer,0,0,r,tint,.28);
        circle(layer,0,0,r*.88,tint+'bb',1.55);
        for(let i=0;i<6;i++){
          const [u,v]=point(r*(.24+i%3*.23),a+i*2.4);
          circle(layer,u,v,2+((t*2+i*.39)%1)*5,tint,.9);
        }
      }
    });
  });
}

export function boltStroke(c,x,y,tx,ty,seed,tint,broad=false){
  const length=Math.hypot(tx-x,ty-y)||1,nx=(ty-y)/length,ny=(x-tx)/length;
  const points=[[x,y]];
  for(let i=1;i<7;i++){
    const t=i/7, bend=Math.sin(seed+i*13.91)*(broad?19:12)*Math.sin(Math.PI*t);
    points.push([x+(tx-x)*t+nx*bend,y+(ty-y)*t+ny*bend]);
  }
  points.push([tx,ty]);
  energyStroke(c,points,tint,broad?5:2.7);
  for(let j=2;j<=4;j+=2){
    const [px,py]=points[j];
    path(c,[[px,py],[px+nx*19,py+ny*19+11],[px+nx*28,py+ny*28+20]],tint,1.2);
  }
}

function slashes(c,x,y,t,seed,count,tint){
  for(let i=0;i<count;i++){
    const life=unit(1-(t-i*.019)/.66);
    if(t<i*.019||life<=0)continue;
    const a=seed+i*2.34, length=(20+i%3*7)*(.62+ease(1-life)*.38);
    c.save();c.globalAlpha*=life;
    const nx=Math.cos(a),ny=Math.sin(a),side=(i%3-1)*11;
    const sx=x-ny*side,sy=y+nx*side;
    energyStroke(c,[[sx-nx*length,sy-ny*length],[sx,sy],[sx+nx*length,sy+ny*length]],i%3?tint:'#e1d0ff',1.65);
    c.restore();
  }
}

function chainSpirals(c,x,y,t,tint,quality){
  for(let strand=0;strand<2;strand++)for(let i=0;i<9;i+=quality?1:2){
    const k=i/8, a=i*.57+strand*Math.PI+t*3.2;
    const height=k*(18+ease(t*2)*33), w=20*(1-k*.36);
    const px=x+Math.cos(a)*w,py=y+Math.sin(a)*7-height;
    c.beginPath();c.ellipse(px,py,4.5,i%2?1.6:2.5,a*.67,0,TAU);
    c.strokeStyle=i%2?tint:white;c.lineWidth=.95;c.stroke();
  }
}

const airKinds=new Set(['dragonCuts','bloodCuts','holyChains','boneSeal','shadow','fireStar','soulVortex','talisman','arcLance','thunder','poison']);
export function paintContactAir(c,x,y,e,now,project,quality=2){
  const {kind,tint,seed}=e;
  if(!airKinds.has(kind))return;
  const t=unit((now-e.start)/(e.end-e.start));
  if(kind==='shadow'){
    for(let i=0;i<3;i++)glow(c,x+(i-1)*17,y-16-t*18,15+t*9,'#21132f',.62*(1-t));
  }else if(kind==='poison'){
    for(let i=0;i<5;i+=quality?1:2)glow(c,x+Math.sin(seed+i*3.6+t*4.6)*32,y-5-t*(18+i%3*8),13+i%3*5,'#365928',.65*(1-t));
  }
  additive(c,ctx=>{
    ctx.globalAlpha*=1-t;
    if(kind==='dragonCuts'||kind==='bloodCuts'||kind==='shadow'){
      const color=kind==='bloodCuts'?'#ff6689':kind==='dragonCuts'?'#b3eaff':purple;
      slashes(ctx,x,y-25,t,seed,kind==='dragonCuts'?9:kind==='bloodCuts'?7:5,color);
      glow(ctx,x,y-25,30,color,.36);
    }else if(kind==='holyChains'||kind==='boneSeal'||kind==='poison'){
      chainSpirals(ctx,x,y,t,kind==='holyChains'?gold:purple,quality);
    }else if(kind==='soulVortex'){
      for(let i=0;i<3;i++){
        const color=i%2?'#ed557b':green;
        const points=Array.from({length:17},(_,j)=>{
          const u=j/16,a=seed+u*TAU*1.28+t*4+i*TAU/3;
          return [x+Math.cos(a)*(24-u*11)*(1+t*.48),y-u*86-t*23+Math.sin(a)*8];
        });
        energyStroke(ctx,points,color,1.35);
      }
      glow(ctx,x,y-79-t*18,31,'#d9466f',.5);
    }else if(kind==='arcLance'){
      const [ox,oy]=project(e.fromX,e.fromY);
      boltStroke(ctx,ox,oy-29,x,y-18,seed+Math.floor(t*8)*.52,ice,true);
      glow(ctx,x,y-14,31,ice,.45);
    }else if(kind==='thunder'&&e.role==='berserker'){
      for(let i=0;i<3;i++){
        const px=x+(i-1)*23;
        boltStroke(ctx,px+(i-1)*15,y-93-i*12,px,y+Math.sin(i)*10,seed+i*4,gold,i===1);
      }
    }else if(kind==='fireStar'||kind==='talisman'){
      const peak=1-ease(t), r=8+30*peak;
      glow(ctx,x,y-24,26,tint,.64);
      for(const a of [seed,seed+Math.PI/2]){
        const [u,v]=point(r,a);
        energyStroke(ctx,[[x-u,y-24-v],[x,y-24],[x+u,y-24+v]],tint,2.1*peak+.6);
      }
      if(kind==='talisman'){
        ctx.save();ctx.translate(x,y-23-t*10);ctx.rotate(-.18+t*.35);
        path(ctx,[[-6,-10],[6,-10],[6,10],[-6,10],[-6,-10]],gold,1,'#b04e36');
        path(ctx,[[-3,-4],[3,-4],[0,-7],[0,6],[4,3]],white,1);ctx.restore();
      }
    }
  });
}
