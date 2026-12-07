import assert from 'node:assert/strict';
import { heroRoles,getHeroRole } from './map-hero-roles.js';
import { heroProfile,createHeroProgression,heroXpAt,statLayoutVersion } from './map-hero-progression.js';
import { skillsFor } from './map-hero-skills.js';
import { createHeroSkills } from './map-hero-skill-combat.js';
import { advanceWalkStep,attackRate,baseWalkPixels,baseWalkTiles,classMoveFactors,hasteBonus,hasteStages,movementFactor,movementLoad } from './map-hero-movement.js';
import { HeroGait } from './map-class-gait.js';
import { armorTemplate,equipmentBonus,EquipmentGenerator,inherentBootSpeed,itemEquipmentStats,normalizeEquipmentStack } from './map-equipment-system.js';
import { encumbrance } from './map-economy.js';
import { createLootStore,lootStackKey } from './map-loot.js';

const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,actual+' != '+expected);
assert.equal(baseWalkPixels,120);
assert.equal(baseWalkTiles,2.5);
assert.equal(Object.keys(classMoveFactors).length,11);
for(const role of heroRoles){
  const profile=heroProfile(role);
  assert.equal(profile.agilityMoveBonus,0);
  near(profile.moveSpeed,classMoveFactors[role.id]);
}
const priest=getHeroRole('priest'),knight=getHeroRole('knight'),ninja=getHeroRole('ninja');
const plain=heroProfile(priest);
const trained=heroProfile(priest,{xp:heroXpAt(30),statVersion:statLayoutVersion,spent:[0,0,30,0,0,0]});
assert.equal(trained.attributes.agi,40);
near(trained.moveSpeed,1.02);
assert.ok(heroProfile(ninja,{},undefined,undefined,{unlockedTomes:{wind_forest:1},equippedTomeSlots:['wind_forest']}).tomes.moveSpeed>=.012);

const piece=(category,slot,rarity='common')=>EquipmentGenerator.generate(armorTemplate(category,slot).id,1,rarity,{random:()=>.4});
const slots=['head','body','feet'];
const plate=Object.fromEntries(slots.map(slot=>[slot,piece('HEAVY',slot)]));
plate.offhand=EquipmentGenerator.generate('gear_tide_buckler',1,'common');
near(equipmentBonus(plate).moveSpeed,-.11);
near(heroProfile(knight,{},undefined,undefined,null,plate).moveSpeed,.92*.89);
assert.ok(equipmentBonus(plate).poise>0);
const robe=Object.fromEntries(slots.map(slot=>[slot,piece('ROBE',slot)]));
near(equipmentBonus(robe).moveSpeed,-.02);
assert.ok(heroProfile(priest,{},undefined,undefined,null,robe).manaRegen>plain.manaRegen);
assert.ok(heroProfile(priest,{},undefined,undefined,null,robe).castHaste>plain.castHaste);
for(const [rarity,speed] of Object.entries({common:0,uncommon:.04,rare:.055,epic:.07,legendary:.085,mythic:.10})){
  const boots=piece('LIGHT','feet',rarity);
  const stats=itemEquipmentStats(boots);
  near(inherentBootSpeed(boots),speed);
  near(stats.moveSpeed??0,speed+(rarity==='mythic'?.07:0));
  near(inherentBootSpeed(normalizeEquipmentStack(boots)),speed);
  assert.equal(inherentBootSpeed(piece('HEAVY','feet',rarity)),0);
}

for(const [used,state] of [[0,'normal'],[49.99,'normal'],[50,'heavy'],[82.99,'heavy'],[83,'overloaded'],[101,'overloaded']])
  assert.equal(encumbrance(used,100),state);
near(movementFactor(plain,'heavy'),.92);
near(movementFactor(plain,'overloaded'),.70);
near(movementFactor(plain,'overloaded',.99),.55);
near(movementFactor({baseMovementFactor:2},'normal',0,3),1.65);
near(movementFactor({baseMovementFactor:2},'normal',.5),1);
assert.equal(movementLoad.normal.recovery,1);
assert.equal(movementLoad.heavy.recovery,0);
assert.equal(movementLoad.overloaded.recovery,0);

