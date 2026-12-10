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

export function paintFootprintOcclusion(c,x,y,width){
  c.save();
  c.fillStyle='#110c1b23';
  c.beginPath();
  c.ellipse(x,y+5,width*.47,width*.135,0,0,Math.PI*2);
  c.fill();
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

  water(x,y,seed,shallow){
    if(!this.active||x< -32||x>this.w+32||y< -16||y>this.h+16)return;
    this.#water.push({x,y,seed,shallow});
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
    const cap=glintCaps[this.quality];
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
