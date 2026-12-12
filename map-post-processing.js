import { isoTilemap } from './map-isometric-tilemap.js';
import { offscreenSurface } from './map-render-viewport.js';
import { glow,unit } from './map-vfx-drawing.js';

const grades={
  east:['#ffe1a0','#6a9a71','#162d40'],
  europe:['#b9d0dd','#577797','#151f38'],
  america:['#ffe1a0','#ad7043','#322146'],
  abyss:['#ffe2aa','#8061aa','#1e102e'],
  capital:['#f0c88c','#6e9e9c','#172539'],
};
const edgeColors={neutral:'#08060e',boss:'#7544b0',hit:'#b63548'};
const glowGain=[.67,.82,1];
const sourceCaps=[16,30,48];
const reflectionCaps=[2,5,8];
const glintCaps=[35,64,100];
const bucketSize=32;

export const cinematicEffectsEnabled=({lowPower=false,quiet=false}={})=>!lowPower&&!quiet;
export const isWaterSurface=cell=>!cell.bridge&&(cell.shallow||cell.terrain==='water'||cell.terrain==='shallow-water');

const environmentLight=new WeakMap();
const rimSprites=new WeakMap();
const sceneSunSlope=.24;
let directionShadow,propOcclusion;
let caustics;
const shores=[[-24,0],[0,-12],[24,0],[0,12]];
const nearWater=cell=>cell.terrain==='water'||cell.terrain==='shallow-water'||cell.shallow;

export function shorelineEdges(layout,x,y){
  let mask=0;
  for(const [i,[dx,dy]] of [[0,-1],[1,0],[0,1],[-1,0]].entries()){
    const cell=layout.getCell(x+dx,y+dy);
    if(!cell.bridge&&!nearWater(cell))mask|=1<<i;
  }
  return mask;
}

export function setEnvironmentLight(c,strength,quality=1){
  let state=environmentLight.get(c);
  if(!state){state={strength:0,budget:0};environmentLight.set(c,state);}
  state.strength=strength;
  state.budget=quality===2?3:2;
}

// Lit edges are built once from the real sprite alpha so the line stays inside the silhouette.
export function paintSunlitSprite(c,image,sx,sy,sw,sh,x,y,w,h,flip=false){
  c.drawImage(image,sx,sy,sw,sh,x,y,w,h);
  const light=environmentLight.get(c);
  if(!light?.strength||w<30||h<25)return;
  let cache=rimSprites.get(image);
  if(!cache){cache=new Map();rimSprites.set(image,cache);}
  const key=[sx,sy,sw,sh,flip].join(':');
  let edge=cache.get(key);
  if(!edge&&light.budget>0){
    light.budget--;
    const density=Math.min(1,112/Math.max(sw,sh)),width=Math.max(1,Math.round(sw*density)),height=Math.max(1,Math.round(sh*density));
    edge=offscreenSurface(width,height);
    const mask=edge.getContext('2d');
    mask.drawImage(image,sx,sy,sw,sh,0,0,width,height);
    mask.globalCompositeOperation='destination-out';
    mask.drawImage(image,sx,sy,sw,sh,flip?-1.25:1.25,1.1,width,height);
    mask.globalCompositeOperation='source-in';
    const gold=mask.createLinearGradient(flip?width:0,0,flip?0:width,height);
    gold.addColorStop(0,'#fff1c7');
    gold.addColorStop(.53,'#e8c992aa');
    gold.addColorStop(1,'#e3b97600');
    mask.fillStyle=gold;mask.fillRect(0,0,width,height);
    propOcclusion??=offscreenSurface(112,112);
    const shade=propOcclusion.getContext('2d');
    shade.globalCompositeOperation='source-over';shade.clearRect(0,0,112,112);
    shade.drawImage(image,sx,sy,sw,sh,0,0,width,height);
    shade.globalCompositeOperation='source-in';
    const ambient=shade.createLinearGradient(flip?width:0,height*.16,flip?0:width,height*.86);
    ambient.addColorStop(0,'#130e1e00');ambient.addColorStop(.48,'#130e1e00');
    ambient.addColorStop(.74,'#130e1e22');ambient.addColorStop(1,'#130e1e49');
    shade.fillStyle=ambient;shade.fillRect(0,0,width,height);
    mask.globalCompositeOperation='destination-over';mask.drawImage(propOcclusion,0,0);
    if(cache.size>=96)cache.delete(cache.keys().next().value);
    cache.set(key,edge);
  }
  if(!edge)return;
  c.save();c.globalAlpha*=light.strength;
  c.drawImage(edge,x,y,w,h);
  c.restore();
}

