export const rampageDuration=12_000;
export const rampageRadius=10;
export const rampageStatMultiplier=3;
export const rampageMovementMultiplier=1.25;

export const backlashForms=Object.freeze({
  taoist:Object.freeze({role:'taoist',name:'千年殭屍王',color:'#fa6772',accent:'#b356e2',
    range:3.35,interval:920,windup:200,scale:1.35}),
  hexer:Object.freeze({role:'hexer',name:'飛頭鬼 Krasue',color:'#72f9ac',accent:'#f25179',
    range:7.8,interval:1070,windup:235,scale:1}),
});

const amplified=['power','physicalPower','magicPower','spellPower','armor','magicArmor'];

export function rampageProfile(profile,maxHp){
  const enhanced={...profile,maxHp:maxHp*rampageStatMultiplier,
    rampagePoiseMultiplier:rampageStatMultiplier,rampageMovementMultiplier};
  for(const stat of amplified)if(Number.isFinite(profile?.[stat]))enhanced[stat]=profile[stat]*rampageStatMultiplier;
  if(Number.isFinite(profile?.moveSpeed))enhanced.moveSpeed=profile.moveSpeed*rampageMovementMultiplier;
  return enhanced;
}

export function rampageDamage(form,profile,variant){
  if(form.role==='taoist')return {physical:(profile.physicalPower??profile.power??0)*(variant===0?1.12:.74),
    magic:(profile.spellPower??profile.magicPower??0)*(variant===0?.52:.93)};
  return {physical:0,magic:(profile.spellPower??profile.magicPower??0)*(variant===0?1.28:1.06)};
}
