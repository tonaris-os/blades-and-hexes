import assert from 'node:assert/strict';
import { createLootStore,lootStackKey,normalizeLootSave } from './map-loot.js';
import { EquipmentGenerator,equipmentBlueprint,equipmentItems,forgeCores,forgeRarity } from './map-equipment-system.js';
import { rollForgingMaterials } from './map-loot-table-registry.js';
import { storageExpansion } from './map-storage-capacity.js';
import { lootItems } from './map-loot-catalog.js';
import { getRegion,mainTown } from './map-world.js';
import { worldBlocks,worldMapId } from './map-world-regions.js';
import { createLayout } from './map-layout.js';
import { findPath } from './map-path.js';
import { isEquipmentSmith } from './map-npc-system.js';
import { SaveManager } from './map-save.js';
import { shopOffers } from './map-shop.js';

const memory=()=>{
  const rows=new Map();
  return {getItem:key=>rows.get(key)??null,setItem:(key,value)=>rows.set(key,String(value))};
};
const stack=(id,quantity=1)=>({id,quantity,rarity:'common',level:1});
const equipment=()=>EquipmentGenerator.generate('gear_weapon_knight',1,'uncommon',{random:()=>.5});
const lootKey='xuanchao-adventure-loot-v1';
let wall=1000;
const clock=()=>wall;
const store=createLootStore(memory(),{now:clock,initialWallet:1_000_000});
assert.deepEqual(store.bagSlots,{used:0,limit:25});
assert.equal(store.expandStorage('bag',6,25).status,'invalid');
assert.equal(store.expandStorage('bag',5,25).cost,2500);
assert.equal(store.expandStorage('bag',5,25).status,'stale');
assert.equal(store.expandStorage('bag',1,30).cost,500);
assert.equal(storageExpansion('bag',48,5).cost,7000);
assert.equal(storageExpansion('bag',78,5).cost,28000);
assert.equal(storageExpansion('bag',118,5).cost,91000);
assert.equal(storageExpansion('bag',158,5).cost,230000);
assert.equal(storageExpansion('bag',199,5),null);
assert.equal(storageExpansion('bag',199,1).limit,200);
assert.equal(storageExpansion('warehouse',1450,50).limit,1500);
assert.equal(storageExpansion('warehouse',1500,1),null);

const local=memory(),manager=new SaveManager(local,{now:clock});
manager.create(1,'knight','舊旅人');
manager.create(2,'knight','倉庫分身');
const gear=Array.from({length:33},equipment);
const {uid,uuid}=gear.at(-1);
const original=manager.open(1);
original.storage.setItem(lootKey,JSON.stringify({wallet:100_000,bag:gear,equipped:{knight:{weapon:uid}}}));
const revised=manager.open(1),loot=createLootStore(revised.storage,{accountVault:revised,now:clock});
assert.deepEqual(loot.bagSlots,{used:25,limit:25});
assert.equal(loot.migrationWarehouse.length,8);
assert.equal(loot.gear('knight').weapon.uuid,uuid);
assert.equal(new Set([...loot.bag,...loot.migrationWarehouse].map(item=>item.uuid)).size,33);
assert.equal(loot.transferWarehouse('migration',loot.migrationWarehouse[0].uid,1).status,'capacity');
const reserved=loot.migrationWarehouse[0].uuid;
assert.equal(loot.expandStorage('bag',1,25).status,'success');
assert.equal(loot.transferWarehouse('migration',reserved,1).status,'success');
assert.equal(manager.open(1).data.migrationWarehouse.length,7);
assert.equal(loot.warehouseSize,100);
const safeWrite=local.setItem;
local.setItem=(key,value)=>{if(key==='xuanchao-account-v1')throw Error('disk');safeWrite(key,value);};
const coins=loot.wallet;
assert.equal(loot.expandStorage('warehouse',50,100).status,'storage');
assert.equal(loot.wallet,coins);
assert.equal(manager.account().warehouseCapacity,100);
local.setItem=safeWrite;
assert.equal(loot.expandStorage('warehouse',50,100).status,'success');
assert.equal(manager.account().warehouseCapacity,150);
assert.equal(loot.transferWarehouse('deposit',reserved,1).status,'success');
const other=manager.open(2),shared=createLootStore(other.storage,{accountVault:other,now:clock});
assert.equal(shared.warehouseSize,150);
assert.equal(shared.transferWarehouse('withdraw',reserved,1).status,'success');
assert.equal(shared.bag.find(item=>item.uid===reserved).uuid,reserved);
assert.equal(manager.open(2).data.bagCapacity,25);
assert.equal(manager.account().warehouseCapacity,150);