export function paintDirectionalShadow(c,x,y,width,height,daylight){
  if(!directionShadow){
    directionShadow=offscreenSurface(104,30);
    const stamp=directionShadow.getContext('2d');
    stamp.save();stamp.scale(1,.29);
    // The gradient is laid out in unscaled stamp space for a soft projected tail.
    const soft=stamp.createRadialGradient(36,52,3,49,52,48);
    soft.addColorStop(0,'#171425b8');soft.addColorStop(.56,'#19172663');soft.addColorStop(1,'#19172600');
    stamp.fillStyle=soft;stamp.fillRect(0,0,104,104);
    stamp.restore();
  }
  const length=width*.6+height*(1-daylight*.46)*.72;
  c.save();c.translate(x,y);c.rotate(sceneSunSlope);
  c.globalAlpha*=.32+.32*daylight;
  c.drawImage(directionShadow,-width*.20,-width*.15,length,width*.32);
  c.restore();
}

function causticTexture(){
  if(caustics)return caustics;
  caustics=offscreenSurface(128,64);
  const c=caustics.getContext('2d');
  for(let layer=0;layer<2;layer++){
    c.strokeStyle=layer?'#e3fbf1':'#b4e4ec66';c.lineWidth=layer?.65:2.6;
    c.beginPath();
    for(let i=0;i<5;i++)for(let j=0;j<3;j++){
      const x=i*26+(j%2)*12,y=j*18+6,shift=Math.sin(i*2.2+j*1.43)*4;
      c.moveTo(x-12,y+shift);c.quadraticCurveTo(x-5,y-6,x+2,y-3);
      c.quadraticCurveTo(x+11,y+3,x+13,y-2);
      c.moveTo(x+2,y-3);c.quadraticCurveTo(x+4,y+4,x+10,y+12);
    }
    c.stroke();
  }
  return caustics;
}

function paintShoreWave(c,x,y,mask,seed,time){
  const tide=.5+.5*Math.sin(time*.0021+(seed&31)*.07);
  for(let i=0;i<4;i++){
    if(!(mask&(1<<i)))continue;
    const a=shores[i],b=shores[(i+1)%4];
    const point=(t,inset)=>[x+(a[0]+(b[0]-a[0])*t)*inset,y+(a[1]+(b[1]-a[1])*t)*inset];
    const t=.08+((seed>>>(i*3))&7)*.022,span=.54+tide*.16;
    const inset=.97-tide*.18;
    c.globalAlpha=.16+tide*.19;
    c.strokeStyle='#def4e9';c.lineWidth=.65+tide*.36;
    c.beginPath();c.moveTo(...point(t,inset));
    c.quadraticCurveTo(...point(t+span*.37,inset-.13),...point(t+span,inset+.015));c.stroke();
    c.globalAlpha=.12+tide*.09;c.fillStyle='#effbf1';
    for(let j=0;j<4;j++){const [px,py]=point(t+.08+j*.14,inset-.09-(j%2)*.08);c.fillRect(px,py,1.2,.75);}
  }
}

export function paintFootprintOcclusion(c,x,y,width){
  c.save();
  c.fillStyle='#110c1b23';
  c.beginPath();
  c.ellipse(x,y+5,width*.47,width*.135,0,0,Math.PI*2);
  c.fill();
  c.fillStyle='#110b1870';c.beginPath();
  c.ellipse(x-width*.025,y+2,width*.36,width*.055,.11,0,Math.PI*2);c.fill();
  c.restore();
}

export class ScenePostProcessing {
  #source;
  #blur;
  #emitCount=0;
  #water=[];
  #waterPath;
  #waterBuckets=new Set();
  #usedReflections=0;
  #usedLightReflections=0;
  #gradeCache;
  #damageCombat=null;
  #damageSerial;
  #hitAt=-Infinity;

