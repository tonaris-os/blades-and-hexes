export const hitFlashMs=50, hitstopMs=30;
const recoilMs=138, shakeMs=120;
const unit=value=>Math.max(0,Math.min(1,value));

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

  hit(target,impact){
    if(!target||impact.condition||impact.amount<=0)return;
    const {origin,x,y,time,actionStart}=impact;
    const dx=origin?x-origin.x:0,dy=origin?y-origin.y:0;
    const ix=dx+dy,iy=(dy-dx)*.5,length=Math.hypot(ix,iy);
    const heavy=isHeavyImpact(impact);
    const look={time,x:length?ix/length:0,y:length?iy/length:0,heavy};
    this.#targets.set(target,look);
    if(heavy)this.promote(target,time,actionStart,(impact.critical?3.6:2.8)*(impact.role==='berserker'?2:1));
  }

  promote(target,time,actionStart,strength=3.1){
    const contact=this.#targets.get(target);
    if(contact&&contact.time===time)contact.heavy=true;
    if(Number.isFinite(actionStart))this.#actor={time,actionStart};
    if(!this.#shake||this.#shake.time!==time||strength>this.#shake.strength)
      this.#shake={time,strength};
  }

  pose(target,now,reduced=false){
    const contact=this.#targets.get(target);
    if(!contact)return null;
    const dt=now-contact.time;
    if(dt<0||dt>=recoilMs)return null;
    const recoil=reduced?0:(contact.heavy?4.8:2.8)*(1-dt/recoilMs)**2;
    return {
      x:contact.x*recoil,y:contact.y*recoil,
      flash:dt<hitFlashMs,
      time:!reduced&&contact.heavy&&dt<hitstopMs?contact.time:now,
    };
  }

  actorTime(now,actionStart,reduced=false){
    const c=this.#actor;
    return !reduced&&c&&actionStart===c.actionStart&&now>=c.time&&now-c.time<hitstopMs?c.time:now;
  }

  camera(now,reduced=false){
    const event=this.#shake, dt=now-(event?.time??-Infinity);
    if(reduced||dt<0||dt>=shakeMs)return {x:0,y:0};
    const magnitude=event.strength*(1-unit(dt/shakeMs))**2;
    return {x:Math.sin(dt*.21)*magnitude,y:Math.sin(dt*.32)*magnitude*.58};
  }
}

