import assert from 'node:assert/strict';
import {heroRoles,getHeroRole} from './map-hero-roles.js';
import {skillsFor,passivesFor,passiveEffectsFor,starterSkillsFor} from './map-hero-skills.js';
import {createSkillLoadouts} from './map-skill-loadout.js';
import {manualList,manualDropRate,manualDropRates,rollManual,manualBonuses} from './map-skill-manuals.js';
import {bookForSkill,classBooks,duplicateBookPractice,masteryState,practiceReward,scaleCast} from './map-skill-mastery.js';
import {createLootStore,lootStackKey,rollLoot} from './map-loot.js';
import {createCombat} from './map-combat.js';
import {createLayout} from './map-layout.js';
import {getRegion} from './map-world.js';

const save=new Map(),storage={getItem:key=>save.get(key),setItem:(key,data)=>save.set(key,data)};
const gear=createSkillLoadouts(storage);
const mage=getHeroRole('mage'), archer=getHeroRole('archer');
const ice=skillsFor(mage)[0], fire=skillsFor(mage)[1], wizard=passivesFor(mage)[0];
for(const role of heroRoles) {
  assert.equal(skillsFor(role).length,10);
  assert.equal(passivesFor(role).length,4);
  assert.ok(skillsFor(role).some(item=>item.category==='support'));
  assert.equal(gear.get(role).length,7);
  assert.deepEqual(gear.get(role).filter(Boolean),starterSkillsFor(role));
  assert.deepEqual(starterSkillsFor(role).map(skill=>skill.category),['attack','support']);
  assert.equal(gear.get(role).filter(skill=>skill===null).length,5);
}
assert.equal(Object.keys(classBooks).length,154);
assert.equal(manualList.length,30);
const strongest={rank:'boss',bossTier:'world',type:{worldOrder:3}};
assert.equal(manualDropRate(strongest),.0125);
const tiers=Object.values(manualDropRates);
assert.ok(tiers.every((chance,i)=>!i||chance<tiers[i-1]));
for(const [rank,rate] of Object.entries(manualDropRates)){
  assert.equal(rollManual({bodyTier:rank},()=>rate),null);
  assert.ok(rollManual({bodyTier:rank},()=>rate*.5));
}
assert.equal(rollLoot({...strongest,level:60,family:'drake'},()=>0,'zone-01-field-5','mage')
  .filter(item=>/^(stat_manual_|skillbook_)/.test(item.id)).length,2);
const shield=starterSkillsFor(mage)[1];
assert.equal(gear.set(mage,6,ice.id),false);
assert.equal(gear.set(mage,6,shield.id),true);
assert.equal(gear.set(mage,5,shield.id),true);
assert.equal(gear.get(mage)[6],null);
assert.deepEqual(createSkillLoadouts(storage).get(mage),gear.get(mage));
assert.ok(gear.get(archer).filter(Boolean).every(skill=>skill.id.startsWith('archer-')));

