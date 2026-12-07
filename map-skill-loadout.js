import { skillsFor,starterSkillsFor } from './map-hero-skills.js';

export const skillSlotCount=7;
export const tacticalSkillIndex=skillSlotCount;
export const loadoutPresets={hunt:'掛機流',boss:'打王／PK 流'};
const prefix='xuanchao-skill-loadout-v1-';

function normalize(catalog,saved){
  const byId=new Map(catalog.map(skill=>[skill.id,skill]));
  const used=new Set();
  const bar=Array.from({length:skillSlotCount},(_,slot)=>{
    const choice=byId.get(saved?.[slot]);
    if(!choice||used.has(choice.id))return null;
    used.add(choice.id);
    return choice;
  });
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
      state.set(role.id,{active,bars:{hunt:saved?.bars?.hunt??initial,boss:saved?.bars?.boss??initial},
        tactical:{hunt:saved?.tactical?.hunt??null,boss:saved?.tactical?.boss??null},rendered:{}});
    }
    return state.get(role.id);
  }
  function save(role,entry){
    const bars=entry.bars;
    try{storage?.setItem(prefix+role.id,JSON.stringify({active:entry.active,bars,tactical:entry.tactical}));}catch{ /* Keep the current bar in memory. */ }
  }
  function tactical(role){
    const entry=forRole(role),id=entry.tactical[entry.active];
    return typeof id==='string'&&known(role,id)?skillsFor(role).find(skill=>skill.id===id)??null:null;
  }
  function get(role){
    const entry=forRole(role),preset=entry.active,manual=tactical(role);
    const next=normalize(catalogFor(role).filter(skill=>skill!==manual),entry.bars[preset]),previous=entry.rendered[preset];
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
    entry.tactical[preset]=choice?.id??null;
    entry.bars[preset]=bar;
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
  return {get,set,tactical,setTactical,combatBar:role=>[...get(role),tactical(role)],setPreset,preset:role=>forRole(role).active};
}

