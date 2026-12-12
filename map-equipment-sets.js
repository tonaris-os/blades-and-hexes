import {currentSkillId} from './map-skill-ids.js';
import { skillsFor } from './map-hero-skills.js';
import { skillCosts,skillUsesRitual } from './map-skill-conditions.js';

export const civilizationSets={
  ocean_lord:{name:'海神套',block:'east',two:'物攻與魔攻 +12、生命 +60',four:'主動技能有 15% 機率不進入冷卻',
    stats:{attack:12,magicAttack:12,hp:60},effect:{freeSkillCooldown:.15}},
  abyss_mist:{name:'冥霧套',block:'europe',two:'對帶有負面狀態的敵人，暴擊傷害 +30%',four:'持續傷害命中回復最大 HP／MP 各 2%，每秒至多一次',
    stats:{conditionCriticalDamage:.30},effect:{dotRestore:.02}},
  solar_temple:{name:'太陽神套',block:'america',two:'物攻與魔攻 +16、攻速 +4%',four:'範圍技能傷害 +14%',
    stats:{attack:16,magicAttack:16,attackSpeed:.04},effect:{areaDamage:.14}},
  pantheon_king:{name:'萬神套',block:'abyss',two:'雙防 +14、韌性 +8',four:'對精英與首領傷害 +15% 和破韌效率 +15%',
    stats:{armor:14,magicArmor:14,poise:8},effect:{bossDamage:.15,bossPoise:.15}},
};
export const civilizationSetId=block=>Object.keys(civilizationSets).find(id=>civilizationSets[id].block===block);
export const cleanCivilizationSet=id=>Object.hasOwn(civilizationSets,id)?id:undefined;
const modNames={multishot:'連發＋２段',radius:'範圍半徑＋３０％',cooldown:'冷卻縮短 25%',cost:'自身負面代價與反噬減半'};
const applicable=(skill,kind)=>kind==='multishot'?skill.power>0&&!skill.trapDuration:kind==='radius'?skill.radius>0:kind==='cost'?skillCosts(skill).length>0||skillUsesRitual(skill.id.split('-')[0],skill):true;
export function cleanMythicSkillMod(raw){
  const id=currentSkillId(raw?.skillId);
  const skill=typeof id==='string'?skillsFor(id.split('-')[0]).find(x=>x.id===id):null;
  return skill&&Object.hasOwn(modNames,raw.kind)&&applicable(skill,raw.kind)?{skillId:skill.id,kind:raw.kind}:null;
}
export function rollMythicSkillMod(roles,random){
  const eligible=roles.flatMap(role=>skillsFor(role).flatMap(skill=>Object.keys(modNames)
    .filter(kind=>applicable(skill,kind)).map(kind=>({skillId:skill.id,kind}))));
  return eligible[Math.min(eligible.length-1,Math.floor(random()*eligible.length))]??null;
}
export function describeMythicSkillMod(mod){
  if(!mod)return '';
  const skill=skillsFor(mod.skillId.split('-')[0]).find(x=>x.id===mod.skillId);
  return skill?skill.name+' · '+modNames[mod.kind]:'';
}
export function applyMythicSkillMod(skill,mod){
  if(!mod)return skill;
  if(mod.kind==='radius')return {...skill,radius:skill.radius*1.3};
  if(mod.kind==='multishot')return {...skill,hits:(skill.hits??1)+2};
  if(mod.kind==='cooldown')return {...skill,cooldown:Math.round(skill.cooldown*.75)};
  return skill;
}
