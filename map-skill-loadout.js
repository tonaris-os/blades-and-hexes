import { skillsFor,starterSkillsFor } from './map-hero-skills.js';
import { currentSkillId } from './map-skill-ids.js';

export const skillSlotCount=7;
export const tacticalSkillIndex=skillSlotCount;
export const supportSkillStart=tacticalSkillIndex+1;
export const supportSlotCount=7;
export const loadoutPresets={hunt:'掛機流',boss:'打王／PK 流'};
const prefix='xuanchao-skill-loadout-v1-';
const emptySupport=Object.freeze(Array(supportSlotCount).fill(null));
const remapBar=bar=>Array.isArray(bar)?bar.map(currentSkillId):null;

function normalize(catalog,saved,length=skillSlotCount,fill=true){
  const byId=new Map(catalog.map(skill=>[skill.id,skill]));
  const used=new Set();
  const bar=Array.from({length},(_,slot)=>{
    const choice=byId.get(currentSkillId(saved?.[slot]));
    if(!choice||used.has(choice.id))return null;
    used.add(choice.id);
    return choice;
  });
  if(!fill)return bar;
  const vacant=catalog.filter(skill=>!used.has(skill.id));
  return bar.map(skill=>skill??vacant.shift()??null);
}

export function createSkillLoadouts(storage,known=(role,id)=>starterSkillsFor(role).some(skill=>skill.id===id)){
  const state=new Map();
  function catalogFor(role){
    const all=skillsFor(role).filter(skill=>known(role,skill.id));
    const starters=starterSkillsFor(role);
    return [...starters.filter(skill=>all.includes(skill)),...all.filter(skill=>!starters.includes(skill))];
  }
  function forRole(role){
    if(!state.has(role.id)){
      let saved;
      try{saved=JSON.parse(storage?.getItem(prefix+role.id)??'null');}catch{ /* Use the starter bar. */ }
      const active=Object.hasOwn(loadoutPresets,saved?.active)?saved.active:'hunt';
      const initial=Array.isArray(saved)?saved:null;
      state.set(role.id,{active,bars:{hunt:remapBar(saved?.bars?.hunt??initial),boss:remapBar(saved?.bars?.boss??initial)},
        tactical:{hunt:currentSkillId(saved?.tactical?.hunt??null),boss:currentSkillId(saved?.tactical?.boss??null)},
        support:{hunt:remapBar(saved?.support?.hunt),boss:remapBar(saved?.support?.boss)},rendered:{}});
    }
    return state.get(role.id);
  }
  function save(role,entry){
    const bars=entry.bars;
    try{storage?.setItem(prefix+role.id,JSON.stringify({active:entry.active,bars,tactical:entry.tactical,support:entry.support}));}catch{ /* Keep the current bar in memory. */ }
  }
  function tactical(role){
    const entry=forRole(role),id=currentSkillId(entry.tactical[entry.active]);
    return typeof id==='string'&&known(role,id)?skillsFor(role).find(skill=>skill.id===id)??null:null;
  }
  function support(role){
    const entry=forRole(role),saved=entry.support[entry.active];
    if(!Array.isArray(saved)||!saved.some(Boolean))return emptySupport;
    const manual=tactical(role);
    const catalog=skillsFor(role).filter(skill=>skill.category==='support'&&skill!==manual&&known(role,skill.id));
    return normalize(catalog,saved,supportSlotCount,false);
  }
  function removeFromSupport(role,entry,id){
    const bar=support(role);
    if(bar.some(skill=>skill?.id===id))entry.support[entry.active]=bar.map(skill=>skill?.id===id?null:skill?.id??null);
  }
  function get(role,secondary=support(role)){
    const entry=forRole(role),preset=entry.active,manual=tactical(role);
    const next=normalize(catalogFor(role).filter(skill=>skill!==manual&&!secondary.includes(skill)),entry.bars[preset]);
    const previous=entry.rendered[preset];
    if(!previous||next.some((skill,index)=>skill!==previous[index]))entry.rendered[preset]=next;
    return entry.rendered[preset];
  }
  function set(role,slot,id){
    const entry=forRole(role), bar=get(role);
    if(!Number.isInteger(slot)||slot<0||slot>=bar.length)return false;
    const choice=skillsFor(role).find(skill=>skill.id===id);
    if(!choice||!known(role,id)||bar[slot]===choice)return false;
    const next=bar.slice(), prior=next.indexOf(choice);
    if(prior>=0)next[prior]=next[slot];
    removeFromSupport(role,entry,id);
    if(choice===tactical(role))entry.tactical[entry.active]=next[slot]?.id??null;
    next[slot]=choice;
    entry.bars[entry.active]=next.map(skill=>skill?.id??null);
    save(role,entry);
    return true;
  }
  function setTactical(role,id){
    const entry=forRole(role),preset=entry.active,prior=tactical(role);
    const choice=id===null?null:skillsFor(role).find(skill=>skill.id===id&&known(role,id));
    if(choice===undefined||choice===prior)return false;
    const bar=get(role).map(item=>item?.id===id?prior?.id??null:item?.id??null);
    if(choice)removeFromSupport(role,entry,id);
    entry.tactical[preset]=choice?.id??null;
    entry.bars[preset]=bar;
    save(role,entry);
    return true;
  }
  function setSupport(role,slot,id){
    if(!Number.isInteger(slot)||slot<0||slot>=supportSlotCount)return false;
    const entry=forRole(role),bar=support(role).slice(),choice=id===null?null:
      skillsFor(role).find(skill=>skill.id===id&&skill.category==='support'&&known(role,id));
    if(choice===undefined||choice===bar[slot])return false;
    const prior=choice?bar.indexOf(choice):-1;
    if(prior>=0)bar[prior]=bar[slot];
    if(choice&&choice===tactical(role))entry.tactical[entry.active]=null;
    bar[slot]=choice;
    entry.support[entry.active]=bar.map(skill=>skill?.id??null);
    save(role,entry);
    return true;
  }
  function setPreset(role,preset){
    if(!Object.hasOwn(loadoutPresets,preset))return false;
    const entry=forRole(role);
    if(entry.active===preset)return false;
    entry.active=preset;
    save(role,entry);
    return true;
  }
  function combatBar(role){
    const secondary=support(role);
    return [...get(role,secondary),tactical(role),...secondary];
  }
  return {get,set,tactical,setTactical,support,setSupport,combatBar,setPreset,preset:role=>forRole(role).active};
}

