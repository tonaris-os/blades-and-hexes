import { ClassVFXRegistry } from './map-class-vfx-registry.js';
import { immovableMonster } from './map-monster-tiers.js';
import { isoTilemap } from './map-isometric-tilemap.js';
import { groundScale, TAU } from './map-vfx-drawing.js';
import { ObjectPool } from './map-vfx-pool.js';
import { cleanImpactMode } from './map-impact-settings.js';

export const hitFlashMs=50, hitstopMs=30;
const recoilMs=146, shakeMs=165;
const unit=value=>Math.max(0,Math.min(1,value));
const direction=(origin,target)=>{
  if(!origin||!target)return {x:1,y:0};
  const dx=target.x-origin.x,dy=target.y-origin.y;
  const x=dx+dy,y=(dy-dx)*.5,n=Math.hypot(x,y);
  return n?{x:x/n,y:y/n}:{x:1,y:0};
};
const magnitudeAt=(event,now)=>event.strength*(1-unit((now-event.time)/shakeMs))**2;

export const impactLimits=Object.freeze({airborne:96,decals:120});
const mythicPalette={
  pve:['#f5a74e','#ffe391','#fff4cf'],
  pvp:['#a43bff','#f25886','#efb5ff'],
};
export function paintMythicAura(ctx,x,y,scale,polymorph,time,reduced=false){
  const colors=mythicPalette[polymorph.route];
  const spin=reduced?0:time/1200, radius=27;
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);ctx.globalCompositeOperation='lighter';
  ctx.save();ctx.scale(1,groundScale);ctx.rotate(spin*.65);
  ctx.lineWidth=1.1;ctx.globalAlpha=.60;
  for(let i=0;i<3;i++){
    ctx.strokeStyle=colors[i];ctx.beginPath();
    ctx.arc(0,0,radius,i*TAU/3,i*TAU/3+1.82);ctx.stroke();
  }
  ctx.strokeStyle=colors[2];ctx.lineWidth=.65;ctx.beginPath();
  ctx.arc(0,0,radius-7,0,TAU);ctx.stroke();
  for(let i=0;i<6;i++){
    const a=i*TAU/6,point=i%2?radius-8:radius-16;
    const next=a+TAU/6,n=i%2?radius-16:radius-8;
    ctx.beginPath();ctx.moveTo(Math.cos(a)*point,Math.sin(a)*point);ctx.lineTo(Math.cos(next)*n,Math.sin(next)*n);ctx.stroke();
  }
  ctx.strokeStyle=colors[1];ctx.beginPath();
  for(let i=0;i<8;i++){
    const a=i*TAU/8;
    const inner=radius-4,outer=radius+2;
    ctx.moveTo(Math.cos(a-.10)*inner,Math.sin(a-.10)*inner);
    ctx.lineTo(Math.cos(a)*outer,Math.sin(a)*outer);
    ctx.lineTo(Math.cos(a+.10)*inner,Math.sin(a+.10)*inner);
  }
  ctx.stroke();ctx.restore();
  if(!reduced)for(let i=0;i<13;i++){
    const age=(time/1700+i*.137)%1,angle=i*2.399+spin;
    const px=Math.cos(angle)*(radius*.52+age*6),py=Math.sin(angle)*4-age*47;
    ctx.globalAlpha=(1-age)*.62;ctx.fillStyle=colors[i%3];
    ctx.beginPath();ctx.ellipse(px,py,1+(i%3)*.28,1.6+(i%4)*.6,0,0,TAU);ctx.fill();
    if(polymorph.route==='pvp'&&i%5===0&&age<.4){
      ctx.strokeStyle=colors[2];ctx.beginPath();ctx.moveTo(px-4,py+6);ctx.lineTo(px+2,py+2);
      ctx.lineTo(px-1,py);ctx.lineTo(px+4,py-5);ctx.stroke();
    }
  }
  ctx.restore();
}

