import assert from 'node:assert/strict';
import { createLootStore,lootStackKey,normalizeLootSave } from './map-loot.js';
import { EquipmentGenerator,equipmentBlueprint,equipmentSets,equipmentItems,forgeCores,samuraiBladeTemplates } from './map-equipment-system.js';
import { createVillage,villageOrder } from './map-village-rts.js';
import { forgeLootPool,rollEquipmentDrops,rollForgingMaterials } from './map-loot-table-registry.js';
import { storageExpansion } from './map-storage-capacity.js';
import { lootItems,lootDropCue,lootStackSlots } from './map-loot-catalog.js';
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

const batchLocal=memory(),batchSaves=new SaveManager(batchLocal,{now:clock});
batchSaves.create(1,'knight','素材入庫');
batchSaves.create(2,'knight','倉庫領取');
const batchSession=batchSaves.open(1);
const reservedItems=[stack('red_potion',3),stack('enchant_weapon',2),stack('return_scroll',1),stack('expedition_pass'),
  {...stack('skillbook_knight-cast-1'),rarity:lootItems['skillbook_knight-cast-1'].rarity},equipment()];
const batchBag=[stack('bronze_ore',10),stack('enchant_dust',4),...reservedItems];
const vaultContents=Array.from({length:99},equipment).concat(stack('bronze_ore',95));
batchSession.commitShared({bag:batchBag,wallet:12},vaultContents,batchSession.sharedStorage.revision);
const batch=createLootStore(batchSession.storage,{accountVault:batchSession,now:clock});
const originalWrite=batchLocal.setItem;
batchLocal.setItem=(key,value)=>{if(key==='xuanchao-account-v1')throw Error('disk');originalWrite(key,value);};
assert.equal(batch.depositMaterials().status,'storage');
assert.equal(batch.countItem('bronze_ore'),10);
assert.equal(batch.warehouse.find(item=>item.id==='bronze_ore').quantity,95);
batchLocal.setItem=originalWrite;
const revision=batchSession.sharedStorage.revision;
assert.deepEqual(batch.depositMaterials(),{status:'success',moved:10,groups:1,remaining:1});
assert.equal(batchSession.sharedStorage.revision,revision+1);
assert.equal(batch.warehouse.find(item=>item.id==='bronze_ore').quantity,105);
assert.equal(batch.countItem('enchant_dust'),4);
assert.equal(batch.depositMaterials().status,'full');
const secondBatchSession=batchSaves.open(2),secondBatch=createLootStore(secondBatchSession.storage,{accountVault:secondBatchSession,now:clock});
assert.equal(secondBatch.transferWarehouse('withdraw',vaultContents[0].uid,1).status,'success');
assert.deepEqual(batch.depositMaterials(),{status:'success',moved:4,groups:1,remaining:0});
assert.equal(batch.depositMaterials().status,'empty');
const batchReload=batchSaves.open(1),batchStore=createLootStore(batchReload.storage,{accountVault:batchReload,now:clock});
assert.equal(batchStore.wallet,12);
assert.deepEqual(batchStore.bag.map(item=>item.uid??item.id),reservedItems.map(item=>item.uid??item.id));
assert.equal(secondBatch.warehouse.find(item=>item.id==='enchant_dust').quantity,4);
const singleStorage=createLootStore(null,{initialBag:[stack('hemostatic_herb',2),stack('enchant_dust',3),stack('return_scroll',1)]});
assert.deepEqual(singleStorage.depositMaterials(),{status:'success',moved:5,groups:2,remaining:0});
assert.deepEqual(singleStorage.warehouse.map(item=>item.id),['hemostatic_herb','enchant_dust']);
assert.equal(singleStorage.countItem('return_scroll'),1);

