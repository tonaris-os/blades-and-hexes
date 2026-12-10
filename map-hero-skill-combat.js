import { potionResearch } from './map-research.js';
import { bossControlPoise,MonsterTier,monsterTier,immovableMonster,suppressedLevelGap } from './map-monster-tiers.js';
import { clampAim,groundTargetable } from './map-ground-target.js';
import { skillTravelPoint } from './map-action-timeline-runner.js';
import { kumanPassive,skillsFor,taoistSummon } from './map-hero-skills.js';
import { advanceTaoistHop,placeTaoistFollower,taoistFormationPoint } from './map-taoist-followers.js';
import { createKumanBond,followKuman,pruneKuman } from './map-kuman-thong.js';
import { backlashForms,rampageDuration,rampageProfile,rampageStatMultiplier } from './map-backlash-rampage.js';
import { applyMythicSkillMod } from './map-equipment-sets.js';
import { scaleCast } from './map-skill-mastery.js';
import { buffRefreshWindowMs,maintainedBuff } from './map-auto-combat.js';
import { skillStrikeType } from './map-strike-effects.js';
import { attackCritical, attackCritMultiplier, heroHitChance, universalWeakness } from './map-basic-strike.js';
import { isUnholyMonster,monsterFrostWeakness } from './map-monster-stats.js';
import { rageRules } from './map-rage-awakening.js';
import { conditions,conditionType,hardControl,bossReducedCondition,skillCosts,skillUsesRitual,skillCombo,skillConditions,skillLuckyCondition } from './map-skill-conditions.js';
import { counterFor, createAfflictions } from './map-hero-afflictions.js';
import { castMotionOf } from './map-hero-cast-motion.js';
import { accumulateStatus,actionTiming,activeCondition,activeConditions,advanceConditions,canApplyCondition,conditionSpeed,defensePenalty,
  defenseReduction,lowHealthMultiplier,monsterBodyRadius,skillManaCost,spiritualAffinity,statusDiminishing,statusFamily,statusHitChance,storeCondition } from './map-combat-mechanics.js';

import { tomeDamageBonus } from './map-universal-tomes.js';
import { mythicDefenseBypass } from './map-equipment-system.js';
import { attackRate,hasteStages } from './map-hero-movement.js';

const gap = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const point = a => ({x:a.x,y:a.y});
const clamp = (n,min,max) => Math.max(min,Math.min(max,n));
const aim = (a,b) => {
  const length = gap(a,b);
  return length>.0001 ? {x:(b.x-a.x)/length,y:(b.y-a.y)/length} : {x:1,y:0};
};
const move = (a,d,r) => ({x:a.x+d.x*r,y:a.y+d.y*r});
const defaultHitInterval = 112;
const summonActionMemory = 12_000;
const flying=new Set(['seals','pierce','dragons','waves','shuriken','boomerang','hammerReturn','rush','frostBolt','rapidShot','forgeBurst','arcLance','acid','net']);

export function createEnemyStatusState(){
  return {effects:new Map(),resistance:new WeakMap()};
}

export function createTaoistBond(){return {pets:[],rebirths:[],actions:new Map(),hits:0,lastHit:-Infinity,serial:0};}

