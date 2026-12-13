import { facingVector } from './map-monster-facing.js';
import { rovingBossTemplates } from './map-grand-boss-templates.js';
import { smallVariantFamilies } from './map-small-boss-templates.js';

export const monsterSpriteKeys = ['wisp', 'beast', 'crawler', 'sentinel', 'drake', 'boss', 'boss-general', 'boss-priest', 'boss-crab', 'boss-warg',
  ...smallVariantFamilies.map(key => 'boss-small-' + key), ...Object.values(rovingBossTemplates).map(type => type.sheet)];

export const spriteWidth = 84;
export const spriteHeight = 88;
export const spriteAnchor = 69;
export const spriteDirections = 32;
export const monsterDeathMs=840;

export const spriteActions = {
  idle: [0],
  walk: [.025, .192, .358, .525, .692, .858],
  chase: [.025, .15, .275, .4, .525, .65, .775, .9],
  melee: [.035, .136, .260, .426, .58, .715, .866, .965],
  skill: [.035, .13, .23, .34, .467, .58, .675, .755, .864, .967],
};

export const spriteColumns = Object.values(spriteActions).reduce((n, phases) => n + phases.length, 0);
const offsets = {};
let offset = 0;
for (const [action, phases] of Object.entries(spriteActions)) {
  offsets[action] = offset;
  offset += phases.length;
}

export function monsterSpriteColumn(action, phase) {
  const phases = spriteActions[action];
  if (action === 'walk' || action === 'chase') return offsets[action] + Math.floor(phase * phases.length) % phases.length;
  let index = 0;
  for (let i = 1; i < phases.length; i++) {
    if (phase < (phases[i] + phases[i - 1]) / 2) break;
    index = i;
  }
  return offsets[action] + index;
}

export function monsterSpriteMotion(mob, time) {
  if (mob.cast) {
    const { starts, hitAt, ends, kind } = mob.cast;
    const phase = time < hitAt
      ? Math.max(0, .58 * (time - starts) / (hitAt - starts))
      : Math.min(1, .58 + .42 * (time - hitAt) / (ends - hitAt));
    return { action: kind === 'melee' ? 'melee' : 'skill', phase };
  }
  if (mob.step) {
    const { starts, ends, distance, action } = mob.step;
    const progress = Math.min(1, Math.max(0, (time - starts) / (ends - starts)));
    const gait = action === 'chase' ? 1.37 : .91;
    return { action:action==='chase'?'chase':'walk', phase: (((mob.motionDistance??0) + progress * (distance??1)) / gait) % 1 };
  }
  return { action: 'idle', phase: 0 };
}


const locomotionCadence={biped:1,quadruped:1.68,flight:1.25,crawl:1.42,heavy:.73};
const clampPose=value=>Math.max(0,Math.min(1,value));
export function monsterActionPose(mob,time,reduced=false){
  const clip=monsterSpriteMotion(mob,time),style=mob.locomotionType??'biped';
  const facing=(Math.round((mob.facing??0)/4)+8)%8;
  const vector=facingVector(facing*4),front=(vector.y-vector.x)*.5;
  const moving=clip.action==='walk'||clip.action==='chase';
  const step=mob.step,travel=(mob.motionDistance??0)+(step?clampPose((time-step.starts)/Math.max(1,step.ends-step.starts))*(step.distance??1):0);
  const beat=reduced?0:moving?travel*Math.PI*2*(locomotionCadence[style]??1):time*.004+facing*.67;
  const weight=moving?Math.sin(beat):0,breath=Math.sin(beat*.8)*.025;
  const cast=mob.cast,windUp=cast?clampPose((time-cast.starts)/Math.max(1,cast.hitAt-cast.starts)):0;
  const release=cast&&time>=cast.hitAt?1-clampPose((time-cast.hitAt)/Math.min(240,Math.max(1,cast.ends-cast.hitAt))):0;
  return {...clip,moving,style,facing,vector,front,beat,weight,breath,windUp,release};
}
