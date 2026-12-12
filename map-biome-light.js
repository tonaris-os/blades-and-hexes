import { ObjectPool } from './map-vfx-pool.js';
import { offscreenSurface,intersectsViewport } from './map-render-viewport.js';

export const dayLengthMs=20*60*1000;
export const environmentParticles=new ObjectPool(148);
const tones={
  harbor:['#ffe8be','#ffad57','#f2c990'],bamboo:['#bded9b','#7ad2a1','#bed4a4'],
  crypt:['#b3e9a9','#54dbaa','#89b7b0'],lava:['#ff9c51','#ed5f37','#a49a93'],
  abyss:['#cfa1fa','#ac72e9','#8163d9'],
};
const glyphPaint=new Map();
let lightMode='auto';

export function setDaylightMode(mode){
  if(['auto','day','night'].includes(mode))lightMode=mode;
  return lightMode;
}
export function daylightAt(now,mode=lightMode){
  if(mode==='day')return 1;
  if(mode==='night')return 0;
  const phase=((now%dayLengthMs)+dayLengthMs)%dayLengthMs/dayLengthMs;
  const sun=(1-Math.cos(Math.PI*2*phase))/2;
  return sun*sun*(3-2*sun);
}
export function multiplyNight(c,width,height,daylight){
  const night=1-daylight;
  if(night<.015)return;
  c.save();
  c.globalCompositeOperation='multiply';
  c.fillStyle='rgb('+Math.round(255-152*night)+' '+Math.round(255-140*night)+' '+Math.round(255-78*night)+')';
  c.fillRect(0,0,width,height);
  c.restore();
}

function halo(color){
  if(glyphPaint.has(color))return glyphPaint.get(color);
  const canvas=offscreenSurface(96,96), c=canvas.getContext('2d');
  const g=c.createRadialGradient(48,48,0,48,48,48);
  g.addColorStop(0,color);g.addColorStop(.20,color+'a8');g.addColorStop(.55,color+'36');g.addColorStop(1,color+'00');
  c.fillStyle=g;c.fillRect(0,0,96,96);glyphPaint.set(color,canvas);return canvas;
}
function glow(c,color,x,y,rx,ry,alpha){
  c.globalAlpha=alpha;c.drawImage(halo(color),x-rx,y-ry,rx*2,ry*2);
}
const asleep=(x,y,view,pad=24)=>!intersectsViewport(x,y,view.w,view.h,{side:pad,above:pad,below:pad});
const wet=cell=>cell.shallow||cell.terrain==='shallow-water';

const canopyStamps=new Map();
const shafts=new Map();
const canopyStyles=['#182820','#192b24','#242537'];
const shaftColors={east:'#fff0c8',europe:'#c7dce9',america:'#ffe0a3',abyss:'#b5a9fc',capital:'#ffe5b2'};
const forestBiomes=new Set(['bamboo','forest','jungle','autumn','mangrove']);
const templeBiomes=new Set(['crypt','megalith','shrine','pyramid','ruins','marble','altar','sunken','abyss','obsidian','arena','dungeon']);
const bounceStyles={
  torch:['#ffb05d',61,25],lantern:['#ffd08c',58,24],forge:['#ff933e',78,15],
  crystal:['#87dcff',55,18],portal:['#7ae9db',71,21],rune:['#b18af9',66,10],mythic:['#da9fff',69,34],
};

export function landscapeAtmosphere(region){
  const biome=region?.core?.biome??region?.biome??region?.theme;
  if(region?.transit||region?.capital)return null;
  if(forestBiomes.has(biome)||forestBiomes.has(region?.theme)||region?.design==='valley')return 'forest';
  if(templeBiomes.has(biome)||templeBiomes.has(region?.theme)||region?.kind==='dungeon')return 'temple';
  return null;
}

export function canopyProp(prop){
  return /(?:bamboo|tree|pine|cedar|oak|willow|cypress|palm|acacia|mangrove|spruce|juniper|birch|redwood|beech|ginkgo|baobab)/.test(prop??'');
}
export function environmentFootprint(prop,structure){
  if(canopyProp(prop))return {width:structure?.width??66,height:structure?.height??85,canopy:true};
  if(/(?:rock|boulder|crag|basalt|talus|outcrop|stone-arch|cliff|crystal)/.test(prop??''))
    return {width:structure?.width??48,height:structure?.height??42,rock:true};
  if(/(?:house|hall|barn|building|tower|keep|wall-|town-center|sanctuary|altar|lab|pyramid|shrine|torii|obelisk|megalith|colonnade|column|statue)/.test(prop??''))
    return {width:structure?.width??70,height:structure?.height??73,wall:true};
  return null;
}

