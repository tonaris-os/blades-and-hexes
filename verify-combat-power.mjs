import assert from 'node:assert/strict';
import { createHeroProgression,heroCombatPower,heroProfile,heroXpAt } from './map-hero-progression.js';
import { getHeroRole,heroRoles } from './map-hero-roles.js';
import { skillsFor,passivesFor,starterSkillsFor } from './map-hero-skills.js';
import { EquipmentGenerator,EquipmentRegistry,equipmentSets } from './map-equipment-system.js';
import { researchEffects } from './map-research.js';
import { universalTomes } from './map-universal-tomes.js';
import { ancientArmament,cleanAncientState } from './map-ancient-heroes.js';
import { createVillage,villageMilitaryPower } from './map-village-rts.js';
import { MonsterTier } from './map-monster-tiers.js';
import { regions } from './map-world.js';
import { zoneCombatPower } from './map-zone-manager.js';
import { SaveManager } from './map-save.js';

const role=getHeroRole('knight'), ranks=new Map();
let levels={},library,gear={},haste=0,weakness=false;
const records=new Map([['xuanchao-role-progress-v1-knight',JSON.stringify({
  xpCurveVersion:3,statVersion:4,xp:heroXpAt(60),spent:[],
})]]);
const storage={getItem:key=>records.get(key)??null,setItem:(key,value)=>records.set(key,value)};
const progression=createHeroProgression(storage,undefined,(_role,id)=>ranks.get(id)??0,{
  gearFor:()=>gear,tomesFor:()=>library,researchFor:()=>researchEffects(levels),researchLevelsFor:()=>levels,
  hasteFor:()=>haste,weaknessFor:()=>weakness,
});
for(const vocation of heroRoles){
  const score=progression.profile(vocation).combatPower;
  assert.ok(Number.isSafeInteger(score.total));
  assert.equal(score.skillRanks,2);
  assert.equal(Object.values(score.parts).reduce((sum,part)=>sum+part,0),score.total);
}
const cp=()=>progression.profile(role).combatPower;
const baseline=cp();
haste=3;weakness=true;
assert.deepEqual(cp(),baseline);
haste=0;weakness=false;
assert.ok(progression.spend(role,'vit'));
assert.ok(cp().total>baseline.total);
const skills=cp().parts.skills;
ranks.set(passivesFor(role)[0].id,2);
ranks.set(skillsFor(role).find(skill=>!starterSkillsFor(role).includes(skill)).id,3);
assert.equal(cp().parts.skills-skills,640);
levels={temper:2,unknown:10};
library={unlockedTomes:{[universalTomes[0].id]:3,unknown:5},equippedTomeSlots:[]};
assert.equal(cp().parts.knowledge,50+105);
const arm=EquipmentGenerator.generate('gear_weapon_knight',1,'common',{role:role.id,random:()=>.45});
gear={weapon:{...arm,enchant:5}};
const fifth=cp().parts.equipment;
gear.weapon.enchant=6;
const sixth=cp().parts.equipment;
gear.weapon.enchant=7;
assert.ok(cp().parts.equipment-sixth>(sixth-fifth)*2);
gear.weapon.durability=0;
assert.equal(cp().parts.equipment,0);
const set=equipmentSets.find(set=>set.tier===6&&set.role===role.id&&set.route==='pve');
gear=Object.fromEntries(set.parts.map(id=>[EquipmentRegistry[id].slot,EquipmentGenerator.generate(id,60,'mythic',{role:role.id})]));
delete gear.ring2;
assert.equal(cp().polymorph,2500);
const coreRing=gear.ring1;
delete gear.ring1;
assert.equal(cp().polymorph,0);
gear.ring2=coreRing;
assert.equal(cp().polymorph,2500);

const samurai=getHeroRole('samurai'),progress={xp:heroXpAt(60)};
const hunting=equipmentSets.find(set=>set.id==='t6_samurai_pve');
const dual=Object.fromEntries(hunting.parts.map(id=>[EquipmentRegistry[id].slot,
  EquipmentGenerator.generate(id,60,'mythic',{role:'samurai',random:()=>.43})]));
const withoutSide={...dual,offhand:undefined};
const baseBlade=heroProfile(samurai,progress,{},undefined,undefined,withoutSide);
const dualBlade=heroProfile(samurai,progress,{},undefined,undefined,dual);
const score=heroCombatPower(samurai,dualBlade,{loadout:dual});
const singleBladeScore=heroCombatPower(samurai,baseBlade,{loadout:withoutSide});
assert.equal(score.polymorph,singleBladeScore.polymorph);
assert.equal(score.parts.equipment-singleBladeScore.parts.equipment,6*55*3);
assert.ok(dualBlade.physicalPower>baseBlade.physicalPower&&score.total>singleBladeScore.total);
assert.equal(dualBlade.gear.samuraiBleedDamage,.08);
const village=createVillage(1_800_000_000_000);
const troop={kind:'sword',level:3,hp:55,loyalty:79,medal:0,order:'patrol'};
village.units.push(troop);
const untrained=villageMilitaryPower(village).army;
village.militaryTech.infantry=6;
assert.ok(villageMilitaryPower(village).army>untrained);
const trained=villageMilitaryPower(village).army;
troop.loyalty=95;troop.medal=2;
assert.ok(villageMilitaryPower(village).army>trained);
const fortification=villageMilitaryPower(village).defenses;
village.buildings[0].level=2;
assert.ok(villageMilitaryPower(village).defenses>fortification);
const sword=EquipmentGenerator.generate('gear_weapon_greatsword',1,'common',{role:'greatsword',random:()=>.1});
const {hero}=cleanAncientState({hero:{id:'ancient-1',weaponUid:sword.uid}});
const equipped={...hero,armament:ancientArmament(hero,[sword])};
assert.ok(equipped.armament.power>0);
assert.ok(villageMilitaryPower(village,equipped).ancient>villageMilitaryPower(village,hero).ancient);
assert.equal(ancientArmament(hero,[]),null);
assert.equal(ancientArmament({...hero,weaponUid:arm.uid},[arm]),null);
const manager=new SaveManager(storage,{now:()=>1_800_000_000_000});
manager.create(1,'knight','戰力測試');
manager.create(2,'taoist','跨欄位測試');
const session=manager.open(1);
const loot=JSON.parse(session.storage.getItem('xuanchao-adventure-loot-v1'));
session.commitShared(loot,[sword],session.sharedStorage.revision);
assert.equal(session.ancientCommand({kind:'summon',id:hero.id}).status,'success');
assert.equal(session.ancientCommand({kind:'arm',uid:sword.uid}).status,'success');
assert.equal(manager.open(2).ancient.hero.armament.power,equipped.armament.power);
assert.equal((await manager.previewImport(await manager.export(1),1)).accountAncient.hero.weaponUid,sword.uid);
session.commitShared(loot,[],session.sharedStorage.revision);
assert.equal(session.ancient.hero.armament,null);

const fields=regions.map(zoneCombatPower).filter(Boolean);
assert.equal(fields.length,200);
assert.equal(fields.filter(score=>MonsterTier.MAP_BOSS in score.bosses).length,200);
assert.equal(fields.filter(score=>MonsterTier.REGION_BOSS in score.bosses).length,4);
for(const score of fields)assert.ok(Object.values(score.bosses).every(boss=>Number.isSafeInteger(boss)&&boss>score.field));
assert.ok(fields.at(-1).bosses.WORLD_BOSS>fields.at(-1).bosses.MAP_BOSS);
console.log('Combat power verified for eleven classes, enhancement, mythic sets, village readiness, armaments and 200 maps.');