for(const zone of [mainTown,...worldBlocks.map(block=>getRegion(worldMapId(block.first)))]){
  const layout=createLayout(zone),smith=layout.npcs.find(isEquipmentSmith);
  assert.ok(smith&&findPath(layout,zone.spawn,smith.approach),zone.name);
  for(const npc of layout.npcs)assert.ok(shopOffers(npc,zone).every(({item})=>item.kind!=='material'||item.id==='expedition_pass'));
}
const smith=createLayout(mainTown).npcs.find(isEquipmentSmith);
for(const set of equipmentSets)for(const id of set.parts){
  const recipe=equipmentBlueprint(id,set.tier);
  assert.ok(recipe.fee>0&&recipe.materials.every(({id})=>lootItems[id]));
  assert.equal(recipe.materials.some(({id})=>Object.hasOwn(forgeCores,id)),set.tier>=4);
}
for(const [id,core] of Object.entries(forgeCores)){
  assert.ok(rollForgingMaterials(worldMapId(core.map),core.tier,50,()=>0).some(item=>item.id===id));
  assert.ok(!rollForgingMaterials(worldMapId(core.map),'normal',50,()=>0).some(item=>item.id===id));
  assert.ok(!rollForgingMaterials(worldMapId(core.map-1),core.tier,50,()=>0).some(item=>item.id===id));
}
const recipe=equipmentBlueprint('gear_t1_heavy_1_weapon_knight',1);
manager.create(3,'knight','村莊鐵匠');
const third=manager.open(3),land=createVillage(wall,()=>.4);
const workshop={id:3,kind:'blacksmith',x:53,y:59,hp:180,work:0,queue:[]};
land.buildings.push(workshop);
land.resources.wood=10000;land.resources.stone=10000;
third.commitVillage(land);
third.storage.setItem(lootKey,JSON.stringify({wallet:1000,bag:recipe.materials.map(({id,count})=>stack(id,count))}));
let inside=false;
const foundry=createLootStore(third.storage,{now:clock,accountVault:third,forgeContextAt:()=>inside,random:()=>0});
assert.equal(foundry.forgeEquipment(recipe.item.id,1,{npc:smith,region:mainTown}).status,'forge');
assert.equal(villageOrder(land,{type:'reinforce',id:3}),'locked');
inside=true;
assert.equal(foundry.forgeEquipment('gear_t6_knight_pve_weapon_knight',6).status,'forge');
assert.equal(foundry.purchase({item:lootItems.bronze_ore,unitPrice:1},1),'invalid');
const forged=foundry.forgeEquipment(recipe.item.id,1);
assert.equal(forged.gear.rarity,'common');
assert.equal(forged.gear.affixes.length,0);
assert.equal(foundry.wallet,1000-recipe.fee);
assert.equal(foundry.bag.length,1);
assert.equal(foundry.forgeEquipment(recipe.item.id,1).status,'materials');
land.age=3;
const townCenter=land.buildings.find(b=>b.kind==='center');
for(let level=2;level<=5;level++){
  assert.equal(villageOrder(land,{type:'reinforce',id:3}),'locked');
  assert.equal(villageOrder(land,{type:'reinforce',id:townCenter.id}),'success');
  assert.equal(townCenter.level,level);
  assert.equal(villageOrder(land,{type:'reinforce',id:3}),'success');
  assert.equal(workshop.level,level);
}
third.commitVillage(land);
const endgame=equipmentBlueprint('gear_t6_knight_pvp_weapon_knight',6);
third.storage.setItem(lootKey,JSON.stringify({wallet:endgame.fee+500,bag:endgame.materials.map(({id,count})=>stack(id,count))}));
const crafted=foundry.forgeEquipment(endgame.item.id,6);
assert.equal(crafted.gear.setId,'t6_knight_pvp');
assert.equal(crafted.gear.rarity,'mythic');
assert.equal(manager.open(3).data.villageRTS.buildings.find(b=>b.kind==='blacksmith').level,5);
assert.equal(manager.open(3).data.inventoryItems[0].setId,'t6_knight_pvp');
const bladesSaves=new SaveManager(memory(),{now:clock});
bladesSaves.create(1,'samurai','二刀鍛造');
const bladesSession=bladesSaves.open(1);
const novice=equipmentBlueprint('gear_t1_light_1_offhand_samurai',1);
const rareBlade=equipmentBlueprint('gear_t6_samurai_pve_offhand_samurai',6);
const forgeBag=[...novice.materials,...rareBlade.materials].map(({id,count})=>stack(id,count));
bladesSession.storage.setItem(lootKey,JSON.stringify({wallet:100_000,bag:forgeBag}));
let townSmith=false, villageSmith=false;
const dualForge=createLootStore(bladesSession.storage,{accountVault:bladesSession,now:clock,random:()=>.18,
  forgeContextAt:()=>villageSmith,smithContextAt:()=>townSmith});
assert.equal(dualForge.forgeEquipment(novice.item.id,1,{townSmith:true}).status,'forge');
townSmith=true;
assert.equal(dualForge.forgeEquipment(rareBlade.item.id,6,{townSmith:true}).status,'forge');
assert.equal(dualForge.forgeEquipment(novice.item.id,1,{townSmith:true}).gear.id,novice.item.id);
assert.equal(dualForge.wallet,100_000-novice.fee);
bladesSession.commitVillage(land);
villageSmith=true;
const primal=dualForge.forgeEquipment(rareBlade.item.id,6);
assert.equal(primal.gear.id,rareBlade.item.id);
assert.ok(primal.gear.mythicSkillMod);
assert.equal(bladesSaves.open(1).data.inventoryItems.find(item=>item.uuid===primal.gear.uuid).templateId,rareBlade.item.id);