export function paintMythicWings(ctx,scale,route,facing,time,reduced=false){
  const colors=mythicPalette[route];
  const red=route==='pvp',angle=facing*TAU/64,sway=reduced?0:Math.sin(time/650)*3.5;
  const near=Math.cos(angle)*.20;
  const opacity=ctx.globalAlpha;
  ctx.save();ctx.translate(Math.cos(angle)*3*scale,-45*scale);ctx.scale(scale,scale);
  ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
  for(const direction of [-1,1]){
    const span=(1+near*direction)*(red?44:41)+sway;
    ctx.save();if(direction<0)ctx.scale(-1,1);
    ctx.rotate((direction*Math.sin(angle))*.13);
    const veil=ctx.createLinearGradient(0,12,span,-30);
    veil.addColorStop(0,colors[2]+'05');veil.addColorStop(.49,colors[0]+'5c');veil.addColorStop(1,colors[1]+'06');
    ctx.fillStyle=veil;ctx.beginPath();ctx.moveTo(0,10);
    ctx.bezierCurveTo(8,-3,16,-29,span,-37);
    ctx.bezierCurveTo(span*.81,-20,span*.95,-9,span-7,red?19:24);
    ctx.bezierCurveTo(span*.44,19,10,13,0,10);
    ctx.fill();
    for(let i=0;i<7;i++){
      const wing=span*(1-i*.075),crest=-34+i*6+sway*.34;
      ctx.strokeStyle=colors[i%2];ctx.globalAlpha=opacity*(.42-i*.033);ctx.lineWidth=1.45-i*.12;
      ctx.beginPath();ctx.moveTo(i*.9,9+i*.65);
      ctx.bezierCurveTo(10+i*2,-4+i*.6,wing*.56,crest+4,wing,crest);
      ctx.quadraticCurveTo(wing*.97,crest+11,wing*.82,crest+12.5);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}
const drawCaps=[28,54,impactLimits.airborne];
const meleeStrikes=new Set(['blade','iai','shield','hammer','twin','earth']);
const rangedStyles=new Set(['boomerang','chains','holyNova','waves','hammerReturn','thunder','shuriken']);
const powerStrikes=new Set(['greatsword-cast-1','greatsword-cast-4','samurai-cast-1','berserker-cast-1','berserker-cast-3']);
const undeadElements=new Set(['亡靈','幽靈','冥']);
const palettes={
  blood:['#a6202b','#6a1420','#d03536'],
  ichor:['#464e2c','#302039','#718050'],
  bone:['#a6a59c','#d1cfc2','#7e827c'],
  rock:['#382d29','#504547','#69514a'],
  spark:['#ffbc56','#ff7333','#ffedab'],
};
const stainColors={blood:'#59151b',ichor:'#24202a'};
const {halfWidth,halfHeight}=isoTilemap;
const gravity=.00118;
const spread=35*Math.PI/180;
const inView=(x,y,view,padding)=>!view||(x>=-padding&&x<=view.width+padding&&y>=-padding&&y<=view.height+padding);

export function isMeleeWeaponImpact(hit){
  return hit.confirmed&&Number.isFinite(hit.actualAmount??hit.amount)&&(hit.actualAmount??hit.amount)>0&&
    Boolean(hit.origin)&&!hit.condition&&!hit.magic&&!hit.sourceUnit&&!hit.tomeReflection&&
    meleeStrikes.has(hit.strikeType)&&!rangedStyles.has(hit.style)&&(hit.actor!==false||hit.style==='rush'||hit.style==='dragons');
}

export function impactMaterial(target){
  if(target.trainingDummy)return 'sparks';
  const configured=target.impactMaterial??target.type?.impactMaterial;
  if(configured)return configured;
  if(undeadElements.has(target.element)||/殭屍|骸骨|碎骨|遊魂|怨靈|幽靈|屍煞|遺骸|葬犬/.test(target.name??''))return 'undead';
  if(/熔岩|石像|守像|岩靈|砂旋靈|炎魔/.test(target.name??'')||target.family==='sentinel'&&target.element==='岩')return 'mineral';
  return 'flesh';
}

function paintDroplet(c,x,y,r,angle,stretch){
  const ux=Math.cos(angle),uy=Math.sin(angle),ex=ux*r,ey=uy*r;
  c.beginPath();
  c.moveTo(x-ex*stretch,y-ey*stretch);
  c.quadraticCurveTo(x-ey*.85,y+ex*.85,x+ex,y+ey);
  c.quadraticCurveTo(x+ey*.85,y-ex*.85,x-ex*stretch,y-ey*stretch);
  c.fill();
}

class MeleeSplatter {
  #particles=new ObjectPool(impactLimits.airborne);
  #decals=Array.from({length:impactLimits.decals},()=>({end:-Infinity}));
  #nextDecal=0;
  #stainsUntil=-Infinity;

  constructor(random,canStain){
    this.random=random;
    this.canStain=canStain;
  }

  clear(){
    this.#particles.each(Infinity);
    for(const stain of this.#decals)stain.end=-Infinity;
    this.#nextDecal=0;
    this.#stainsUntil=-Infinity;
  }

  #advance(now){
    if(!this.#particles.size)return;
    this.#particles.each(now,null,drop=>{
      if(!stainColors[drop.kind]||now>=drop.end+drop.stainLife)return;
      const duration=drop.end-drop.start;
      const x=drop.x+drop.gridX*duration,y=drop.y+drop.gridY*duration;
      if(!this.canStain(x,y))return;
      const stain=this.#decals[this.#nextDecal];
      this.#nextDecal=(this.#nextDecal+1)%impactLimits.decals;
      Object.assign(stain,{x,y,start:drop.end,end:drop.end+drop.stainLife,
        size:.9+drop.size*1.05,angle:drop.angle,color:stainColors[drop.kind]});
      this.#stainsUntil=Math.max(this.#stainsUntil,stain.end);
    });
  }

  emit(hit,vector,material,heavy){
    const {time,x,y}=hit,random=this.random;
    const count=(heavy?25:8)+Math.floor(random()*11);
    if(this.#particles.free<count)this.#advance(time);
    const direction=Math.atan2(vector.y,vector.x);
    const height=Math.min(105,Math.max(18,hit.height??29));
    for(let i=0,limit=Math.min(count,this.#particles.free);i<limit;i++){
      const angle=direction+(random()*2-1)*spread;
      const speed=(.068+random()*.15)*(heavy?1.22:1);
      const vx=Math.cos(angle)*speed,vy=Math.sin(angle)*speed;
      const gridX=(vx/halfWidth-vy/halfHeight)*.5,gridY=(vx/halfWidth+vy/halfHeight)*.5;
      const z=height*(.86+random()*.23),lift=.045+random()*.13;
      const duration=(lift+Math.sqrt(lift*lift+2*gravity*z))/gravity;
      const kind=material==='sparks'?'spark':material==='mineral'?(i%3?'spark':'rock'):
        material==='undead'?(i%3?'ichor':'bone'):'blood';
      const pool=palettes[kind];
      this.#particles.acquire({x,y,start:time,end:time+duration,angle,gridX,gridY,vx,vy,z,lift,kind,
        size:(.85+random()*2.3)*(heavy?1.23:1),color:pool[i%pool.length],sample:random(),stainLife:6000+random()*4000});
    }
  }

  paintGround(c,project,now,viewport){
    this.#advance(now);
    if(now>=this.#stainsUntil)return;
    const alpha=c.globalAlpha;
    c.save();
    c.scale(1,groundScale);
    for(const stain of this.#decals){
      if(stain.end<=now)continue;
      const [x,y]=project(stain.x,stain.y);
      if(!inView(x,y,viewport,8))continue;
      c.globalAlpha=alpha*.61*unit((stain.end-now)/(stain.end-stain.start));
      c.fillStyle=stain.color;
      c.beginPath();c.ellipse(x,y/groundScale,stain.size,stain.size*.66,stain.angle,0,TAU);c.fill();
    }
    c.restore();
  }

  paintAir(c,project,now,viewport){
    if(!this.#particles.size)return;
    const cap=drawCaps[viewport?.quality??2],density=Math.min(1,cap/this.#particles.size);
    const alpha=c.globalAlpha;
    let room=cap;
    c.save();
    this.#particles.each(now,drop=>{
      if(!room||drop.sample>density)return;
      const t=now-drop.start;
      const [x,baseY]=project(drop.x+drop.gridX*t,drop.y+drop.gridY*t);
      const y=baseY-drop.z-drop.lift*t+gravity*t*t*.5;
      if(!inView(x,y,viewport,16))return;
      room--;
      const dx=drop.vx,dy=drop.vy-drop.lift+gravity*t;
      const angle=Math.atan2(dy,dx),r=drop.size;
      const speed=Math.hypot(dx,dy);
      c.globalAlpha=alpha*(.34+.66*unit((drop.end-now)/155));
      c.globalCompositeOperation=drop.kind==='spark'?'lighter':'source-over';
      c.fillStyle=drop.color;
      if(drop.kind==='blood'||drop.kind==='ichor'){
        paintDroplet(c,x,y,r,angle,1.15+speed*9);
      }else if(drop.kind==='spark'){
        paintDroplet(c,x,y,r*.48,angle,2.2+speed*15);
        c.fillStyle='#fff4cb';c.fillRect(x-.6,y-.6,1.2,1.2);
      }else{
        c.save();c.translate(x,y);c.rotate(angle+t*.018);
        c.beginPath();c.moveTo(-r,-r*.22);c.lineTo(-r*.4,-r*.81);c.lineTo(r,-r*.38);
        c.lineTo(r*.54,r*.73);c.lineTo(-r*.57,r*.52);c.closePath();c.fill();c.restore();
      }
    });
    c.restore();
  }
}

export function mountRareLootFeedback({log,flash,sound}){
  let activeFlash,clearTimer;
  const grades=['rare','epic','legendary','mythic'];
  return (source,rewards)=>{
    const top=rewards.reduce((best,item)=>grades.indexOf(item.rarity)>grades.indexOf(best.rarity)?item:best);
    sound(top.rarity);
    for(const reward of rewards){
      const line=document.createElement('p');
      line.textContent='[戰利品] 擊敗 '+source+'，掉落《'+reward.name+'》！';
      log.append(line);
    }
    while(log.childElementCount>3)log.firstElementChild.remove();
    clearTimeout(clearTimer);
    clearTimer=setTimeout(()=>log.replaceChildren(),10000);
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    activeFlash?.cancel();
    flash.style.setProperty('--loot-flash',top.color);
    activeFlash=flash.animate([{opacity:.75},{opacity:0}],{duration:650,easing:'ease-out'});
  };
}

export function isHeavyImpact(impact){
  return Boolean(impact.critical||impact.heavy||impact.control||
    impact.strikeType==='earth'||impact.strikeType==='hammer'&&
      ((impact.total??1)<=2||impact.index===(impact.total??1)-1));
}

export class HitFeedback {
  #targets=new WeakMap();
  #actor=null;
  #shake=null;
  #signatures=new Map();
  #mode;
  #splatter;

  constructor({impactMode='full',visualRandom=Math.random,canStain=()=>true}={}){
    this.#mode=cleanImpactMode(impactMode);
    this.#splatter=new MeleeSplatter(visualRandom,canStain);
  }

  get impactMode(){return this.#mode;}

  setImpactMode(mode){
    const selected=cleanImpactMode(mode);
    if(selected!==this.#mode)this.#splatter.clear();
    this.#mode=selected;
  }

  paintImpactGround(c,project,now,viewport){
    if(this.#mode==='full')this.#splatter.paintGround(c,project,now,viewport);
  }

  paintImpactAir(c,project,now,viewport){
    if(this.#mode!=='off')this.#splatter.paintAir(c,project,now,viewport);
  }

  cast(action,time){
    const level=ClassVFXRegistry.skill(action.id)?.power??0;
    if(level)this.#jolt(time,[0,4.5,5.6,7][level],direction(action.origin,action.aimTarget??action.target));
  }

  hit(target,impact){
    if(!target||impact.condition||impact.amount<=0)return;
    const {origin,time,actionStart}=impact;
    const vector=direction(origin,impact);
    const heavy=isHeavyImpact(impact);
    const profile=impact.sourceUnit?null:ClassVFXRegistry.skill(impact.skillId);
    const eligible=profile?.stop&&Number.isFinite(actionStart);
    const previous=eligible?this.#signatures.get(actionStart):undefined;
    const first=eligible&&(previous===undefined||previous===time);
    const stop=first?profile.stop:heavy?hitstopMs:0;
    if(first&&previous===undefined){
      if(this.#signatures.size>=64)this.#signatures.delete(this.#signatures.keys().next().value);
      this.#signatures.set(actionStart,time);
    }
    const melee=isMeleeWeaponImpact(impact)&&!target.localRival;
    const force=melee&&(impact.critical||impact.heavy||powerStrikes.has(impact.skillId)||impact.presentation?.finisher);
    const look={time,x:origin?vector.x:0,y:origin?vector.y:0,stop,melee,force,
      braced:melee&&immovableMonster(target)};
    this.#targets.set(target,look);
    if(melee&&this.#mode!=='off'){
      const material=this.#mode==='sparks'?'sparks':impactMaterial(target);
      this.#splatter.emit(impact,vector,material,force);
    }
    if(first||heavy){
      const strength=first?Math.min(10,8.5+(impact.critical?1.5:0)):
        impact.critical?(impact.role==='berserker'?9:6.8):impact.role==='berserker'?6:4.2;
      this.promote(target,time,actionStart,strength,stop,vector);
    }
  }

  #jolt(time,strength,vector){
    const current=this.#shake;
    if(!current||magnitudeAt(current,time)<strength*.96)
      this.#shake={time,strength,...vector};
  }

  promote(target,time,actionStart,strength=4.3,stop=hitstopMs,vector){
    const contact=this.#targets.get(target);
    if(contact?.time===time)contact.stop=Math.max(contact.stop,stop);
    if(Number.isFinite(actionStart)&&(!this.#actor||time+stop>this.#actor.time+this.#actor.stop))
      this.#actor={time,actionStart,stop};
    this.#jolt(time,strength,vector??(contact?.x||contact?.y?contact:{x:1,y:0}));
  }

  pose(target,now,reduced=false){
    const contact=this.#targets.get(target);
    if(!contact)return null;
    const dt=now-contact.time;
    if(dt<0||dt>=recoilMs)return null;
    const recoil=contact.melee
      ? contact.braced?0:(contact.force?4:2.6)*(1-dt/recoilMs)**2
      : (contact.stop?contact.stop>hitstopMs?6.5:4.8:2.8)*(1-dt/recoilMs)**2;
    const jitter=!reduced&&contact.melee&&!contact.braced&&dt<72
      ? Math.sin(dt*.28)*(1-dt/72)*(contact.force?1.45:.95):0;
    return {
      x:reduced?0:contact.x*recoil+jitter,y:reduced?0:contact.y*recoil,
      flash:dt<hitFlashMs,
      time:!reduced&&dt<contact.stop?contact.time:now,
    };
  }

  actorTime(now,actionStart,reduced=false){
    const c=this.#actor;
    return !reduced&&c&&actionStart===c.actionStart&&now>=c.time&&now-c.time<c.stop?c.time:now;
  }

  camera(now,reduced=false,scale=1){
    const event=this.#shake, dt=now-(event?.time??-Infinity);
    if(reduced||dt<0||dt>=shakeMs)return {x:0,y:0};
    const magnitude=magnitudeAt(event,now)/scale;
    const along=Math.cos(dt*.119)*magnitude, across=Math.sin(dt*.17)*magnitude*.28;
    return {x:event.x*along-event.y*across,y:event.y*along+event.x*across};
  }
}