for(const zone of [mainTown,...worldBlocks.map(block=>getRegion(worldMapId(block.first)))]){
  const layout=createLayout(zone),smith=layout.npcs.find(isEquipmentSmith);
  assert.ok(smith&&findPath(layout,zone.spawn,smith.approach),zone.name);
  for(const npc of layout.npcs)assert.ok(shopOffers(npc,zone).every(({item})=>item.kind!=='material'||item.id==='expedition_pass'));
}
const smith=createLayout(mainTown).npcs.find(isEquipmentSmith);
for(const tier of [1,2,3,4,5,6])for(const gear of Object.values(equipmentItems)){
  const recipe=equipmentBlueprint(gear.id,tier);
  assert.ok(recipe.fee>0&&recipe.materials.every(({id})=>lootItems[id]));
  assert.equal(recipe.materials.some(({id})=>Object.hasOwn(forgeCores,id)),tier>=4);
}
for(const [id,core] of Object.entries(forgeCores)){
  assert.ok(rollForgingMaterials(worldMapId(core.map),core.tier,50,()=>0).some(item=>item.id===id));
  assert.ok(!rollForgingMaterials(worldMapId(core.map),'normal',50,()=>0).some(item=>item.id===id));
  assert.ok(!rollForgingMaterials(worldMapId(core.map-1),core.tier,50,()=>0).some(item=>item.id===id));
}
assert.deepEqual([0,.02,.2,.8].map(forgeRarity),['legendary','epic','rare','uncommon']);
const recipe=equipmentBlueprint('gear_weapon_knight',1);
const foundry=createLootStore(memory(),{now:clock,initialWallet:1000,initialBag:recipe.materials.map(({id,count})=>stack(id,count)),random:()=>0});
assert.equal(foundry.forgeEquipment(recipe.item.id,1).status,'invalid');
assert.equal(foundry.forgeEquipment(recipe.item.id,1,{npc:smith,region:getRegion('core-bamboo')}).status,'invalid');
assert.equal(foundry.purchase({item:lootItems.bronze_ore,unitPrice:1},1),'invalid');
const forged=foundry.forgeEquipment(recipe.item.id,1,{npc:smith,region:mainTown});
assert.equal(forged.gear.rarity,'legendary');
assert.equal(forged.gear.affixes.length,4);
assert.equal(foundry.wallet,1000-recipe.fee);
assert.equal(foundry.bag.length,1);
assert.equal(foundry.forgeEquipment(recipe.item.id,1,{npc:smith,region:mainTown}).status,'materials');

const field='core-bamboo',point={x:10,y:10},t0=wall;
const drop=(id,x,items)=>({id,region:field,x,y:10,fellAt:t0,items});
const world=memory(),blocked=equipment(),excluded={...equipment(),rarity:'common',affixes:[]};
world.setItem(lootKey,JSON.stringify({wallet:10_000,automatic:false,bag:Array.from({length:25},equipment),
  filters:{gear:false,materials:true,salvage:'common'},ground:[
    drop('near',22,[stack('tide_coin',12),stack('bronze_ore',3),excluded]),
    drop('far',23,[stack('tide_coin',5)]),drop('filtered',20,[blocked]),
  ]}));
const receiver=createLootStore(world,{now:clock});
wall+=599;assert.equal(receiver.collect(field,point).items.length,0);
wall++;const full=receiver.collect(field,point);
assert.deepEqual(full.items,[stack('tide_coin',12)]);
assert.equal(full.full,true);
assert.equal(receiver.ground(field).flatMap(row=>row.items).length,4);
assert.equal(receiver.expandStorage('bag',5,25).status,'success');
const picked=receiver.collect(field,point);
assert.equal(receiver.countItem('bronze_ore'),3);
assert.ok(receiver.countItem('enchant_dust')>0);
assert.equal(picked.flights.length,2);
assert.equal(receiver.ground(field).flatMap(row=>row.items).length,2);
wall=t0+60_000;assert.equal(receiver.ground(field).length,0);
assert.equal(normalizeLootSave(JSON.parse(world.getItem(lootKey)),wall).ground.length,0);
assert.ok(!receiver.bag.some(item=>lootStackKey(item)===lootStackKey(excluded)));
console.log('Six blueprint tiers at five smiths, exclusive monster materials, full-bag currency and salvage, 60-second retention, stepped expansion and lossless migration verified.');
