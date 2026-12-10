import assert from 'node:assert/strict';
import { balanceArena,balanceRandom,makeSandboxBuild } from './map-balance-sandbox.js';
import { createCombat } from './map-combat.js';
import { defenseReduction } from './map-combat-mechanics.js';
import { heroExpReward } from './map-hero-progression.js';
import { heroRoles } from './map-hero-roles.js';
import { skillsFor,starterSkillsFor } from './map-hero-skills.js';
import { monsterAttributes } from './map-monster-stats.js';
import { heroHitChance,physicalHitChance } from './map-basic-strike.js';
import { bossFrenzy,bossLifeStealFactor,limitSameLevelBurst,monsterLevelAdvantage,suppressedDamage,suppressedLevelGap } from './map-monster-tiers.js';

const examples=['bulwark','skirmisher','occult'];
for(const archetype of examples){
  const at=(level,rank='normal')=>monsterAttributes('sentinel',level,rank,{archetype});
  for(let level=1;level<=70;level++){
    const normal=at(level), elite=at(level,'elite');
    assert.ok(elite.hp/normal.hp>=3.5&&elite.hp/normal.hp<=4.5);
    if(level>1)assert.ok(normal.hp>=at(level-1).hp);
    if(level<=5)assert.ok(normal.hp>=360&&normal.hp<=570);
    if(level>=15)assert.ok(normal.armor>at(level-1).armor&&normal.magicArmor>at(level-1).magicArmor);
    if(level===13)assert.ok(normal.hp>=1650&&normal.hp<=2250);
    assert.ok(limitSameLevelBurst(Infinity,{level,rank:'normal',attrs:normal},level,false)*3<normal.hp);
  }
}
assert.equal(defenseReduction(92,1),.5);
assert.equal(defenseReduction(0,30),0);
assert.equal(defenseReduction(92,1,{fracture:.5}),1/3);
assert.ok(defenseReduction(92,10)<defenseReduction(92,1));
assert.ok(defenseReduction(92,1,{armorBreak:45,penetration:.2})<defenseReduction(92,1));
assert.equal(heroExpReward({level:13,rank:'normal'},13),122);
for(const tier of ['MAP_BOSS','REGION_BOSS','WORLD_BOSS']){
  const boss={rank:'boss',tier,hp:400,attrs:{hp:1000}};
  const combined={target:boss,defenseFactor:.5,armorBreak:45,penetration:.7};
  assert.equal(defenseReduction(300,60,combined),defenseReduction(165,60));
  assert.equal(bossLifeStealFactor(boss),.4);
  assert.equal(bossFrenzy(boss),false);
  assert.equal(bossFrenzy({...boss,hp:399}),true);
}

const {region,layout}=balanceArena(), hero=region.spawn;
const tierGap=(level,offset={})=>({level,rank:'normal',...offset});
assert.equal(suppressedLevelGap(10,tierGap(13)),0);
assert.equal(suppressedLevelGap(10,tierGap(14)),4);
assert.equal(suppressedLevelGap(10,tierGap(16,{localRival:true})),0);
assert.equal(suppressedLevelGap(10,tierGap(16,{trainingDummy:true})),0);
assert.ok(Math.abs(suppressedDamage(6)-.28)<1e-9);
assert.equal(monsterLevelAdvantage(6),1.6);
const archer={level:10,accuracyBonus:.08}, strong=tierGap(16);
assert.ok(Math.abs(physicalHitChance(archer,strong)-heroHitChance(archer,strong,true)-.60)<1e-9);
assert.ok(Math.abs(heroHitChance(archer,strong,false)-.40)<1e-9);
assert.equal(heroHitChance(archer,tierGap(68),false),.05);
assert.equal(suppressedDamage(58),.10);

