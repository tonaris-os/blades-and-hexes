import { isoTilemap } from './map-isometric-tilemap.js';

export function visibleGridBounds(camera,width,height,{padding=2,maxElevation=0,overhang=0,side=0,top=0}={}){
  const {halfWidth,halfHeight}=isoTilemap;
  const corners=[[-side,-top],[width+side,-top],[-side,height+maxElevation+overhang],
    [width+side,height+maxElevation+overhang]];
  let fromX=Infinity,fromY=Infinity,toX=-Infinity,toY=-Infinity;
  for(const [x,y] of corners){
    const sum=(x-camera.screenX)/halfWidth, difference=(y-camera.screenY)/halfHeight;
    const gx=camera.x+(sum-difference)/2, gy=camera.y+(sum+difference)/2;
    fromX=Math.min(fromX,gx);fromY=Math.min(fromY,gy);toX=Math.max(toX,gx);toY=Math.max(toY,gy);
  }
  return {fromX:Math.floor(fromX)-padding,fromY:Math.floor(fromY)-padding,
    toX:Math.ceil(toX)+padding,toY:Math.ceil(toY)+padding};
}

export function intersectsViewport(x,y,width,height,{side=0,above=0,below=0}={}){
  return x+side>=0&&x-side<=width&&y+below>=0&&y-above<=height;
}

export function drawSurfaceCrop(ctx,surface,originX,originY,screenW,screenH){
  const {canvas,left,top,density}=surface;
  const x=originX+left/density,y=originY+top/density;
  const dx=Math.max(0,x),dy=Math.max(0,y);
  const dw=Math.min(screenW,x+canvas.width/density)-dx,dh=Math.min(screenH,y+canvas.height/density)-dy;
  if(dw<=0||dh<=0)return false;
  ctx.drawImage(canvas,(dx-x)*density,(dy-y)*density,dw*density,dh*density,dx,dy,dw,dh);
  return true;
}

export function offscreenSurface(width,height){
  return typeof OffscreenCanvas==='function'?new OffscreenCanvas(width,height):
    Object.assign(document.createElement('canvas'),{width,height});
}

export class RenderBudget {
  quality=2;
  #pressure=0;
  #settled=0;

  observe(cpuMs,intervalMs){
    const slowFrame=intervalMs>23&&intervalMs<125;
    if(cpuMs>12||slowFrame){
      this.#pressure++;this.#settled=0;
      if(this.#pressure>=12&&this.quality>0){this.quality--;this.#pressure=0;}
    }else if(cpuMs<7.2&&intervalMs<19.5){
      this.#pressure=Math.max(0,this.#pressure-1);this.#settled++;
      if(this.#settled>=360&&this.quality<2){this.quality++;this.#settled=0;}
    }else{this.#settled=0;this.#pressure=Math.max(0,this.#pressure-1);}
  }

  resolution(width,height,dpr){
    const handheld=width<=620;
    const budget=(handheld?[365_000,520_000,745_000]:[850_000,1_200_000,1_850_000])[this.quality];
    return Math.max(1,Math.min(dpr,2,Math.sqrt(budget/Math.max(1,width*height))));
  }
}

