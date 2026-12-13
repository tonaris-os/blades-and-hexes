import assert from 'node:assert/strict';
import {heroRoles,getHeroRole} from './map-hero-roles.js';
import {skillsFor,passivesFor,passiveEffectsFor,starterSkillsFor} from './map-hero-skills.js';
import {createSkillLoadouts} from './map-skill-loadout.js';
import {manualList,manualBonuses} from './map-skill-manuals.js';
import {rollTomeDrop} from './map-loot-table-registry.js';
import {bookForSkill,classBooks,duplicateBookPractice,masteryState,practiceReward,scaleCast} from './map-skill-mastery.js';
import {createLootStore,lootStackKey,rollLoot,normalizeLootSave} from './map-loot.js';
import {createCombat} from './map-combat.js';
import {createLayout} from './map-layout.js';
import {getRegion} from './map-world.js';

const save=new Map(),storage={getItem:key=>save.get(key),setItem:(key,data)=>save.set(key,data)};
const gear=createSkillLoadouts(storage);
const mage=getHeroRole('mage'), archer=getHeroRole('archer');
const ice=skillsFor(mage)[1], fire=skillsFor(mage)[6], wizard=passivesFor(mage)[0];
for(const role of heroRoles) {
  assert.equal(skillsFor(role).length,['samurai','greatsword','berserker','jester','mage','ninja','alchemist','archer','priest','knight'].includes(role.id)?14:role.id==='taoist'?9:10);
  assert.equal(passivesFor(role).length,['samurai','greatsword','berserker','jester','mage','ninja','alchemist','archer','priest','knight'].includes(role.id)?7:['taoist','hexer'].includes(role.id)?9:8);
  assert.ok(skillsFor(role).some(item=>item.category==='support'));
  assert.equal(gear.get(role).length,7);
  assert.deepEqual(gear.get(role).filter(Boolean),starterSkillsFor(role));
  assert.deepEqual(starterSkillsFor(role).map(skill=>skill.category),['attack','support']);
  assert.equal(gear.get(role).filter(skill=>skill===null).length,5);
}
assert.equal(Object.keys(classBooks).length,247);

{
  const role=getHeroRole('priest'),legacy='priest-cast-4',current='priest-atk-1',support='priest-sup-1';
  const book={...bookForSkill(current),id:'skillbook_'+legacy,quantity:2};
  const saveData=normalizeLootSave({training:{priest:{
    [legacy]:{rank:7,practice:550},'priest-cast-1':{rank:3,practice:210},
    'priest-passive-1':{rank:2},'priest-passive-6':{rank:4},
  }},bag:[book],warehouse:[book]});
  assert.deepEqual(saveData.training.priest[current],{rank:7,practice:550});
  assert.equal(saveData.training.priest['priest-pas-1'].rank,4);
  assert.ok([saveData.bag,saveData.warehouse].every(items=>items[0].id==='skillbook_'+current&&items[0].quantity===2));
  save.set('xuanchao-skill-loadout-v1-priest',JSON.stringify({active:'hunt',bars:{hunt:[legacy]},support:{hunt:['priest-cast-1']}}));
  const bars=createSkillLoadouts(storage,(_role,id)=>Boolean(saveData.training.priest[id]?.rank));
  assert.equal(bars.get(role)[0].id,current);
  assert.equal(bars.support(role)[0].id,support);
  assert.deepEqual(normalizeLootSave(saveData).training,saveData.training);
}