for(const [tier,level,lootTier,map,quality] of [
  [1,1,'normal',1,.01],[2,10,'elite',51,.4],[3,20,'elite',75,.9],
  [4,30,'small',120,.85],[5,40,'grand',150,.93],[6,60,'world',200,.99],
]){
  const expected=samuraiBladeTemplates(tier).filter(item=>item.requiredLevel<=level);
  const pool=forgeLootPool(worldMapId(map),lootTier,'samurai',level);
  assert.deepEqual(pool.equipment,expected.map(item=>item.id));
  for(const select of [.001,.999]){
    const rolls=[0,.1,quality,select];
    const result=rollEquipmentDrops(lootTier,level,'samurai',1,()=>rolls.shift()??.999,1,worldMapId(map));
    assert.equal(result[0].id,expected.at(select<.5?0:-1).id);
    assert.equal(result[0].rarity,expected[0].rarity);
  }
}
assert.deepEqual(forgeLootPool(worldMapId(200),'normal','samurai',60).equipment,[]);
assert.deepEqual(forgeLootPool(worldMapId(200),'world','knight',60).equipment,[]);
const service=createLootStore(null,{initialWallet:500,initialBag:[{...equipment(),durability:0}]});
const worn=service.bag[0];
assert.equal(service.repairGear(worn.uid,{id:'merchant'}).status,'invalid');
assert.equal(service.repairGear(worn.uid,smith).status,'success');
assert.equal(service.bag[0].durability,100);
assert.equal(service.wallet,400);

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
const partiallyStacked=memory(), capped=memory();
for(const [memoryStorage,quantity] of [[partiallyStacked,1],[capped,Number.MAX_SAFE_INTEGER]])
  memoryStorage.setItem(lootKey,JSON.stringify({bag:[...Array.from({length:24},equipment),stack('enchant_dust',quantity)],
    filters:{gear:false,salvage:'uncommon'},ground:[drop('salvage',12,[excluded,{...equipment(),rarity:'uncommon',affixes:[]}])]}));
const withPowder=createLootStore(partiallyStacked,{now:clock}), withCappedPowder=createLootStore(capped,{now:clock});
assert.equal(withPowder.collect(field,point).items.length,2);
assert.equal(withPowder.bagSlots.used,25);
assert.ok(withPowder.countItem('enchant_dust')>1);
assert.equal(withPowder.ground(field).length,0);
assert.equal(withCappedPowder.collect(field,point).items.length,0);
assert.equal(withCappedPowder.ground(field)[0].items.length,2);
const merchantBook=Object.values(lootItems).find(item=>item.role==='mage'&&item.bookTier==='basic');
const bossBook=Object.values(lootItems).find(item=>item.role==='mage'&&item.bookTier==='advanced');
const bookStack=(book,quantity=1)=>({id:book.id,rarity:book.rarity,level:book.level,quantity});
const bookGround=[drop('manuals',10,[bookStack(merchantBook,4),bookStack(bossBook)])];
const bookSave=memory();
bookSave.setItem(lootKey,JSON.stringify({bag:[...Array.from({length:23},equipment),stack('universal_skill_page',98)],
  filters:{offClassBooks:false,supplies:false},ground:bookGround}));
const manualLoot=createLootStore(bookSave,{now:clock,roleAt:()=> 'knight'});
assert.equal(manualLoot.collect(field,point).full,true);
assert.equal(manualLoot.bagSlots.used,25);
assert.equal(manualLoot.countItem('universal_skill_page'),102);
assert.equal(manualLoot.countItem(merchantBook.id),0);
assert.equal(manualLoot.ground(field)[0].items[0].id,bossBook.id);
assert.equal(manualLoot.transferWarehouse('deposit',lootStackKey(stack('universal_skill_page')),4).status,'success');
assert.equal(manualLoot.collect(field,point).full,false);
assert.equal(manualLoot.countItem(bossBook.id),1);
assert.equal(manualLoot.filters.offClassBooks,false);
assert.equal(createLootStore(memory(),{now:clock}).filters.offClassBooks,true);
assert.equal(lootStackSlots(bookStack(merchantBook,200)),3);
assert.equal(lootStackSlots(stack('enchant_armor',100)),2);
assert.equal(lootDropCue(stack('enchant_weapon')),'lootScroll');
assert.equal(lootDropCue(bookStack(bossBook)),'lootBook');
const cappedBag=normalizeLootSave({bag:[...Array.from({length:24},equipment),bookStack(merchantBook,140)]},wall);
assert.equal(cappedBag.bag.at(-1).quantity,99);
assert.equal(cappedBag.migrationWarehouse[0].quantity,41);
const potionStorage=memory();
potionStorage.setItem(lootKey,JSON.stringify({bag:[...Array.from({length:24},equipment),stack('red_potion',2)],
  ground:[drop('merge',12,[stack('red_potion',3),stack('blue_potion',2)])]}));
const merge=createLootStore(potionStorage,{now:clock});
const collected=merge.collect(field,point);
assert.equal(merge.bagSlots.used,25);
assert.equal(merge.countItem('red_potion'),5);
assert.equal(collected.full,true);
assert.deepEqual(merge.ground(field).flatMap(row=>row.items),[stack('blue_potion',2)]);
wall=t0+60_000;assert.equal(receiver.ground(field).length,0);
assert.equal(normalizeLootSave(JSON.parse(world.getItem(lootKey)),wall).ground.length,0);
assert.ok(!receiver.bag.some(item=>lootStackKey(item)===lootStackKey(excluded)));
console.log('Six blueprint tiers at five smiths, exclusive monster materials, full-bag currency and salvage, 60-second retention, stepped expansion and lossless migration verified.');