export function createHeroSkills({player,roleAt,selectedAt,unitsAt,positionAt,safe,clear,canTarget=()=>true,hurt,notify,
  loadoutAt=()=>skillsFor(roleAt()),rankAt=()=>1,initialMp,talents,onHeavy=()=>{},onRelease=()=>{},random=()=>Math.random(),
  onRampage=()=>{},onThreat=()=>{}, onControl=()=>false, onBossControl=()=>false,onPractice=()=>{},onSupportPractice=()=>{}, onStrainHit=()=>{}, strainZone=()=>false, strainByRole=new Map(),taoistBond=createTaoistBond(),kumanBond=createKumanBond(),heroFacing=()=>({x:1,y:0}),taoistFacing=heroFacing,
  sandboxRules,damageSelf=damage=>{player.hp=Math.max(0,player.hp-damage);return damage;},onManaSkill=()=>{},
  enemyStatusState=createEnemyStatusState(),alliesAt=()=>[],overloaded=()=>false,recoveryRate=()=>1,sheltered=()=>false}) {
  const buffs=new Map(), cooldowns=new Map();
  const visuals = [], summons = [], supportEffects = [], traps=[];
  const {effects:statuses,resistance:mobResistance}=enemyStatusState;
  const statusOwner=Symbol();
  const maxMp = () => player.profile?.maxMp ?? 100;
  let mp = clamp(initialMp??maxMp(),0,maxMp()), lastUpdate = null, pending = null, headingCast = null, renewal=null;
  let requestedMove = null, moveWindow = 0, rampage=null;
  const skillAt=slot=>loadoutAt()[slot];
  const passives=()=>player.profile?.passives??{};
  const afflictions=createAfflictions(passives,()=>player.profile?.vitalityReduction??0,{
    resistChance:()=>player.profile?.statusResistance??0,bonusResistance:()=>player.profile?.statusMilestoneResistance??0,
    spirit:()=>player.profile?.attributes?.spi??0,controlReduction:()=>player.profile?.universalPassives?.controlReduction??0,
    immuneTo:(type,time)=>Boolean(currentRampage(time))&&['root','stagger','silence'].includes(type),random,
  });
  function clearOwnedStatuses(){
    for(const [mob,entries] of statuses){
      for(const [type,layers] of entries){
        const remaining=layers.filter(entry=>entry.owner!==statusOwner);
        if(remaining.length)entries.set(type,remaining);
        else entries.delete(type);
      }
      if(!entries.size)statuses.delete(mob);
    }
  }

  const karmaLimit=()=>player.profile?.karmaLimit??100;
  const summonLimit=(base=1)=>roleAt().id==='taoist'?taoistSummon.capacity:base+(player.profile?.summonBonus??0);
  let bondPlaced=false,kumanPlaced=false;
  const kumanFlights=[];

  function resetTaoistBond(){
    if(roleAt().id!=='taoist')return;
    Object.assign(taoistBond,createTaoistBond());
    bondPlaced=false;
  }

  function syncTaoistProfile(pet){
    const owner=player.profile;
    if(pet.ownerProfile===owner&&pet.ownerMaxHp===player.maxHp)return;
    const inheritance=taoistSummon.inheritance;
    const maxHp=Math.max(1,Math.round(player.maxHp*inheritance));
    pet.hp=pet.hp>0?Math.max(1,Math.round(pet.hp*maxHp/pet.maxHp)):0;
    pet.maxHp=maxHp;
    pet.ownerProfile=owner;
    pet.ownerMaxHp=player.maxHp;
    pet.level=player.level;
    pet.inheritedPower=(owner?.physicalPower??owner?.power??roleAt().power)*inheritance;
    pet.profile={level:pet.level,attributes:Object.fromEntries(['str','vit','agi','dex','int','spi']
      .map(key=>[key,(owner?.attributes?.[key]??0)*inheritance])),
      armor:(owner?.armor??0)*inheritance,magicArmor:(owner?.magicArmor??0)*inheritance,
      accuracyBonus:(owner?.accuracyBonus??0)*inheritance,
      evasion:(owner?.evasion??0)*inheritance,attackSpeed:(owner?.attackSpeed??0)*inheritance};
  }

  function spawnTaoistPet(hero,time,attackReady=0){
    const slot=taoistBond.serial++;
    const facing=taoistFacing();
    const at=taoistFormationPoint(hero,facing,taoistBond.pets.length,clear);
    const pet={...at,bonded:true,slot,id:'jiangshi-bond-'+slot,skillId:taoistSummon.id,
      maxHp:player.maxHp,hp:player.maxHp,tomeScale:1,expires:time+taoistSummon.lifetime,
      ready:Math.max(time+680,attackReady),attackAt:-Infinity,aim:facing,moving:false,hopReady:time,born:time};
    syncTaoistProfile(pet);
    taoistBond.pets.push(pet);
    summons.push(pet);
    present('summon',time,at,{role:'taoist',duration:1100});
    notify(hero,time,'陰兵召喚 · '+taoistBond.pets.length+' / '+taoistSummon.capacity,'#f7dc9b');
  }

  function removeTaoistPet(pet){
    const index=taoistBond.pets.indexOf(pet);
    if(index!==-1)taoistBond.pets.splice(index,1);
  }

  function placeTaoistBond(hero,time){
    if(bondPlaced)return;
    bondPlaced=true;
    const facing=taoistFacing();
    for(const [index,pet] of taoistBond.pets.entries()){
      placeTaoistFollower(pet,taoistFormationPoint(hero,facing,index,clear),facing,time);
      pet.ready=Math.max(pet.ready,time+680);
      if(!summons.includes(pet))summons.push(pet);
    }
  }

  function recordTaoistAttack(hero,time,action){
    if(roleAt().id!=='taoist'||!player.hp||safe(hero)||!Number.isFinite(action))return;
    placeTaoistBond(hero,time);
    for(const [id,at] of taoistBond.actions)if(time-at>summonActionMemory)taoistBond.actions.delete(id);
    if(taoistBond.actions.has(action))return;
    taoistBond.actions.set(action,time);
    if(taoistBond.pets.length+taoistBond.rebirths.length>=taoistSummon.capacity||time-taoistBond.lastHit<taoistSummon.interval)return;
    taoistBond.lastHit=time;
    if(++taoistBond.hits>=taoistSummon.hits){
      taoistBond.hits=0;
      spawnTaoistPet(hero,time);
    }
  }

  function resetKumanBond(){
    if(roleAt().id!=='hexer')return;
    Object.assign(kumanBond,createKumanBond());
    kumanPlaced=false;
    kumanFlights.length=0;
  }

  function placeKumanBond(hero,time){
    if(kumanPlaced)return;
    kumanPlaced=true;
    pruneKuman(kumanBond,time);
    const facing=heroFacing();
    for(const pet of kumanBond.pets){
      followKuman(pet,hero,facing,0,clear,true);
      pet.ready=Math.max(pet.ready,time+440);
      summons.push(pet);
    }
  }

  function syncKumanDefense(pet){
    const profile=player.profile, ratio=kumanPassive.inheritance;
    if(pet.ownerProfile===profile&&pet.ownerMaxHp===player.maxHp)return;
    const maxHp=Math.max(1,Math.round(player.maxHp*ratio));
    pet.hp=Math.max(1,Math.round(pet.hp*maxHp/pet.maxHp));
    pet.maxHp=maxHp;
    pet.ownerProfile=profile;
    pet.ownerMaxHp=player.maxHp;
    pet.level=player.level;
    pet.profile={level:player.level,armor:(profile?.armor??0)*ratio,magicArmor:(profile?.magicArmor??0)*ratio};
  }

  function recordKumanAttack(hero,time,action){
    if(roleAt().id!=='hexer'||!rankAt(kumanPassive.id)||!player.hp||safe(hero)||!Number.isFinite(action))return;
    const {actions}=kumanBond;
    for(const [id,at] of actions)if(time-at>summonActionMemory)actions.delete(id);
    if(actions.has(action))return;
    actions.set(action,time);
    if(++kumanBond.charge<kumanPassive.hits)return;
    kumanBond.charge=0;
    placeKumanBond(hero,time);
    pruneKuman(kumanBond,time);
    if(kumanBond.pets.length>=kumanPassive.capacity){
      const pet=kumanBond.pets.reduce((first,next)=>first.expires<=next.expires?first:next);
      syncKumanDefense(pet);
      pet.hp=pet.maxHp;
      pet.expires=time+kumanPassive.lifetime;
      present('heal',time,pet,{role:'hexer',color:'#92ffc1',duration:530});
      notify(hero,time,'陰靈契 · 古曼童續命','#92ffc1');
      return;
    }
    const orbit=[0,1,2].find(slot=>!kumanBond.pets.some(pet=>pet.orbit===slot));
    const pet={...point(hero),id:'kuman-'+kumanBond.serial++,skillId:kumanPassive.id,kuman:true,orbit,
      born:time,expires:time+kumanPassive.lifetime,ready:time+560,hp:1,maxHp:1};
    syncKumanDefense(pet);
    followKuman(pet,hero,heroFacing(),0,clear,true);
    kumanBond.pets.push(pet);
    summons.push(pet);
    present('summon',time,pet,{role:'hexer',color:'#39ff88',duration:760});
    notify(hero,time,'古曼童 '+kumanBond.pets.length+' / '+kumanPassive.capacity,'#92ffc1');
  }

  function updateKuman(hero,time,dt){
    if(roleAt().id!=='hexer')return;
    const rank=rankAt(kumanPassive.id);
    if(!rank)return;
    placeKumanBond(hero,time);
    pruneKuman(kumanBond,time);
    const inSafety=safe(hero), facing=heroFacing();
    const eligible=mob=>Boolean(mob?.hp&&mob.active&&!mob.localRival&&!mob.trainingDummy);
    for(let i=kumanFlights.length-1;i>=0;i--){
      const shot=kumanFlights[i];
      const live=!inSafety&&eligible(shot.unit)&&canReach(hero,shot.unit,kumanPassive.range+2.2,time,false)&&
        canReach(shot.origin,shot.unit,kumanPassive.range+1.3,time,false);
      if(live)shot.target=point(positionAt(shot.unit,time));
      if(live&&time<shot.ends)continue;
      kumanFlights.splice(i,1);
      shot.ends=Math.min(shot.ends,time);
      if(live){
        const profile=player.profile;
        const base=(profile?.spellPower??roleAt().power+player.level*1.1)*(.43+(rank-1)*.075)+(profile?.attributes?.int??0)*.30;
        hurt(shot.unit,Math.max(1,Math.round(base)),time,'#39ff88',{
          style:'kumanOrb',origin:shot.origin,sourceUnit:shot.pet,skillId:kumanPassive.id,magic:true,
        });
      }
    }
    for(const pet of kumanBond.pets){
      syncKumanDefense(pet);
      followKuman(pet,hero,facing,dt,clear);
      if(inSafety||safe(pet)){pet.volley=null;continue;}
      const allowed=mob=>eligible(mob)&&canReach(pet,mob,kumanPassive.range,time,false);
      if(pet.volley){
        const {unit,release}=pet.volley;
        if(time<release)continue;
        pet.volley=null;
        if(!allowed(unit))continue;
        const origin=point(pet),target=point(positionAt(unit,time));
        const shot={style:'kumanOrb',origin,target,pet,unit,starts:time,ends:time+Math.max(140,gap(origin,target)*58)};
        visuals.push(shot);
        kumanFlights.push(shot);
      }else if(time>=pet.ready){
        const selected=selectedAt();
        const unit=allowed(selected)?selected:unitsAt().reduce((nearest,mob)=>{
          if(!allowed(mob))return nearest;
          return !nearest||gap(pet,positionAt(mob,time))<gap(pet,positionAt(nearest,time))?mob:nearest;
        },null);
        if(!unit)continue;
        pet.aim=pet.castAim=aim(pet,positionAt(unit,time));
        pet.attackAt=time;
        pet.ready=time+2750-(rank-1)*95;
        pet.volley={unit,release:time+190};
      }
    }
  }

  function ritualState(role=roleAt()){
    if(!strainByRole.has(role.id))strainByRole.set(role.id,{value:0});
    return strainByRole.get(role.id);
  }

  function ritualCost(role,skill,unit){
    if(!skillUsesRitual(role.id,skill))return 0;
    const base=skill.consume?28:skill.summon?24:skill.markedBonus?21:skill.volatile?16:skill.requiresSummon?14:12;
    const spi=player.profile?.attributes?.spi??8;
    const excess=Math.max(0,(unit?.level??player.level)-player.level-Math.floor(Math.max(0,spi-8)/3));
    const stress=Math.min(38,excess*(role.id==='hexer'?2.65:1.75)+(unit?.rank==='boss'?5:0));
    const attuned=role.id==='hexer'&&immovableMonster(unit)&&!excess;
    return (base+stress)*(1-spiritualAffinity(role,player.profile))*(attuned?.55:1);
  }

  function currentRampage(time){
    return rampage&&time<rampage.ends&&player.hp?rampage:null;
  }

  function formProfile(base,maxHp=base?.maxHp??player.maxHp){
    if(!rampage)return base;
    rampage.base=base;
    rampage.baseMaxHp=maxHp;
    return rampageProfile(base,maxHp);
  }

  function beginRampage(hero,time){
    const form=backlashForms[roleAt().id];
    if(!form||rampage||!player.hp||safe(hero))return false;
    const state=ritualState(), base=player.profile, baseMaxHp=player.maxHp;
    rampage={...form,state,base,baseMaxHp,starts:time,ends:time+rampageDuration};
    state.value=karmaLimit();
    player.profile=formProfile(base,baseMaxHp);
    player.maxHp=baseMaxHp*rampageStatMultiplier;
    player.hp=Math.min(player.maxHp,player.hp*rampageStatMultiplier);
    player.poiseLoad=(player.poiseLoad??0)*rampageStatMultiplier;
    player.staggerUntil=player.attackLockedUntil=0;
    player.resting=false;
    if(pending)pending.effect.ends=time;
    pending=headingCast=requestedMove=null;
    respond({cleanse:'control'},time,hero,form.role,0);
    notify(hero,time,'反噬暴走 · '+form.name,form.color);
    present('backlash',time,hero,{role:form.role,color:form.accent,duration:950});
    onRampage(rampage,time);
    return true;
  }

  function endRampage(){
    if(!rampage)return false;
    const {base,baseMaxHp,state}=rampage, maxHp=player.maxHp;
    rampage=null;
    player.profile=base;
    player.maxHp=baseMaxHp;
    player.hp=player.hp>0?Math.max(1,Math.min(baseMaxHp,Math.round(player.hp*baseMaxHp/maxHp))):0;
    player.poiseLoad=(player.poiseLoad??0)/rampageStatMultiplier;
    state.value=0;
    state.warned=false;
    onRampage(null,lastUpdate??0);
    return true;
  }

  function rebound(cast,hero,time){
    const {role,inflict}=cast;
    strainHit(hero,time,player.maxHp*.12,'禁術反噬');
    const damage=player.profile?.dotPower??player.level*1.5+role.power;
    const reflected=inflict.find(item=>conditions[item.type].dot)??inflict.find(item=>item.type!=='blind'&&item.type!=='taunt');
    if(reflected)afflict({...reflected,duration:Math.min(3000,reflected.duration)},time,hero,damage,{forced:true});
    const type=role.id==='hexer'?'fear':role.id==='alchemist'?'confusion':'silence';
    afflict({type,duration:1100},time,hero,damage,{forced:true});
  }

  function payRitual(cast,time,hero){
    if(!cast.strainCost)return true;
    const state=ritualState(cast.role);
    const limit=karmaLimit();
    state.value=Math.min(limit,state.value+cast.strainCost);
    cast.strainCost=0;
    if(state.value<limit)return true;
    if(backlashForms[cast.role.id]){
      cast.hitCount=cast.skill.hits??1;
      cast.effect.ends=time;
      if(!beginRampage(hero,time))state.value=0;
      return false;
    }
    state.value=limit*.66;
    rebound(cast,hero,time);
    afflict({type:'backlash',duration:1600,value:.20,stackMode:'refresh'},time,hero,0,{forced:true,cost:true});
    cast.hitCount=cast.skill.hits??1;
    cast.effect.ends=time;
    return false;
  }

  function strainHit(hero,time,amount,label){
    const damage=Math.min(player.hp-1,Math.max(1,Math.round(amount)));
    if(damage<=0)return;
    damageSelf(damage,time);
    notify(hero,time,'−'+damage+' '+label,'#df8af3');
    present('backlash',time,hero,{role:roleAt().id,color:'#c778ef',duration:900});
    onStrainHit(hero,time,damage);
  }

  function finishCosts(cast,hero,time){
    for(const item of cast.costs){
      if(item.type==='selfDamage')strainHit(hero,time,player.maxHp*item.value,'施法代價');
      else if(item.type!=='strain'){
        afflict(item,time,hero,player.maxHp,{forced:true,cost:true});
        if(item.type==='backlash')present('backlash',time,hero,{role:cast.role.id,style:cast.skill.style,color:cast.skill.color,duration:880});
      }
    }
    cast.costs=[];
  }

  function interrupt(time,staggerUntil=time){
    if(pending&&time<pending.effect.release){
      pending.effect.ends=time;
      pending=null;
      headingCast=null;
    }
    player.attackLockedUntil=Math.max(player.attackLockedUntil??0,staggerUntil);
  }

  function respond(counter,time,hero,role=roleAt().id,cleanseHeal=player.profile?.tomes?.cleanseHeal??0,threat=onThreat){
    const cleared=afflictions.respond(counter,time);
    if(cleared.length){
      for(let i=supportEffects.length-1;i>=0;i--){
        const item=supportEffects[i];
        if(item.type==='mark'&&!item.mob&&cleared.includes(item.kind))supportEffects.splice(i,1);
      }
      notify(hero,time,'淨化 '+cleared.map(type=>conditions[type].name).join('、'),'#c6ffe0');
      present('cleanse',time,hero,{role,duration:890});
      if(cleanseHeal){
        const amount=recover(hero,time,Math.ceil(player.maxHp*cleanseHeal*(1+(player.profile?.research?.healing??0))),true,true,threat);
        if(amount)present('heal',time,hero,{role,color:'#d7ffbd',amount,duration:950});
      }
    }else if(counter.ward)present('immunity',time,hero,{role,duration:750});
    return cleared;
  }
  function afflict(item,time,hero,damage,options){
    if(!player.hp)return;
    const result=afflictions.apply(item,time,damage,options);
    if(result==='applied'){
      present('mark',time,hero,{kind:conditionType(item.type),role:roleAt().id,source:point(hero)});
      if(!afflictions.can('skill',time))interrupt(time);
    }else if(result==='immune')present('immunity',time,hero,{role:roleAt().id,duration:630,blocked:true});
    return result;
  }
  function present(type,time,at,details={}) {
    const {duration=760,...appearance}=details;
    supportEffects.push({...appearance,type,time,until:time+duration,at:point(at)});
  }
  function states(mob) {
    if (!statuses.has(mob)) statuses.set(mob,new Map());
    return statuses.get(mob);
  }
  function buff(type,time) {
    let strongest=0;
    for(const entry of buffs.values())if(entry.type===type&&entry.until>time)strongest=Math.max(strongest,entry.value);
    return strongest;
  }
  function speedStages(time){
    return (buff('speed1',time)?hasteStages.first:0)|(buff('speed2',time)?hasteStages.second:0);
  }
  function status(mob,type,time) {
    const entries=statuses.get(mob),key=conditionType(type);
    const value=activeCondition(entries,key,time)?.value??0;
    return key==='exposed'?Math.max(value,activeCondition(entries,'brokenGuard',time)?.value??0):value;
  }
  function hitChance(mob,physical,melee,time){
    return heroHitChance(player.profile,mob,physical,melee,{accuracy:afflictions.value('accuracy',time),evasion:status(mob,'evasion',time)});
  }
  function bossStatusValue(mob,type,value){
    return immovableMonster(mob)&&bossReducedCondition(type)?value*.5:value;
  }
  function applyConditions(cast,mob,time,lucky,followup=false){
    if(mob.ai?.returning)return null;
    const location=point(positionAt(mob,time)), {skill,origin,role}=cast;
    const entries=states(mob);
    let focus=null, resisted=false, hardContact=false, applied=0, building=false;
    if(mobResistance.get(mob)?.life!==(mob.lootLife??0))mobResistance.set(mob,{life:mob.lootLife??0,history:new Map(),pressure:new Map()});
    const {history,pressure}=mobResistance.get(mob), attempts=new Map();
    const rank=mob.bodyTier??mob.bossTier??(mob.rank==='boss'?'small':mob.rank);
    for(const item of lucky?[...cast.inflict,lucky]:cast.inflict){
      if(followup&&!item.perHit)continue;
      const {type,factor=.1,style}=item,def=conditions[type],control=def.control;
      if(immovableMonster(mob)&&hardControl(type)){
        const weakened=onBossControl(mob,type,time,item.duration);
        if(weakened){
          applied++;
          hardContact=true;
        }
        continue;
      }
      if(control&&onControl(mob,type,time)){
        hardContact=true;
        continue;
      }
      if(control&&(immovableMonster(mob)||monsterTier(mob)!==MonsterTier.NORMAL&&mob.cast?.bar==='spell'&&!mob.cast.hit&&control==='all')){resisted=true;notify(location,time,'免疫控制','#d5d5d5');continue;}
      const family=statusFamily(type,def);
      const cycle=attempts.get(family)??{scale:monsterTier(mob)===MonsterTier.NORMAL?1:statusDiminishing(history,family,time),until:0};
      if(!cycle.scale){resisted=true;notify(location,time,'免疫控制','#d5d5d5');continue;} if(control&&cycle.scale<1)notify(location,time,'控制遞減 '+Math.round((1-cycle.scale)*100)+'%','#d5d5d5');
      const profile=player.profile;
      const boost=type==='fracture'?profile?.fractureBonus??0:skill.aura&&type==='weaken'?profile?.auraPower??0:0;
      const value=bossStatusValue(mob,type,Math.min(1,item.value*(1+(type==='weaken'?boost:0))+(type==='fracture'?boost:0)));
      const affinity=spiritualAffinity(role,player.profile);
      const potency=(player.profile?.statusHitBonus??.032)+affinity*.16;
      const resist=mob.profile?.vitalityReduction??mob.attrs?.debuffReduction??0;
      const retention=def.dot&&immovableMonster(mob)?Math.max(.65,1-resist):1-resist;
      const duration=type==='taunt'?item.duration:Math.round(item.duration*cycle.scale*
        retention*(1+(profile?.tomes?.statusDuration??0)));
      if(duration<=0)continue;
      const skillPower=profile?.spellPower??role.power+player.level*1.1;
      const basePower=type==='bleed'?skillPower:profile?.dotPower??skillPower;
      const dotMultiplier=profile?.dotMultiplier??1;
      const ninjutsuPower=skill.ninjutsu?profile?.ninjutsuPower??1:1;
      const damage=def.dot?Math.max(1,Math.round(basePower*dotMultiplier*ninjutsuPower*factor*(item.rankScale??1)*(1+(passives().dot??0))*(1+buff('power',time)))):0;
      const weight=(skill.rank??1)+affinity;
      const next={value,damage,weight,stackMode:item.stackMode,maxStacks:item.maxStacks,duration,until:time+duration,
        style,color:item.color,skillId:skill.id,owner:statusOwner,tick:hurt,bossReduced:immovableMonster(mob)&&bossReducedCondition(type)};
      if(!canApplyCondition(entries,type,next,time))continue;
      const levelGap=Math.max(0,(mob.level??player.level)-player.level);
      const firmRite=role.id==='hexer'&&(profile?.attributes?.spi??0)>=21+Math.ceil(levelGap*.68)+(mob.rank==='boss'?4:0);
      if(!control&&(family||def.dot)&&!firmRite){
        const gain=42+(def.dot?factor:value)*100+potency*180+((skill.rank??1)-1)*2.5;
        if(!accumulateStatus(pressure,type,rank,time,gain)){building=true;continue;}
      }
      const chance=type==='taunt'||!profile?.attackType?1:
        statusHitChance(.88+(profile.tomes?.statusChance??0)+(profile.gear?.statusChance??0),profile.attributes?.spi??0,
          mob.profile?.attributes?.spi??mob.attrs?.statusSpirit??mob.attrs?.spi??0);
      if(chance<1&&random()>=chance){resisted=true;continue;}
      const until=storeCondition(entries,type,next,time);
      if(family){cycle.until=Math.max(cycle.until,until);attempts.set(family,cycle);}
      applied++;
      if(control){
        if(control==='all')hardContact=true;
        if(control==='all'||control==='move'){
          Object.assign(mob,location);mob.step=null;
        }
        if(mob.cast&&!mob.cast.hit&&(!mob.ai||mob.cast.kind==='melee')&&(control==='all'||control==='melee'&&mob.cast.kind==='melee'||control==='skill'&&mob.cast.kind!=='melee')){
          if(mob.ai)mob.ai.interrupt(time);
          else {mob.cast.ends=time;mob.cast=null;}
        }
      }
      if(type==='taunt'&&!mob.ai){
        if(!mob.active&&mob.rank==='boss'){mob.nextAction=time+165;mob.nextSkill=time+165;}
        mob.active=true;
      }
      if(type==='taunt')onThreat('taunt',mob,time,0,skill);
      if(!focus||control||type==='taunt'||type==='antiheal')focus=type;
    }
    for(const [family,entry] of attempts)statusDiminishing(history,family,time,entry.until);
    if(applied)onThreat('status',mob,time,Math.min(4,applied),skill);
    if(focus)present('mark',time,location,{role:role.id,mob,kind:focus,source:origin});
    if(resisted)present('resist',time,location,{mob,duration:720});
    if(building&&!focus)notify(location,time,'異常累積','#d8a7e8');
    return {hardContact,applied:applied>0||hardContact};
  }
  function shift(from, direction, amount, enter=safe) {
    let current=point(from);
    for(let d=.26; d<=amount+.26; d+=.26) {
      const next=move(from,direction,Math.min(d,amount));
      if(enter(next)||!clear(current,next)) break;
      current=next;
      if(d>=amount) break;
    }
    return current;
  }
  function push(mob,from,time,amount,toward=false,launch=false) {
    if(immovableMonster(mob)){notify(positionAt(mob,time),time,toward?'免疫拉拽':'免疫擊退','#d5d5d5');return false;}
    if(mob.trainingDummy||mob.ai?.returning)return false;
    const pos=positionAt(mob,time);
    const range=toward?Math.min(amount,Math.max(0,gap(pos,from)-1.02)):amount;
    if(!range) return;
    const start=point(pos);
    const dest=shift(start,aim(toward?pos:from,toward?from:pos),range, next => safe(next) ||
      unitsAt().some(other => other!==mob && other.hp && gap(positionAt(other,time),next)<.51));
    if(gap(start,dest)<.10) return;
    if(mob.cast&&mob.rank!=='boss'&&!mob.ai){mob.cast.ends=time;mob.cast=null;}
    Object.assign(mob,start,{step:{...dest,starts:time,ends:time+235,distance:gap(start,dest),action:'chase',lift:launch?17:0}});
    return true;
  }
  function canReach(origin,mob,range,time,body=true) {
    if(mob.ai?.returning||!canTarget(mob))return false;
    const dest=positionAt(mob,time);
    return mob.hp && !safe(dest) && gap(origin,dest)<=range+(body?monsterBodyRadius(mob):0) && clear(origin,dest);
  }
  function targets(cast,time) {
    const {skill, origin,target,unit,direction,permit}=cast;
    if (skill.kind==='self') return [];
    if(skill.chain){
      const units=unitsAt().filter(mob=>(!permit||permit(mob))&&canReach(target,mob,skill.radius,time))
        .sort((a,b)=>gap(positionAt(a,time),target)-gap(positionAt(b,time),target));
      return units.length?[units[cast.hitCount%Math.min(3,units.length)]]:[];
    }
    if (skill.kind==='target') return unit && canReach(origin,unit,skill.range+.75,time)?[unit]:[];
    const center=skill.kind==='pool'?target:origin;
    const reach=skill.radius??skill.range;
    return unitsAt().filter(mob=>{
      if((permit&&!permit(mob))||!canReach(center,mob,reach,time)) return false;
      if(skill.kind==='selfRing'||skill.kind==='pool') return true;
      const p=positionAt(mob,time), dx=p.x-origin.x,dy=p.y-origin.y;
      const along=dx*direction.x+dy*direction.y;
      const radius=monsterBodyRadius(mob);
      if(along<-.28-radius)return false;
      const side=Math.abs(dx*direction.y-dy*direction.x);
      return skill.kind==='line'?side<=skill.width+radius:side<=.61+Math.max(0,along)*.76+radius;
    }).sort((a,b)=>gap(positionAt(a,time),center)-gap(positionAt(b,time),center)).slice(0,skill.cap??24);
  }
  function spawn(origin,time,count,skillId,permit) {
    const familiar=roleAt().id==='hexer';
    const mastery={used:false};
    for(let i=0;i<count;i++){
      const heading=i*2.4+1.57;
      const offset=shift(origin,{x:Math.cos(heading),y:Math.sin(heading)},1.0+i*.12);
      const affinity=spiritualAffinity(roleAt(),player.profile);
      const inheritance=player.profile?.summonInheritance??(.22+affinity);
      const researchScale=1+(player.profile?.research?.summon??0);
      const tomeScale=(1+(player.profile?.tomes?.summonPower??0))*researchScale;
      const maxHp=Math.round((18+player.level*2+player.maxHp*inheritance)*tomeScale);
      const inheritedPower=(player.profile?.spellPower??(roleAt().power+player.level*1.1))*inheritance;
      const profile=tomeScale>1?{armor:(player.profile?.armor??0)*inheritance*(tomeScale-1),
        magicArmor:(player.profile?.magicArmor??0)*inheritance*(tomeScale-1)}:undefined;
      summons.push({...offset,permit,hp:maxHp,maxHp,inheritedPower,inheritance,researchScale,tomeScale,profile,familiar,id:(familiar?'familiar-':'jiangshi-')+time+'-'+i,skillId,mastery,expires:time+(familiar?65000:90000),ready:time+680,
        attackAt:-Infinity, aim:{x:1,y:0},moving:false, born:time});
      present('summon',time,offset,{role:roleAt().id,duration:1100});
    }
  }
  function recover(hero,time,requested,showNumber=true,applyReduction=true,threat=onThreat){
    if(!player.hp) return 0;
    const amount=Math.max(0,Math.min(player.maxHp-player.hp,applyReduction?Math.round(requested*(1-afflictions.value('antiheal',time))):requested));
    player.hp+=amount;
    if(amount){
      threat('heal',hero,time,amount);
      if(showNumber)notify(hero,time,'+'+amount,'#b9ffcc');
    }
    return amount;
  }

  function alliesInRange(origin,radius){
    if(!radius)return [];
    const seen=new Set([player]), nearby=[];
    for(const ally of alliesAt()){
      if(!ally.player?.hp||seen.has(ally.player)||!ally.position||gap(origin,ally.position)>radius||
        !clear(origin,ally.position))continue;
      seen.add(ally.player);
      nearby.push(ally);
    }
    return nearby;
  }

  function blessing(appearance,at,time,{heal,renew,duration,counter,support,cleanseHeal,threat=onThreat}){
    if(!player.hp)return;
    if(counter)respond(counter,time,at,appearance.role,cleanseHeal??0,threat);
    if(heal){
      const amount=recover(at,time,Math.ceil(player.maxHp*heal*support),true,true,threat);
      if(amount)present('heal',time,at,{...appearance,amount,duration:950});
    }
    if(renew){
      renewal={...appearance,from:time,duration,healed:0,received:0,nextPulse:time+440,
        carry:0,total:Math.ceil(player.maxHp*renew*support),threat};
      present('buff',time,at,{...appearance,kind:'renew'});
    }
  }

  function processHit(cast,time,hero) {
    const {skill,origin,role,target}=cast;
    const first=cast.hitCount===0;
    if(skill.travel&&(first||skill.travel==='orbit')){
      const around=cast.unit?.hp?positionAt(cast.unit,time):target;
      const desired=skillTravelPoint(skill.travel,origin,around,cast.hitCount);
      const end={x:Math.round(desired.x),y:Math.round(desired.y)};
      if(!safe(end)&&clear(hero,end)&&gap(hero,end)>.2){
        const mode=skill.travel==='charge'?'run':'blink';
        const duration=mode==='run'?Math.max(115,gap(hero,end)*50):1;
        requestedMove={...end,mode};moveWindow=time+180;
        if(headingCast){
          headingCast.visualDestination=end;
          headingCast.echoLeg={from:point(hero),to:end,time};
          headingCast.travel={mode,began:time,ends:time+duration};
        }
      }
    }
    const appearance={role:role.id,style:skill.style,color:skill.color,skillId:skill.id};
    const recoverNow=(requested)=>{
      const amount=recover(hero,time,requested);
      if(amount)present('heal',time,hero,{...appearance,amount,duration:950});
    };
    if(first) {
      const priorHp=player.hp, priorMp=mp, priorEffects=supportEffects.length;
      if(!payRitual(cast,time,hero))return;
      if(skill.consume||skill.requiresSummon){
        const index=summons.findIndex(pet=>pet.hp&&pet.expires>time);
        if(index<0){
          notify(hero,time,'使魔已離場','#d2becf');
          cast.hitCount=skill.hits??1;
          cast.effect.ends=time;
          return;
        }
        if(skill.consume){
          present('dismiss',time,summons[index],{role:roleAt().id,duration:730});
          if(summons[index].bonded)removeTaoistPet(summons[index]);
          summons.splice(index,1);
        }
      }
      if(cast.counter&&!cast.counterUsed)respond(cast.counter,time,hero,role.id);
      if(skill.buff){
        const entry={...skill.buff,...appearance,id:skill.id,name:skill.name,start:time,until:time+skill.buff.duration,
          parryUntil:skill.parry?time+(player.profile?.parryWindow??0):0};
        if(skill.aura&&entry.type==='guard')entry.value=Math.min(.72,entry.value*(1+(player.profile?.auraPower??0)));
        buffs.set(skill.id,entry);
        if(entry.type==='summonPower'){
          for(const pet of summons)present('buff',time,pet,{...appearance,kind:entry.type});
        }else present('buff',time,hero,{...appearance,kind:entry.type});
      }
      if(skill.swiftStep){
        const entry={...appearance,type:'speed2',name:skill.name+' · 二段加速',value:.12,start:time,until:time+skill.swiftStep};
        buffs.set(skill.id+'-swift-step',entry);
        present('buff',time,hero,{...appearance,kind:entry.type,duration:800});
      }
      const support=(player.profile?.support??1)*(1+(player.profile?.gear?.skills?.[skill.id]??0));
      const gift={heal:skill.heal,renew:skill.renew,duration:skill.duration,support,cleanseHeal:player.profile?.tomes?.cleanseHeal??0};
      if(skill.heal||skill.renew)blessing(appearance,hero,time,gift);
      const party=skill.partyRange||role.id==='priest'&&skill.buff?alliesInRange(hero,skill.partyRange||4.5):[];
      if(skill.partyRange){
        const threat=(type,_at,stamp,amount)=>onThreat(type,hero,stamp,amount);
        for(const ally of party){
          ally.skills?.receiveBlessing?.(appearance,ally.position,time,{...gift,counter:cast.counter,threat});
          if(role.id==='priest'&&(skill.heal||skill.renew))
            present('partyBlessing',time,ally.position,{...appearance,duration:780});
        }
      }
      talents?.support(skill,hero,party,time);
      if(skill.mana){
        const previous=mp;
        const boost=skill.mp===0?player.profile?.tomes?.freeManaSkill??0:0;
        mp=Math.min(maxMp(),mp+Math.ceil(maxMp()*skill.mana*(1+boost)));
        const amount=Math.floor(mp)-Math.floor(previous);
        if(amount>0){onManaSkill(amount);present('mana',time,hero,{...appearance,amount,duration:1050});}
      }
      if(skill.category==='support'&&skill.kind==='selfRing')
        present('range',time,origin,{...appearance,radius:skill.radius??skill.range,kind:skill.taunt?'taunt':'weaken'});
      if(skill.summon){
        if(!cast.refill){
          for(let i=summons.length-1;i>=0;i--){
            if(summons[i].kuman)continue;
            present('dismiss',time,summons[i],{role:roleAt().id,duration:730});
            summons.splice(i,1);
          }
        }
        const living=summons.filter(pet=>!pet.kuman&&pet.hp&&pet.expires>time).length;
        spawn(origin,time,Math.max(0,summonLimit(skill.summon)-living),skill.id,cast.permit);
      }
      if(!skill.travel&&(skill.advance||skill.retreat)) {
        const direction=skill.retreat?{x:-cast.direction.x,y:-cast.direction.y}:cast.direction;
        const destination=shift(origin,direction,skill.advance??skill.retreat,next=>safe(next));
        const distance=gap(destination,origin);
        if(distance>.2){
          requestedMove=destination;moveWindow=time+180;
          if(headingCast){
            headingCast.visualDestination=destination;
            if(headingCast.clip==='run')headingCast.travel={mode:'run',began:time,ends:time+Math.max(115,distance*50)};
          }
        }
      }
      const madeSupport=supportEffects.slice(priorEffects).some(effect=>['cleanse','immunity','partyBlessing'].includes(effect.type));
      if(skill.category==='support'&&!skill.power&&!skill.summon&&
        (player.hp>priorHp||mp>priorMp||skill.buff||skill.renew&&player.hp<player.maxHp||madeSupport))
        onSupportPractice(skill.id,hero,time);
    }
    const profile=player.profile;
    const magic=profile?.attackType==='magic';
    const found=targets(cast,time).filter(mob=>{
      const suppressed=suppressedLevelGap(player.level,mob);
      if(!profile?.attackType||!skill.power&&(!suppressed||!cast.inflict.length&&!skill.pull&&!skill.push&&!skill.purge))return true;
      const physical=!magic||skill.throwable;
      if(!physical&&!suppressed&&!afflictions.value('accuracy',time))return true;
      if(cast.accuracy.has(mob))return cast.accuracy.get(mob);
      const hit=random()<hitChance(mob,physical,role.distance==='近距離'&&!skill.throwable&&skill.range<=3.5,time);
      cast.accuracy.set(mob,hit);
      if(!hit)notify(positionAt(mob,time),time,'未命中','#d0d1c9');
      return hit;
    });
    const contacts=found.map(mob=>point(positionAt(mob,time)));
    if(first)cast.effect.points=contacts;
    if(first&&skill.coverShot){
      const foe=selectedAt();
      if(foe&&(!cast.permit||cast.permit(foe))&&canReach(origin,foe,7,time)){
        const defense=defenseReduction(foe.attrs.armor,player.level,{fracture:status(foe,'fracture',time),armorBreak:profile?.armorBreak,target:foe});
        const damage=Math.max(1,Math.round((profile?.power??role.power)*.55*(1-defense)));
        if(!suppressedLevelGap(player.level,foe)||random()<hitChance(foe,true,false,time))
          hurt(foe,damage,time,skill.color,{style:'pierce',origin,skillId:skill.id,actor:false,magic:false});
        else notify(positionAt(foe,time),time,'未命中','#d0d1c9');
      }
    }
    const support=first&&contacts.length===0&&skill.category==='support'&&
      Boolean(skill.heal||skill.renew||skill.mana||skill.summon||skill.buff);
    const marked=skill.markedBonus?found.filter(mob=>status(mob,'poison',time)||status(mob,'exposed',time)||status(mob,'fracture',time)).map(mob=>point(positionAt(mob,time))):[];
    if(contacts.length||support)cast.effect.pulses.push({at:time,index:cast.hitCount,targets:support?[point(hero)]:contacts,support,marked});
    const pulse={};
    for(const mob of found) {
      if(skill.power) {
        const marked=skill.markedBonus && (status(mob,'poison',time)||status(mob,'exposed',time)||status(mob,'fracture',time));
        const holyAmplified=Boolean(skill.holy&&isUnholyMonster(mob));
        const frost=['blizzard','frostBolt','frostRing'].includes(skill.style)?monsterFrostWeakness(mob):1;
        const combo=cast.combo&&status(mob,cast.combo.condition,time)>0?cast.combo:null;
        const bonus=(marked?skill.markedBonus:1)*(holyAmplified?skill.holy:1)*frost*(combo?.multiplier??1);
        const power=(skill.throwable?profile?.thrownPower:profile?.spellPower)??role.power+player.level*1.38;
        const penetration=(passives().penetration??0)+(passives().skillPenetration??0)+(magic?profile?.tomes?.magicPenetration??0:0)+
          (!magic&&mob.localRival?(profile?.universalPassives?.pvpPenetration??0):0);
        const defense=magic?(mob.attrs.magicArmor??mob.attrs.armor):mob.attrs.armor;
        const defenseFactor=(skill.armor??1)*(1-mythicDefenseBypass(profile?.gear,mob,monsterTier(mob)!==MonsterTier.NORMAL));
        const reduction=defenseReduction(defense,player.level,
          {fracture:defensePenalty(type=>status(mob,type,time),magic),armorBreak:magic?0:profile?.armorBreak,penetration,defenseFactor,target:mob});
        const swing=power*(1-reduction);
        const execute=skill.execute&&mob.rank==='normal'&&!suppressedLevelGap(player.level,mob)&&mob.hp<=(typeof skill.execute==='number'?skill.execute:.16)*mob.attrs.hp;
        const weak=universalWeakness(profile,mob);
        const critical=Boolean(execute||(profile?.attackType&&attackCritical(profile,buff('crit',time)+(talents?.offense(time).critical??0)+weak.chance,random,skill.throwable)));
        const rangedCrit=critical&&talents?.rangedCritical(origin,positionAt(mob,time)) ? .35 : 0;
        const critFactor=critical?attackCritMultiplier(profile??{},magic&&!skill.throwable)+rangedCrit+weak.damage:1;
        const ninjutsuPower=skill.ninjutsu?profile?.ninjutsuPower??1:1;
        const focused=skill.focused&&found.length===1?1.20:1;
        const multiplier=ninjutsuPower*focused*
          critFactor*lowHealthMultiplier(role,player)*
          tomeDamageBonus(profile?.tomes,{marked:Boolean(status(mob,'exposed',time)||status(mob,'fracture',time)),
            distance:gap(origin,positionAt(mob,time)),hpRatio:player.hp/player.maxHp});
        const strength=(1+buff('power',time))*(1-afflictions.value('weaken',time));
        const spread=!mob.localRival&&skill.kind!=='self'&&skill.kind!=='target'?
          1+(profile?.gear?.areaDamage??0):1;
        const amount=execute?mob.hp:Math.max(1,Math.round(swing*skill.power*bonus*multiplier*(1+(profile?.gear?.skills?.[skill.id]??0))*(1+status(mob,'exposed',time))*
          strength*spread/(skill.hits??1)));
        if(execute)notify(positionAt(mob,time),time,'居合處決','#fff0aa');
        const health=mob.hp;
        hurt(mob,amount,time,skill.color,{
          style:skill.style,origin,skillId:skill.id,strikeType:cast.effect.strikeType,
          index:cast.hitCount,total:skill.hits??1,actionStart:cast.effect.starts,
          actor:!cast.effect.flight,holyAmplified,critical,critFactor,magic,execute,primary:first,throwable:skill.throwable,
          rune:role.id==='taoist'&&(skill.icon==='paper'||skill.style==='seals'||skill.style==='talisman'),
          element:role.id==='mage'?talents?.element(skill):null,elementCombo:cast.elementCombo,stealth:cast.stealth,pulse,
          heavy:Boolean(skill.push||skill.launch||cast.effect.strikeType?.finisher||cast.inflict.some(item=>item.type==='stagger')),
          armorBreak:cast.inflict.some(item=>item.type==='fracture'),
        });
        if(combo&&!execute&&health>mob.hp&&!cast.comboShown.has(mob)){
          cast.comboShown.add(mob);
          notify(positionAt(mob,time),time,combo.label+' ×'+combo.multiplier,'#f5d88c');
        }
        if(role.id==='hexer'&&first&&skill.style==='hexburst'&&marked&&!talents?.form(time)&&mob.hp){
          const entries=statuses.get(mob);
          for(const type of ['poison','exposed'])entries?.delete(type);
        }
        if(skill.drain)recoverNow(Math.round((health-mob.hp)*skill.drain*(player.profile?.support??1)));
      }
      if(!mob.hp)continue;
      if(!first){
        if(cast.inflict.some(item=>item.perHit))applyConditions(cast,mob,time,null,true);
        continue;
      }
      if(skill.purge&&mob.skills?.boons)mob.skills.dispelBuffs?.(time);
      const bonus=cast.lucky&&profile?.attackType&&random()<cast.lucky.chance+(profile.statusHitBonus??0)?cast.lucky:null;
      const result=cast.inflict.length||bonus?applyConditions(cast,mob,time,bonus):null;
      const pulled=skill.pull&&(immovableMonster(mob)||!(mob.cast?.bar==='spell'&&!mob.cast.hit))&&push(mob,origin,time,skill.pull,true);
      const countered=skill.push&&onControl(mob,'knockback',time);
      const knocked=skill.push&&(immovableMonster(mob)||!(monsterTier(mob)!==MonsterTier.NORMAL&&mob.cast?.bar==='spell'&&!mob.cast.hit))&&
        push(mob,origin,time,skill.push,false,skill.launch);
      if(!skill.power&&(result?.applied||pulled||knocked||countered))onPractice(skill.id,mob);
      if(result?.hardContact||knocked||countered)onHeavy(mob,time,cast.effect.starts);
    }
    cast.hitCount++;
    if(cast.costs.length&&cast.hitCount===(skill.hits??1))finishCosts(cast,hero,time);
    cast.nextHit+=cast.effect.hitInterval;
  }

  function updateSummons(hero,time,dt) {
    const taoist=roleAt().id==='taoist';
    if(taoist)placeTaoistBond(hero,time);
    const researchScale=1+(player.profile?.research?.summon??0);
    const facing=taoist?taoistFacing():null;
    for(let i=summons.length-1;i>=0;i--) {
      const pet=summons[i];
      if(!pet.hp||pet.expires<=time) {
        present('dismiss',time,pet,{role:roleAt().id,duration:730});
        if(pet.bonded){
          removeTaoistPet(pet);
          if(!pet.hp&&pet.expires>time)taoistBond.rebirths.push({at:time+taoistSummon.interval,attackReady:pet.ready});
        }
        summons.splice(i,1); continue;
      }
      if(pet.kuman)continue;
      if(pet.bonded)syncTaoistProfile(pet);
      if(!pet.bonded&&researchScale!==(pet.researchScale??1)){
        const ratio=researchScale/(pet.researchScale??1),maxHp=Math.round(pet.maxHp*ratio);
        pet.hp=Math.max(1,Math.round(pet.hp*maxHp/pet.maxHp));pet.maxHp=maxHp;
        pet.researchScale=researchScale;pet.tomeScale*=ratio;
        const defense=(pet.inheritance??.40)*(pet.tomeScale-1);
        pet.profile=defense>0?{armor:(player.profile?.armor??0)*defense,magicArmor:(player.profile?.magicArmor??0)*defense}:undefined;
      }
      const affinity=spiritualAffinity(roleAt(),player.profile);
      const strain=ritualState().value/karmaLimit()*100;
      if(!pet.bonded&&!safe(hero)&&strain>=80+affinity*28&&gap(pet,hero)<3.2&&time>=(pet.frenzyReady??pet.born+1000)){
        pet.frenzyReady=time+12000;
        pet.frenzyUntil=time+2300;
        strainHit(hero,time,player.maxHp*.055,'使魔失控');
      }
      if(time<(pet.frenzyUntil??0)){pet.moving=false;continue;}
      const target=!safe(hero) && unitsAt().reduce((best,mob)=>
        (pet.bonded?mob.active&&!mob.localRival:(mob.rank!=='boss'||mob.active||pet.permit?.(mob))) && (!pet.permit||pet.permit(mob)) &&
        canReach(hero,mob,6.4,time) && gap(pet,positionAt(mob,time))<(best?gap(pet,positionAt(best,time)):7.5)?mob:best,null);
      const goal=target?positionAt(target,time):pet.bonded?
        taoistFormationPoint(hero,facing,i,clear):hero;
      const distance=gap(pet,goal);
      const direction=aim(pet,goal);
      const reach=target?1.08:2;
      if(pet.bonded){
        const passable=target?(a,b)=>clear(a,b)&&!safe(b):clear;
        if(!advanceTaoistHop(pet,goal,target?direction:facing,time,passable,target?reach:undefined))continue;
      }else if(distance>reach){
        pet.moving=true;
        const stride=Math.min(distance,.0038*dt*pet.tomeScale);
        const choices=[0,.6,-.6,1.22,-1.22];
        for(const angle of choices) {
          const d={x:direction.x*Math.cos(angle)-direction.y*Math.sin(angle),y:direction.x*Math.sin(angle)+direction.y*Math.cos(angle)};
          const next=move(pet,d,stride);
          if(!clear(pet,next)||(target&&safe(next))) continue;
          Object.assign(pet,next);
          pet.aim=d;
          break;
        }
        continue;
      }
      pet.moving=false;
      if(target && time>=pet.ready){
        const spirit=player.profile?.attributes?.spi??0;
        const interval=pet.bonded?
          Math.max(taoistSummon.attackInterval,Math.ceil(taoistSummon.attackBaseInterval*taoistSummon.attackSpiritScale/(taoistSummon.attackSpiritScale+spirit))):
          (1040+i*85)/(pet.tomeScale*(1+(pet.profile?.attackSpeed??0)));
        pet.ready=time+interval;
        pet.attackAt=time;
        pet.aim=direction;
        const force=1+(passives().pet??0)+buff('summonPower',time);
        const hit=pet.bonded?random()<heroHitChance(pet.profile,target,true,true):
          !suppressedLevelGap(player.level,target)||random()<heroHitChance(player.profile,target,true,true);
        const power=pet.bonded?pet.inheritedPower:7+player.level*.44+pet.inheritedPower;
        if(hit)hurt(target,Math.max(1,Math.round(power*force*pet.tomeScale)),time,'#f4cb80',{style:'zombieHit',origin:pet,skillId:pet.skillId,sourceUnit:pet});
        else notify(positionAt(target,time),time,'未命中','#d0d1c9');
        visuals.push({ style:'zombieHit', color:'#ffe5a6',origin:point(pet),target:point(goal),starts:time,ends:time+485 });
      }
    }
    while(taoist&&taoistBond.rebirths[0]?.at<=time&&taoistBond.pets.length<taoistSummon.capacity){
      const {attackReady}=taoistBond.rebirths.shift();
      spawnTaoistPet(hero,time,attackReady);
    }
  }

  function update(time,hero) {
    const dt=lastUpdate===null?0:clamp(time-lastUpdate,0,350);
    lastUpdate=time;
    const state=ritualState();
    const pressure=!safe(hero)&&strainZone()?1.85:0;
    const upkeep=summons.filter(pet=>!pet.bonded&&!pet.kuman&&pet.hp&&pet.expires>time).length*.54;
    const target=selectedAt();
    const attuned=roleAt().id==='hexer'&&target?.hp&&target.active&&immovableMonster(target)&&
      !suppressedLevelGap(player.level,target)&&!safe(hero)&&gap(target,hero)<=10;
    const ease=player.resting?4.5:attuned?3.4:pressure?0:.6;
    const affinity=spiritualAffinity(roleAt(),player.profile);
    const cap=karmaLimit();
    if(rampage&&(!currentRampage(time)||safe(hero)))endRampage();
    if(rampage)state.value=cap*(rampage.ends-time)/rampageDuration;
    else{
      state.value=state.value>=cap?cap:clamp(state.value+dt/1000*((pressure+upkeep)*(1-affinity)-ease),0,cap);
      if(state.value>=cap&&backlashForms[roleAt().id]){
        if(!beginRampage(hero,time))state.value=0;
      }
    }
    if(player.hp&&!rampage&&state.value>=cap*.88&&!state.warned){
      state.warned=true;
      notify(hero,time,'感到不祥的耳語','#df8af3');
      present('backlash',time,hero,{role:roleAt().id,color:'#be89e1',duration:1050});
    }else if(state.value<karmaLimit()*.75)state.warned=false;
    if(player.hp)afflictions.advance(time,(type,damage,source)=>{
      if(sheltered(hero))return true;
      const loss=damageSelf(damage,time,source)??damage;
      if(loss>0)notify(hero,time,'−'+loss+' '+conditions[type].name,conditions[type].color);
      return player.hp>0;
    });
    if(!player.hp) { endRampage(); resetTaoistBond(); resetKumanBond(); pending=renewal=null; traps.length=0; summons.length=0; supportEffects.length=0; buffs.clear(); clearOwnedStatuses(); afflictions.clear(); return; }
    mp=Math.min(maxMp(),mp+dt*(player.profile?.manaRegen??10)*recoveryRate(hero)/1000);
    for(let i=supportEffects.length-1;i>=0;i--) if(supportEffects[i].until<=time) supportEffects.splice(i,1);
    for(const [id,entry] of buffs){
      if(entry.until>time)continue;
      buffs.delete(id);
      const appearance={...entry,kind:entry.type,duration:520};
      if(entry.type==='summonPower'){
        for(const pet of summons)if(pet.expires>time)present('fade',time,pet,appearance);
      }else present('fade',time,hero,appearance);
    }
    if(renewal){
      const target=Math.floor(renewal.total*clamp((time-renewal.from)/renewal.duration,0,1));
      if(target>renewal.healed){
        const restored=renewal.carry+(target-renewal.healed)*(1-afflictions.value('antiheal',time));
        const whole=Math.floor(restored+1e-7);
        renewal.carry=restored-whole;
        renewal.received+=recover(hero,time,whole,false,false,renewal.threat);
        renewal.healed=target;
      }
      const ended=time>=renewal.from+renewal.duration;
      if(renewal.received&&(time>=renewal.nextPulse||ended)){
        notify(hero,time,'+'+renewal.received,'#b9ffcc');
        present('renew',time,hero,{role:renewal.role,skillId:renewal.skillId,color:renewal.color,amount:renewal.received,duration:620});
        renewal.received=0;renewal.nextPulse=time+580;
      }
      if(ended){
        present('fade',time,hero,{role:renewal.role,kind:'renew',color:renewal.color,duration:520});
        renewal=null;
      }
    }
    for(let i=visuals.length-1;i>=0;i--) if(visuals[i].ends<=time) visuals.splice(i,1);
    for(const [mob,entries] of statuses) {
      if(!mob.hp) { statuses.delete(mob); continue; }
      advanceConditions(entries,time,(type,entry)=>{
        if(!mob.hp)return false;
        entry.tick?.(mob,entry.damage,time,entry.color,{style:entry.style,skillId:entry.skillId,condition:type});
        return Boolean(mob.hp);
      });
      if(!entries.size) statuses.delete(mob);
    }
    if(safe(hero)&&pending&&(pending.skill.kind!=='self'||pending.skill.summon)){
      if(time<pending.effect.release)pending.effect.ends=time;
      pending=null;
    }
    if(pending&&overloaded()&&time<=pending.effect.release){
      pending.effect.ends=time;pending=null;headingCast=null;
    }
    if(pending&&!pending.released&&pending.effect.release<=time){
      pending.released=true;
      onRelease(pending.effect,time);
    }
    if(pending?.nextHit<=time){
      if(pending.skill.trapDuration){
        if(payRitual(pending,time,hero)){
          finishCosts(pending,hero,time);
          pending.armedUntil=time+pending.skill.trapDuration;
          traps.push(pending);
        }
        pending=null;
      }else{
        processHit(pending,time,hero);
        if(pending&&pending.hitCount>=(pending.skill.hits??1))pending=null;
      }
    }
    for(let i=traps.length-1;i>=0;i--){
      const trap=traps[i];
      if(time>=trap.armedUntil||safe(hero)){trap.effect.ends=time;traps.splice(i,1);continue;}
      if(!targets(trap,time).length)continue;
      processHit(trap,time,hero);
      trap.effect.ends=Math.min(trap.effect.ends,time+740);
      traps.splice(i,1);
    }
    updateSummons(hero,time,dt);
    updateKuman(hero,time,dt);
  }

  function effectiveCast(slot,time=lastUpdate??0){
    const role=roleAt(), item=skillAt(slot);
    if(!item)return null;
    const rank=rankAt(item.id);
    if(rank<1)return null;
    const base=scaleCast(item,rank+(player.profile?.gear?.skillRanks?.[item.id]??0));
    if(!base)return null;
    const mod=player.profile?.gear?.mythicSkillMods?.[item.id];
    const scaled=applyMythicSkillMod(base,mod);
    const clip=castMotionOf(role,scaled), timing=actionTiming(scaled,clip,player.profile), form=talents?.form(time);
    const windup=form&&role.id==='alchemist'&&scaled.throwable?0:timing.windup, recovery=timing.recovery;
    const aura=scaled.aura?player.profile?.auraPower??0:0;
    const radius=scaled.radius&&aura?scaled.radius*(1+aura*.5):scaled.radius;
    const tomes=player.profile?.tomes;
    const ranged=scaled.range>=5&&['line','target','fan'].includes(scaled.kind);
    const range=scaled.range+(ranged?tomes?.range??0:0);
    const cooldown=Math.round(scaled.cooldown*(1-Math.min(.65,(tomes?.cooldown??0)+(player.profile?.gear?.cooldown??0)))*
      (form?1-rageRules.cooldown:1));
    const mp=skillManaCost(scaled,player.profile);
    const spec=windup===scaled.windup&&!aura&&range===scaled.range&&cooldown===scaled.cooldown&&mp===scaled.mp?
      scaled:{...scaled,windup,radius,range,cooldown,mp};
    return {role,spec,clip,windup,recovery,mythicMod:mod};
  }

  const canPayMana=cost=>Boolean(sandboxRules?.infiniteMana)||mp+1e-9>=cost;

  function castTempo(spec,role,origin,target,time){
    const flight=(flying.has(spec.style)||spec.throwable)&&!spec.travel?Math.round(320*clamp(gap(origin,target)/Math.max(1,spec.range),.15,1)):0;
    const closeCombo=role.distance==='近距離'&&(spec.hits??1)>1&&!flight;
    const pace=attackRate(player.profile??{},speedStages(time))*conditionSpeed(afflictions.value('attackSpeed',time));
    const interval=closeCombo?Math.max(65,Math.round(defaultHitInterval/pace)):defaultHitInterval;
    return {flight,interval};
  }

  function canBreakCast(spec,mob){
    const bonus=(player.profile?.gear?.bossPoise??0)+(player.profile?.universalPassives?.bossPoise??0);
    const effects=skillConditions(spec);
    if(effects.some(item=>item.type==='silence'))return true;
    return immovableMonster(mob)&&mob.poise>0&&effects.filter(item=>item.type==='stagger'||item.type==='root')
      .reduce((loss,item)=>loss+bossControlPoise(item.duration,bonus),0)>=mob.poise;
  }

  function assistTiming(slot,hero,mob,time){
    const prepared=effectiveCast(slot,time);
    if(!prepared||!player.hp||overloaded()||safe(hero)||!afflictions.can('skill',time)||time<(player.staggerUntil??0))return null;
    const {spec,role}=prepared;
    if(!canPayMana(spec.mp)||!sandboxRules?.noCooldown&&time<(cooldowns.get(spec.id)??0))return null;
    if((spec.consume||spec.requiresSummon)&&!summons.some(pet=>pet.hp&&pet.expires>time))return null;
    const self=spec.kind==='self'||spec.kind==='selfRing';
    const range=spec.kind==='selfRing'?spec.radius??spec.range:spec.range;
    if(spec.kind!=='self'&&!canReach(hero,mob,range,time))return null;
    const target=self?hero:positionAt(mob,time);
    const {flight,interval}=castTempo(spec,role,hero,target,time);
    return {spec,contact:prepared.windup+flight,interval};
  }

  function yieldAction(time){
    if(pending)pending.effect.ends=Math.min(pending.effect.ends,time);
    pending=headingCast=null;
    requestedMove=null;
  }

  function interrupting(enemyCast){
    return Boolean(pending&&!pending.hitCount&&pending.nextHit<enemyCast.hitAt&&
      (pending.interrupt===enemyCast||pending.unit===enemyCast.mob&&pending.inflict.some(item=>item.type==='silence')));
  }

  function cast(slot,hero,time,auto,aimPoint){
    if(currentRampage(time))return {error:'反噬暴走中，無法施放一般技能。'};
    if(overloaded())return {error:'背包超重，無法施放技能。'};
    const prepared=effectiveCast(slot,time);
    if(!prepared)return {error:'此技能格尚未設定。'};
    const {role,spec,clip,windup,recovery,mythicMod}=prepared;
    const enemyCast=auto?.interrupt;
    if(enemyCast&&(enemyCast.bar!=='spell'||enemyCast.mob?.cast!==enemyCast||enemyCast.hit||enemyCast.cancelled||
      !enemyCast.mob.hp||!canBreakCast(spec,enemyCast.mob)))
      return {error:'無法打斷這次詠唱。'};
    const counter=counterFor(spec), restrained=!afflictions.can('skill',time);
    const emergency=counter?.emergency&&afflictions.wouldCleanse('control',time);
    if(restrained&&!emergency)return {error:'受到控制，暫時無法施放。'};
    if(!emergency&&time<(player.staggerUntil??0))return {error:'角色失衡，暫時無法施放。'};
    if(!player.hp || !emergency&&!enemyCast&&(time<(headingCast?.lock??0) || time<(player.attackLockedUntil??0) || pending))
      return {error:'目前還在施放技能。'};
    if(safe(hero) && (spec.kind!=='self'||spec.retreat)) return { error:'請走出安全區再施放攻擊技能。' };
    if(!canPayMana(spec.mp)) return { error:'法力不足。' };
    if(!sandboxRules?.noCooldown&&time<(cooldowns.get(spec.id)??0)) return { error:'技能冷卻中。' };
    if(spec.consume && !summons.some(pet=>pet.hp&&pet.expires>time)) return {error:'御靈術需要一隻召喚中的殭屍。'};
    if(spec.summon && safe(hero)) return {error:'請在野外召喚使魔。'};
    if(spec.requiresSummon&&!summons.some(pet=>pet.hp&&pet.expires>time))return {error:'需先召喚殭屍。'};
    const self=spec.kind==='self'||spec.kind==='selfRing';
    const origin=point(hero), permit=auto?.permit;
    const allowed=mob=>(!permit||permit(mob));
    if(auto) {
      const foes=()=>unitsAt().some(mob=>allowed(mob)&&canReach(origin,mob,spec.radius??spec.range??8,time));
      if(spec.kind==='selfRing'&&!foes())return {error:'沒有合適的自動施法目標。'};
      const nearby=alliesInRange(hero,spec.partyRange);
      const canCleanse=afflictions.wouldCleanse(counter?.cleanse,time)||
        nearby.some(ally=>ally.skills?.afflictions?.wouldCleanse(counter?.cleanse,time));
      const renewsBuff=maintainedBuff(spec);
      const buffUntil=Math.max(buffs.get(spec.id)?.until??0,buffs.get(spec.id+'-swift-step')?.until??0);
      if(renewsBuff&&spec.kind==='self'&&!canCleanse&&(!auto.fighting||buffUntil-time>buffRefreshWindowMs))
        return {error:'增益仍有效或尚未交戰。'};
      if(spec.kind==='self'&&!canCleanse) {
        const hpRatio=Math.min(player.hp/player.maxHp,...nearby.map(ally=>ally.player.hp/ally.player.maxHp));
        if(!renewsBuff&&(spec.heal||spec.renew)&&!spec.mana&&hpRatio>.70) return {error:'生命充足。'};
        if(spec.mana&&mp/maxMp()>.63&&(!spec.heal||hpRatio>.70)) return {error:'法力充足。'};
        if(!renewsBuff&&spec.buff&&(!auto.fighting||(buffs.get(spec.id)?.until??0)>time)) return {error:'增益仍有效或尚未交戰。'};
        if(spec.summon&&(!auto.fighting||summons.some(pet=>!pet.kuman&&pet.hp&&pet.expires>time))) return {error:'召喚物仍在場或尚未交戰。'};
        if(!renewsBuff&&spec.retreat&&(!auto.fighting||hpRatio>.40)) return {error:'暫無撤退需要。'};
      }
    }
    const selected=selectedAt();
    const targeted=groundTargetable(spec)&&Number.isFinite(aimPoint?.x)&&Number.isFinite(aimPoint?.y)?
      clampAim(origin,aimPoint,spec.range):null;
    if(targeted&&(safe(targeted)||!clear(origin,targeted)))return {error:'瞄準位置不在可施法的區域。'};
    let unit=null;
    if(!self&&!targeted) {
      unit=selected && allowed(selected) && canReach(origin,selected,spec.range,time) ? selected :
        unitsAt().filter(mob=>allowed(mob)&&canReach(origin,mob,spec.range,time)).sort((a,b)=>gap(origin,positionAt(a,time))-gap(origin,positionAt(b,time)))[0];
      if(!unit&&(!spec.trapDuration||auto))return {error:'射程內沒有視線暢通的目標。'};
    }
    const target=targeted??(unit?point(positionAt(unit,time)):origin);
    const {flight,interval:hitInterval}=castTempo(spec,role,origin,target,time);
    if(enemyCast&&(spec.kind==='self'||(self?!canReach(origin,enemyCast.mob,spec.radius??spec.range,time):unit!==enemyCast.mob)||
      time+windup+flight+65>=enemyCast.hitAt||spec.trapDuration))return {error:'來不及命中首領的詠唱。'};
    const pressureTarget=spec.kind==='pool'?unitsAt().reduce((stronger,mob)=>
      allowed(mob)&&canReach(target,mob,spec.radius,time)&&(mob.level??0)>(stronger?.level??0)?mob:stronger,unit):unit;
    const costScale=mythicMod?.kind==='cost'?.5:1;
    const costs=skillCosts(spec).map(item=>item.type==='strain'||item.type==='selfDamage'?
      {...item,value:item.value*costScale}:{...item,duration:Math.max(1,Math.round(item.duration*costScale))});
    const strainCost=ritualCost(role,spec,pressureTarget)*costScale+costs.reduce((sum,item)=>sum+(item.type==='strain'?item.value:0),0);
    if(auto&&strainCost&&ritualState().value+strainCost>=karmaLimit())return {error:'反噬值過高，已暫停自動施放。'};
    const threat=spec.retreat ? selected?.hp?selected:unitsAt().filter(mob=>mob.hp)
      .sort((a,b)=>gap(origin,a)-gap(origin,b))[0] : null;
    const direction=aim(origin,threat?positionAt(threat,time):target);
    const visualTarget=spec.kind==='line'?shift(origin,direction,spec.range,()=>false):target;
    if(emergency){
      if(pending&&time<pending.effect.release)pending.effect.ends=time;
      respond(counter,time,hero,role.id);
    }
    if(enemyCast)yieldAction(time);
    const tail=Math.max(740,(spec.hits??1)*hitInterval+390);
    const effect={...spec,role:role.id,strikeType:skillStrikeType(role.id,spec),origin,target:visualTarget,aimTarget:target,direction,starts:time,release:time+windup,pulses:[],
      flight, hitInterval, ends:time+windup+Math.max(spec.style==='emberCoat'?1600:spec.duration??tail,tail,(spec.trapDuration??0)+flight+200)};
    visuals.push(effect);
    pending={skill:spec,origin,target,direction,unit,role,permit,elementCombo:{used:false},stealth:talents?.stealth(time),refill:Boolean(auto?.fighting),nextHit:effect.release+flight,hitCount:0,effect,
      inflict:skillConditions(spec),lucky:skillLuckyCondition(spec),accuracy:new Map(),combo:skillCombo(spec),comboShown:new WeakSet(),
      costs,counter,counterUsed:emergency,strainCost,interrupt:enemyCast};
    headingCast={origin,target,time,releaseAt:effect.release,impactAt:effect.release+flight,role:role.id,
      lock:effect.release+flight+((spec.hits??1)-1)*hitInterval+recovery,spec,clip,hitInterval};
    const freeCast=player.profile?.tomes?.freeCast??0;
    if(sandboxRules?.infiniteMana)mp=maxMp();
    else if(spec.mp>0&&freeCast>0&&random()<freeCast)notify(hero,time,'等價法典 · 免耗魔','#c3d6ff');
    else {
      const spent=Math.min(mp,spec.mp);
      mp-=spent;
      talents?.manaSpent(spent,time);
    }
    const freeCooldown=player.profile?.gear?.freeSkillCooldown??0;
    if(freeCooldown>0&&random()<freeCooldown){
      cooldowns.delete(spec.id);notify(hero,time,'海神共鳴 · 技能就緒','#ffe3a6');
    }else cooldowns.set(spec.id,time+spec.cooldown);
    return {spec,origin,target,unit};
  }

  function boons(time){return [...buffs.values()].filter(entry=>entry.until>time);}

  return {
    update,cast,canPayMana,specAt:slot=>effectiveCast(slot)?.spec,visuals,summons,supportEffects,status,buff,boons,speedStages,afflictions,afflict,respond,interrupt,
    assistTiming,canBreakCast,interrupting,yieldAction,recordTaoistAttack,resetTaoistBond,recordKumanAttack,resetKumanBond,
    rampageAt:currentRampage,endRampage,formProfile,
    normalHealth(){return rampage&&player.hp>0?Math.max(1,Math.round(player.hp*rampage.baseMaxHp/player.maxHp)):player.hp;},
    get taoistCharge(){return taoistBond.hits;},
    get kumanCharge(){return kumanBond.charge;},
    get kumanCount(){return kumanBond.pets.filter(pet=>pet.hp&&pet.expires>(lastUpdate??0)).length;},
    get knowsKuman(){return roleAt().id==='hexer'&&Boolean(rankAt(kumanPassive.id));},
    castUniversal(tome,rank,hero,time){
      if(currentRampage(time))return '反噬暴走中，無法施放秘技。';
      const {mode,mana,duration,power}=tome.spell,breakControl=mode==='resolve'||mode==='aegis';
      if(!player.hp||overloaded()||pending)return '現在無法施放秘技。';
      if(!breakControl&&(!afflictions.can('skill',time)||time<(player.staggerUntil??0)))return '受到控制，暫時無法施放。';
      if(!canPayMana(mana))return '法力不足。';
      if(mode==='heal'&&(player.hp>=player.maxHp||afflictions.value('antiheal',time)>=1))return '目前無法回復生命。';
      const rankBonus=(rank-1)*.02,role=roleAt().id,color='#e6d5fc';
      const ends=time+duration+(duration?(rank-1)*500:0);
      if(!sandboxRules?.infiniteMana){
        const spent=Math.min(mp,mana);
        mp-=spent;talents?.manaSpent(spent,time);
      }
      if(breakControl){
        player.staggerUntil=Math.min(player.staggerUntil??time,time);
        respond({cleanse:'control',ward:'control',duration:ends-time},time,hero,role);
      }
      if(mode==='speed'||mode==='ward'||mode==='aegis'){
        const buffType=mode==='speed'?'speed1':'guard';
        buffs.set(tome.id,{type:buffType,name:tome.name,value:mode==='speed'?power:power+rankBonus,start:time,until:ends,role,color});
        present(buffType==='guard'?'guard':'immunity',time,hero,{role,color,duration:1050});
      }
      if(mode==='heal'){
        const amount=recover(hero,time,player.maxHp*(power+rankBonus)*(player.profile?.support??1));
        if(amount)present('heal',time,hero,{role,color,amount,duration:950});
      }
      return null;
    },
    restoreTomeMana(hero,time,amount){
      const before=mp;
      mp=Math.min(maxMp(),mp+amount);
      const recovered=Math.floor(mp-before);
      if(recovered>0){notify(hero,time,'+'+recovered+' MP','#aee7ec');present('mana',time,hero,{role:roleAt().id,color:'#aee7ec',amount:recovered,duration:620});}
    },
    recoverTomeHealth(hero,time,amount){return recover(hero,time,amount);},
    drinkPotion(kind,hero,time,ratio){
      ratio*=(1+(player.profile?.tomes?.potion??0))*potionResearch(player.profile?.research)*(1+(player.profile?.universalPassives?.potion??0))*(player.profile?.alignmentPotion??1);
      const extra=player.profile?.collectionPotion??0;
      const color=kind==='hp'?'#a5f3a2':'#82cdff', appearance={role:roleAt().id,color,duration:850};
      if(kind==='hp'){
        const amount=recover(hero,time,Math.ceil(player.maxHp*ratio)+extra);
        if(amount)present('heal',time,hero,{...appearance,amount});
      }else{
        const before=mp;
        mp=Math.min(maxMp(),mp+Math.ceil(maxMp()*ratio)+extra);
        const amount=Math.floor(mp)-Math.floor(before);
        if(amount){notify(hero,time,'+'+amount+' MP',color);present('mana',time,hero,{...appearance,amount});}
      }
    },
    useClassSupply(time,color){
      buffs.set('classSupply',{type:'power',name:'職業補給',value:.12,start:time,until:time+12000,role:roleAt().id,color});
    },
    easeStrain(amount){
      if(rampage)return;
      const state=ritualState();
      state.value=Math.max(0,state.value-amount);
    },
    requestBlink(dest,time){requestedMove={...dest,blink:true};moveWindow=time+180;},
    hastenCooldowns(time,factor){
      for(const [id,until] of cooldowns)if(until>time)cooldowns.set(id,time+(until-time)*(1-factor));
    },
    priestWard(at,time,fraction){
      respond({cleanse:'all'},time,at);
      talents?.addWard(player.maxHp*fraction,time,5500);
      present('guard',time,at,{role:'priest',color:'#ffe5a9',duration:850});
    },
    knockbackTalent(mob,at,time,force){return push(mob,at,time,force);},
    applyTalentStatus(mob,type,time,value,duration){
      type=conditionType(type);
      if(immovableMonster(mob)&&hardControl(type)){onBossControl(mob,type,time,duration);return;}
      const entries=states(mob),until=time+duration*(1-(mob.attrs?.debuffReduction??0));
      const next={value:bossStatusValue(mob,type,value),damage:0,duration,until,owner:statusOwner,
        bossReduced:immovableMonster(mob)&&bossReducedCondition(type),skillId:roleAt().id+'-passive-1'};
      if(!canApplyCondition(entries,type,next,time))return;
      storeCondition(entries,type,next,time);
      present('mark',time,positionAt(mob,time),{role:roleAt().id,mob,kind:type});
    },
    spreadTalentStatus(mob,curses,time){
      const entries=states(mob);
      for(const [type,entry] of curses){
        if(immovableMonster(mob)&&hardControl(type)){onBossControl(mob,type,time,entry.until-time);continue;}
        for(const layer of entry.layers??[entry]){
          const duration=Math.max(1500,Math.min(4200,layer.until-time));
          const bossReduced=immovableMonster(mob)&&bossReducedCondition(type);
          const baseValue=layer.bossReduced?layer.value*2:layer.value;
          const next={...layer,value:bossStatusValue(mob,type,baseValue),bossReduced,duration,until:time+duration};
          if(canApplyCondition(entries,type,next,time))storeCondition(entries,type,next,time);
        }
      }
    },
    get strain(){return Math.floor(ritualState().value/karmaLimit()*100);},
    get summonCapacity(){return summonLimit();},
    get armedTraps(){return traps.length;},
    receiveBlessing:blessing,
    displace(hero,source,time,distance){
      if(currentRampage(time))return;
      requestedMove={...shift(hero,aim(source,hero),distance),forced:true};
      moveWindow=time+180;
    },
    tryParry(hero,source,time){
      const guard=boons(time).find(entry=>entry.parryUntil>time);
      if(!guard)return null;
      guard.parryUntil=0;
      present('guardHit',time,hero,{source:point(source),color:'#ccedff',role:guard.role,duration:520});
      return guard.id;
    },
    guardContact(hero,source,time,amount){
      const guard=boons(time).filter(entry=>entry.type==='guard').sort((a,b)=>b.value-a.value)[0];
      if(amount>0&&guard)present('guardHit',time,hero,{source:point(source),color:guard.color,role:guard.role,amount,duration:520});
    },
    dodgeContact(hero,source,time){
      const dodge=boons(time).find(entry=>entry.type==='dodge');
      if(dodge)present('dodgeHit',time,hero,{source:point(source),role:dodge.role,duration:440});
    },
    dispelBuffs(time){for(const [id,entry] of buffs)if(entry.until>time)buffs.delete(id);},
    supportState(time){
      const entries=boons(time);
      if(renewal&&time<renewal.from+renewal.duration)entries.push({type:'renew',role:renewal.role,color:renewal.color,
        start:renewal.from,until:renewal.from+renewal.duration});
      return entries;
    },
    breakGuard(mob,time){
      storeCondition(states(mob),'brokenGuard',{value:bossStatusValue(mob,'brokenGuard',.25),damage:0,duration:2000,until:time+2000,skillId:'monster-interrupt'},time);
    },
    clearEnemyStatuses(mob){statuses.delete(mob);mobResistance.delete(mob);},
    supportMarks(mob,time){return activeConditions(statuses.get(mob),time);},
    selfCondition(time){
      const types=afflictions.active(time);
      const isCost=entry=>entry.cost||entry.layers?.some(layer=>layer.cost);
      const cost=types.find(([type,entry])=>type==='backlash'&&isCost(entry))??types.find(([,entry])=>isCost(entry));
      return cost?{...cost[1],type:cost[0]}:null;
    },
    get mp(){return sandboxRules?.infiniteMana?maxMp():Math.floor(mp);},
    get maxMp(){return maxMp();},
    restoreFullMana(){mp=maxMp();},
    adjustMana(previous,mode) {
      const limit=maxMp();
      if(mode==='level') mp=limit;
      else if(mode==='role') mp=limit*mp/previous;
      else mp=clamp(mp+limit-previous,0,limit);
    },
    get motion(){return headingCast;},
    get casting(){return Boolean(pending);},
    takeMove(time){
      const dest=time<moveWindow&&requestedMove?{...requestedMove,mode:requestedMove.mode??(requestedMove.blink?'blink':requestedMove.forced?null:headingCast?.clip)}:null;
      requestedMove=null;
      return dest;
    },
    cancelRole(){
      endRampage();
      bondPlaced=kumanPlaced=false;
      kumanFlights.length=0;
      afflictions.clearProtection();
      pending=renewal=null; headingCast=null; requestedMove=null; traps.length=0; summons.length=0; buffs.clear(); visuals.length=0; supportEffects.length=0; clearOwnedStatuses();
    },
    readyAt(slot){return sandboxRules?.noCooldown?0:cooldowns.get(skillAt(slot)?.id)??0;},
    labels(mob,time){return this.supportMarks(mob,time).map(([type])=>conditions[type].name);},
  };
}