{
  const legacy='archer-cast-4',current='archer-atk-7',tactic='archer-sup-1';
  const original={...bookForSkill(current),id:'skillbook_'+legacy,quantity:3};
  const migrated=normalizeLootSave({training:{archer:{
    [legacy]:{rank:5,practice:125},'archer-cast-3':{rank:7,practice:460},
    'archer-cast-7':{rank:2},'archer-passive-8':{rank:4},
  }},bag:[original],warehouse:[original]});
  assert.deepEqual(migrated.training.archer[current],{rank:7,practice:460});
  assert.equal(migrated.training.archer['archer-pas-5'].rank,4);
  assert.ok([migrated.bag,migrated.warehouse].every(items=>items[0].id==='skillbook_'+current&&items[0].quantity===3));
  save.set('xuanchao-skill-loadout-v1-archer',JSON.stringify({
    active:'hunt',bars:{hunt:[legacy,'archer-cast-3']},support:{hunt:['archer-cast-7']},
  }));
  const restored=createSkillLoadouts(storage,(_role,id)=>Boolean(migrated.training.archer[id]?.rank));
  assert.deepEqual(restored.get(archer).filter(Boolean).map(skill=>skill.id),[current]);
  assert.equal(restored.support(archer)[0].id,tactic);
  assert.deepEqual(normalizeLootSave(migrated).training,migrated.training);
}


{
  const role=getHeroRole('alchemist'),legacy='alchemist-cast-1',current='alchemist-atk-4';
  const priorBook={...bookForSkill(current),id:'skillbook_'+legacy,quantity:3};
  const retained=normalizeLootSave({training:{alchemist:{
    [legacy]:{rank:7,practice:450},'alchemist-cast-5':{rank:2,practice:50},
    'alchemist-cast-3':{rank:2},'alchemist-passive-8':{rank:4},
  }},bag:[priorBook],warehouse:[priorBook]});
  assert.deepEqual(retained.training.alchemist[current],{rank:7,practice:450});
  assert.equal(retained.training.alchemist['alchemist-pas-6'].rank,4);
  assert.ok([retained.bag,retained.warehouse].every(items=>items[0].id==='skillbook_'+current&&items[0].quantity===3));
  save.set('xuanchao-skill-loadout-v1-alchemist',JSON.stringify({
    active:'hunt',bars:{hunt:[legacy,'alchemist-cast-5']},support:{hunt:['alchemist-cast-3']},
  }));
  const loadouts=createSkillLoadouts(storage,(_role,id)=>Boolean(retained.training.alchemist[id]?.rank));
  assert.deepEqual(loadouts.get(role).filter(Boolean).map(skill=>skill.id),[current]);
  assert.equal(loadouts.support(role)[0].id,'alchemist-sup-1');
  assert.deepEqual(normalizeLootSave(retained).training,retained.training);
}


{
  const role=getHeroRole('ninja'),legacy='ninja-cast-5',current='ninja-atk-1',support='ninja-sup-1';
  const priorBook={...bookForSkill(current),id:'skillbook_'+legacy,quantity:4};
  const normalized=normalizeLootSave({training:{ninja:{
    [legacy]:{rank:7,practice:550},'ninja-cast-1':{rank:3,practice:990},'ninja-cast-3':{rank:3},
    'ninja-passive-6':{rank:4},
  }},bag:[priorBook],warehouse:[priorBook]});
  assert.deepEqual(normalized.training.ninja[current],{rank:7,practice:550});
  assert.equal(normalized.training.ninja['ninja-pas-5'].rank,4);
  assert.ok([normalized.bag,normalized.warehouse].every(items=>items[0].id==='skillbook_'+current&&items[0].quantity===4));
  save.set('xuanchao-skill-loadout-v1-ninja',JSON.stringify({active:'hunt',bars:{hunt:[legacy,'ninja-cast-1']},support:{hunt:['ninja-cast-3']}}));
  const loadouts=createSkillLoadouts(storage,(_role,id)=>Boolean(normalized.training.ninja[id]?.rank));
  assert.deepEqual(loadouts.get(role).filter(Boolean).map(skill=>skill.id),[current]);
  assert.equal(loadouts.support(role)[0].id,support);
}



