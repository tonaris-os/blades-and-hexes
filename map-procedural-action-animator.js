import { weaponStep } from './map-action-timeline-runner.js';
import { ClassVFXRegistry } from './map-class-vfx-registry.js';
import { ease, unit } from './map-vfx-drawing.js';

const heavy=new Set(['sweep','chop','leap','run','thrust']);
const quick=new Set(['draw','blink','backstep']);
const spells=new Set(['invoke','sky','seal','chant','curse','offer','prayer','charge']);
const ranged=new Set(['throw','aim','flurry','drink']);

export function animationFamily(clip){
  if(heavy.has(clip))return 'heavy';
  if(quick.has(clip))return 'quick';
  if(spells.has(clip))return 'spell';
  if(ranged.has(clip))return 'ranged';
  return 'brace';
}

export class ProceduralActionAnimator {
  sampleBasic(now,strike,project,reduced=false){
    const profile=ClassVFXRegistry.basic(strike?.role);
    if(!profile)return null;
    return this.sample(now,{...strike,clip:strike.clip??(profile.role==='ninja'?'draw':profile.clip),
      lock:strike.ends,impactAt:strike.hitAt},project,false,reduced);
  }

  sample(now,action,project,heldGuard=false,reduced=false){
    if(reduced)return null;
    if(!action||now>=action.lock)return heldGuard?{offsetX:0,offsetY:2}:null;
    const {clip,time,releaseAt,impactAt=releaseAt,origin,target}=action;
    const family=animationFamily(clip);
    const elapsed=now-releaseAt, prep=ease((now-time)/Math.max(1,releaseAt-time));
    const recoil=1-ease(elapsed/175);
    let shift=0, rise=0;
    if(family==='heavy'){
      shift=elapsed<0?-3*prep:6*recoil;
      if(clip==='leap'&&now<impactAt)rise=5*Math.sin(Math.PI*unit((now-time)/Math.max(1,impactAt-time)));
    }else if(family==='quick'){
      shift=elapsed<0?-2*prep:(clip==='backstep'?-5:5)*recoil;
    }else if(family==='spell'){
      rise=2*(elapsed<0?prep:recoil);
      shift=elapsed<0?0:3*recoil;
    }else if(family==='ranged'){
      shift=elapsed<0?0:-3*recoil;
      if(clip==='drink')rise=2*(elapsed<0?prep:recoil);
    }
    const [ox,oy]=project(origin.x,origin.y),[tx,ty]=project(target.x,target.y);
    const length=Math.hypot(tx-ox,ty-oy)||1;
    shift=weaponStep(action,now,length)??shift;
    if(clip==='leap'&&now<releaseAt)rise=Math.max(rise,16*Math.sin(prep*Math.PI));
    return {offsetX:(tx-ox)/length*shift,offsetY:(ty-oy)/length*shift-rise};
  }
}
