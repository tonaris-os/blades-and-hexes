import { monsterBodyMultipliers } from './map-monsters.js';
import { basicStrikeType } from './map-strike-effects.js';

export function buildBasicStrike(role,profile,origin,target,time,haste=0,side=0){
  const [windup,recovery,speed]=role.strike??[155,195,0];
  const pace=1/(1+(profile.passives.haste??0)+(profile.attackSpeed??0)+haste);
  const flight=Math.round(Math.hypot(origin.x-target.x,origin.y-target.y)*speed);
  const releaseAt=time+windup*pace, hitAt=releaseAt+flight;
  return {origin:{...origin},target:{x:target.x,y:target.y},time,releaseAt,hitAt,
    ends:Math.max(hitAt+95,releaseAt+recovery*pace),flight,role:role.id,fx:role.fx,
    color:role.color,strikeType:basicStrikeType(role.id),basic:true,side};
}

export function monsterStat(mob,key){
  const tier=mob.bodyTier??mob.bossTier??(mob.rank==='boss'?'small':mob.rank);
  return (mob.attrs?.[key]??0)/(monsterBodyMultipliers[tier]??1);
}

export function physicalHitChance(profile,target,melee=false){
  const boss=target.rank==='boss'||['small','grand','world','world2','world3'].includes(target.bodyTier);
  const rankPenalty=boss?.065:target.rank==='elite'?.035:0;
  const higherLevel=Math.max(0,(target.level??1)-(profile.level??1)-2);
  const evasion=target.profile?.evasion??target.evasion??monsterStat(target,'dex')*.0035;
  const accuracy=(profile.accuracyBonus??.06)+(melee?(profile.meleeAccuracyBonus??0):0);
  return Math.min(1,Math.max(.05,.93+accuracy-Math.min(.75,evasion)-rankPenalty-higherLevel*.009));
}

export function attackCritical(profile,bonus=0,random=Math.random,throwing=false){
  const magic=profile.attackType==='magic'&&!throwing;
  if(magic&&!profile.magicCritical)return false;
  const rate=magic?profile.magicCritical:(throwing?profile.throwCritical??profile.critical:profile.critical)??0;
  return random()<Math.min(.8,rate+bonus);
}

export function attackCritMultiplier(profile,magic){
  return (magic?profile.criticalDamage:profile.physicalCriticalDamage??profile.criticalDamage)??1.55;
}

export function basicDamage(profile,armor,{crit=0,fracture=0,exposed=0,power=0,random=Math.random,throwing=false}={}){
  const magic=profile.attackType==='magic';
  const critical=attackCritical(profile,crit,random,throwing);
  const penetration=(profile.passives.penetration??0)+(magic?profile.tomes?.magicPenetration??0:0);
  const effectiveArmor=Math.max(0,armor*(1-fracture)-(magic?0:profile.armorBreak??0));
  const defense=(magic?.41:.55)*(1-Math.min(.80,penetration));
  const loss=Math.max(4,Math.round((profile.power-effectiveArmor*defense)*(1+exposed)*(1+power)*(critical?attackCritMultiplier(profile,magic&&!throwing):1)));
  return {loss,critical,magic};
}

