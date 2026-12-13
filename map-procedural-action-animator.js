import { heroActionPhase } from './map-hero-cast-motion.js';
import { samuraiCombatStance } from './map-samurai-art.js';
import { knightCombatStance } from './map-knight-fx.js';
import { ClassVFXRegistry } from './map-class-vfx-registry.js';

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

const motionStrength={heavy:[.12,.22,.71],quick:[.08,.18,.66],spell:[.055,.105,.59],ranged:[.07,.14,.53],brace:[.04,.075,.58]};
const beatStrength={sweep:1,rise:-.91,chop:1.36,thrust:.72,axeLeft:-.85,axeRight:1.03,axeCross:1.25};

export class ProceduralActionAnimator {
  combatPose(now,action,project,beat=action?.bladeBeat){
    const phase=heroActionPhase(action,now);
    if(!phase)return null;
    const profile=ClassVFXRegistry.basic(action.role);
    const clip=action.clip??(profile?.role==='ninja'?'draw':profile?.clip);
    const family=animationFamily(clip);
    const [back,lean,contact]=motionStrength[family];
    const [ox,oy]=project(action.origin.x,action.origin.y), [tx,ty]=project(action.target.x,action.target.y);
    const aimX=tx-ox, aimY=ty-oy, length=Math.hypot(aimX,aimY);
    const facing=length>1?(aimX<0?-1:1)*(.38+.62*Math.abs(aimX)/length):0;
    const anticipation=phase.stage==='anticipation', recovery=phase.stage==='recovery';
    const drive=phase.swing*contact*(1-phase.settle);
    const preload=phase.prep*(1-phase.swing);
    const samurai=action.basic&&action.role==='samurai';
    const knight=action.basic&&action.role==='knight';
    const style=beatStrength[beat]??(['sky','invoke','prayer'].includes(clip)?-.71:clip==='backstep'?-.82:1);
    const stance=samurai?samuraiCombatStance(phase,beat):knight?knightCombatStance(phase,beat):{
      rotation:(lean*drive-back*preload)*style,lean:(drive-preload*.13)*.13,
      scaleY:1-preload*.044+drive*.028,frame:action.basic?(anticipation?1:2):anticipation?1:4,
    };
    const rest=knight?0:anticipation?.08*(1-phase.prep):recovery?Math.max(0,(phase.t-.78)/.22):0;
    return {...phase,...stance,rotation:stance.rotation*facing,lean:stance.lean*facing,rest,
      aim:Math.atan2(aimY,aimX),facing,beat,samurai,knight,
      lift:clip==='leap'&&anticipation?Math.sin(phase.t*Math.PI)*12:0};
  }

  sampleBasic(now,strike,project,reduced=false){
    return this.sample(now,strike,project,false,reduced);
  }

  sample(now,action,project,heldGuard=false,reduced=false){
    if(reduced)return null;
    const pose=this.combatPose(now,action,project);
    return pose?{offsetX:0,offsetY:pose.lift?-pose.lift:0}:heldGuard?{offsetX:0,offsetY:2}:null;
  }
}
