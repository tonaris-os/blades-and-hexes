import { skillsFor,passivesFor,starterSkillsFor,skillBookTier } from './map-hero-skills.js';
import { manualItems } from './map-skill-manuals.js';
import { getHeroRole } from './map-hero-roles.js';
import { MonsterTier,monsterTier } from './map-monster-tiers.js';
import { currentSkillId } from './map-skill-ids.js';

export const castSkillCap=10;
export const passiveSkillCap=5;
export const duplicateBookPractice=2500;
export const skillLearningVersion=1;
const passiveCosts=[0,1,2,4,7,10];
const practiceCosts=[0,0,10000];
for(let rank=3;rank<=castSkillCap;rank++)practiceCosts[rank]=Math.ceil(practiceCosts[rank-1]*2.5);
const practiceLimit=practiceCosts.reduce((a,b)=>a+b);

export const skillRoles=['greatsword','samurai','knight','taoist','hexer','mage','priest','alchemist','archer','berserker','ninja','jester'];
function roleSkills(role){return [...skillsFor(role),...passivesFor(role)];}
const classSkills=Object.fromEntries(skillRoles.flatMap(role=>roleSkills(role).map(s=>[s.id,s])));
const starters=Object.fromEntries(skillRoles.map(role=>[role,new Set([...starterSkillsFor(role),...passivesFor(role).filter(skill=>skill.innate)].map(skill=>skill.id))]));
export const knowsSkill=(role,id,record)=>Boolean(record?.rank||starters[role]?.has(id));
export const masterySkill= id=>Object.hasOwn(classSkills,id)?classSkills[id]:manualItems[id];
export const classBooks=Object.fromEntries(skillRoles.flatMap(role=>roleSkills(role).map(s=>{
  const id='skillbook_'+s.id;
  const passive=s.category==='passive';
  const bookTier=skillBookTier(role,s);
  const item=Object.freeze({id,role,skillId:s.id,name:getHeroRole(role).name+'秘傳：'+s.name,kind:'manual',icon:22,level:1,
    rarity:passive?'rare':'epic',color:s.color,mark:passive?'被':'技',bookTier,
    description:s.innate?'舊版秘傳。道士創角時已習得這項被動，無需使用技能書。':passive?'舊版秘傳。此被動可於萬國研究所學習，消耗各地怪物掉落的研究素材。':
      '限'+getHeroRole(role).name+'。首次使用領悟「'+s.name+'」Lv.1。Lv.1～4 再使用可增加 '+duplicateBookPractice+' 熟練度，Lv.6～10 突破時消耗同名書。'});
  return [id,item];
})));
export const booksByTier=Object.freeze(Object.fromEntries(['starter','basic','intermediate','advanced','signature']
  .map(tier=>[tier,Object.freeze(Object.values(classBooks).filter(book=>book.bookTier===tier&&book.mark!=='被'))])));
export const bookSources={
  starter:'一般怪掉落（可用於升階）',basic:'波卡洪塔斯・海風販售／一般怪掉落',intermediate:'精英怪掉落',advanced:'地圖首領掉落',signature:'地區／世界首領掉落',
};

export function bookForSkill(id){
  return Object.hasOwn(manualItems,id)?manualItems[id]:classBooks['skillbook_'+id];
}

function available(role,id){
  const book=bookForSkill(id);
  return book&&(!book.role||book.role===role);
}

export function masteryState(role,id,record){
  if(!available(role,id))return null;
  const skill=masterySkill(id);
  const passive=skill.kind==='manual'||skill.category==='passive';
  const max=skill.innate?1:passive?passiveSkillCap:castSkillCap;
  const initial=starters[role]?.has(id)?1:0;
  const rank=Number.isSafeInteger(record?.rank)?Math.max(initial,Math.min(max,record.rank)):initial;
  const practice=!rank||passive||!Number.isFinite(record?.practice)||rank===max?0:
    Math.round(Math.min(practiceLimit,Math.max(0,record.practice))*100)/100;
  const next=rank+1;
  return {rank,max,practice,practiceCost:!passive&&next<=max?practiceCosts[next]:0,
    books:next>max?0:passive?passiveCosts[next]:rank===0?1:Math.max(0,next-5)};
}

export function cleanTraining(value) {
  const result={};
  for(const role of skillRoles){
    const records=new Map();
    for(const [oldId,record] of Object.entries(value?.[role]??{})){
      const id=currentSkillId(oldId), next=masteryState(role,id,record), previous=records.get(id);
      if(next&&(!previous||next.rank>previous.rank||next.rank===previous.rank&&next.practice>previous.practice))
        records.set(id,{rank:next.rank,practice:next.practice});
    }
    if(records.size)result[role]=Object.fromEntries(records);
  }
  return result;
}

export const practiceReward=mob=>monsterTier(mob)===MonsterTier.NORMAL?1:2;

export function scaleCast(skill,rank){
  if(!skill||rank<=1)return skill;
  const rate=1+(rank-1)*.06;
  const scaleDot=dot=>({...dot,factor:(dot.factor??.1)*rate});
  const dot=Array.isArray(skill.dot)?skill.dot.map(scaleDot):skill.dot?scaleDot(skill.dot):undefined;
  return {...skill,power:skill.power*rate,heal:skill.heal?skill.heal*(skill.fixedHeal?1:rate):undefined,renew:skill.renew?skill.renew*(skill.fixedHeal?1:rate):undefined,
    mana:skill.mana?skill.mana*(skill.fixedMana?1:rate):undefined,dot,
    cooldown:Math.round(skill.cooldown*(1-(rank-1)*.02)),rank};
}

