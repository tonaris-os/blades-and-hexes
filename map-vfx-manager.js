import { ObjectPool } from './map-vfx-pool.js';
import { DebuffVisuals } from './map-debuff-visuals.js';
import { animationFamily } from './map-procedural-action-animator.js';
import { castMotionOf } from './map-hero-cast-motion.js';
import { ClassVFXRegistry, energyTone, skillVFX } from './map-class-vfx-registry.js';
export { skillVFX };
import { ActionTimelineRunner, weaponStep } from './map-action-timeline-runner.js';
import { paintClassBody,paintClassGround,paintClassSustain,skyStrikePoint,visitFlyingBodies } from './map-class-vfx-art.js';
import { boltStroke,energyStroke,fireBlastRadius,paintCastSigil,paintContactAir,paintContactGround } from './map-skill-impact-art.js';
import { additive,circle,diamond,ease,energyTail,fillOval,glow,ground,lowPowerEffects,path,TAU,unit,useAdditiveBlend } from './map-vfx-drawing.js';
import { impactLimits,isMeleeWeaponImpact } from './map-hit-feedback.js';
import { isoTilemap } from './map-isometric-tilemap.js';
import { paintKumanProjectile } from './map-kuman-thong-art.js';
import { paintSpiritFamiliar } from './map-support-fx.js';

const atTarget=new Set(['storm','toxin','swarm','chains','trigrams','rupture','skull','boneRot','binding','drain']);
const groundStyles=new Set(['storm','corpse','spirits','binding','toxin','swarm','chains','trigrams','rupture','petOrder','ward','restore','inhale']);
const texts={poison:'#b9ef70',burn:'#d5a1ec',bleed:'#c08acb'};
const magic=new Set(['taoist','hexer','mage','priest','alchemist']);
const heat=new Set(['meteor','emberCoat','blast']);
export const managedBasic=role=>Boolean(ClassVFXRegistry.basic(role));
export const fallbackImpact=hit=>hit.style==='bloodX'||!hit.confirmed||hit.sourceUnit||hit.tomeReflection||
  (hit.skillId?!Object.hasOwn(skillVFX,hit.skillId):!managedBasic(hit.role));
export const combatParticleCap=400;
export const vfxCapacity=Object.freeze({particles:combatParticleCap-impactLimits.airborne,afterimages:28,contacts:22});
const debris=new Set(['hammer','hammerReturn','slam','whirl','spires','crystal','flask','meteor','fracture']);
const spellDrops=new Set(['column','blizzard','ice','lightning','dual']);
const bright='#fff7e4';
const delayedCuts={dragonCuts:'#8fdfff',bloodCuts:'#ff4d72'};
const largeContacts=new Set(['arrowRain','thunder','ember','frost','holySeal','crystal','acid','poison','trigram','soulVortex','boneSeal','quake']);
const longContacts={acid:1700,poison:1700,healing:800,arcLance:500,frost:1350,ember:1180,fireStar:1190,
  thunder:1040,dragonCuts:490,bloodCuts:490};
const particleDrawCap=[42,92,170];
const lightDrawCap=[3,6,10];
const detailedCastCap=[4,7,12];
const detailedContactCap=[5,10,vfxCapacity.contacts];
const skyContact={meteor:'ember',blizzard:'frost',storm:'thunder'};
const contactTone={fireStar:'#FF4500',ember:'#FF4500',thunder:'#00E5FF',arcLance:'#00E5FF',frost:'#53AAFF',
  holySeal:'#FFC96A',holyChains:'#FFC96A',healing:'#FFC96A',trigram:'#FFB54D',talisman:'#FFB54D',
  boneSeal:'#B026FF',soulVortex:'#B026FF',shadow:'#B026FF',poison:'#79DB48',acid:'#79DB48'};
const floorProject=(x,y)=>isoTilemap.worldToScreen(x,y);

function seal(c,x,y,r,phase,tint,complex=false){
  ground(c,x,y,ctx=>{
    circle(ctx,0,0,r,tint,1.55);
    circle(ctx,0,0,r*.78,tint,.9,phase,phase+TAU*.85);
    if(complex){
      circle(ctx,0,0,r*.45,tint,.7);
      path(ctx,Array.from({length:8},(_,i)=>[Math.cos(i*TAU/8+.39)*r*.87,Math.sin(i*TAU/8+.39)*r*.87]),tint,.74,'#21212a30');
    }
    for(let i=0;i<8;i++){
      const a=i*TAU/8, u=Math.cos(a),v=Math.sin(a), k=complex?3:1;
      for(let j=0;j<k;j++){
        const arm=r*.09, q=r*(.92-j*.09);
        path(ctx,[[u*q-v*arm,v*q+u*arm],[u*q+v*arm,v*q-u*arm]],i===0?bright:tint,1.1);
      }
    }
    if(complex){
      ctx.save();ctx.rotate(phase);ctx.scale(.82,.82);
      ctx.fillStyle='#8d6a3468';ctx.beginPath();ctx.arc(0,0,r*.35,0,TAU);ctx.fill();
      ctx.fillStyle=tint;ctx.beginPath();ctx.arc(0,0,r*.35,0,Math.PI);
      ctx.arc(-r*.175,0,r*.175,Math.PI,0,true);
      ctx.arc(r*.175,0,r*.175,Math.PI,0);ctx.fill();
      for(const side of [-1,1]){ctx.fillStyle=side===1?'#30252b':bright;ctx.beginPath();ctx.arc(side*r*.175,0,r*.038,0,TAU);ctx.fill();}
      ctx.restore();
    }
  });
}

