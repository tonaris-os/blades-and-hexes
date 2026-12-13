import { counterFor } from './map-hero-afflictions.js';
import { currentSkillId } from './map-skill-ids.js';
import { skillConditions } from './map-skill-conditions.js';
import { skillSlotCount } from './map-skill-loadout.js';

export function createCombatClock(source=()=>performance.now()){
  let suspended=null,offset=0;
  return {
    get paused(){return suspended!==null;},
    now(timestamp=source()){return (suspended??timestamp)-offset;},
    setPaused(paused){
      if(paused&&suspended===null)suspended=source();
      else if(!paused&&suspended!==null){offset+=source()-suspended;suspended=null;}
    },
  };
}

export function combatFrameAccess({transit,overlay}){
  return {simulate:!transit,manual:!transit&&!overlay};
}

const setupStatuses=new Set(['weaken','slow','root','poison','burn','fracture','exposed','antiheal','blind']);

export const questArrivalRadius=3;

export function questApproaches(layout,target,origin,allowed=()=>true){
  const points=[];
  for(let y=Math.ceil(target.y-questArrivalRadius);y<=Math.floor(target.y+questArrivalRadius);y++){
    for(let x=Math.ceil(target.x-questArrivalRadius);x<=Math.floor(target.x+questArrivalRadius);x++){
      if(Math.hypot(x-target.x,y-target.y)>questArrivalRadius||layout.getCell(x,y).blocked||!allowed(x,y))continue;
      points.push({x,y});
    }
  }
  return points.sort((a,b)=>Math.hypot(a.x-origin.x,a.y-origin.y)-Math.hypot(b.x-origin.x,b.y-origin.y));
}

export function rampageApproaches(layout,target,origin,reach,allowed,clear){
  const direction=Math.atan2(origin.y-target.y,origin.x-target.x);
  const distance=Math.min(4.8,reach*.73), seen=new Set(), goals=[];
  for(const radius of [distance,distance*.55]){
    for(const angle of [0,.66,-.66,1.4,-1.4,Math.PI]){
      const x=Math.round(target.x+Math.cos(direction+angle)*radius);
      const y=Math.round(target.y+Math.sin(direction+angle)*radius);
      const key=x+','+y, point={x,y};
      if(seen.has(key)||x===Math.round(origin.x)&&y===Math.round(origin.y)||
        !allowed(x,y)||layout.getCell(x,y).blocked||!clear(point,target))continue;
      seen.add(key);
      goals.push(point);
    }
  }
  return goals;
}

export const buffRefreshWindowMs=1000;
export const maintainedBuff=skill=>Boolean(skill?.buff?.duration||skill?.swiftStep||skill?.lifeShield);