let now=1,stash=new Map();
const storage={getItem:key=>stash.get(key)??null,setItem:(key,value)=>stash.set(key,value)};
const initialBag=['swift_draught','brave_draught'].map(id=>({id,rarity:'common',level:1,quantity:1}));
const loot=createLootStore(storage,{initialBag,now:()=>now});
const progression=createHeroProgression(storage,undefined,undefined,{hasteFor:()=>loot.hasteStages()});
const normal=progression.profile(knight);
const drink=id=>loot.useSwiftness(lootStackKey(loot.bag.find(stack=>stack.id===id)),knight);
assert.equal(drink('swift_draught').status,'success');
const quick=progression.profile(knight);
near(attackRate(quick)/attackRate(normal),1.20);
near(quick.moveSpeed/normal.moveSpeed,1.20);
near(attackRate(quick,hasteStages.first),attackRate(quick));
near(movementFactor(quick,'normal',0,hasteStages.first),quick.moveSpeed);
assert.equal(drink('brave_draught').status,'success');
const double=progression.profile(knight);
near(attackRate(double)/attackRate(normal),1.32);
near(double.moveSpeed/normal.moveSpeed,1.32);
near(hasteBonus(loot.hasteStages()),.32);
now+=300_000;
near(progression.profile(knight).moveSpeed,normal.moveSpeed);

for(const [roleId,name,stage] of [['alchemist','速效煉劑',hasteStages.first],['samurai','水月返步',hasteStages.second]]){
  const role=getHeroRole(roleId),spec=skillsFor(role).find(item=>item.name===name);
  const profile=heroProfile(role), player={hp:profile.maxHp,maxHp:profile.maxHp,profile,level:1,staggerUntil:0};
  const hero={x:10,y:10};
  const skills=createHeroSkills({player,roleAt:()=>role,selectedAt:()=>null,unitsAt:()=>[],positionAt:unit=>unit,rankAt:()=>1,
    safe:()=>false,clear:()=>true,hurt(){},notify(){},loadoutAt:()=>[spec]});
  assert.ok(skills.cast(0,hero,0).spec,name);
  assert.equal(skills.speedStages(0),0);
  skills.update(skills.motion.releaseAt+1,hero);
  assert.equal(skills.speedStages(skills.motion.releaseAt+1),stage);
  for(let t=1000;t<=10_000;t+=500)skills.update(t,hero);
  assert.equal(skills.speedStages(10_000),0);
}

const step={progress:0,length:1,sampledAt:0};
near(advanceWalkStep(step,100,1),.25);
near(advanceWalkStep(step,200,.55),.1375);
near(advanceWalkStep(step,280,0),0);
near(step.progress,.3875);
near(advanceWalkStep(step,380,1.65),.4125);
near(advanceWalkStep(step,550,1),.20);
near(step.sampledAt,460);
assert.equal(step.progress,1);
const diagonal={progress:0,length:Math.SQRT2,sampledAt:0};
near(advanceWalkStep(diagonal,400,1),1);
near(diagonal.progress,1/Math.SQRT2);
function gaitAfter(factor){
  const gait=new HeroGait();
  const step={progress:0,length:1,sampledAt:0};
  gait.advance(priest,0,{moving:true,heading:56});
  const distance=advanceWalkStep(step,150,factor);
  const stride=gait.advance(priest,150,{moving:true,heading:56,distance});
  assert.equal(gait.advance(priest,250,{heading:56}).phase,stride.phase);
  return stride;
}
const walking=gaitAfter(1),fast=gaitAfter(1.65);
near(fast.phase/walking.phase,1.65);
assert.ok(fast.walkFrame>walking.walkFrame);
assert.equal(fast.index,7);
console.log('11 movement coefficients, equipment and legacy boots, 50%/83% loads, staged haste and expiry, dynamic stride timing, 2.5 tiles/s and heading continuity verified.');
