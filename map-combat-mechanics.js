import { ecologySize,monsterBodies } from './map-monster-ecology.js';
import { immovableMonster } from './map-monster-tiers.js';

const bodyRadii={
  knight:.33, greatsword:.31, berserker:.34, samurai:.26, ninja:.18, archer:.23,
  taoist:.24, hexer:.24, mage:.23, priest:.25, alchemist:.27,
};
const poiseByRole={knight:110,greatsword:72,berserker:100,samurai:25,ninja:20,archer:35};
const castRecovery={
  sweep:235,chop:295,leap:330,guard:175,brace:205,draw:145,blink:115,
  run:155,backstep:135,seal:210,invoke:255,curse:265,offer:245,
  chant:220,prayer:240,aim:170,throw:185,flurry:170,drink:205,
};
const forceByMove={melee:9,pool:12,pounce:63,spike:48,quake:90,hammerfall:105,
  breath:46,frostBreath:39,dirge:22,crownThorns:66,cinderRush:55};
const curseTypes=new Set(['weaken','fracture','exposed','blind','antiheal']);

export function heroBodyRadius(role){return bodyRadii[role.id]??.25;}

export function monsterBodyRadius(mob){
  const body=monsterBodies[mob.bodySize];
  if(body)return body.radius*ecologySize(mob)/body.scale;
  if(mob.rank==='boss'){
    if(mob.bossTier==='world'||String(mob.bodyTier).startsWith('world'))return .70;
    return mob.bossTier==='grand'||mob.bodyTier==='grand'?.61:.45;
  }
  return mob.rank==='elite'?.31:.22;
}

export function poiseLimit(role,profile,bonus=0){
  const {vit=10}=profile.attributes??{};
  const base=(poiseByRole[role.id]??32)+vit*2+(profile.tomes?.poise??0)+(profile.gear?.poise??0)+(profile.passives?.poise??0);
  return base*(1+(profile.passives?.poiseRate??0)+bonus)*(profile.rampagePoiseMultiplier??1);
}

export function impactForce(kind,damage,guard){
  return ((forceByMove[kind]??12)+damage*.25)*(1-guard*.7);
}

export function swingImpactScale(role,attacking,attacker){
  if(!attacking)return 1;
  if(role.id==='berserker')return attacker.rank==='normal'?.43:.68;
  return role.id==='greatsword'?.81:1;
}

export function lowHealthMultiplier(role,player){
  if(role.id!=='berserker'||!player.maxHp)return 1;
  return 1+Math.max(0,.62-player.hp/player.maxHp)*.88;
}

export function actionTiming(skill,clip,profile){
  const windup=Math.round(skill.windup*(1-(profile?.castHaste??0))*(1-(profile?.universalPassives?.windupReduction??0)));
  return {windup,recovery:skill.recovery??castRecovery[clip]??218};
}

export function skillManaCost(skill,profile){
  return Math.round(skill.mp*(1-(profile?.manaReduction??0))*(1-(profile?.universalPassives?.manaCostReduction??0))*100)/100;
}

export function statusHitChance(base,sourceSpi,targetSpi){
  return Math.max(0,Math.min(1,base+sourceSpi*.005-targetSpi*.004));
}

export const attackSpeedFromAgility=agi=>agi*.004;
export const dodgeFromAgility=agi=>agi*.0035;
export const accuracyFromDexterity=dex=>dex*.006;
export const criticalDamageFromDexterity=dex=>1.55+dex*.005;
export const armorBreakFromStrength=str=>str*.5;
export const dotFromIntelligence=int=>1+int*.006;
export const statusDurationReductionFromVitality=vit=>Math.min(.60,Math.floor(vit/10)*.03);

export function defenseReduction(defense,attackerLevel,{fracture=0,armorBreak=0,penetration=0,defenseFactor=1,target}={}){
  const baseline=Math.max(0,defense*(1-fracture));
  const bypassed=Math.max(0,baseline*defenseFactor-armorBreak)*(1-Math.min(.80,Math.max(0,penetration)));
  const effective=target&&immovableMonster(target)?Math.max(baseline*.55,bypassed):bypassed;
  return effective/(effective+80+12*Math.max(1,attackerLevel??1));
}

export function statusFamily(type,condition){
  if(condition.control||curseTypes.has(type))return type;
  return null;
}

const statusWindow=8000;
const playerControlWindow=10_000, playerControlImmunity=5_000;

export function controlStreakAt(history,type,time){
  const last=history.get(type);
  return {hits:(last?.hits??[]).filter(at=>at>time-playerControlWindow),immuneUntil:last?.immuneUntil??0};
}

