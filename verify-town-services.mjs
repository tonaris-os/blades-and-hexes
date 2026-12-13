import assert from 'node:assert/strict';
import { SaveManager,accountKey } from './map-save.js';
import { createLootStore } from './map-loot.js';
import { EquipmentGenerator } from './map-equipment-system.js';
import { createLayout } from './map-layout.js';
import { getRegion } from './map-world.js';
import { worldMapId,capitalId } from './map-world-regions.js';
import { findPath } from './map-path.js';

for(const id of [capitalId,...[1,51,101,151].map(worldMapId)]){
  const region=getRegion(id),layout=createLayout(region);
  for(const service of ['researcher','smith']){
    const npc=layout.npcs.find(row=>row.id===service);
    assert.ok(npc,id+' '+service);
    assert.ok(layout.isSafeArea(npc.approach.x,npc.approach.y),id+' '+service);
    assert.ok(findPath(layout,region.spawn,npc.approach,()=>true),id+' '+service);
  }
  assert.ok(layout.npcs.every(row=>!['territory-guard','steward'].includes(row.id)));
}

const lootKey='xuanchao-adventure-loot-v1',slotKey='xuanchao-save-slot-v2:1';
const files=new Map(),storage={getItem:key=>files.get(key)??null,setItem:(key,value)=>files.set(key,value)};
let now=1_800_000_000_000;
const manager=new SaveManager(storage,{now:()=>now});
manager.create(1,'mage','舊領地角色');manager.create(2,'knight','同帳號角色');
const weapon=EquipmentGenerator.generate('gear_weapon_greatsword',1,'common',{role:'greatsword'});
const oldSlot=JSON.parse(storage.getItem(slotKey));
oldSlot.villageRTS={village:{units:[{kind:'villager',wage:9000}]},tickAt:1};
oldSlot.villageRebuildCooldownUntil=now+99999;
const oldLoot=JSON.parse(oldSlot.modules[lootKey]);
oldLoot.wallet=3500;
oldLoot.bag=[{id:'quest_gold_medal',rarity:'common',level:1,quantity:1},{id:'academy_rune',rarity:'common',level:1,quantity:2}];
oldSlot.modules[lootKey]=JSON.stringify(oldLoot);
storage.setItem(slotKey,JSON.stringify(oldSlot));
const {ancient,...account}=manager.account();
storage.setItem(accountKey,JSON.stringify({...account,sharedStorage:[weapon],villageNetwork:{wars:[{end:1}]},
  villageEstate:{village:{resources:{food:0},tickAt:1},ancient:{hero:{id:'ancient-1',duty:'guard',loyalty:80,merit:4,weaponUid:weapon.uid}}}}));
const session=manager.open(1);
assert.equal(session.data.gold,3500);
assert.equal(session.data.villageRTS,undefined);
assert.equal(session.ancient.hero.duty,'follow');
assert.equal(session.ancient.hero.weaponUid,weapon.uid);
assert.ok(session.ancient.hero.armament.power>0);
assert.equal(manager.open(2).ancient.hero.id,'ancient-1');
assert.equal(session.ancientCommand({kind:'award'}).status,'success');
assert.equal(manager.open(2).ancient.hero.merit,34);
const cleanAccount=JSON.parse(storage.getItem(accountKey));
assert.equal(cleanAccount.villageEstate,undefined);
assert.equal(cleanAccount.villageNetwork,undefined);
assert.equal(JSON.parse(storage.getItem(slotKey)).villageRTS,undefined);
const loot=createLootStore(session.storage,{accountVault:session,now:()=>now,roleAt:()=>'mage',researchContextAt:()=>inTown});
let inTown=false;
assert.equal(loot.countItem('quest_gold_medal'),0);
assert.equal(loot.researchPassive('mage','mage-pas-1').status,'academy');
assert.equal(loot.researchTransaction('start','temper').status,'academy');
inTown=true;
assert.equal(loot.researchPassive('mage','mage-pas-1').status,'success');
assert.equal(loot.skillProgress('mage','mage-pas-1').rank,1);
assert.equal(loot.countItem('academy_rune'),1);
now+=30*86_400_000;
assert.equal(manager.open(1).data.gold,3400);
const code=await manager.export(1),backup=await manager.previewImport(code,3);
assert.equal(backup.accountAncient.hero.id,'ancient-1');
assert.equal(backup.villageRTS,undefined);
console.log('Five safe towns, old estate and companion migration, shared armament, no offline wages, class research, and signed backup verified.');
