import { counterFor } from './map-hero-afflictions.js';
import { skillConditions } from './map-skill-conditions.js';

const setupStatuses=new Set(['weaken','slow','root','poison','burn','fracture','exposed','antiheal','blind']);
export const huntRanges={hold:'4格原地',small:'8格小範圍',full:'全圖巡邏'};
export const huntRadius=(_map,mode)=>mode==='full'?Infinity:mode==='small'||mode==='half'?8:4;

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

export function autoRotation(loadout,{enabled,hp,mp,fighting,castingLocked,restrained,canCleanse,
  activeBuff,liveSummons,marked,role,bossFight=false,burstScore=()=>0}){
  return loadout.flatMap((skill,slot)=>{
    if(!skill||!enabled(skill.id))return [];
    const counter=counterFor(skill);
    if(canCleanse(counter?.cleanse)&&counter?.emergency)return [{slot,priority:150}];
    if(restrained||castingLocked)return [];
    if(bossFight&&hp<.25&&(skill.heal||skill.renew||skill.buff?.type==='guard')&&(!skill.buff||!activeBuff(skill.id)))
      return [{slot,priority:140}];
    if(fighting&&skill.power&&(!skill.markedBonus||marked)){
      const score=burstScore(slot);
      if(score>0)return [{slot,priority:120+Math.min(15,score)}];
    }
    if(mp<.30&&skill.mana&&skill.mp===0)return [{slot,priority:111}];
    if(hp<.45&&(skill.heal||skill.renew||skill.buff?.type==='guard')&&(!skill.buff||!activeBuff(skill.id)))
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
  return autoRotation(loadout,{enabled,hp:player.hp/player.maxHp,mp:skills.mp/skills.maxMp,fighting,
    castingLocked:now<(skills.motion?.lock??0)||now<(player.attackLockedUntil??0),
    restrained:!afflictions.can('skill',now),canCleanse:kind=>afflictions.wouldCleanse(kind,now),
    activeBuff:id=>skills.boons(now).some(entry=>entry.id===id),
    liveSummons:skills.summons.filter(pet=>pet.hp&&pet.expires>now).length,
    marked:target&&['poison','fracture','exposed'].some(status=>skills.status(target,status,now)),role:role.id,...options,
  });
}

export function potionFamily(item){
  if(item?.effect==='mana'&&item.kind==='consumable')return 'mp';
  if(item?.effect==='heal'&&item.kind==='consumable'&&item.id!=='herb_bundle')return 'hp';
  return null;
}

const preferenceKey='xuanchao-hunting-v1';
const threshold=(value,fallback)=>Number.isFinite(value)?Math.max(0,Math.min(90,Math.round(value))):fallback;
export function loadHuntPreferences(storage){
  let saved;
  try{saved=JSON.parse(storage?.getItem(preferenceKey)??'null');}catch{ /* Use defaults. */ }
  let range=Object.hasOwn(huntRanges,saved?.range)?saved.range:saved?.range==='half'?'small':'hold';
  let avoidMajorBosses=saved?.avoidMajorBosses!==false;
  let autoEngageBosses=saved?.autoEngageBosses===true;
  let autoRage=saved?.autoRage!==false;
  const skills=new Set(Array.isArray(saved?.skills)?saved.skills.filter(id=>typeof id==='string'):[]);
  let potions={hp:threshold(saved?.potions?.hp,60),mp:threshold(saved?.potions?.mp,25),
    empty:saved?.potions?.empty===true,weight:saved?.potions?.weight!==false};
  function save(){try{storage?.setItem(preferenceKey,JSON.stringify({range,avoidMajorBosses,autoEngageBosses,autoRage,skills:[...skills],potions}));}catch{ /* Keep settings for this session. */ }}
  return {
    get range(){return range;},
    get avoidMajorBosses(){return avoidMajorBosses;},
    setAvoidMajorBosses(value){avoidMajorBosses=Boolean(value);save();},
    get autoEngageBosses(){return autoEngageBosses;},
    setAutoEngageBosses(value){autoEngageBosses=Boolean(value);save();},
    get autoRage(){return autoRage;},
    setAutoRage(value){autoRage=Boolean(value);save();},
    setRange(next){if(Object.hasOwn(huntRanges,next)){range=next;save();}},
    enabled(id){return skills.has(id);},
    toggleSkill(id){if(skills.has(id))skills.delete(id);else skills.add(id);save();return skills.has(id);},
    get potions(){return {...potions};},
    setPotion(key,value){
      if(key==='hp'||key==='mp')potions={...potions,[key]:threshold(value,potions[key])};
      else if(key==='empty'||key==='weight')potions={...potions,[key]:value===true};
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
      prefs.empty&&!this.inventory.potionStock('hp').length?'HP 藥水耗盡':'';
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