export function autoRotation(loadout,{enabled=()=>true,ready=()=>true,hp,mp,fighting,castingLocked,restrained,canCleanse,
  activeBuff=()=>false,buffRemaining=id=>activeBuff(id)?Infinity:0,liveSummons,marked,role,bossFight=false,targetStatus=()=>false,burstScore=()=>0,knight}){
  const skills=loadout.slice(0,skillSlotCount);
  const tauntReady=knight&&skills.some((skill,slot)=>skill?.id==='knight-sup-3'&&enabled(skill.id)&&ready(slot));
  return skills.flatMap((skill,slot)=>{
    if(!skill||!enabled(skill.id)||!ready(slot))return [];
    const counter=counterFor(skill);
    if(canCleanse(counter?.cleanse)&&counter?.emergency)return [{slot,priority:160}];
    if(restrained||castingLocked)return [];
    if(bossFight&&hp<.25&&(skill.heal||skill.renew||skill.lifeShield||skill.buff?.type==='guard')&&!activeBuff(skill.id))
      return [{slot,priority:145}];
    if(mp<.30&&skill.mana&&skill.mp===0)return [{slot,priority:140}];
    if(skill.heal&&counter?.cleanse==='all'&&canCleanse(counter.cleanse))return [{slot,priority:137}];
    if(fighting&&knight){
      if(tauntReady&&knight.followTaunt&&skill.id==='knight-sup-3')return [{slot,priority:144}];
      if(skill.guardianBurst&&knight.marks===5)return [{slot,priority:143}];
      if(tauntReady&&!knight.followTaunt&&knight.pullTargets>=2&&skill.id==='knight-atk-2')return [{slot,priority:141}];
      if(skill.guardianBurst&&(knight.gathering||!bossFight&&knight.recentlyMarked))return [];
      if(skill.guardianBurst&&bossFight&&knight.prepared&&knight.marks>=2)return [{slot,priority:140}];
      if(bossFight&&skill.wallCounter&&!knight.prepared&&!activeBuff(skill.id))return [{slot,priority:140}];
    }
    if(maintainedBuff(skill)){
      if(fighting&&buffRemaining(skill.id)<=buffRefreshWindowMs)return [{slot,priority:139}];
      if(skill.kind==='self')return [];
    }
    if(fighting&&skill.mageField&&!activeBuff(skill.id))return [{slot,priority:84}];
    if(fighting&&skill.power&&(!skill.markedBonus||marked)){
      const score=burstScore(slot);
      if(score>0)return [{slot,priority:120+Math.min(15,score)}];
    }
    if(hp<.45&&(skill.heal||skill.renew||skill.lifeShield||skill.buff?.type==='guard')&&!activeBuff(skill.id))
      return [{slot,priority:103}];
    if(!fighting)return [];
    if(skill.summon){
      const desired=role==='taoist'?2:1;
      return liveSummons<desired?[{slot,priority:91}]:[];
    }
    if(skill.buff&&skill.kind==='self'){
      const defensive=['guard','dodge'].includes(skill.buff.type);
      return (!defensive||bossFight)&&!activeBuff(skill.id)?[{slot,priority:81}]:[];
    }
    if(skill.retreat&&!bossFight||skill.heal||skill.renew||skill.mana)return [];
    if(role==='hexer'&&bossFight){
      if(skill.id==='hexer-cast-1'&&!targetStatus('exposed'))return [{slot,priority:79}];
      if(['hexer-cast-2','hexer-cast-5'].includes(skill.id)&&!targetStatus('poison'))return [{slot,priority:78}];
    }
    if(skill.markedBonus)return marked?[{slot,priority:76}]:[];
    if(!marked&&['hexer','alchemist'].includes(role)&&skillConditions(skill).some(item=>setupStatuses.has(item.type)))
      return [{slot,priority:69}];
    if(skill.power||skill.kind==='selfRing'||canCleanse(counter?.cleanse)||bossFight&&skillConditions(skill).length)
      return [{slot,priority:45}];
    return [];
  }).sort((a,b)=>b.priority-a.priority||a.slot-b.slot).map(entry=>entry.slot);
}

export function combatAutoSlots(combat,loadout,role,now,target,fighting,enabled=()=>true,options={}){
  const {player,skills}=combat, {afflictions}=skills;
  const buffs=skills.boons(now), timedBySkill=new Map();
  for(const entry of buffs){
    const id=entry.skillId??entry.id;
    timedBySkill.set(id,Math.max(timedBySkill.get(id)??0,entry.until-now));
  }
  return autoRotation(loadout,{enabled,hp:player.hp/player.maxHp,mp:skills.mp/skills.maxMp,fighting,
    ready:slot=>{const spec=skills.specAt(slot);return Boolean(spec&&skills.readyAt(slot)<=now&&skills.canPayMana(spec.mp));},
    castingLocked:skills.casting||now<(skills.motion?.lock??0)||now<(player.attackLockedUntil??0),
    restrained:!afflictions.can('skill',now),canCleanse:kind=>afflictions.wouldCleanse(kind,now),
    activeBuff:id=>timedBySkill.has(id),buffRemaining:id=>timedBySkill.get(id)??0,
    liveSummons:skills.summons.filter(pet=>!pet.kuman&&pet.hp&&pet.expires>now).length,
    marked:target&&['poison','fracture','exposed'].some(status=>skills.status(target,status,now)),
    targetStatus:status=>Boolean(target&&skills.status(target,status,now)),role:role.id,
    bossFight:role.id==='knight'&&target?.rank==='boss',
    knight:role.id==='knight'?skills.knightRotation?.(now,options.permit):null,...options,
  });
}