  begin({w,h,quality,lowPower,quiet,visualTime}){
    this.active=cinematicEffectsEnabled({lowPower,quiet});
    this.w=w;this.h=h;this.quality=quality;this.time=visualTime;
    this.#emitCount=0;this.#water.length=0;this.#waterPath=null;
    this.#usedReflections=0;this.#usedLightReflections=0;
    this.#waterBuckets.clear();
    if(!this.active){this.#source=null;this.#blur=null;this.#gradeCache=null;}
  }

  damagePulse(combat,now){
    if(combat!==this.#damageCombat){
      this.#damageCombat=combat;this.#damageSerial=combat?.player.damageSerial;this.#hitAt=-Infinity;
    }else if(combat?.player.damageSerial!==this.#damageSerial){
      this.#damageSerial=combat?.player.damageSerial;this.#hitAt=now;
    }
    return unit(1-(now-this.#hitAt)/450);
  }

  water(x,y,seed,shallow,shore=0){
    if(!this.active||x< -32||x>this.w+32||y< -16||y>this.h+16)return;
    this.#water.push({x,y,seed,shallow,shore});
    this.#waterBuckets.add(Math.floor(x/bucketSize)+','+Math.floor(y/bucketSize));
  }

  paintWater(c,daylight,block){
    if(!this.#water.length)return;
    const mask=new Path2D(),{halfWidth,halfHeight}=isoTilemap;
    for(const {x,y} of this.#water){
      mask.moveTo(x-halfWidth-.35,y);mask.lineTo(x,y-halfHeight-.35);
      mask.lineTo(x+halfWidth+.35,y);mask.lineTo(x,y+halfHeight+.35);mask.closePath();
    }
    this.#waterPath=mask;
    c.save();c.clip(mask);c.globalCompositeOperation='screen';c.lineWidth=.85;
    c.strokeStyle=daylight>.45?grades[block]?.[0]??grades.capital[0]:'#a7c9eb';
    const cap=glintCaps[this.quality],shoreCap=[32,64,108][this.quality];
    let shoresDrawn=0,causticsDrawn=0;
    for(const {x,y,seed,shallow,shore} of this.#water){
      if(shore&&shoresDrawn<shoreCap){paintShoreWave(c,x,y,shore,seed,this.time);shoresDrawn++;}
      if(shallow&&causticsDrawn<cap/2&&(seed&3)===1){
        const phase=this.time*.00066+(seed&63)*.09;
        c.globalAlpha=(.06+.09*daylight)*(.65+.35*Math.sin(phase));
        c.drawImage(causticTexture(),x-30+Math.sin(phase)*3,y-13,60,26);
        causticsDrawn++;
      }
    }
    c.strokeStyle=daylight>.45?grades[block]?.[0]??grades.capital[0]:'#a7c9eb';
    c.lineWidth=.85;
    for(let i=0,stride=Math.max(1,Math.ceil(this.#water.length/cap));i<this.#water.length;i+=stride){
      const {x,y,seed,shallow}=this.#water[i];
      const phase=this.time*.00105+(seed&127)*.053;
      const drift=Math.sin(phase)*6, pulse=(.5+.5*Math.sin(phase*1.4))**2;
      const length=3+(seed>>>8&7);
      const px=x+drift+(seed>>>16&7)-3,py=y+Math.cos(phase*.74)*4;
      c.globalAlpha=(shallow?.22:.34)*(.22+.78*pulse);
      c.beginPath();c.moveTo(px-length,py);c.quadraticCurveTo(px,py-1.7,px+length,py+.55);c.stroke();
    }
    c.restore();
  }

  paintReflections(c,draw){
    if(!this.#waterPath)return;
    c.save();c.clip(this.#waterPath);draw();c.restore();
  }

  reflect(c,x,y,draw,{alpha=.20,stretch=.61,reach=68,light=false}={}){
    const cap=reflectionCaps[this.quality];
    if(!this.#waterPath||(light?this.#usedLightReflections>=Math.ceil(cap/2):this.#usedReflections>=cap))return;
    const bx=Math.floor(x/bucketSize),by=Math.floor(y/bucketSize);
    let nearby=false;
    for(let row=by-1;row<=Math.floor((y+reach)/bucketSize)&&!nearby;row++)
      for(let col=bx-1;col<=bx+1;col++)if(this.#waterBuckets.has(col+','+row)){nearby=true;break;}
    if(!nearby)return;
    if(light)this.#usedLightReflections++;else this.#usedReflections++;
    c.save();
    c.globalAlpha*=alpha;
    c.translate(x+Math.sin(this.time/440+x*.055)*1.65,y+.5);
    c.scale(1,-stretch);
    draw(c);
    c.restore();
  }

  #surface(canvas,width,height){
    if(!canvas)return offscreenSurface(width,height);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    return canvas;
  }

  emit(x,y,radius,color,intensity,flatten=1){
    if(!this.active||!color||intensity<.02||this.#emitCount>=sourceCaps[this.quality]||
      x+radius<0||y+radius<0||x-radius>this.w||y-radius>this.h)return;
    if(this.#emitCount===0){
      const density=Math.min([.18,.25,.34][this.quality],Math.sqrt(125_000/(this.w*this.h)));
      this.#source=this.#surface(this.#source,Math.max(1,Math.ceil(this.w*density)),Math.max(1,Math.ceil(this.h*density)));
      const layer=this.#source.getContext('2d');
      layer.setTransform(1,0,0,1,0,0);
      layer.clearRect(0,0,this.#source.width,this.#source.height);
      layer.setTransform(this.#source.width/this.w,0,0,this.#source.height/this.h,0,0);
      layer.globalCompositeOperation='lighter';
    }
    this.#emitCount++;
    const layer=this.#source.getContext('2d');
    layer.save();layer.translate(x,y);layer.scale(1,flatten);
    glow(layer,0,0,radius,color,intensity);
    layer.restore();
  }

  paintBloom(c){
    if(!this.#emitCount)return;
    const source=this.#source;
    let wide=source;
    if(this.quality>0){
      this.#blur=this.#surface(this.#blur,source.width,source.height);
      const blur=this.#blur.getContext('2d');
      if('filter' in blur){
        blur.clearRect(0,0,source.width,source.height);
        blur.filter='blur('+([0,2.6,4.2][this.quality])+'px)';
        blur.drawImage(source,0,0);
        blur.filter='none';
        wide=this.#blur;
      }
    }
    c.save();c.globalCompositeOperation='screen';c.imageSmoothingEnabled=true;
    c.globalAlpha*=.72*glowGain[this.quality];c.drawImage(wide,0,0,this.w,this.h);
    if(wide!==source){c.globalAlpha*=.62;c.drawImage(source,0,0,this.w,this.h);}
    c.restore();
  }

  paintGrade(c,{daylight,block,rageColor,rageStrength=0,hit=0,boss=0,pixelScale=1}){
    if(!this.active)return;
    const key=[this.w,this.h,block,pixelScale,c.canvas.width,c.canvas.height].join(':');
    const {w,h}=this;
    if(this.#gradeCache?.key!==key){
      const [light,shade,night]=grades[block]??grades.capital;
      const tint=(top,bottom)=>{
        const wash=c.createLinearGradient(w*.1,0,w*.83,h);
        wash.addColorStop(0,top);wash.addColorStop(.54,'transparent');wash.addColorStop(1,bottom);
        return wash;
      };
      this.#gradeCache={key,day:tint(light,shade),night:tint(shade,night),edges:new Map()};
    }
    const cache=this.#gradeCache;
    const edge=color=>{
      if(!cache.edges.has(color)){
        const g=c.createRadialGradient(w*.50,h*.49,Math.min(w,h)*.25,w*.50,h*.49,Math.hypot(w,h)*.50);
        g.addColorStop(0,'transparent');g.addColorStop(.56,color+'18');g.addColorStop(1,color);
        if(cache.edges.size>=16)cache.edges.clear();
        cache.edges.set(color,g);
      }
      return cache.edges.get(color);
    };
    const wash=(paint,strength)=>{c.globalAlpha=strength;c.fillStyle=paint;c.fillRect(0,0,w,h);};
    c.save();
    wash(cache.day,.14*daylight);
    wash(cache.night,.20*(1-daylight));
    wash(edge(edgeColors.neutral),.36+.11*(1-daylight));
    if(rageColor&&rageStrength>.01)wash(edge(rageColor),rageStrength*.19);
    if(boss>.01)wash(edge(edgeColors.boss),boss*.22);
    if(hit>.01)wash(edge(edgeColors.hit),hit*.25);
    c.restore();
  }
}

