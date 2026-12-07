import { ClassVFXRegistry } from './map-class-vfx-registry.js';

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
    const look={time,x:origin?vector.x:0,y:origin?vector.y:0,stop};
    this.#targets.set(target,look);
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
    const recoil=reduced?0:(contact.stop?contact.stop>hitstopMs?6.5:4.8:2.8)*(1-dt/recoilMs)**2;
    return {
      x:contact.x*recoil,y:contact.y*recoil,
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