function skull(c,x,y,s,color){
  c.save();c.translate(x,y);c.scale(s,s);
  path(c,[[-16,4],[-19,-9],[-15,-18],[-7,-22],[8,-22],[17,-16],[20,-6],[15,6],[9,9],[8,17],[-8,17],[-10,9]],color,1.65,'#301731b0');
  for(const sign of [-1,1]){
    path(c,[[sign*3,-7],[sign*11,-10],[sign*14,-5],[sign*8,0]],color,1.1,'#170f23');
    path(c,[[sign*3,10],[sign*3,16]],color,.8);
  }
  path(c,[[0,0],[-2,5],[2,5]],color,.8);
  c.restore();
}

function paper(c,x,y,angle,s,tint){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(s,s);
  path(c,[[-16,-6],[9,-8],[16,-5],[13,7],[-15,8]],'#ffd36f',1.05,tint);
  path(c,[[-15,-5],[15,-5],[11,-1],[-14,0]],null,1,'#FFFFFF');
  path(c,[[-9,2],[-4,-2],[-4,5],[0,-1],[4,4],[8,-2],[11,2]],'#9d2920',1.7);
  c.restore();
}

function paperMoney(c,e,x,y,now,viewport){
  const age=now-e.start, progress=unit(age/e.flight);
  const swing=Math.sin(progress*TAU+e.phase)*Math.sin(progress*Math.PI)*7;
  const px=x+e.dx+e.vx*progress+swing;
  const py=y+e.vy*progress-(1-progress)*24-Math.sin(progress*Math.PI)*29;
  if(viewport&&(px< -12||px>viewport.width+12||py< -12||py>viewport.height+12))return false;
  const flip=.22+.78*Math.abs(Math.cos(e.phase+progress*13));
  const opacity=1-unit((age-e.flight)/1500);
  c.save();c.globalAlpha*=opacity*.86;
  c.translate(px,py);c.rotate(e.phase+progress*2.5);c.scale(flip,1-progress*.57);
  c.fillStyle=e.color;c.strokeStyle='#ad853c';c.lineWidth=.75;
  c.beginPath();c.arc(0,0,e.size,0,TAU);
  const hole=e.size*.62;c.rect(-hole/2,-hole/2,hole,hole);
  c.fill('evenodd');c.stroke();
  c.restore();
  return true;
}

export class VFXManager {
  particles=new ObjectPool(vfxCapacity.particles);
  floating=new ObjectPool(122);
  afterimages=new ObjectPool(vfxCapacity.afterimages);
  contacts=new ObjectPool(vfxCapacity.contacts);
  statuses=new DebuffVisuals();
  timeline=new ActionTimelineRunner();
  #seen=new WeakSet();
  #poseEchoes=new WeakSet();
  #echoLegs=new WeakMap();
  #lastTrail=new WeakMap();
  #skyBeat=new WeakMap();
  #lights=Array.from({length:lightDrawCap[2]},()=>({}));
  #lightCount=0;
  #reflectionCount=0;

  renderQuality(requested,castCount){
    if(castCount>=7||this.particles.size>=vfxCapacity.particles*.86)return 0;
    if(castCount>=4||this.particles.size>=vfxCapacity.particles*.55)return Math.min(1,requested);
    return requested;
  }

  burst(at,time,tint,count,{size=3,gain=1,shape='spark',height=-17,lit=true,angle,arc=1.28,gravity=0}={}){
    const room=Math.min(count,this.particles.free);
    for(let i=0;i<room;i++){
      const direction=angle===undefined?i*2.39996+time*.027:angle+((i*.61803399)%1-.5)*arc;
      const speed=(i%6+4)*.013*gain;
      this.particles.acquire({x:at.x,y:at.y,dx:0,dy:height,
        vx:Math.cos(direction)*speed,vy:Math.sin(direction)*speed*.50-.055,gravity,
        start:time,end:time+320+i%4*76,color:tint,size:size*(.55+i%3*.26),shape,lit});
    }
  }

  offerSpiritPaper(at,time,heading,lowPower=false,random=Math.random){
    this.particles.each(time);
    const count=random()<.5?2:3;
    const requested=lowPower?1+Number(count===3&&random()<.5):count;
    const room=Math.min(requested,this.particles.free);
    const side=random()<.5?-1:1, angle=heading+side*Math.PI/2;
    for(let i=0;i<room;i++){
      const drift=16+random()*22, flight=560+random()*240;
      this.particles.acquire({x:at.x,y:at.y,dx:Math.cos(angle)*8,dy:0,
        vx:Math.cos(angle)*drift-Math.cos(heading)*9,vy:Math.sin(angle)*drift*.5,
        phase:random()*TAU,start:time,end:time+flight+1500,flight,
        color:i%2?'#ffebbf':'#efd48e',size:3.5+random()*1.3,shape:'paperMoney'});
    }
    return time+2300;
  }

