import { ClassVFXRegistry } from './map-class-vfx-registry.js';
import { unit } from './map-vfx-drawing.js';

export const closeCombatRoles=new Set(['greatsword','samurai','knight','berserker','ninja']);
export const isCloseCombat=role=>closeCombatRoles.has(role?.id??role);
export const basicChainLength=role=>role==='jester'?4:['samurai','greatsword','berserker'].includes(role)?3:2;
export const demoStrikeRange=(role,skill)=>isCloseCombat(role)&&(skill.basic||skill.power&&
  (skill.meleeContact||skill.range<=3.2||skill.kind==='selfRing')&&!['boomerang','shuriken'].includes(skill.style))?1.28:
  Math.min(3.6,Math.max(.65,(skill.range||2.1)*.8));

export function weaponStep(action,now,screenDistance){
  const spec=action.spec;
  if(!isCloseCombat(action.role)||spec?.travel||(!action.basic&&(!spec?.power||spec.range>3.2&&spec.kind!=='selfRing')))return null;
  const release=action.releaseAt, lock=action.lock??action.ends;
  const cap=Math.min(action.role==='berserker'?26:action.role==='samurai'?24:22,screenDistance*.76);
  if(now<release){
    const t=unit((now-action.time)/Math.max(1,release-action.time));
    return cap*(t<.32?-Math.sin(t/.32*Math.PI)*.10:(t-.32)/.68);
  }
  const t=unit((now-release)/Math.max(1,lock-release));
  return cap*(1-t*t*(3-2*t));
}

export function skillTravelPoint(mode,origin,target,index){
  const direction=Math.atan2(target.y-origin.y,target.x-origin.x);
  const angle=mode==='orbit'?direction+Math.PI+index*Math.PI*3/4:mode==='lunge'?direction+Math.PI:direction;
  const skirt=mode==='charge'?1.60:mode==='lunge'?1.10:1.46;
  return {x:target.x+Math.cos(angle)*skirt,y:target.y+Math.sin(angle)*skirt};
}

export class ActionTimelineRunner {
  #state=new WeakMap();

  sample(action,now){
    const profile=ClassVFXRegistry.skill(action.id)??ClassVFXRegistry.basic(action.role);
    const start=action.starts??action.time, release=action.release??action.releaseAt;
    const baseImpact=action.hitAt??release+(action.flight??0);
    const end=action.ends??Math.max(baseImpact+200,release+360);
    const elapsed=now-release;
    return {profile,start,release,impact:baseImpact,end,elapsed,
      phase:now<release?'anticipation':now<baseImpact?'release':'followThrough',
      warmup:unit((now-start)/Math.max(1,release-start)),
      flight:unit(elapsed/Math.max(1,baseImpact-release)),
      decay:unit((now-baseImpact)/Math.max(1,end-baseImpact))};
  }

  advance(action,now,emit){
    const line=this.sample(action,now);
    if(!line.profile||!Number.isFinite(line.release))return;
    let state=this.#state.get(action);
    if(!state){state={started:false,released:false,pulse:0};this.#state.set(action,state);}
    if(now>=line.start&&now<line.release&&!state.started){
      state.started=true;emit('anticipation',line,line.start);
    }
    if(!state.released&&now>=line.release&&line.end>line.release){
      state.released=true;emit('release',line,line.release);
    }
    const pulses=action.pulses??[];
    while(state.pulse<pulses.length&&pulses[state.pulse].at<=now){
      const pulse=pulses[state.pulse++];
      emit('contact',line,pulse.at,pulse);
    }
  }
}

