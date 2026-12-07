import { ClassVFXRegistry } from './map-class-vfx-registry.js';
import { unit } from './map-vfx-drawing.js';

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

