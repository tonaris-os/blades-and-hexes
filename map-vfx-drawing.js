import { offscreenSurface } from './map-render-viewport.js';

const glowTextures=new Map();
const lowPowerContexts=new WeakSet();

export function setLowPowerEffects(c,enabled){
  if(enabled)lowPowerContexts.add(c);
  else lowPowerContexts.delete(c);
}

export const lowPowerEffects=c=>lowPowerContexts.has(c);

export function useAdditiveBlend(c){
  if(!lowPowerEffects(c))c.globalCompositeOperation='lighter';
}

export const TAU=Math.PI*2;
export const unit=t=>Math.max(0,Math.min(1,t));
export const ease=t=>1-(1-unit(t))**3;
export const groundScale=.5;

export function ground(c,x,y,draw){
  c.save();c.translate(x,y);c.scale(1,groundScale);draw(c);c.restore();
}

export function additive(c,draw){
  c.save();useAdditiveBlend(c);draw(c);c.restore();
}

export function path(c,points,color,width=1,fill=null){
  c.beginPath();
  for(let i=0;i<points.length;i++)c[i?'lineTo':'moveTo'](...points[i]);
  if(fill){c.closePath();c.fillStyle=fill;c.fill();}
  if(color){c.strokeStyle=color;c.lineWidth=width;c.stroke();}
}

export function circle(c,x,y,r,color,width=1,start=0,end=TAU){
  c.beginPath();c.arc(x,y,Math.max(.1,r),start,end);
  c.strokeStyle=color;c.lineWidth=width;c.stroke();
}

export function glow(c,x,y,r,color,alpha=.55){
  c.save();
  c.globalAlpha*=alpha;
  if(lowPowerEffects(c)){
    c.globalAlpha*=.55;
    fillOval(c,x,y,r*.24,r*.24,color,0);
  }else if(typeof OffscreenCanvas==='function'||typeof document!=='undefined'){
    let sprite=glowTextures.get(color);
    if(!sprite){
      sprite=offscreenSurface(64,64);
      const paint=sprite.getContext('2d'),gradient=paint.createRadialGradient(32,32,0,32,32,32);
      gradient.addColorStop(0,color);gradient.addColorStop(1,'transparent');
      paint.fillStyle=gradient;paint.fillRect(0,0,64,64);
      if(glowTextures.size>=72)glowTextures.delete(glowTextures.keys().next().value);
      glowTextures.set(color,sprite);
    }
    c.drawImage(sprite,x-r,y-r,2*r,2*r);
  }else{
    const gradient=c.createRadialGradient(x,y,0,x,y,r);
    gradient.addColorStop(0,color);gradient.addColorStop(1,'transparent');
    c.fillStyle=gradient;c.fillRect(x-r,y-r,2*r,2*r);
  }
  c.restore();
}

let flashCanvas, flashContext;
export function drawSprite(c,image,flash,sx,sy,sw,sh,dx,dy,dw,dh,flashColor='#fff'){
  if(!flash){c.drawImage(image,sx,sy,sw,sh,dx,dy,dw,dh);return;}
  if(!flashCanvas){flashCanvas=document.createElement('canvas');flashContext=flashCanvas.getContext('2d');}
  if(flashCanvas.width<sw)flashCanvas.width=sw;
  if(flashCanvas.height<sh)flashCanvas.height=sh;
  flashContext.clearRect(0,0,sw,sh);
  flashContext.drawImage(image,sx,sy,sw,sh,0,0,sw,sh);
  flashContext.globalCompositeOperation='source-in';
  flashContext.fillStyle=flashColor;flashContext.fillRect(0,0,sw,sh);
  flashContext.globalCompositeOperation='source-over';
  c.drawImage(flashCanvas,0,0,sw,sh,dx,dy,dw,dh);
}

export function diamond(c,x,y,r,color){
  path(c,[[x,y-r],[x+r*.55,y],[x,y+r],[x-r*.55,y]],null,1,color);
}

export function fillOval(c,x,y,rx,ry,color,angle=0){
  c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),angle,0,TAU);
  c.fillStyle=color;c.fill();
}

// The same solid, tapered wake works behind arrows, bottles, blades and spells.
export function energyTail(c,x,y,angle,length,width,tint,phase=0){
  c.save();c.translate(x,y);c.rotate(angle);
  const alpha=c.globalAlpha, bend=Math.sin(phase*TAU)*width*.85;
  const draw=(reach,thick,color,opacity)=>{
    c.globalAlpha=alpha*opacity;c.fillStyle=color;c.beginPath();
    c.moveTo(-reach,bend);
    c.quadraticCurveTo(-reach*.43,-thick*1.48,thick*.20,-thick);
    c.quadraticCurveTo(thick*1.55,0,thick*.20,thick);
    c.quadraticCurveTo(-reach*.40,thick*1.25,-reach,bend);c.fill();
  };
  draw(length,width*1.85,tint,.19);
  draw(length*.82,width,tint,.74);
  draw(length*.51,width*.40,'#FFFFFF',.97);
  c.restore();
}

export function crescentRibbon(c,x,y,angle,radius,sweep,tint,width,lit,phase=0){
  c.save();c.translate(x,y);c.rotate(angle);
  const base=c.globalAlpha;
  const point=(u,offset)=>{
    const a=(u-.5)*sweep, taper=Math.sin(Math.PI*u)**.64;
    const r=radius*(.79+.21*u)+offset*taper;
    return [Math.cos(a)*r,Math.sin(a)*r*.69];
  };
  const band=(from,to,outer,inner,color,opacity)=>{
    c.globalAlpha=base*opacity;
    c.fillStyle=color;c.beginPath();
    const span=to-from;
    for(let i=0;i<=14;i++)c[i?'lineTo':'moveTo'](...point(from+span*i/14,outer));
    for(let i=14;i>=0;i--)c.lineTo(...point(from+span*i/14,inner));
    c.closePath();c.fill();
  };
  if(lit){
    band(0,1,width*.52,-width*1.58,tint,.21);
    band(.02,.99,width*.21,-width*.78,tint,.78);
    band(.12,.96,width*.08,-width*.17,'#FFFFFF',.99);
    for(let i=0;i<3;i++){
      const start=.13+i*.20+(phase%1)*.07;
      band(start,start+.12,-width*(.28+i*.11),-width*(.40+i*.11),'#FFFFFF',.32-i*.065);
    }
  }else{
    band(0,1,width*.22,-width*1.22,tint,.42);
    band(.12,.86,-width*.41,-width*.94,'#111018',.40);
  }
  c.restore();
}

