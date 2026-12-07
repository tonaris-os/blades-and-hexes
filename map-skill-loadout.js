import { skillsFor } from './map-hero-skills.js';

export const skillSlotCount=7;
export const loadoutPresets={hunt:'掛機流',boss:'打王／PK 流'};
const prefix='xuanchao-skill-loadout-v1-';

function normalize(role,saved){
  const catalog=skillsFor(role), byId=new Map(catalog.map(skill=>[skill.id,skill]));
  const used=new Set();
  return Array.from({length:skillSlotCount},(_,slot)=>{
    const choice=byId.get(Array.isArray(saved)?saved[slot]:undefined);
    const preferred=choice&&!used.has(choice.id)?choice:catalog.find(skill=>!used.has(skill.id));
    if(preferred)used.add(preferred.id);
    return preferred;
  }).filter(Boolean);
}

export function createSkillLoadouts(storage){
  const state=new Map();
  function forRole(role){
    if(!state.has(role.id)){
      let saved;
      try{saved=JSON.parse(storage?.getItem(prefix+role.id)??'null');}catch{ /* Use the starter bar. */ }
      const active=Object.hasOwn(loadoutPresets,saved?.active)?saved.active:'hunt';
      const initial=Array.isArray(saved)?saved:null;
      state.set(role.id,{active,bars:{
        hunt:normalize(role,saved?.bars?.hunt??initial),
        boss:normalize(role,saved?.bars?.boss??initial),
      }});
    }
    return state.get(role.id);
  }
  function save(role,entry){
    const bars=Object.fromEntries(Object.entries(entry.bars).map(([key,bar])=>[key,bar.map(skill=>skill.id)]));
    try{storage?.setItem(prefix+role.id,JSON.stringify({active:entry.active,bars}));}catch{ /* Keep the current bar in memory. */ }
  }
  function get(role){const entry=forRole(role);return entry.bars[entry.active];}
  function set(role,slot,id){
    const entry=forRole(role), bar=get(role);
    if(!Number.isInteger(slot)||slot<0||slot>=bar.length)return false;
    const choice=skillsFor(role).find(skill=>skill.id===id);
    if(!choice||bar[slot]===choice)return false;
    const next=bar.slice(), prior=next.indexOf(choice);
    if(prior>=0)next[prior]=next[slot];
    next[slot]=choice;
    entry.bars[entry.active]=next;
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
  return {get,set,setPreset,preset:role=>forRole(role).active};
}

