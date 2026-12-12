import assert from 'node:assert/strict';
import { SaveManager } from './map-save.js';
import { heroRoles,getHeroRole } from './map-hero-roles.js';
import { heroProfile,heroStatKeys,heroXpAt,statLayoutVersion,xpCurveVersion,createHeroProgression } from './map-hero-progression.js';
import { createHeroSkills } from './map-hero-skill-combat.js';
import { physicalHitChance } from './map-basic-strike.js';
import { createAfflictions } from './map-hero-afflictions.js';

const start={
  jester:[10,11,17,16,13,8],greatsword:[18,16,11,12,8,10],samurai:[16,12,17,14,8,8],
  knight:[15,18,11,11,8,12],berserker:[18,17,10,12,8,10],
  ninja:[13,11,18,16,9,8],archer:[11,12,15,18,9,10],
  taoist:[9,11,10,11,16,18],hexer:[8,12,10,11,17,17],
  alchemist:[10,13,11,15,16,10],mage:[8,10,10,10,19,18],priest:[9,13,10,10,14,19],
};
for(const role of heroRoles){
  const data=new Map(),saves=new SaveManager({getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)});
  const created=saves.create(1,role.id,role.name);
  assert.deepEqual(Object.values(created.baseStats),start[role.id]);
  assert.equal(Object.values(created.baseStats).reduce((a,b)=>a+b),75);
  assert.equal(created.availableAP,0);
  assert.equal(created.legacyFreeReset,false);
  assert.deepEqual(saves.open(1).data.baseStats,created.baseStats);
}

const knight=getHeroRole('knight'),mage=getHeroRole('mage');
const at=(role,key,amount,manuals={})=>heroProfile(role,{xp:heroXpAt(60),xpCurveVersion,statVersion:statLayoutVersion,
  spent:heroStatKeys.map((stat,index)=>stat===key?amount-start[role.id][index]:0)},manuals);

for(const [tier,threshold] of [18,25,35,45].entries()){
  const str=at(knight,'str',threshold), vit=at(knight,'vit',threshold), agi=at(knight,'agi',threshold);
  const dex=at(knight,'dex',threshold), int=at(knight,'int',threshold), spi=at(knight,'spi',threshold);
  const extra=[2,4,7,10][tier], rate=[.01,.02,.03,.05][tier];
  assert.equal(str.milestones.meleeDamage,extra);
  assert.equal(str.meleeAccuracyBonus,rate);
  assert.equal(vit.milestones.hpPerLevel,[3,6,10,15][tier]);
  assert.equal(vit.physicalMitigation,rate);
  assert.equal(agi.milestones.evasion,[.02,.04,.07,.10][tier]);
  assert.equal(agi.milestones.attackSpeed,rate);
  assert.equal(dex.milestones.rangedDamage,extra);
  assert.equal(dex.milestones.physicalCritical,rate);
  assert.equal(int.magicCritical,rate);
  assert.equal(int.manaReduction,[.03,.06,.10,.15][tier]);
  assert.equal(spi.milestones.mpPerLevel,extra);
  assert.equal(spi.statusMilestoneResistance,rate);
}
const target={rank:'boss',level:60,profile:{evasion:.5}};
const melee=at(knight,'str',18);
assert.ok(Math.abs(physicalHitChance(melee,target,true)-physicalHitChance(melee,target)-.01)<1e-10);
assert.equal(at(knight,'spi',18).maxMp-at(knight,'spi',17).maxMp,2*59);
assert.ok(Math.abs(at(knight,'vit',25).hpGain-at(knight,'vit',24).hpGain-3)<1e-10);
assert.ok(at(knight,'dex',17,{stat_manual_cha_2:1}).attributes.dex>=18);
assert.equal(at(knight,'dex',17,{stat_manual_cha_2:1}).milestones.ranks.dex,-1);

const build=at(mage,'int',45), actor={x:1,y:1}, monster={x:3,y:1,hp:5000,rank:'normal',attrs:{armor:10}};
const player={level:60,profile:build,maxHp:build.maxHp,hp:build.maxHp};
const engine=createHeroSkills({player,roleAt:()=>mage,selectedAt:()=>monster,unitsAt:()=>[monster],
  positionAt:unit=>unit,safe:()=>false,clear:()=>true,initialMp:100,hurt(){},notify(){}});
engine.update(0,actor);
const spell=engine.cast(0,actor,100);
assert.ok(spell.spec);
assert.equal(engine.mp,Math.floor(100-spell.spec.mp));
assert.equal(engine.canPayMana(100-spell.spec.mp),true);
assert.equal(engine.canPayMana(100-spell.spec.mp+.01),false);
assert.equal(spell.spec.mp,engine.specAt(0).mp);
assert.ok(Math.abs(spell.spec.mp-Math.round(spell.spec.mp/.85)*.85)<1e-10);
const exposed={type:'weaken',value:.2,duration:1500};
const resist=createAfflictions(()=>({}),()=>0,{random:()=>.03,bonusResistance:()=>.05,spirit:()=>45});
assert.equal(resist.apply(exposed,100,100,{sourceSpi:1}),'immune');

const data=new Map(), storage={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};
const saves=new SaveManager(storage), code=value=>Buffer.from(JSON.stringify(value)).toString('base64');
const fixture={saveVersion:7,version:'0.7.0',classId:'knight',characterName:'舊海騎士',exp:heroXpAt(30),
  baseStats:{str:30,vit:30,agi:30,dex:30,int:28,spi:27}};
data.set('xuanchao-save-slot-v2:1',JSON.stringify(fixture));
assert.equal(saves.inspect(1).data.legacyBonusAP,45);
assert.ok(saves.inspect(1).data.availableAP>=45);
assert.equal(saves.inspect(1).data.legacyFreeReset,true);
const saved=saves.open(1);
const progress=createHeroProgression(saved.storage);
const competing=createHeroProgression(saves.open(1).storage);
assert.equal(progress.profile(knight).earned,190);
assert.equal(competing.profile(knight).legacyFreeReset,true);
assert.equal(progress.reset(knight,'legacy').status,'success');
assert.equal(competing.reset(knight,'legacy').status,'storage');
assert.deepEqual(Object.values(progress.profile(knight).baseAttributes),start.knight);
assert.equal(progress.profile(knight).remaining,190);
assert.equal(progress.spend(knight,'str'),true);
assert.equal(progress.reset(knight,'legacy').status,'used');
assert.equal(saves.open(1).data.legacyFreeReset,false);
const roundTrip=await saves.import(await saves.export(1),2);
assert.equal(roundTrip.availableAP,189);
assert.equal(roundTrip.legacyFreeReset,false);
assert.equal((await saves.import(code({...fixture,baseStats:{...fixture.baseStats,str:29}}),3)).legacyBonusAP,0);
assert.equal((await saves.import(code({...fixture,version:'0.6.0'}),4)).legacyBonusAP,45);
console.log('All twelve 75-point starting builds, six milestone ladders, actual mana cost, and one-time migration/reset verified.');
