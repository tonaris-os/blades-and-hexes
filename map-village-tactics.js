import { villageUnits } from './map-village-rts-data.js';

export const chargeCooldown=25, chargeDuration=5, chargeSpeed=1.4;
export const chargeReadyAt=side=>(side.chargeAt??-chargeCooldown)+chargeCooldown;
export const charging=(side,second)=>side.chargeAt!=null&&second>=side.chargeAt&&second<side.chargeAt+chargeDuration;
export const chargeEligible=unit=>['infantry','cavalry'].includes(villageUnits[unit.kind]?.family);
export const flamingSiege=kind=>kind==='onager'||kind==='trebuchet';

export function orderVillageCharge(side,units,second){
  if(!units.some(unit=>unit.hp>0&&chargeEligible(unit)))return 'army';
  if(second<chargeReadyAt(side))return 'chargeCooldown';
  side.chargeAt=second;
  return 'success';
}

export function chargeDamage(side,unit,second){
  if(!chargeEligible(unit))return 0;
  const innate=villageUnits[unit.kind].chargeImpact;
  if(charging(side,second)&&unit.chargeHitAt!==side.chargeAt){
    unit.chargeHitAt=side.chargeAt;
    if(innate)unit.innateChargeAt=second;
    return (innate??1.25)-1;
  }
  if(innate&&second-(unit.innateChargeAt??-chargeCooldown)>=chargeCooldown){
    unit.innateChargeAt=second;
    return innate-1;
  }
  return 0;
}

export function formationMitigation(target,sourceFamily,frontal){
  return frontal&&(sourceFamily==='ranged'||sourceFamily==='siege')?1-(villageUnits[target.kind]?.testudo??0):1;
}

export function fortificationBonus(unit,kind){
  return ['gate','tower','wall'].includes(kind)?villageUnits[unit.kind].fortifications??1:1;
}