{
  const barKey='xuanchao-skill-loadout-v1-mage';
  const legacy='mage-cast-6',current='mage-atk-1',tactic='mage-sup-1';
  const inventory={...bookForSkill(current),id:'skillbook_'+legacy,quantity:3};
  const saved=normalizeLootSave({training:{mage:{
    [legacy]:{rank:6,practice:950},[current]:{rank:2,practice:0},'mage-passive-1':{rank:4},'mage-cast-9':{rank:2},
  }},bag:[inventory],warehouse:[inventory]});
  assert.deepEqual(saved.training.mage[current],{rank:6,practice:950});
  assert.equal(saved.training.mage['mage-pas-1'].rank,4);
  assert.equal(saved.bag[0].id,'skillbook_'+current);
  assert.equal(saved.warehouse[0].quantity,3);
  save.set(barKey,JSON.stringify({active:'hunt',bars:{hunt:['mage-cast-5',legacy]},tactical:{hunt:'mage-cast-9'}}));
  const loaded=createSkillLoadouts(storage,(_role,id)=>Boolean(saved.training.mage[id]?.rank));
  assert.equal(loaded.get(mage)[0].id,current);
  assert.equal(loaded.get(mage).filter(item=>item?.id===current).length,1);
  assert.equal(loaded.tactical(mage).id,tactic);
  assert.deepEqual(normalizeLootSave(saved).training,saved.training);
}

const sam=getHeroRole('samurai'), legacyBarKey='xuanchao-skill-loadout-v1-samurai';
save.set(legacyBarKey,JSON.stringify({active:'hunt',
  bars:{hunt:['samurai-cast-1','samurai-cast-2'],boss:['samurai-cast-9']},
  tactical:{hunt:'samurai-cast-8',boss:'samurai-cast-7'},support:{hunt:['samurai-cast-10']}}));
const legacySkill='samurai-cast-1', newSkill='samurai-atk-5';
const legacyBook={...bookForSkill(newSkill),id:'skillbook_'+legacySkill,quantity:2};
const beforeMigration={training:{samurai:{
  [legacySkill]:{rank:7,practice:5000},[newSkill]:{rank:4,practice:200},
  'samurai-passive-1':{rank:3},'samurai-passive-8':{rank:5},
  'samurai-cast-2':{rank:3},'samurai-cast-9':{rank:4},'samurai-cast-7':{rank:4},'samurai-cast-10':{rank:4},
}},bag:[legacyBook],warehouse:[legacyBook]};
const migrated=normalizeLootSave(beforeMigration);
const oldSkills=migrated.training.samurai;
assert.deepEqual(oldSkills[newSkill],{rank:7,practice:5000});
assert.equal(oldSkills['samurai-pas-1'].rank,5);
assert.equal(migrated.bag[0].id,'skillbook_'+newSkill);
assert.equal(migrated.warehouse[0].id,migrated.bag[0].id);
assert.equal(migrated.bag[0].quantity,2);
const migratedBar=createSkillLoadouts(storage,(role,id)=>Boolean(oldSkills[id]?.rank)||starterSkillsFor(role).some(s=>s.id===id));
assert.deepEqual(migratedBar.get(sam).slice(0,2).map(s=>s.id),[newSkill,'samurai-atk-6']);
assert.equal(migratedBar.tactical(sam).id,'samurai-sup-1');
assert.equal(migratedBar.support(sam)[0].id,'samurai-sup-5');
assert.ok(migratedBar.setPreset(sam,'boss'));
assert.equal(migratedBar.get(sam)[0].id,'samurai-atk-7');
assert.equal(migratedBar.tactical(sam).id,'samurai-sup-2');
assert.deepEqual(normalizeLootSave(migrated).training,migrated.training);