function canopyTexture(index,block){
  const shade=canopyStyles[block==='abyss'?2:block==='europe'?1:0],key=shade+'/'+index;
  if(canopyStamps.has(key))return canopyStamps.get(key);
  const canvas=offscreenSurface(128,80),c=canvas.getContext('2d');
  for(let i=0;i<26;i++){
    const phase=i*2.399963+index,reach=6+Math.sqrt(i)*8.6;
    const x=60+Math.cos(phase)*reach,y=37+Math.sin(phase)*reach*.62;
    const r=5+(i*13+index*5)%9;
    const patch=c.createRadialGradient(x,y,r*.23,x,y,r);
    patch.addColorStop(0,shade+'aa');patch.addColorStop(.48,shade+'7c');patch.addColorStop(1,shade+'00');
    c.fillStyle=patch;c.fillRect(x-r,y-r,r*2,r*2);
  }
  canopyStamps.set(key,canvas);
  return canvas;
}

export function paintDappledCanopies(c,casters,time,daylight,block,limit=18){
  if(daylight<.16||!casters.length)return;
  c.save();c.globalCompositeOperation='multiply';
  for(let i=0;i<casters.length&&i<limit;i++){
    const {sx,sy,width,seed=0}=casters[i];
    const drift=Math.sin(time*.00059+seed*.021);
    const stamp=canopyTexture(seed>>>2&3,block);
    c.globalAlpha=(.22+daylight*.40)*(.91+drift*.09);
    c.drawImage(stamp,sx-width*.32+drift*2.3,sy-width*.19+drift*.8,width*1.44,width*.66);
  }
  c.restore();
}

function shaftTexture(color){
  if(shafts.has(color))return shafts.get(color);
  const canvas=offscreenSurface(128,192),c=canvas.getContext('2d');
  for(let y=0;y<192;y++){
    const t=y/192,breadth=10+t*52,center=62+t*2;
    const cross=c.createLinearGradient(center-breadth,0,center+breadth,0);
    cross.addColorStop(0,color+'00');cross.addColorStop(.34,color+'40');cross.addColorStop(.55,color+'a4');
    cross.addColorStop(.73,color+'56');cross.addColorStop(1,color+'00');
    c.globalAlpha=Math.min(1,t*6)*(1-t)**1.62;
    c.fillStyle=cross;c.fillRect(center-breadth,y,breadth*2,1);
  }
  shafts.set(color,canvas);
  return canvas;
}

export function paintVolumeShafts(c,time,{w,h,camera},daylight,block,quality,kind){
  if(!kind)return;
  const color=shaftColors[block]??shaftColors.capital, underworld=block==='abyss';
  const brightness=underworld?.68:daylight*.79;
  if(brightness<.065)return;
  const style=underworld?'#e2d4ff':color, texture=shaftTexture(color);
  const beamCount=[2,3,4][quality];
  const width=Math.min(w*.48,176),height=h*(kind==='forest'?1.02:1.18);
  c.save();c.globalCompositeOperation='screen';
  for(let i=0;i<beamCount;i++){
    const ca=(camera.x+camera.y)*(i%2?1.25:.78);
    const spread=w*.26,move=Math.sin(time*.00031+i*1.8)*11;
    const x=(w*.37+i*spread-ca+move)%(w+spread);
    const start=(x+w+spread)%(w+spread)-w*.24;
    const top=-h*(.11+(i%3)*.09);
    c.save();c.translate(start,top);c.rotate(underworld?-.26:-.42);
    c.globalAlpha=brightness*(.55+(i%3)*.16);
    c.drawImage(texture,-width*.50,0,width*(.84+i%2*.36),height);
    c.fillStyle=style;
    for(let j=0;j<=quality+3;j++){
      const phase=((j*.189+i*.133-time*.000082)%1+1)%1;
      const drift=Math.sin(j*8.1+i*2+time*.00053)*width*(.07+phase*.18);
      c.globalAlpha=brightness*(.09+Math.sin(phase*Math.PI)*.29);
      const size=1+(i+j)%3*.35;
      c.fillRect(drift,height*(.12+phase*.66),size,size*.82);
    }
    c.restore();
  }
  c.restore();
}

