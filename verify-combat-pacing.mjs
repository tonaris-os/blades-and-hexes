import assert from 'node:assert/strict';
import { balanceArena,balanceRandom,makeSandboxBuild } from './map-balance-sandbox.js';
import { createCombat } from './map-combat.js';
import { defenseReduction } from './map-combat-mechanics.js';
import { heroExpReward } from './map-hero-progression.js';
import { heroRoles } from './map-hero-roles.js';
import { skillsFor,starterSkillsFor } from './map-hero-skills.js';
import { monsterAttributes } from './map-monster-stats.js';
import { limitSameLevelBurst } from './map-monster-tiers.js';

const examples=['bulwark','skirmisher','occult'];
for(const archetype of examples){
  const at=(level,rank='normal')=>monsterAttributes('sentinel',level,rank,{archetype});
  for(let level=1;level<=60;level++){
    const normal=at(level), elite=at(level,'elite');
    assert.ok(elite.hp/normal.hp>=3.5&&elite.hp/normal.hp<=4.5);
    if(level>1)assert.ok(normal.hp>=at(level-1).hp);
    if(level<=5)assert.ok(normal.hp>=240&&normal.hp<=380);
    if(level===13)assert.ok(normal.hp>=1100&&normal.hp<=1500);
    assert.ok(limitSameLevelBurst(Infinity,{level,rank:'normal',attrs:normal},level,false)*3<normal.hp);
  }
}
assert.equal(defenseReduction(92,1),.5);
assert.equal(defenseReduction(0,30),0);
assert.equal(defenseReduction(92,1,{fracture:.5}),1/3);
assert.ok(defenseReduction(92,10)<defenseReduction(92,1));
assert.ok(defenseReduction(92,1,{armorBreak:45,penetration:.2})<defenseReduction(92,1));
assert.equal(heroExpReward({level:13,rank:'normal'},13),122);

const {region,layout}=balanceArena(), hero=region.spawn;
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
  assert.ok(normal>=8&&normal<=14,'Lv.'+level+' normal median '+normal);
  assert.ok(elite>=30&&elite<=45,'Lv.'+level+' elite median '+elite);
  assert.ok(basics>=8&&basics<=14&&skills>=2&&skills<=3,'Lv.'+level+' mixed rotation '+basics+'/'+skills);
  assert.ok(slowestElite<60,'Lv.'+level+' elite outlier '+slowestElite);
  results.push({level,normal,elite,basics,skills,slowestElite});
}
console.table(results);