{
  const role=getHeroRole('greatsword');
  const barKey='xuanchao-skill-loadout-v1-greatsword', old='greatsword-cast-8', current='greatsword-atk-7';
  const book={...bookForSkill(current),id:'skillbook_'+old,quantity:2};
  const migrated=normalizeLootSave({training:{greatsword:{
    [old]:{rank:6,practice:3800},[current]:{rank:5,practice:20},
    'greatsword-passive-4':{rank:3},'greatsword-passive-8':{rank:5},
    'greatsword-cast-9':{rank:4},'greatsword-cast-10':{rank:4},
  }},bag:[book],warehouse:[book]});
  assert.deepEqual(migrated.training.greatsword[current],{rank:6,practice:3800});
  assert.equal(migrated.training.greatsword['greatsword-pas-2'].rank,5);
  assert.equal(migrated.bag[0].id,'skillbook_'+current);
  assert.equal(migrated.warehouse[0].quantity,2);
  save.set(barKey,JSON.stringify({active:'hunt',bars:{hunt:[old],boss:['greatsword-cast-1']},
    tactical:{hunt:'greatsword-cast-7',boss:'greatsword-cast-9'},support:{hunt:['greatsword-cast-10']}}));
  const bars=createSkillLoadouts(storage,(_role,id)=>Boolean(migrated.training.greatsword[id]?.rank)||
    starterSkillsFor(role).some(skill=>skill.id===id));
  assert.equal(bars.get(role)[0].id,current);
  assert.equal(bars.tactical(role).id,'greatsword-sup-1');
  assert.equal(bars.support(role)[0].id,'greatsword-sup-5');
  assert.ok(bars.setPreset(role,'boss'));
  assert.equal(bars.get(role)[0].id,'greatsword-atk-1');
  assert.equal(bars.tactical(role).id,'greatsword-sup-2');
}
{
  const role=getHeroRole('berserker'), book=bookForSkill('berserker-atk-6');
  const oldBook={...book,id:'skillbook_berserker-cast-3',quantity:2};
  const migrated=normalizeLootSave({training:{berserker:{
    'berserker-cast-3':{rank:7,practice:4567},'berserker-passive-5':{rank:3},'berserker-passive-6':{rank:5},
    'berserker-cast-7':{rank:2},
  }},bag:[oldBook],warehouse:[oldBook]});
  const {berserker}=migrated.training;
  assert.deepEqual(berserker['berserker-atk-6'],{rank:7,practice:4567});
  assert.equal(berserker['berserker-pas-5'].rank,5);
  assert.equal(migrated.bag[0].id,book.id);
  assert.equal(migrated.warehouse[0].quantity,2);
  save.set('xuanchao-skill-loadout-v1-berserker',JSON.stringify({active:'hunt',
    bars:{hunt:['berserker-cast-3'],boss:['berserker-cast-1']},
    tactical:{hunt:'berserker-cast-9',boss:'berserker-cast-7'}}));
  const bars=createSkillLoadouts(storage,(_role,id)=>Boolean(berserker[id]?.rank)||starterSkillsFor(role).some(skill=>skill.id===id));
  assert.equal(bars.get(role)[0].id,'berserker-atk-6');
  assert.equal(bars.tactical(role).id,'berserker-sup-1');
  assert.ok(bars.setPreset(role,'boss'));
  assert.equal(bars.get(role)[0].id,'berserker-atk-1');
  assert.equal(bars.tactical(role).id,'berserker-sup-2');
}
assert.equal(manualList.length,30);
const strongest={rank:'boss',bossTier:'world',type:{worldOrder:3}};
for(const tier of ['normal','elite'])assert.equal(rollTomeDrop(tier,60,()=>0),null);
for(const [tier,amount] of [['small',1],['grand',3],['world',5]]){
  const draws=[0,.95,0];
  const item=rollTomeDrop(tier,60,()=>draws.shift());
  assert.equal(manualList.find(manual=>manual.id===item.id).amount,amount);
}
assert.equal(rollLoot({...strongest,level:60,family:'drake'},()=>0,'zone-01-field-5','mage')
  .filter(item=>item.id.startsWith('skillbook_')).length,1);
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
assert.equal(inventory.addPractice('mage',new Map([[fire.id,1]])),0);
const fireKey=lootStackKey(book(fire.id,1));
assert.equal(inventory.upgradeSkill('mage',fire.id,fireKey),'success');
assert.equal(inventory.skillProgress('mage',fire.id).rank,1);
assert.equal(inventory.upgradeSkill('mage',fire.id,fireKey),'trained');
assert.equal(inventory.skillProgress('mage',fire.id).practice,duplicateBookPractice);
assert.equal(inventory.upgradeSkill('mage',ice.id,lootStackKey(book(ice.id,1))),'breakthrough');
assert.equal(inventory.upgradeSkill('mage',ice.id),'practice');
assert.equal(inventory.bookCount(ice.id),5);
for(const level of [1,13,35,60]){
  assert.equal(practiceReward({level,rank:'normal'}),1);
  assert.equal(practiceReward({level,rank:'elite'}),2);
  assert.equal(practiceReward({level,tier:'WORLD_BOSS'}),2);
}
const amount=inventory.addPractice('mage',new Map([[ice.id,2]]));
assert.equal(amount,2);
assert.equal(inventory.upgradeSkill('mage',ice.id),'practice');
const high=JSON.parse(save.get(masterKey));
high.training.mage[ice.id].practice=masteryState('mage',ice.id,{rank:5}).practiceCost-1;
save.set(masterKey,JSON.stringify(high));
inventory=createLootStore(storage,{storageKey:masterKey});
inventory.addPractice('mage',new Map([[ice.id,1]]));
assert.equal(inventory.upgradeSkill('mage',ice.id),'success');
assert.equal(inventory.skillProgress('mage',ice.id).rank,6);
assert.equal(inventory.bookCount(ice.id),4);
assert.equal(inventory.bookCount(fire.id),0);
assert.equal(inventory.upgradeSkill('archer',wizard.id),'role');
assert.equal(inventory.upgradeSkill('mage',wizard.id),'academy');
for(let i=0;i<5;i++){
  assert.equal(inventory.upgradeSkill('mage',bookManual),'success');
}
assert.equal(inventory.bookCount(wizard.id),24);
assert.deepEqual(manualBonuses(inventory.learnedManuals('mage')),{int:10});
assert.deepEqual(inventory.learnedManuals('archer'),{});
assert.ok(!passiveEffectsFor(mage,id=>inventory.skillProgress('mage',id)?.rank).spell);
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