export function paintEnvironmentalBounce(c,lights,daylight,quality,receivers=null){
  if(!lights.length||receivers&&!receivers.length)return;
  const limit=[6,10,15][quality];
  const wall=receivers!==null;
  c.save();c.globalCompositeOperation='screen';
  for(let i=0;i<Math.min(lights.length,limit);i++){
    const source=lights[i],style=bounceStyles[source.kind];
    if(!style)continue;
    const color=source.color??style[0],radius=style[1],height=style[2];
    const intensity=source.intensity??(.38-.13*daylight);
    if(!wall){
      glow(c,color,source.sx,source.sy-3,radius,radius*.35,intensity);
      continue;
    }
    let receiver=null,best=Infinity;
    for(const prop of receivers){
      const dx=prop.sx-source.sx,dy=prop.sy-source.sy,gap=dx*dx+dy*dy*2;
      if(gap<best&&gap<radius*radius){best=gap;receiver=prop;}
    }
    if(!receiver)continue;
    const dx=source.sx-receiver.sx;
    const x=receiver.sx+Math.max(-receiver.width*.30,Math.min(receiver.width*.30,dx*.58));
    const y=receiver.sy-Math.min(receiver.height*.36,height*.8+8);
    const gain=1-Math.sqrt(best)/radius;
    glow(c,color,x,y,receiver.width*.28,Math.min(receiver.height*.26,23),intensity*gain*.72);
  }
  c.restore();
}

