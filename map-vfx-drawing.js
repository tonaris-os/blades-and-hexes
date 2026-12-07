import { offscreenSurface } from './map-render-viewport.js';

const glowTextures=new Map();

export const TAU=Math.PI*2;
export const unit=t=>Math.max(0,Math.min(1,t));
export const ease=t=>1-(1-unit(t))**3;
export const groundScale=.5;

export function ground(c,x,y,draw){
  c.save();c.translate(x,y);c.scale(1,groundScale);draw(c);c.restore();
}

export function additive(c,draw){
  c.save();c.globalCompositeOperation='lighter';draw(c);c.restore();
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
  if(typeof OffscreenCanvas==='function'||typeof document!=='undefined'){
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
export function drawSprite(c,image,flash,sx,sy,sw,sh,dx,dy,dw,dh){
  if(!flash){c.drawImage(image,sx,sy,sw,sh,dx,dy,dw,dh);return;}
  if(!flashCanvas){flashCanvas=document.createElement('canvas');flashContext=flashCanvas.getContext('2d');}
  if(flashCanvas.width<sw)flashCanvas.width=sw;
  if(flashCanvas.height<sh)flashCanvas.height=sh;
  flashContext.clearRect(0,0,sw,sh);
  flashContext.drawImage(image,sx,sy,sw,sh,0,0,sw,sh);
  flashContext.globalCompositeOperation='source-in';
  flashContext.fillStyle='#fff';flashContext.fillRect(0,0,sw,sh);
  flashContext.globalCompositeOperation='source-over';
  c.drawImage(flashCanvas,0,0,sw,sh,dx,dy,dw,dh);
}

export function diamond(c,x,y,r,color){
  path(c,[[x,y-r],[x+r*.55,y],[x,y+r],[x-r*.55,y]],null,1,color);
}