const region=getRegion('core-bamboo'),layout=createLayout(region),origin={x:25,y:40};
const practiceLoot=createLootStore(null);
const realBar=createSkillLoadouts();
const battle=createCombat(region,layout,0,null,practiceLoot,mage,undefined,realBar.get);
battle.update(0,origin);
for(const mob of battle.units)mob.nextAction=Infinity;
const target=battle.units.find(mob=>mob.rank==='normal'&&battle.canAttackFrom(origin,mob));
assert.ok(target);
for(const mob of battle.units){
  if(mob!==target){mob.hp=0;mob.respawn=Infinity;}
}
battle.select(target);
assert.ok(battle.castSkill(0,origin,50).spec);
const ownTimer=battle.skills.readyAt(0);
const startingAttack=starterSkillsFor(mage)[0];
assert.ok(realBar.set(mage,6,startingAttack.id));
assert.equal(battle.skills.readyAt(6),ownTimer);
assert.equal(battle.skills.readyAt(0),0);
for(let time=70;time<2000;time+=40)battle.update(time,origin);
assert.ok(target.hp>0);
assert.equal(practiceLoot.skillProgress('mage',startingAttack.id).practice,1);
target.tier='ELITE';
target.hp=1;
assert.ok(battle.castSkill(6,origin,6200).spec);
for(let time=6210;time<8200;time+=40)battle.update(time,origin);
assert.equal(target.hp,0);
assert.equal(practiceLoot.skillProgress('mage',startingAttack.id).practice,3);
console.log('12 loadouts; 247 class skills; 30 stat manuals; rank 10; live mastery before death and no duplicate kill credit; cooldown survives swapping.');

