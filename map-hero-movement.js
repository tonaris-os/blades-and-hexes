import { tileWidth } from './map-isometric-tilemap.js';

export const baseWalkPixels=120;
export const baseWalkTiles=baseWalkPixels/tileWidth;
export const classMoveFactors=Object.freeze({
  ninja:1.12,samurai:1.08,archer:1.08,alchemist:1.03,priest:1,taoist:1,hexer:1,
  jester:1.08,mage:.97,greatsword:.95,berserker:.94,knight:.92,
});
export const movementLoad=Object.freeze({
  normal:{speed:1,recovery:1},
  heavy:{speed:.92,recovery:0},
  overloaded:{speed:.70,recovery:0},
});
export const hasteStages=Object.freeze({first:1,second:2,samurai:4,greatsword:8,berserker:16,jester:32});

export function hasteBonus(stages){
  return (stages&hasteStages.first ? .20 : 0)+(stages&hasteStages.second ? .12 : 0)+(stages&hasteStages.samurai ? .25 : 0)+(stages&hasteStages.greatsword ? .24 : 0)+(stages&(hasteStages.berserker|hasteStages.jester) ? .25 : 0);
}

export function attackRate(profile,stages=0){
  return (1+(profile.attackSpeed??0)+(profile.passives?.haste??0))*
    (1+hasteBonus((profile.hasteStages??0)|stages))/(1+hasteBonus(profile.hasteStages??0));
}

export function movementFactor(profile,load='normal',slow=0,stages=0,battleSpeed=0){
  const speed=profile.baseMovementFactor??profile.moveSpeed??1;
  const haste=profile.baseMovementFactor!==undefined?1+hasteBonus((profile.hasteStages??0)|stages):1+hasteBonus(stages);
  const velocity=speed*haste*(1+battleSpeed)*(movementLoad[load]?.speed??1)*(1-Math.max(0,Math.min(1,slow)));
  return Math.min(1.65,Math.max(.55,velocity))*(profile.rampageMovementMultiplier??1);
}

export function advanceWalkStep(step,now,factor){
  const previous=step.progress;
  const speed=baseWalkTiles*factor/1000;
  const remaining=(1-previous)*step.length;
  const travelled=Math.min(remaining,Math.max(0,now-step.sampledAt)*speed);
  if(travelled>=remaining&&speed>0){
    step.progress=1;
    step.sampledAt+=remaining/speed;
  }else{
    step.progress=previous+travelled/step.length;
    step.sampledAt=now;
  }
  return travelled;
}
