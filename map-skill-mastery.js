import { skillsFor,passivesFor } from './map-hero-skills.js';
import { manualItems } from './map-skill-manuals.js';

export const castSkillCap=10;
export const passiveSkillCap=5;
const passiveCosts=[0,1,2,4,7,10];
const practiceCosts=[0,0,10000];
for(let rank=3;rank<=castSkillCap;rank++)practiceCosts[rank]=Math.ceil(practiceCosts[rank-1]*2.5);
const practiceLimit=practiceCosts.reduce((a,b)=>a+b);

export const skillRoles=['greatsword','samurai','knight','taoist','hexer','mage','priest','alchemist','archer','berserker','ninja'];
function roleSkills(role){return [...skillsFor(role),...passivesFor(role)];}
const classSkills=Object.fromEntries(skillRoles.flatMap(role=>roleSkills(role).map(s=>[s.id,s])));
export const masterySkill= id=>Object.hasOwn(classSkills,id)?classSkills[id]:manualItems[id];
export const classBooks=Object.fromEntries(skillRoles.flatMap(role=>roleSkills(role).map(s=>{
  const id='skillbook_'+s.id;
  const passive=s.category==='passive';
  const item={id,role,skillId:s.id,name:s.name+'・技能書',kind:'manual',icon:22,level:1,
    rarity:passive?'rare':'epic',color:s.color,mark:passive?'被':'技',
    description:passive?'供專屬職業學習或提升「'+s.name+'」。':'供專屬職業將「'+s.name+'」提升到 Lv.6～10。'};
  return [id,item];
})));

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
  const max=passive?passiveSkillCap:castSkillCap;
  const initial=passive?0:1;
  const rank=Number.isSafeInteger(record?.rank)?Math.max(initial,Math.min(max,record.rank)):initial;
  const practice=passive||!Number.isFinite(record?.practice)||rank===max?0:
    Math.round(Math.min(practiceLimit,Math.max(0,record.practice))*100)/100;
  const next=rank+1;
  return {rank,max,practice,practiceCost:!passive&&next<=max?practiceCosts[next]:0,
    books:next>max?0:passive?passiveCosts[next]:Math.max(0,next-5)};
}

export function cleanTraining(value) {
  const result={};
  for(const role of skillRoles){
    const records=Object.entries(value?.[role]??{}).flatMap(([id,record])=>{
      if(!available(role,id))return [];
      const normalized=masteryState(role,id,record);
      return [[id,{rank:normalized.rank,practice:normalized.practice}]];
    });
    if(records.length)result[role]=Object.fromEntries(records);
  }
  return result;
}

export function practiceReward(mob,heroLevel){
  const gap=Math.abs((mob.level??heroLevel)-heroLevel);
  return Math.max(1,100-20*gap)/100;
}

export function scaleCast(skill,rank){
  if(!skill||rank<=1)return skill;
  const rate=1+(rank-1)*.06;
  return {...skill,power:skill.power*rate,heal:skill.heal?skill.heal*rate:undefined,renew:skill.renew?skill.renew*rate:undefined,
    mana:skill.mana?skill.mana*rate:undefined,dot:skill.dot?{...skill.dot,factor:skill.dot.factor*rate}:undefined,
    cooldown:Math.round(skill.cooldown*(1-(rank-1)*.02)),rank};
}

export function rollClassBook(mob,role,random,rate) {
  const trainers=roleSkills(role);
  if(!trainers.length||!(random()<rate(mob)))return null;
  const skill=trainers[Math.min(trainers.length-1,Math.floor(random()*trainers.length))];
  const item=bookForSkill(skill.id);
  return {id:item.id,rarity:item.rarity,level:item.level,quantity:1};
}