export class BiomeAtmosphere {
  constructor(){this.region=null;this.emitAt=0;this.motion=new Map();}
  enter(region){
    this.region=region;
    this.emitAt=0;
    this.motion.clear();
    // Particle timestamps are world time; discard effects from the previous map immediately.
    environmentParticles.each(Infinity);
  }
  track(actor,at,layout,now,view,stride=.47){
    if(!['bamboo','crypt'].includes(this.region?.core?.dress))return;
    const [sx,sy]=view.project(at.x,at.y);
    if(asleep(sx,sy,view))return;
    let last=this.motion.get(actor);
    if(!last){this.motion.set(actor,{x:at.x,y:at.y});return;}
    if(Math.hypot(at.x-last.x,at.y-last.y)<stride)return;
    last.x=at.x;last.y=at.y;
    if(!wet(layout.getCell(Math.round(at.x),Math.round(at.y))))return;
    environmentParticles.acquire({kind:'ripple',x:at.x,y:at.y,start:now,end:now+860,radius:stride>.55?22:16,color:'#d7fcf5'});
    for(let i=0;i<4;i++){
      const angle=i*1.9+now*.023;
      environmentParticles.acquire({kind:'spray',x:at.x,y:at.y,start:now,end:now+370+i*28,
        dx:Math.cos(angle)*(8+i*2),dy:Math.sin(angle)*5,amount:4+i,color:'#e1f9ff'});
    }
  }
  trackCarriageDust(at,layout,now,view){
    const [sx,sy]=view.project(at.x,at.y);
    if(asleep(sx,sy,view))return;
    const last=this.motion.get('wagon-dust');
    if(!last){this.motion.set('wagon-dust',{...at});return;}
    const dx=at.x-last.x,dy=at.y-last.y,gap=Math.hypot(dx,dy);
    if(gap<.52)return;
    last.x=at.x;last.y=at.y;
    if(wet(layout.getCell(Math.round(at.x),Math.round(at.y))))return;
    for(let i=0;i<3;i++)environmentParticles.acquire({kind:'dust',x:at.x-dx/gap*.76,y:at.y-dy/gap*.76,
      start:now,end:now+470+i*75,dx:Math.sin(now+i)*13,dy:-(5+i*2),amount:4+i,color:'#ceb78c'});
  }
  emit(now,view,tiles,quality){
    const biome=this.region?.core?.dress;
    if(!biome||now<this.emitAt)return;
    this.emitAt=now+[220,144,105][quality];
    const count=quality===2?3:quality===1?2:1;
    for(let i=0;i<count;i++){
      const marker=tiles.length&&tiles[(Math.floor(now/31)+i*19)%tiles.length];
      const fromSource=marker&&(biome==='crypt'||biome==='harbor'||biome==='abyss');
      const p=fromSource?marker:view.unproject(view.w*((.19+now*.00071+i*.29)%1),view.h*(.30+((now*.00057+i*.17)%1)*.58));
      if(!p)continue;
      const [sx,sy]=view.project(p.x,p.y);
      if(asleep(sx,sy,view))continue;
      const idx=(Math.floor(now/90)+i)%3, kind=biome==='harbor'?'glint':biome==='lava'&&idx===2?'ash':biome==='crypt'?'wisp':'mote';
      const lifetime=kind==='glint'?890:1450+idx*220;
      environmentParticles.acquire({kind,x:p.x,y:p.y,start:now,end:now+lifetime,
        dx:(idx-1)*21+9,dy:biome==='lava'?-78:biome==='abyss'?-51:-30,amount:idx+2,color:tones[biome][idx]});
    }
  }
  paintParticles(c,now,view){
    c.save();c.globalCompositeOperation='lighter';
    environmentParticles.each(now,particle=>{
      const [sx,sy]=view.project(particle.x,particle.y);
      if(asleep(sx,sy,view,46))return;
      const time=(now-particle.start)/(particle.end-particle.start),p=Math.max(0,Math.min(1,time));
      if(particle.kind==='ripple'){
        const r=3+p*particle.radius;
        c.globalAlpha=(1-p)*.64;c.strokeStyle=particle.color;c.lineWidth=.9;
        c.beginPath();c.ellipse(sx,sy,r,r*.5,0,0,Math.PI*2);c.stroke();
      }else if(particle.kind==='spray'){
        c.globalAlpha=(1-p)*.82;c.fillStyle=particle.color;
        c.fillRect(sx+particle.dx*p,sy-15*Math.sin(p*Math.PI)+particle.dy*p,1.25,1.35);
      }else if(particle.kind==='dust'){
        c.globalCompositeOperation='source-over';
        const r=particle.amount*(1+p);
        glow(c,particle.color,sx+particle.dx*p,sy+particle.dy*p,r,r*.64,(1-p)*.34);
        c.globalCompositeOperation='lighter';
      }else if(particle.kind==='glint'){
        c.globalAlpha=Math.sin(p*Math.PI)*.30;c.fillStyle=particle.color;
        c.fillRect(sx+p*11-8,sy-1,13,1);
        c.fillRect(sx+p*8-3,sy+2,8,1);
      }else{
        const x=sx+particle.dx*p+Math.sin(p*5)*5,y=sy+particle.dy*p;
        const opacity=Math.sin(p*Math.PI);
        if(particle.kind==='wisp')glow(c,particle.color,x,y,12,12,opacity*.35);
        c.globalAlpha=opacity*(particle.kind==='ash'?.33:.73);
        c.fillStyle=particle.color;c.fillRect(x,y,particle.amount*.52,particle.amount*.62);
      }
    });
    c.restore();
  }
  paintFog(c,now,view){
    if(this.region?.core?.dress!=='crypt')return;
    const {w,h,camera}=view;
    c.save();
    for(let i=0;i<4;i++){
      const x=((w*.27*i+now*(.005+i*.001)-(camera.x+camera.y)*8)%(w+320)+w+320)%(w+320)-160;
      const y=h*(.51+i*.13)-(camera.y-camera.x)*.82;
      glow(c,i%2?'#b2c9bc':'#acbbb5',x,y,w*.66,19+i*9,i%2?.092:.12);
    }
    c.restore();
  }
  paintLights(c,now,view,lights,daylight,quality){
    c.save();c.globalCompositeOperation='lighter';
    const night=1-daylight;
    for(let i=0;i<lights.length&&i<[16,24,36][quality];i++){
      const {sx,sy,kind,seed=0}=lights[i];
      if(asleep(sx,sy,view,95))continue;
      const pulse=.86+.14*Math.sin(now/(kind==='lava'?370:610)+seed*.114);
      if(kind==='water'){
        const phase=(now*.009+seed%43)%42;
        c.globalAlpha=(.19+.10*night)*pulse;
        c.strokeStyle='#aee3dc';c.lineWidth=.65;c.beginPath();
        c.moveTo(sx-11+phase*.31,sy);c.lineTo(sx+3+phase*.31,sy-1.8);c.lineTo(sx+10+phase*.31,sy-1.2);c.stroke();
      }else if(kind==='lava'){
        glow(c,'#ff673c',sx,sy,24,11,(.26+night*.11)*pulse);
        c.globalAlpha=.5*pulse;c.fillStyle='#ff9c56';c.fillRect(sx-5,sy-2,12*pulse,1.2);
      }else if(kind==='wisp'){
        glow(c,'#7ee5ab',sx,sy-19+4*Math.sin(now/580+seed),18,18,(.35+night*.2)*pulse);
      }else if(kind==='rune'){
        glow(c,'#ba88ff',sx,sy-3,82,37,(.16+night*.16)*pulse);
      }else{
        const crystal=kind==='crystal', fire=kind==='forge',color=crystal?'#b6edff':fire?'#ffb870':'#ffd28a';
        const height=kind==='torch'?30:fire?10:25;
        glow(c,color,sx,sy-4,fire?73:54,fire?25:18,(.16+night*.34)*pulse);
        const sourceX=sx+(kind==='lantern'?9:0);
        glow(c,color,sourceX,sy-height,fire?39:26,34,(.26+night*.38)*pulse);
        if(kind==='torch'||fire)glow(c,'#ffe0a2',sourceX,sy-height-3,3+pulse,6+pulse,.76);
      }
    }
    c.restore();
  }
}