function suppressionFight(level,roll){
  const role=heroRoles.find(role=>role.id==='mage');
  const build=makeSandboxBuild(role,10,{rarity:'common',enchant:0});
  const attrs={...monsterAttributes('sentinel',level,'normal'),evasion:0};
  const spec={x:hero.x+1,y:hero.y,id:'suppression-target',name:'試驗怪物',family:'sentinel',rank:'normal',level,attrs,aggro:true};
  const ally={id:'suppression-ally',hp:100,level:10};
  const game=createCombat(region,layout,0,null,null,role,{profile:()=>build.profile},()=>starterSkillsFor(role),
    {random:()=>roll,alliesAt:()=>[{player:ally,position:hero}],sandbox:{targets:[spec],rules:{invincible:true}}});
  game.update(0,hero);
  const target=game.units.find(unit=>unit.id===spec.id);
  game.select(target);target.nextAction=target.nextSkill=Infinity;
  return {game,target,ally};
}
for(const [level,hit] of [[13,true],[16,false]]){
  const {game,target}=suppressionFight(level,.50);
  const original=target.hp;
  const cast=game.castSkill(0,hero,100,{fighting:true},target);
  assert.ok(!cast.error,cast.error);
  const visual=game.skills.visuals.at(-1);
  game.update(visual.release+visual.flight+1,hero);
  assert.equal(target.hp<original,hit,'Magic skill contact at Lv.'+level);
}
{
  const {game,target,ally}=suppressionFight(16,.01);
  const original=target.hp;
  game.allyHit(ally,target,100,100);
  assert.equal(original-target.hp,28,'Final PvE damage after Lv.6 suppression');
}
const steps=25;
function duel(role,build,loadout,archetype,rank){
  const level=build.level;
  const attrs=monsterAttributes('sentinel',level,rank,{archetype});
  const spec={x:hero.x+1,y:hero.y,id:'pacing-target',name:'同級測試怪',family:'sentinel',rank,level,attrs,aggro:true};
  const game=createCombat(region,layout,0,null,null,role,{profile:()=>build.profile},()=>loadout,
    {random:balanceRandom(304917+role.row*93),autoRage:()=>false,sandbox:{targets:[spec],rules:{invincible:true}}});
  game.update(0,hero);
  const target=game.units.find(unit=>unit.id===spec.id);
  game.select(target);
  // Hold the target in range to measure sustained damage with pursuit and enemy interruption removed.
  target.nextAction=target.nextSkill=Infinity;
  let basic=0, skills=0, nextSkill=1500;
  for(let time=steps;time<=120000;time+=steps){
    game.update(time,hero);
    basic+=game.impacts.filter(hit=>hit.basic&&hit.confirmed&&hit.time===time).length;
    if(!target.hp)return {seconds:time/1000,basic,skills};
    if(game.player.attackReady>time||game.skills.casting||game.skills.motion?.lock>time)continue;
    if(time>=nextSkill&&loadout.some((skill,i)=>!skill.summon&&!skill.consume&&
      game.skills.readyAt(i)<=time&&!game.castSkill(i,hero,time,{fighting:true},target).error)){
      skills++;nextSkill=time+3900;
    }else game.attack(hero,time,target);
  }
  assert.fail('Encounter ran out of time for '+role.id+' Lv.'+level+' '+archetype+' '+rank);
}

const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)];
const results=[];
for(const level of [1,5,13,30,60]){
  const groups={normal:[],elite:[]};
  for(const role of heroRoles){
    const build=makeSandboxBuild(role,level,{rarity:level<30?'common':'uncommon',enchant:0,tomeRank:0});
    const activeSkills=starterSkillsFor(role);
    const loadout=level<10?activeSkills:[...new Map(
      [...activeSkills,...skillsFor(role).filter(skill=>skill.power).slice(0,2)].map(skill=>[skill.id,skill])).values()];
    for(const archetype of examples)for(const rank of ['normal','elite'])
      groups[rank].push(duel(role,build,loadout,archetype,rank));
  }
  const normal=median(groups.normal.map(row=>row.seconds)), elite=median(groups.elite.map(row=>row.seconds));
  const basics=median(groups.normal.map(row=>row.basic)), skills=median(groups.normal.map(row=>row.skills));
  const slowestElite=Math.max(...groups.elite.map(row=>row.seconds));
  assert.ok(normal>=12&&normal<=23,'Lv.'+level+' normal median '+normal);
  assert.ok(elite>=45&&elite<=75,'Lv.'+level+' elite median '+elite);
  assert.ok(basics>=12&&basics<=23&&skills>=2&&skills<=6,'Lv.'+level+' mixed rotation '+basics+'/'+skills);
  assert.ok(slowestElite<120,'Lv.'+level+' elite outlier '+slowestElite);
  results.push({level,normal,elite,basics,skills,slowestElite});
}
console.table(results);
