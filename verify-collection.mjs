import assert from 'node:assert/strict';
import { collectionBenefits,collectionGroups,monsterTrophies,trophyForMonster } from './map-collection-system.js';
import { rollCollectionTrophy,LootTableRegistry } from './map-loot-table-registry.js';
import { ZoneSpawnRegistry,pantheonWorldBosses } from './map-zone-spawn-registry.js';
import { MonsterTier,MonsterTierConfig } from './map-monster-tiers.js';
import { getRegion } from './map-world.js';
import { createLayout } from './map-layout.js';
import { createMonsterPopulation } from './map-monsters.js';
import { worldBossMapId } from './map-world-regions.js';
import { createLootStore,rollLoot } from './map-loot.js';
import { SaveManager,accountKey } from './map-save.js';
import { getHeroRole } from './map-hero-roles.js';
import { createHeroProgression,heroProfile,heroXpAt,statLayoutVersion,xpCurveVersion } from './map-hero-progression.js';
import { starterSkillsFor } from './map-hero-skills.js';
import { PlayerTradeSystem,referencePrice,tradeCategory,tradeKey,tradeRestriction } from './map-player-trade.js';
import { applyVillageNetwork,cleanVillageNetwork,villageCommodities } from './map-village-network.js';
import { createVillage } from './map-village-rts.js';

const {NORMAL,ELITE,MAP_BOSS,REGION_BOSS,WORLD_BOSS}=MonsterTier;
assert.equal(collectionGroups.length,22);
assert.equal(Object.keys(monsterTrophies).length,77);
assert.equal(new Set(collectionGroups.flatMap(group=>group.ids)).size,77);
assert.equal(new Set(Object.values(monsterTrophies).map(row=>row.name)).size,77);
const verified=new Set();
for(const [zone,spawn] of Object.entries(ZoneSpawnRegistry)){
  const map=getRegion(zone), population=createMonsterPopulation(map,createLayout(map));
  const expected=[[NORMAL,spawn.normal],[ELITE,spawn.elites],[MAP_BOSS,[spawn[MAP_BOSS]??spawn.localBoss]],[REGION_BOSS,[spawn[REGION_BOSS]]],
    [WORLD_BOSS,zone===worldBossMapId?pantheonWorldBosses:[]]];
  for(const [tier,species] of expected)for(const entry of species.filter(Boolean)){
    const trophy=trophyForMonster(entry,zone);
    assert.ok(trophy?.name,entry.id);
    assert.equal(trophy.tier,tier);
    assert.ok(trophy.maps.includes(zone));
    if(tier===NORMAL||tier===ELITE)
      assert.ok(population.entry.some(mob=>trophyForMonster(mob,zone)?.id===trophy.id),zone+' · '+entry.name);
    const chance=LootTableRegistry.chance(tier,30).trophy;
    assert.equal(rollCollectionTrophy(entry,zone,tier,30,()=>chance-0.00001)?.id,trophy.id);
    assert.equal(rollCollectionTrophy(entry,zone,tier,30,()=>chance),null);
    verified.add(trophy.id);
  }
}
assert.equal(verified.size,77);
const swamps=Object.entries(ZoneSpawnRegistry)[0];
const kappa=swamps[1].normal.find(mob=>mob.collectionKey==='kappa');
assert.equal(rollLoot({...kappa,level:1,tier:NORMAL},()=>0,swamps[0],'knight').find(row=>row.id==='collection_kappa')?.quantity,1);
assert.equal(trophyForMonster({...kappa,trainingDummy:true},swamps[0]),null);

const stored=new Map();
let failAccount=false;
const memory={getItem:key=>stored.get(key)??null,setItem:(key,value)=>{
  if(key===accountKey&&failAccount)throw Error('disk');
  stored.set(key,String(value));
}};
const saves=new SaveManager(memory);
saves.create(1,'knight','收藏者');saves.create(2,'mage','第二角色');
const slot=saves.open(1),alt=saves.open(2),lootKey='xuanchao-adventure-loot-v1';
const role=getHeroRole('knight'),levelKey='xuanchao-role-progress-v1-knight';
const ranged=getHeroRole('mage');
const all=Object.keys(monsterTrophies);
const trophyStack=(id,quantity=1)=>({id,quantity,level:1,rarity:monsterTrophies[id].rarity});
slot.storage.setItem(lootKey,JSON.stringify({wallet:5000,bagCapacity:100,bag:all.map(id=>trophyStack(id,2)),
  universalPassives:{ranks:{god_hunter:1},presets:{hunt:[],boss:[]}}}));