  #contact(at,origin,time,kind,tint,mark,role,areaRadius){
    const duration=longContacts[kind]??(mark?860:580);
    this.contacts.acquire({x:at.x,y:at.y,fromX:origin.x,fromY:origin.y,start:time,end:time+duration,
      mark,kind,tint,role,radius:kind==='fireStar'?fireBlastRadius*(areaRadius??2.5)/2.5:kind==='frost'?64:
        largeContacts.has(kind)?51:kind==='healing'?43:36,seed:(time*.04+at.x+at.y)%TAU});
  }

  #skyContacts(e,now){
    const profile=ClassVFXRegistry.skill(e.id),kind=skyContact[profile?.body];
    if(!kind)return;
    const start=e.release+(e.flight??0),count=profile.body==='meteor'?3:1;
    let next=this.#skyBeat.get(e)??0;
    while(next<count&&now>=start+next*(e.hitInterval??112)){
      const time=start+next*(e.hitInterval??112),point=skyStrikePoint(e,next);
      if(now-time<500){
        const tone=contactTone[kind];
        this.#contact(point,e.origin,time,kind,tone,kind==='frost'?'ice':'char',e.role);
        this.burst(point,time,tone,kind==='ember'?11:16,{shape:kind==='ember'?'flame':'shard',
          size:kind==='frost'?7:6.3,gain:1.57,height:-13,gravity:.00036});
        if(kind==='ember'){
          this.burst(point,time+50,'#383036',8,{shape:'smoke',size:16,height:-10,gain:.48,lit:false});
          this.burst(point,time+15,'#FFCC66',10,{height:-17,size:3.2,gain:1.75});
        }
      }
      next++;
    }
    this.#skyBeat.set(e,next);
  }

  #fireWheelTrail(e,now){
    const line=this.timeline.sample(e,now);
    if(line.profile?.impact!=='fireStar'||line.elapsed<0||now-(this.#lastTrail.get(e)??-Infinity)<34)return;
    this.#lastTrail.set(e,now);
    visitFlyingBodies(e,line.profile,line,floorProject,([x,,angle,floor],progress)=>{
      if(progress>1)return;
      const at=isoTilemap.screenToWorld(x-Math.cos(angle)*13,floor-Math.sin(angle)*13);
      this.burst(at,now,'#FF5E15',2,{shape:'flame',size:7.5,height:-23,gain:.78,angle:angle+Math.PI});
      this.burst(at,now,'#FFD078',2,{size:2.6,height:-25,gain:1.3,angle:angle+Math.PI});
      this.burst(at,now,'#373038',1,{shape:'smoke',size:10,height:-22,gain:.58,lit:false,angle:angle+Math.PI});
    });
  }

  #lastMonsterStep=new WeakMap();
  monsterMovement(units,hero,now,lowPower=false){
    let budget=lowPower?3:8;
    for(const mob of units){
      const step=mob.step;
      if(!mob.hp||!step||Math.hypot(mob.x-hero.x,mob.y-hero.y)>12)continue;
      const heavy=mob.locomotionType==='heavy',wing=mob.locomotionType==='flight';
      if(!heavy&&!wing&&!step.charge||now<step.starts+(step.ends-step.starts)*.72||this.#lastMonsterStep.get(mob)===step)continue;
      this.#lastMonsterStep.set(mob,step);
      this.burst(step,now,heavy?'#b99b7a':mob.color??'#b4e0d7',lowPower?1:3,
        {shape:heavy?'mote':'spark',size:heavy?3.2:2.1,height:wing?-18:0,gain:.55,lit:false});
      if(--budget<=0)break;
    }
  }

  sync(visuals,impacts,support,now,strike,lowPower=false){
    this.particles.each(now);
    this.floating.each(now);
    this.afterimages.each(now);
    this.contacts.each(now);
    for(const e of visuals)if(e.pulses){
      this.timeline.advance(e,now,(phase,line,time,event)=>this.castParticles(e,phase,line,time,event));
      this.#skyContacts(e,now);
      this.#fireWheelTrail(e,now);
    }
    if(strike&&managedBasic(strike.role))this.timeline.advance(strike,now,(phase,line,time)=>{
      if(phase==='release')this.burst(strike.origin,time,line.profile.tint,8,{height:-22,size:2.3,gain:.85});
    });
    for(const e of support){
      const healing=e.role==='priest'&&['heal','renew','partyBlessing'].includes(e.type);
      if(!healing&&e.type!=='summon'||this.#seen.has(e))continue;
      this.#seen.add(e);
      if(e.type==='summon')this.burst(e.at,e.time,'#9df295',16,{shape:'smoke',size:8,height:-3,lit:false});
      if(healing){
        this.#contact(e.at,e.at,e.time,'healing','#ffdc8b',null,'priest');
        this.burst(e.at,e.time,bright,8,{shape:'feather',size:3.2,height:-72,gain:.46});
      }
    }
    for(const hit of impacts){
      if(this.#seen.has(hit))continue;
      this.#seen.add(hit);
      const dot=hit.condition??(typeof hit.amount==='string'?
        ({中毒:'poison',出血:'bleed',灼燒:'burn'})[hit.amount.slice(hit.amount.lastIndexOf(' ')+1)]:undefined);
      const amount=hit.actualAmount??hit.amount;
      if(amount===0)continue;
      const numeric=typeof amount==='number', gold=hit.critical;
      const color=hit.style==='rampageImpact'?hit.color:hit.style==='kumanOrb'?'#a1ffd0':dot?texts[dot]??'#c797df':gold?'#ffe076':numeric&&hit.confirmed&&(hit.magic??magic.has(hit.role))?(heat.has(hit.style)?'#ff987c':'#9cecff'):hit.color??bright;
      const text=String(amount);
      this.floating.acquire({
        x:hit.x,y:hit.y,start:hit.time,end:hit.time+(dot?820:gold?930:780),
        text,color,height:Math.max(33,(hit.height??20)+11),dot,gold,
        drift:(Math.round(hit.time/17)%5-2)*(dot?4:5),
      });
      if(hit.confirmed&&!dot&&hit.style==='rampageImpact'){
        this.burst(hit,hit.time,hit.color,lowPower?5:16,{size:3.3,gain:1.4,height:-24});
        continue;
      }
      if(hit.confirmed&&hit.style==='kumanOrb'){
        this.burst(hit,hit.time,'#39ff88',lowPower?4:12,{size:2.6,gain:1.25,height:-26});
        if(!lowPower)this.burst(hit,hit.time,'#c6ffdf',5,{size:1.8,gain:.8,height:-26,shape:'mote'});
        continue;
      }
      if(hit.confirmed&&!dot){
        if(hit.holyAmplified)this.burst(hit,hit.time,'#ffe092',12,{size:4.5,gain:1.3,height:-27});
        const profile=ClassVFXRegistry.skill(hit.skillId)??ClassVFXRegistry.basic(hit.role);
        const tint=profile?.tint??hit.color??bright, chips=debris.has(profile?.body);
        this.burst(hit,hit.time,tint,gold?12:chips?9:5,{size:gold||chips?3.6:2.3,height:chips?-9:-22,shape:chips?'shard':'spark'});
        if(isMeleeWeaponImpact(hit)){
          const [ox,oy]=floorProject(hit.origin.x,hit.origin.y),[x,y]=floorProject(hit.x,hit.y);
          const angle=Math.atan2(y-oy,x-ox);
          this.burst(hit,hit.time,'#ffc67b',gold?12:7,{size:3.6,gain:2.15,height:-(hit.height??24)*.75,angle,arc:1.04});
          if(!['steel','dragonCuts','bloodCuts'].includes(profile?.impact))
            this.#contact(hit,hit.origin,hit.time,'steel',tint,null,hit.role);
        }
      }
    }
  }

  castParticles(e,phase,{profile},time,event){
    const style=profile.body,tone=profile.tint;
    if(phase==='anticipation'){
      const warmup=Math.max(80,e.release-e.starts);
      const count=Math.min(14,this.particles.free);
      for(let i=0;i<count;i++){
        const a=i*TAU/14+time*.013, r=21+i%5*8, delay=i%4*warmup*.07, span=warmup-delay+50;
        this.particles.acquire({x:e.origin.x,y:e.origin.y,dx:Math.cos(a)*r,dy:Math.sin(a)*r*.5,
          vx:-Math.cos(a)*r/span,vy:(-Math.sin(a)*r*.5-13)/span,start:time+delay,end:time+warmup+50,
          color:i%4?tone:bright,size:2.5,shape:'mote',lit:true});
      }
    }else if(phase==='release'){
      const place=(profile.legacy?atTarget.has(style):e.kind==='pool')?e.aimTarget:e.origin;
      this.burst(place,time,tone,15,{height:style==='corpse'?-3:-22,shape:style==='swarm'?'insect':style==='bubbles'?'mote':'spark'});
      if(style==='spirits'&&profile.legacy){
        for(let i=0;i<11;i++){
          const a=i*TAU/11;
          this.afterimages.acquire({x:e.origin.x,y:e.origin.y,start:time+i*13,end:time+500+i*13,
            vx:Math.cos(a)*(e.radius??3),vy:Math.sin(a)*(e.radius??3),facing:(Math.round(a/TAU*64)+64)%64,
            role:{id:'jiangshi'},opacity:.62,spirit:true});
        }
      }
      if(style==='toxin'||style==='swarm'||profile.ground==='pool'){
        const at=e.aimTarget??place;
        for(let i=0;i<12;i++){
          const a=i*TAU/12;
          this.particles.acquire({x:at.x,y:at.y,dx:Math.cos(a)*12,dy:Math.sin(a)*6-3,
            vx:Math.cos(a)*.048,vy:Math.sin(a)*.022-.011,start:time+i*35,end:time+870+i*58,
            color:profile.legacy&&i%2?'#b77cf5':tone,size:3.4,shape:i%3?'bubble':'insect',lit:true});
        }
      }
      if(profile.body==='column'){
        for(let i=0;i<11;i++){
          const a=i*TAU/11;
          this.particles.acquire({x:place.x,y:place.y,dx:Math.cos(a)*(10+i%4*5),dy:-56-i*3,
            vx:Math.cos(a)*.018,vy:.038,start:time+i*23,end:time+680+i*27,color:tone,size:3.6,shape:'feather',lit:true});
        }
      }
    }else if(!event.support){
      for(const point of (event.marked??[]).slice(0,3))this.burst(point,time,'#f3a3ff',12,{size:4.2,height:-29,gain:1.7,shape:'shard'});
      const first=e.pulses.find(contact=>!contact.support&&contact.targets.length)===event;
      const repeat=event.index<3&&(style==='crystal'||profile.impact==='fireStar');
      const contacts=profile.impact==='fireStar'?event.targets.slice(0,2):event.targets.slice(0,6);
      for(const point of contacts){
        const chips=debris.has(style)||style==='blizzard'||style==='ice', large=chips||spellDrops.has(style);
        this.burst(point,time,tone,large?13:style==='storm'?11:8,{size:large?3.7:2.6,
          height:chips?-7:-16,gain:large?1.26:1,shape:chips?'shard':'spark'});
        if(style==='slam'||style==='hammer'||style==='fracture'){
          const [ox,oy]=floorProject(e.origin.x,e.origin.y),[x,y]=floorProject(point.x,point.y);
          this.burst(point,time,'#b37a54',9,{size:7,gain:1.68,shape:'shard',height:-4,angle:Math.atan2(y-oy,x-ox),
            arc:1.65,gravity:.00061,lit:false});
          this.burst(point,time,'#7a523a',4,{size:12,gain:.85,shape:'smoke',height:-3,lit:false});
          if(first||((e.hits??1)>2&&event.index===(e.hits??1)-1))
            this.#contact(point,e.origin,time,'quake','#FFAD42','char',e.role);
        }
        if((first||repeat)&&profile.impact&&!skyContact[style]){
          const mark=profile.impact==='frost'?'ice':profile.stop||['fireStar','thunder','ember'].includes(profile.impact)?'char':null;
          this.#contact(profile.impact==='fireStar'?(e.aimTarget??point):point,e.origin,time,profile.impact,contactTone[profile.impact]??tone,mark,e.role,e.radius);
          const delayed=delayedCuts[profile.impact];
          if(delayed)this.burst(point,time+150,delayed,14,{size:3.4,height:-25,gain:1.75});
          if(profile.impact==='fireStar'){
            this.burst(point,time,'#FF5310',15,{size:9,height:-15,shape:'flame',gain:1.25,gravity:.00035});
            this.burst(point,time,'#FFD078',13,{size:3.5,height:-19,gain:1.86});
            this.burst(point,time+40,'#332b31',9,{size:17,height:-12,shape:'smoke',lit:false,gain:.59});
          }
          if(['boneSeal','holySeal','soulVortex'].includes(profile.impact))
            this.burst(point,time,tone,13,{size:4.6,height:-33,shape:'glyph',gain:.77});
          if(profile.impact==='acid')this.burst(point,time+55,tone,13,{size:3.1,height:-10,shape:'bubble'});
        }else if(first&&profile.stop&&!skyContact[style])this.#contact(point,e.origin,time,'steel',tone,'char',e.role);
      }
    }
  }

  emitAfterimages(action,now,hero){
    const leg=action?.echoLeg;
    if(leg&&this.#echoLegs.get(action)!==leg.time){
      this.#echoLegs.set(action,leg.time);
      for(let i=0;i<4;i++){
        const f=(i+1)/5;
        this.afterimages.acquire({x:leg.from.x+(leg.to.x-leg.from.x)*f,y:leg.from.y+(leg.to.y-leg.from.y)*f,
          start:leg.time+i*12,end:leg.time+220+i*12,pose:{offsetY:-1},facing:hero.facing,role:hero.role,
          color:'#ffd9df',opacity:.38-i*.055});
      }
    }
    const profile=ClassVFXRegistry.skill(action?.spec?.id)??ClassVFXRegistry.basic(hero.role.id);
    const clip=action?.clip??profile?.clip;
    const family=animationFamily(clip);
    const echoes=profile?.echoes||(family==='quick'?4:0);
    if(!action||action.visualBlocked||this.#poseEchoes.has(action)||!echoes||now<action.releaseAt)return;
    if((action.spec?.advance||action.spec?.retreat)&&!action.visualDestination&&now<(action.impactAt??action.releaseAt)+25)return;
    this.#poseEchoes.add(action);
    const {origin}=action,target=action.visualDestination??action.target;
    const length=Math.hypot(target.x-origin.x,target.y-origin.y)||1;
    for(let i=0;i<echoes;i++){
      const progress=i/(echoes-1);
      const f=action.visualDestination ? .08+progress*.87 : profile?.flavor==='iai' ? .13+progress*.97 :
        (.07+progress*.84)*Math.min(2.5,length)/length;
      const decoy=profile?.body==='decoy'?(progress-.5)*1.27:0;
      this.afterimages.acquire({x:origin.x+(target.x-origin.x)*f+decoy,y:origin.y+(target.y-origin.y)*f-decoy,
        start:action.releaseAt+18*i,end:action.releaseAt+235+15*i,pose:{offsetY:-1},
        facing:hero.facing,role:hero.role,color:profile?.tint,opacity:.44-progress*.27});
    }
  }

  paintAfterimages(c,project,now,paint,quality=2){
    let room=quality===0?10:quality===1?17:vfxCapacity.afterimages;
    this.afterimages.each(now,e=>{
      if(room<=0)return;
      room--;
      const t=(now-e.start)/(e.end-e.start);
      const [x,y]=project(e.x+(e.vx??0)*ease(t),e.y+(e.vy??0)*ease(t));
      c.save();c.globalAlpha=e.opacity*(1-t);
      if(!e.spirit)useAdditiveBlend(c);
      if(e.color)glow(c,x,y-23,21,e.color,.57);
      paint(c,e.role,x,y,{action:e.spirit?'attack':'skill',frame:Math.min(4,Math.floor(t*5)),
        scale:e.spirit?.65:1,facing:e.facing,pose:e.pose,marker:false,shadow:false});
      c.restore();
    });
  }

  collectLights(visuals,strike,project,now,viewport){
    this.#lightCount=0;
    const quality=viewport.quality??2,cap=lightDrawCap[quality];
    this.#reflectionCount=quality===0?2:cap;
    const add=(x,y,radius,color,intensity)=>{
      if(this.#lightCount>=cap||intensity<=.02||x+radius<0||x-radius>viewport.width||
        y+radius*.5<0||y-radius>viewport.height)return;
      for(let i=0;i<this.#lightCount;i++){
        const current=this.#lights[i],dx=current.x-x,dy=(current.y-y)*2;
        if(current.color===color&&dx*dx+dy*dy<Math.min(current.radius,radius)**2*.075){
          if(intensity>current.intensity)Object.assign(current,{x,y,radius,color,intensity});
          return;
        }
      }
      Object.assign(this.#lights[this.#lightCount++],{x,y,radius,color,intensity});
    };
    this.contacts.each(now,e=>{
      if(this.#lightCount>=cap)return;
      const tone=contactTone[e.kind];
      const age=now-e.start, strength=1-unit(age/(e.kind==='frost'?980:580));
      if(!tone||strength<=0)return;
      add(...project(e.x,e.y),e.radius*(1.50+.48*ease(age/250)),tone,.94*strength);
    });
    const collect=e=>{
      if(this.#lightCount>=cap)return;
      const line=this.timeline.sample(e,now), profile=line.profile;
      const tone=energyTone(profile);
      if(!tone||now<line.start||now>line.end)return;
      if(line.elapsed>=0&&visitFlyingBodies(e,profile,line,project,([x,,,y],p)=>{
        add(x,y,profile.flavor==='fire'?68:58,tone,.68*(1-unit((p-1)/.16)));
      }))return;
      const age=Math.max(0,line.elapsed), warm=line.elapsed<0;
      const at=e.aimTarget??e.target??e.origin;
      let [x,y]=project(e.origin.x,e.origin.y);
      if(profile.legacy&&['sealRay','binding','peach'].includes(profile.body)&&!warm){
        const [tx,ty]=project(at.x,at.y),flight=unit(age/Math.max(95,e.flight??0));
        x+=(tx-x)*flight;y+=(ty-y)*flight;
      }else if(e.kind==='pool'||e.kind==='target'){
        [x,y]=project(at.x,at.y);
      }
      const strength=warm?.16+.30*line.warmup:.58*(1-unit(age/610));
      add(x,y,e.kind==='pool'?95:66,tone,strength);
    };
    for(let i=visuals.length-1;i>=0&&this.#lightCount<cap;i--)
      if(visuals[i].pulses)collect(visuals[i]);
    if(strike)collect(strike);
  }

  visitLights(visit){
    for(let i=0;i<this.#lightCount;i++)visit(this.#lights[i]);
  }

  paintLights(c,reflected=false){
    if(!this.#lightCount)return;
    additive(c,layer=>{
      const count=reflected?Math.min(this.#reflectionCount,this.#lightCount):this.#lightCount;
      for(let i=0;i<count;i++){
        const {x,y,radius,color,intensity}=this.#lights[i];
        if(reflected)glow(layer,x,y-14,radius*.85,color,intensity*.33);
        else ground(layer,x,y,ctx=>glow(ctx,0,0,radius,color,intensity*.73));
      }
    });
  }

  paintGround(c,visuals,support,subjects,project,now,reduced=false,quality=2){
    this.statuses.paintGround(c,subjects,project,now);
    let contactRoom=detailedContactCap[quality];
    this.contacts.each(now,e=>{
      if(contactRoom<=0)return;
      contactRoom--;
      paintContactGround(c,...project(e.x,e.y),e,now,quality);
    });
    let casts=detailedCastCap[quality];
    for(let i=visuals.length-1;i>=0&&casts>0;i--){
      const e=visuals[i];
      if(!e.pulses)continue;
      casts--;
      const profile=ClassVFXRegistry.skill(e.id);
      if(profile&&now<e.release+175)paintCastSigil(c,...project(e.origin.x,e.origin.y),profile,this.timeline.sample(e,now),now,reduced);
      if(now<e.release&&!['pool','target'].includes(e.kind))continue;
      if(profile&&!profile.legacy){paintClassGround(c,e,profile,project,now);continue;}
      const style=profile?.body, phase=now-e.release;
      if(phase<-Math.max(150,e.release-e.starts)||phase>1050)continue;
      const family=animationFamily(castMotionOf(e.role,e));
      const field=['pool','selfRing'].includes(e.kind);
      if(!groundStyles.has(style)&&!field&&!(phase<0&&family==='spell'))continue;
      const at=atTarget.has(style)||e.kind==='pool'?e.aimTarget:e.origin;
      const [x,y]=project(at.x,at.y);
      const cast=Math.max(1,e.release-e.starts), p=unit((phase+cast)/cast);
      const edge=e.radius?project(at.x+e.radius*Math.SQRT1_2,at.y+e.radius*Math.SQRT1_2):null;
      const radius=edge?Math.max(18,Math.min(150,Math.abs(edge[0]-x))):35;
      const fade=phase<0?.36+.48*p:Math.max(0,.92-phase/1180);
      const color=profile?.tint??e.color??bright;
      c.save();c.globalAlpha*=fade;
      if(style==='toxin'||style==='swarm'||style==='corpse'){
        ground(c,x,y,ctx=>{
          glow(ctx,0,0,radius,style==='corpse'?'#264135':'#456242',.9);
          if(style!=='corpse')glow(ctx,-radius*.2,radius*.2,radius*.62,'#693f7c',.45);
        });
      }
      additive(c,ctx=>{
        seal(ctx,x,y,radius*(phase<0?.50+.50*ease(p):1),now/530,color,
          ['trigrams','corpse','spirits','storm','petOrder'].includes(style));
        if(e.style==='net'&&phase>=0)ground(ctx,x,y,layer=>{
          for(let i=-3;i<=3;i++){
            const u=i/4, span=Math.sqrt(1-u*u)*radius;
            path(layer,[[u*radius,-span],[u*radius,span]],color,.9);
            path(layer,[[-span,u*radius],[span,u*radius]],color,.9);
          }
        });
        if(style==='rupture'&&phase>=0)ground(ctx,x,y,layer=>circle(layer,0,0,18+ease(phase/740)*68,color,3.2));
      });
      c.restore();
    }
    for(const e of support){
      if(e.type!=='summon'||now<e.time||now-e.time>1000)continue;
      const [x,y]=project(e.at.x,e.at.y), life=1-(now-e.time)/1000;
      ground(c,x,y,ctx=>{
        ctx.globalAlpha*=life;
        path(ctx,[[-19,1],[-10,-5],[-13,-13],[-2,-8],[6,-13],[9,-4],[21,-1],[10,5],[13,12],[2,10],[-6,15],[-10,8]],'#84cd74',1.4,'#0f231d');
        glow(ctx,0,1,24,'#75b775',.42);
      });
    }
  }

  paintAir(c,visuals,subjects,project,hero,now,viewport){
    const quality=viewport?.quality??2;
    this.statuses.paintBody(c,subjects,project,now);
    for(const visual of visuals)if(visual.style==='kumanOrb')
      paintKumanProjectile(c,visual,project,now,lowPowerEffects(c));
    for(const subject of subjects)this.statuses.emit(subject,now,this);
    let casts=detailedCastCap[quality];
    for(let i=visuals.length-1;i>=0&&casts>0;i--){
      const e=visuals[i];
      const profile=ClassVFXRegistry.skill(e.id);
      if(profile&&!profile.legacy){
        casts--;
        const line=this.timeline.sample(e,now);
        paintClassBody(c,e,profile,line,project,hero,now,false,quality);
        if(!lowPowerEffects(c))additive(c,ctx=>paintClassBody(ctx,e,profile,line,project,hero,now,true,quality));
        continue;
      }
      const style=profile?.body, phase=now-e.release;
      if(profile)casts--;
      const aim=e.aimTarget??e.target, [tx,ty]=project(aim.x,aim.y);
      const [ox,oy]=project((hero??e.origin).x,(hero??e.origin).y);
      const facing=Math.atan2(ty-oy,tx-ox), color=profile?.tint??e.color??bright;
      if(phase<0){
        const t=unit((now-e.starts)/Math.max(1,e.release-e.starts));
        const family=animationFamily(castMotionOf(e.role,e));
        const offset=family==='heavy'?23:family==='ranged'?17:11;
        const x=ox+Math.cos(facing)*offset,y=oy-27;
        additive(c,ctx=>{
          glow(ctx,x,y,6+t*17,color,.25+t*.30);
            if((style==='storm'||style==='trigrams')&&t>.44){
              ctx.save();ctx.globalAlpha*=unit((t-.44)*2);
              glow(ctx,tx,ty-105,52,'#f3b66a',.4);
              seal(ctx,tx,ty-103,26+t*23,t*1.8,'#ffdc8c',true);ctx.restore();
            }
          if(style==='skull'||style==='boneRot'){ctx.globalAlpha=.35+t*.31;skull(ctx,x,y-9,.38+t*.28,color);}
          else if(style==='binding'||style==='sealRay')paper(ctx,x,y,-.6,.40+t*.26,color);
          else diamond(ctx,x,y,2+t*5,color);
        });
        continue;
      }
      if(!style)continue;
      const t=unit(phase/740);
      additive(c,ctx=>{
        ctx.globalAlpha*=1-t;
        if(style==='storm'||style==='trigrams'){
          const phaseSeed=t*1.8;
          glow(ctx,tx,ty-105,62,'#ffba75',.32);
          seal(ctx,tx,ty-104,style==='storm'?51:41,phaseSeed,'#ffdc8c',true);
          for(let i=0;i<5;i++){
            const pulse=style==='storm'?e.pulses.find(entry=>entry.index===i):e.pulses[0];
            const at=style==='storm'?(pulse?.at??e.release+i*(e.hitInterval??112)):e.release+i*67;
            const age=now-at;
            if(age<0||age>235)continue;
            const points=pulse?.targets.length?pulse.targets:[aim];
            ctx.save();ctx.globalAlpha*=1-age/235;
            for(const point of points.slice(0,3)){
              const [x,y]=project(point.x,point.y);
              const seed=i*5.7+point.x, side=(i-2)*(style==='trigrams'?20:11);
              boltStroke(ctx,x+side+Math.sin(seed)*22,y-133-i*3,x+side*.45,y-3,seed,i%2?'#ffdd89':'#bc85ff',true);
            }
            ctx.restore();
          }
        }else if(style==='binding'||style==='sealRay'||style==='peach'){
          const span=Math.max(e.flight??0,95), q=ease(phase/span);
          if(phase<span+165){
            const x=ox+(tx-ox)*q,y=oy+(ty-oy)*q-23;
            const trail=Array.from({length:7},(_,j)=>{
              const p=Math.max(0,q-j*.064);
              return [ox+(tx-ox)*p,oy+(ty-oy)*p-23+Math.sin(j*.88+phase*.04)*j*.54];
            });
            energyStroke(ctx,trail,'#ff734c',3.6*(1-t)+1.2);
            energyTail(ctx,x,y,facing,43,7,'#FF6E18',q);
            glow(ctx,x,y,29,'#ffc368',.86);
            paper(ctx,x,y,facing,style==='binding'?.93:1.18,color);
          }
        }else if(style==='skull'||style==='boneRot'||style==='rupture'){
          const q=ease(t);
          glow(ctx,tx,ty-32,19+q*24,color,.61);
          skull(ctx,tx,ty-30-q*15,style==='rupture'?.82+q*1.20:.54+q*.32,color);
          if(style==='rupture')for(const pulse of e.pulses){
            for(const mark of pulse.marked??[]){
              const [mx,my]=project(mark.x,mark.y);
              skull(ctx,mx,my-39-q*18,.62+q*.45,'#f4b4ff');
            }
          }
          if(style==='skull')path(ctx,[[ox+10,oy-32],[tx,ty-29]],color,1.3*(1-t));
        }else if(style==='drain'||style==='inhale'){
          const q=ease(t), x=tx+(ox-tx)*q,y=ty+(oy-ty)*q-23;
          if(style==='drain')path(ctx,[[tx,ty-30],[(tx+ox)/2,Math.min(oy,ty)-45],[ox,oy-23]],color,3.2*(1-t));
          glow(ctx,x,y,12,color,.70);diamond(ctx,x,y,5,color);
        }else if(style==='chains'){
          for(let j=0;j<14;j++){
            const a=j*TAU/14+t, x=tx+Math.cos(a)*29,y=ty+Math.sin(a)*14-12-ease(t)*39;
            ctx.beginPath();ctx.ellipse(x,y,3.8,2.5,a,.1,TAU);ctx.lineWidth=1.4;ctx.strokeStyle=color;ctx.stroke();
          }
        }else if(style==='ward'||style==='restore'||style==='petOrder'){
          for(let i=0;i<7;i++){
            const a=i*TAU/7+t*2;
            diamond(ctx,ox+Math.cos(a)*27,oy+Math.sin(a)*12-t*(38+i%4*8),4,color);
          }
          glow(ctx,ox,oy-29,23,color,.44);
        }
      });
    }
    let contactRoom=detailedContactCap[quality];
    this.contacts.each(now,e=>{
      if(contactRoom<=0)return;
      const [x,y]=project(e.x,e.y);
      if(viewport&&(x< -150||x>viewport.width+150||y< -100||y>viewport.height+170))return;
      contactRoom--;paintContactAir(c,x,y,e,now,project,quality);
    });
    const max=particleDrawCap[quality], density=Math.min(1,max/Math.max(1,this.particles.size));
    let room=max;
    this.particles.each(now,e=>{
      if(room<=0||e.owner?.hp===0)return;
      const seed=Math.sin(e.start*.835+e.x*35.1+e.dy*.49+e.vx*317)*4897.17;
      if(density<1&&seed-Math.floor(seed)>density)return;
      const t=unit((now-e.start)/(e.end-e.start));
      const [x,y]=project(e.x,e.y);
      if(e.shape==='paperMoney'){
        if(paperMoney(c,e,x,y,now,viewport))room--;
        return;
      }
      const dt=now-e.start, px=x+e.dx+e.vx*dt, py=y+e.dy+e.vy*dt+(e.gravity??0)*dt*dt*.5;
      if(viewport&&(px< -32||py< -40||px>viewport.width+32||py>viewport.height+40))return;
      room--;
      const size=e.size*(1-t*.65);
      c.save();c.globalAlpha*=1-t;if(e.lit)useAdditiveBlend(c);
      if(e.shape==='smoke')glow(c,px,py,Math.max(1,e.size*(1.15+t*.70)),e.color,.67);
      else if(e.shape==='mote')glow(c,px,py,Math.max(1,size*2),e.color,.79);
      else if(e.shape==='flame'){
        if(quality>0)glow(c,px,py,Math.max(1,size*2),e.color,.55);
        fillOval(c,px,py,size,size*.58,e.color,Math.atan2(e.vy,e.vx));
        fillOval(c,px,py,size*.45,size*.26,'#FFF4B2',Math.atan2(e.vy,e.vx));
      }else if(e.shape==='glyph'){
        path(c,[[px-size,py+size*.8],[px,py-size],[px+size,py+size*.8],[px,py+size*.12]],e.color,1.5);
        fillOval(c,px,py,1.35,1.35,'#FFFFFF');
      }
      else if(e.shape==='down')path(c,[[px-3,py-2],[px,py+2],[px+3,py-2]],e.color,1.4);
      else if(e.shape==='chain'||e.shape==='bubble'){
        circle(c,px,py,Math.max(1,size),e.color,1);
        if(e.shape==='bubble')circle(c,px,py,Math.max(1,size*.72),bright,.55,-2.4,-1);
      }
      else if(e.shape==='insect'){
        c.fillStyle=e.color;c.fillRect(px-2,py,4,1.6);c.fillRect(px-1,py-2,2,5);
      }else if(e.shape==='feather'){
        path(c,[[px,py-4],[px+2,py-2],[px+1,py+2],[px-2,py+4]],e.color,.85,'#fff7daa0');
      }else if(e.shape==='spark'){
        const tip=[[px-e.vx*53,py-e.vy*52],[px,py]];
        path(c,tip,e.color,Math.max(1,size));
        if(e.lit&&size>1.4)path(c,[[px-e.vx*24,py-e.vy*24],[px,py]],bright,Math.max(.55,size*.33));
      }
      else diamond(c,px,py,size,e.color);
      c.restore();
    });
  }

  paintBasicGround(c,strike,project,now){
    const profile=ClassVFXRegistry.basic(strike?.role);
    if(profile)paintClassGround(c,strike,profile,project,now);
  }

  paintBasic(c,strike,project,now,quality=2,actor=null){
    const profile=ClassVFXRegistry.basic(strike?.role);
    if(!profile||now<strike.time||now>strike.hitAt+270)return;
    const line=this.timeline.sample(strike,now);
    const [ox,oy]=project(strike.origin.x,strike.origin.y),[tx,ty]=project(strike.target.x,strike.target.y);
    const offset=weaponStep(strike,now,Math.hypot(tx-ox,ty-oy))??0;
    paintClassBody(c,strike,profile,line,project,actor??strike.origin,now,false,quality,offset);
    if(!lowPowerEffects(c))additive(c,ctx=>paintClassBody(ctx,strike,profile,line,project,actor??strike.origin,now,true,quality,offset));
  }

  paintSustained(c,auras,x,y,facing,now,{reduced=false}={}){
    for(const entry of auras){
      const profile=ClassVFXRegistry.skill(entry.id);
      if(profile?.persist)paintClassSustain(c,entry,profile,x,y,facing,now);

    }
  }

  paintText(c,project,now,textScale=1){
    this.floating.each(now,e=>{
      const t=unit((now-e.start)/(e.end-e.start));
      const [x,y]=project(e.x,e.y);
      const rise=e.dot?39*t:36*ease(t)+Math.sin(t*12)*7*Math.max(0,1-t*2.25);
      const size=e.dot?12:e.gold?24+6*(1-ease(t*3.5)):16+3*(1-ease(t*4));
      c.save();c.globalAlpha*=Math.min(1,(1-t)*3.45);
      c.font='900 '+size*textScale+'px system-ui, sans-serif';
      c.lineJoin='round';c.lineWidth=(e.gold?4:3)*textScale;c.textAlign='center';c.textBaseline='middle';
      c.fillStyle=e.color;c.strokeStyle='#201621';
      const px=x+e.drift*ease(t),py=y-e.height-rise;
      c.strokeText(e.text,px,py);c.fillText(e.text,px,py);c.restore();
    });
  }
}