const castRequirements=[], bookRequirements=[];
for(let rank=1;rank<10;rank++){
  const state=masteryState('mage',ice.id,{rank});
  castRequirements.push(state.practiceCost);
  bookRequirements.push(state.books);
}
assert.equal(castRequirements[0],10000);
assert.ok(castRequirements.every((count,i)=>!i||count===Math.ceil(castRequirements[i-1]*2.5)));
assert.deepEqual(bookRequirements,[0,0,0,0,1,2,3,4,5]);
assert.deepEqual([0,1,2,3,4].map(rank=>masteryState('mage',wizard.id,{rank}).books),[1,2,4,7,10]);
const rank5='skillbook_'+ice.id;
const book=(id,quantity)=>{
  const item=bookForSkill(id);
  return {id:item.id,level:item.level,rarity:item.rarity,quantity};
};
const bookManual='stat_manual_int_2';
const masterKey='test-mastery';
save.set(masterKey,JSON.stringify({training:{mage:{[ice.id]:{rank:5,practice:0}}},bag:[
  book(ice.id,5),book(fire.id,2),book(wizard.id,24),book(bookManual,24),
]}));
let inventory=createLootStore(storage,{storageKey:masterKey});
assert.equal(inventory.skillProgress('mage',fire.id).rank,0);
assert.equal(inventory.addPractice('mage',new Set([fire.id]),{level:1},1),0);
const fireKey=lootStackKey(book(fire.id,1));
assert.equal(inventory.upgradeSkill('mage',fire.id,fireKey),'success');
assert.equal(inventory.skillProgress('mage',fire.id).rank,1);
assert.equal(inventory.upgradeSkill('mage',fire.id,fireKey),'trained');
assert.equal(inventory.skillProgress('mage',fire.id).practice,duplicateBookPractice);
assert.equal(inventory.upgradeSkill('mage',ice.id,lootStackKey(book(ice.id,1))),'breakthrough');
assert.equal(inventory.upgradeSkill('mage',ice.id),'practice');
assert.equal(inventory.bookCount(ice.id),5);
for(const [delta,expected] of [[0,1],[1,.8],[2,.6],[3,.4],[4,.2],[5,.01],[29,.01]]){
  assert.equal(practiceReward({level:35+delta},35),expected);
  assert.equal(practiceReward({level:35-delta},35),expected);
}
const amount=inventory.addPractice('mage',new Set([ice.id]),{...strongest,bodyTier:'world3',level:60},1);
assert.equal(amount,.01);
assert.equal(inventory.upgradeSkill('mage',ice.id),'practice');
const high=JSON.parse(save.get(masterKey));
high.training.mage[ice.id].practice=masteryState('mage',ice.id,{rank:5}).practiceCost-.8;
save.set(masterKey,JSON.stringify(high));
inventory=createLootStore(storage,{storageKey:masterKey});
inventory.addPractice('mage',new Set([ice.id]),{level:34},35);
assert.equal(inventory.upgradeSkill('mage',ice.id),'success');
assert.equal(inventory.skillProgress('mage',ice.id).rank,6);
assert.equal(inventory.bookCount(ice.id),4);
assert.equal(inventory.bookCount(fire.id),0);
assert.equal(inventory.upgradeSkill('archer',wizard.id),'role');
for(let i=0;i<5;i++){
  assert.equal(inventory.upgradeSkill('mage',wizard.id),'success');
  assert.equal(inventory.upgradeSkill('mage',bookManual),'success');
}
assert.equal(inventory.upgradeSkill('mage',wizard.id),'max');
assert.equal(inventory.bookCount(wizard.id),0);
assert.deepEqual(manualBonuses(inventory.learnedManuals('mage')),{int:10});
assert.deepEqual(inventory.learnedManuals('archer'),{});
assert.ok(passiveEffectsFor(mage,id=>inventory.skillProgress('mage',id)?.rank).spell>6);
inventory=createLootStore(storage,{storageKey:masterKey});
assert.equal(inventory.skillProgress('mage',ice.id).rank,6);

const finalKey='test-mastery-final';
save.set(finalKey,JSON.stringify({training:{mage:{[ice.id]:{rank:9,practice:castRequirements.at(-1)}}},bag:[
  book(ice.id,4), book(fire.id,5),
]}));
let final=createLootStore(storage,{storageKey:finalKey});
assert.equal(final.upgradeSkill('mage',ice.id),'books');
assert.equal(final.bookCount(fire.id),5);
const seeded=JSON.parse(save.get(finalKey));
seeded.bag.find(item=>item.id===rank5).quantity=5;
save.set(finalKey,JSON.stringify(seeded));
final=createLootStore(storage,{storageKey:finalKey});
assert.equal(final.upgradeSkill('mage',ice.id),'success');
assert.equal(final.skillProgress('mage',ice.id).rank,10);
assert.equal(final.bookCount(ice.id),0);
assert.equal(final.upgradeSkill('mage',ice.id),'max');
assert.ok(scaleCast(ice,10).power>ice.power);
assert.ok(scaleCast(ice,10).cooldown<ice.cooldown);

const region=getRegion('zone-01-field-5'),layout=createLayout(region),origin={x:25,y:40};
const practiceLoot=createLootStore(null);
const realBar=createSkillLoadouts();
const battle=createCombat(region,layout,0,null,practiceLoot,mage,undefined,realBar.get);
battle.update(0,origin);
for(const mob of battle.units)mob.nextAction=Infinity;
const target=battle.units.find(mob=>battle.canAttackFrom(origin,mob));
assert.ok(target);
target.hp=1;target.nextAction=5000;battle.select(target);
assert.ok(battle.castSkill(0,origin,50).spec);
const ownTimer=battle.skills.readyAt(0);
const startingAttack=starterSkillsFor(mage)[0];
assert.ok(realBar.set(mage,6,startingAttack.id));
assert.equal(battle.skills.readyAt(6),ownTimer);
assert.equal(battle.skills.readyAt(0),0);
for(let time=70;time<2000;time+=40)battle.update(time,origin);
assert.ok(practiceLoot.skillProgress('mage',startingAttack.id).practice>0);
assert.match(battle.status,/熟練度/);
console.log('11 loadouts; 154 class skills; 30 stat manuals; exact drop and mastery costs; all 5 passive ranks; matched books; rank 10; live kill mastery; cooldown survives swapping.');