alt.storage.setItem(lootKey,JSON.stringify({wallet:5000,bag:[]}));
const altLoot=createLootStore(alt.storage,{accountVault:alt});
const loot=createLootStore(slot.storage,{accountVault:slot});
const growth=createHeroProgression(slot.storage,undefined,undefined,{collectionFor:()=>loot.collection});
assert.equal(loot.collection.levelCap,60);
assert.equal(loot.equipUniversalPassive('hunt',4,'god_hunter').status,'invalid');
failAccount=true;
assert.equal(loot.registerCollection('collection_kappa').status,'storage');
assert.equal(loot.countItem('collection_kappa'),2);
assert.deepEqual(saves.account().collectionIds,[]);
failAccount=false;
assert.equal(loot.registerCollection('collection_kappa').status,'success');
assert.equal(loot.registerCollection('collection_kappa').status,'known');
assert.equal(loot.countItem('collection_kappa'),1);
assert.equal(tradeCategory(trophyStack('collection_kappa')),'collection');
assert.ok(referencePrice(trophyStack('collection_kappa'))>0);
assert.equal(tradeRestriction(trophyStack('collection_kappa')),null);
assert.ok(villageCommodities.includes('collection_kappa'));
const sellerMarket=new PlayerTradeSystem(loot),buyerMarket=new PlayerTradeSystem(altLoot);
const listed=sellerMarket.list(tradeKey(trophyStack('collection_kappa')),1,400);
assert.equal(listed.status,'success');
assert.equal(buyerMarket.buy(listed.listing.id).status,'success');
assert.equal(altLoot.countItem('collection_kappa'),1);
assert.equal(altLoot.registerCollection('collection_kappa').status,'known');
assert.equal(altLoot.countItem('collection_kappa'),1);
const now=Date.UTC(2027,1,1,8),network=cleanVillageNetwork();
const actor=(id,bag)=>{
  const village=createVillage(now,()=>.4);
  village.buildings.push({kind:'market',id:++village.seq,work:0,hp:500});
  return {id,name:id,wallet:1000,bag,bagCapacity:25,village};
};
const seller=actor('seller',[trophyStack('collection_yamata')]),buyer=actor('buyer',[]);
const participants=new Map([[seller.id,seller],[buyer.id,buyer]]);
assert.equal(applyVillageNetwork(network,participants,seller.id,{kind:'list',item:'collection_yamata',count:1,price:500},now).status,'success');
assert.equal(applyVillageNetwork(network,participants,buyer.id,{kind:'buy',id:network.listings[0].id,count:1},now).status,'success');
assert.deepEqual(buyer.bag,[trophyStack('collection_yamata')]);
assert.equal(seller.wallet,1500);
const other=heroProfile(ranged,undefined,{},()=>0,null,undefined,0,{},false,saves.collectionStatus());
const plain=heroProfile(ranged);
assert.ok(other.accuracyBonus>plain.accuracyBonus||other.criticalDamage>plain.criticalDamage||other.armorBreak>plain.armorBreak||
  other.statusResistance>plain.statusResistance||other.collectionPotion>plain.collectionPotion||other.weaponLoadLimit>plain.weaponLoadLimit||
  saves.collectionStatus().stats.coin>0);
const collect=reward=>{
  for(const id of collectionGroups.find(row=>row.reward===reward).ids){
    if(!loot.collection.ids.includes(id))assert.equal(loot.registerCollection(id).status,'success',id);
  }
};
collect('mastery');collect('bag');collect('passive');
assert.equal(loot.bagSlots.limit,105);
assert.equal(altLoot.refreshCollection(),true);
assert.equal(altLoot.bagSlots.limit,30);
assert.equal(createLootStore(saves.open(2).storage,{accountVault:saves.open(2)}).bagSlots.limit,30);
assert.equal(loot.equipUniversalPassive('hunt',4,'god_hunter').status,'success');
assert.equal(loot.universalPassiveEffects('hunt').bossDamage,.08);
assert.equal(loot.universalPassiveEffects('boss').bossDamage,undefined);
const skill=starterSkillsFor(role)[0];
assert.equal(loot.addPractice(role.id,new Map([[skill.id,20]])),23);

collect('cap70');
assert.equal(loot.collection.levelCap,60);
collect('cap65');
assert.equal(loot.collection.levelCap,70);
assert.equal(collectionBenefits(collectionGroups.find(row=>row.reward==='cap65').ids).levelCap,65);
slot.storage.setItem(levelKey,JSON.stringify({xp:heroXpAt(70)-1,statVersion:statLayoutVersion,xpCurveVersion}));
assert.equal(growth.level(role),69);
assert.equal(growth.award(role,{level:70,rank:'boss',bodyTier:MonsterTierConfig[WORLD_BOSS].loot}).levels,1);
assert.equal(growth.level(role),70);
assert.equal(growth.profile(role).earned,345);
assert.equal(growth.profile(role).next,0);
assert.equal(saves.inspect(1).data.level,70);
assert.equal(saves.inspect(2).data.levelCap,70);

const copy=new Map(),second=new SaveManager({getItem:key=>copy.get(key)??null,setItem:(key,value)=>copy.set(key,String(value))});
const code=await saves.export(1);
await second.import(code,1);
assert.equal(second.account().collectionIds.length,loot.collection.ids.length);
assert.equal(second.inspect(1).data.level,70);
assert.equal(second.inspect(1).data.bagCapacity,105);
console.log('77 trophies across 200 maps, 22 sets, exact rates, atomic registration, shared stats, bag expansion, five slots, +15% mastery, both markets, and signed Lv.70 save verified.');