export function recordControlStreak(history,type,time,hits){
  if(hits.length>=2){
    history.set(type,{hits:[],immuneUntil:time+playerControlImmunity});
    return false;
  }
  history.set(type,{hits:[...hits,time],immuneUntil:0});
  return true;
}

export function statusDiminishing(history,family,time,until=0){
  if(!family)return 1;
  const last=history.get(family);
  const count=last?.expires>time?last.count:0;
  if(until>time)history.set(family,{count:Math.min(2,count+1),expires:Math.max(last?.expires??0,until+statusWindow)});
  return count===0?1:count===1?.5:0;
}

export function accumulateStatus(history,type,rank,time,gain){
  const threshold=({elite:64,small:85,grand:100,world:110,world2:110,world3:110})[rank]??0;
  if(!threshold)return true;
  const prior=history.get(type);
  const carry=prior?Math.max(0,prior.amount-Math.max(0,time-prior.time-4800)*.0025):0;
  const total=carry+gain;
  if(total>=threshold){history.delete(type);return true;}
  history.set(type,{amount:total,time});
  return false;
}

export function preferStatus(prior,next){
  if(!prior)return true;
  return next.damage!==prior.damage?next.damage>prior.damage:
    next.value!==prior.value?next.value>prior.value:
    (next.weight??0)>=(prior.weight??0);
}

const conditionStackMode=entry=>entry.stackMode==='independent'||entry.stackMode==='stack'?entry.stackMode:'refresh';

export function canApplyCondition(entries,type,next,time){
  if(next.stackMode==='refresh'||conditionStackMode(next)!=='refresh')return true;
  const prior=entries.get(type)?.find(entry=>entry.until>time&&conditionStackMode(entry)==='refresh');
  return preferStatus(prior,next);
}

export function storeCondition(entries,type,next,time){
  const active=(entries.get(type)??[]).filter(entry=>entry.until>time);
  const mode=conditionStackMode(next);
  const same=active.filter(entry=>conditionStackMode(entry)===mode);
  const other=active.filter(entry=>conditionStackMode(entry)!==mode);
  const prior=same.at(-1);
  const max=Math.max(1,Math.min(12,Math.floor(next.maxStacks)|| (mode==='independent'?12:3)));
  if(mode==='independent'||mode==='stack'){
    const kept=max>1?same.slice(1-max):[];
    const until=mode==='stack'?Math.max(next.until,...kept.map(entry=>entry.until)):next.until;
    const retained=mode==='stack'?kept.map(entry=>({...entry,until})):kept;
    entries.set(type,[...other,...retained,{...next,until,next:time+1000}]);
    return until;
  }
  const tied=prior&&prior.value===next.value&&prior.damage===next.damage&&(prior.weight??0)===(next.weight??0);
  const until=tied&&next.stackMode!=='refresh'?Math.max(prior.until,next.until):next.until;
  entries.set(type,[...other,{...next,until,next:prior?.next??time+1000}]);
  return until;
}

export function activeCondition(entries,type,time){
  const layers=entries?.get(type)?.filter(entry=>entry.until>time);
  if(!layers?.length)return null;
  if(layers.length===1)return layers[0];
  const latest=layers.reduce((best,entry)=>entry.until>best.until?entry:best);
  return {...latest,stacks:layers.length,layers,value:Math.min(1,layers.reduce((sum,entry)=>sum+entry.value,0)),
    damage:layers.reduce((sum,entry)=>sum+(entry.damage??0),0)};
}

export function activeConditions(entries,time){
  return entries?[...entries.keys()].flatMap(type=>{
    const entry=activeCondition(entries,type,time);
    return entry?[[type,entry]]:[];
  }):[];
}

export function advanceConditions(entries,time,tick){
  for(const [type,layers] of entries){
    for(const entry of layers){
      while(entry.damage&&entry.next<=time&&entry.next<=entry.until){
        entry.next+=1000;
        if(tick(type,entry)===false)return;
      }
    }
    const remaining=(entries.get(type)??[]).filter(entry=>entry.until>time);
    if(remaining.length)entries.set(type,remaining);
    else entries.delete(type);
  }
}

export function defensePenalty(valueAt,magic){return valueAt(magic?'magicArmor':'fracture');}
export function conditionSpeed(penalty){return 1-Math.min(.85,Math.max(0,penalty));}

export function spiritualAffinity(role,profile){
  if(!['taoist','hexer','alchemist'].includes(role.id))return 0;
  const {spi=8}=profile?.attributes??{};
  return Math.min(.45,Math.max(0,spi-8)*.017);
}