export function potionFamily(item){
  if(item?.effect==='mana'&&item.kind==='consumable')return 'mp';
  if(item?.effect==='heal'&&item.kind==='consumable'&&item.id!=='herb_bundle')return 'hp';
  return null;
}

const preferenceKey='xuanchao-hunting-v1';
const threshold=(value,fallback,max=90)=>Number.isFinite(value)?Math.max(0,Math.min(max,Math.round(value))):fallback;
export function loadHuntPreferences(storage){
  let saved;
  try{saved=JSON.parse(storage?.getItem(preferenceKey)??'null');}catch{ /* Use defaults. */ }
  let autoAttackBosses=saved?.autoAttackBosses!==false;
  let autoRage=saved?.autoRage!==false;
  // Older saves used an opt-in list. Only explicit opt-outs made under the new rules are migrated.
  const disabled=new Set(Array.isArray(saved?.disabledSkills)?saved.disabledSkills.filter(id=>typeof id==='string').map(currentSkillId):[]);
  let potions={hp:threshold(saved?.potions?.hp,60),mp:threshold(saved?.potions?.mp,25),
    empty:saved?.potions?.empty===true,weight:saved?.potions?.weight!==false,
    resupply:saved?.potions?.resupply===true,restockHp:threshold(saved?.potions?.restockHp,25,99),restockMp:threshold(saved?.potions?.restockMp,25,99)};
  function save(){try{storage?.setItem(preferenceKey,JSON.stringify({autoAttackBosses,autoRage,disabledSkills:[...disabled],potions}));}catch{ /* Keep settings for this session. */ }}
  return {
    get autoAttackBosses(){return autoAttackBosses;},
    setAutoAttackBosses(value){autoAttackBosses=Boolean(value);save();},
    get autoRage(){return autoRage;},
    setAutoRage(value){autoRage=Boolean(value);save();},
    enabled(id){return !disabled.has(id);},
    toggleSkill(id){if(disabled.has(id))disabled.delete(id);else disabled.add(id);save();return !disabled.has(id);},
    get potions(){return {...potions};},
    setPotion(key,value){
      if(['hp','mp','restockHp','restockMp'].includes(key))potions={...potions,[key]:threshold(value,potions[key],key.startsWith('restock')?99:90)};
      else if(['empty','weight','resupply'].includes(key))potions={...potions,[key]:value===true};
      else return;
      save();
    },
  };
}

export const autoReturnLoadRatio=.82;
export const autoBossRetreatHpRatio=.15;

export class AutoPotionManager {
  constructor({inventory,preferences,use,retreat}){
    Object.assign(this,{inventory,preferences,use,retreat});
  }

  safety(hunting,{boss=false,hp=0,maxHp=1,nextHit=0}={}){
    if(!hunting)return false;
    const prefs=this.preferences.potions, {used,limit}=this.inventory.load;
    const critical=boss&&hp>0&&(hp/maxHp<autoBossRetreatHpRatio||nextHit>=hp);
    const reason=critical?'首領戰危急':prefs.weight&&used/limit>=autoReturnLoadRatio?'背包負重達 82%':
      prefs.empty&&!this.inventory.potionStock('hp').length?'HP 藥水耗盡':
      prefs.empty&&prefs.resupply&&prefs.mp>0&&prefs.restockMp>0&&!this.inventory.potionStock('mp').length?'MP 藥水耗盡':'';
    if(!reason)return false;
    this.retreat(reason);return true;
  }

  tick({hp,maxHp,mp,maxMp,now,skipHp=false,skipMp=false}){
    const prefs=this.preferences.potions;
    if(!skipHp&&prefs.hp>0&&hp/maxHp<prefs.hp/100&&this.use('hp',now))return 'hp';
    if(!skipMp&&prefs.mp>0&&mp/maxMp<prefs.mp/100&&this.use('mp',now))return 'mp';
    return null;
  }
}

