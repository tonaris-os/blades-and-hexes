import assert from 'node:assert/strict';
import {createLootStore,normalizeLootSave,rollLoot} from './map-loot.js';
import {lootItems} from './map-loot-catalog.js';
import {cleanTradeMarket,tradeRestriction} from './map-player-trade.js';
import {SaveManager,accountKey} from './map-save.js';
import {createHeroProgression,heroProfile} from './map-hero-progression.js';
import {getHeroRole} from './map-hero-roles.js';
import {actionTiming,skillManaCost} from './map-combat-mechanics.js';

const legacy=['god_hunter','rage_blood','weakness','treasure','strength','renewal','iron_will','divine_guard','blood_hunt','commander','alchemy','arcane_economy'];
const copies=legacy.map(id=>({id:'universal_passive_'+id,quantity:2,rarity:'rare',level:1}));
const powder=quantity=>({id:'enchant_dust',quantity,rarity:'common',level:1});
const now=Date.UTC(2026,11,13),lootKey='xuanchao-adventure-loot-v1';
const old={wallet:14,bag:[powder(2),...copies],warehouse:[copies[0]],migrationWarehouse:[copies[1]],
  ground:[{id:'retired-drop',region:'core-bamboo',x:2,y:2,fellAt:now,items:[copies[3]]}],
  universalPassives:{ranks:{god_hunter:5},presets:{hunt:['god_hunter'],boss:[]}},universalMercyUntil:now+120000};
const migrated=normalizeLootSave(old,now);
assert.deepEqual(migrated.bag,[powder(74)]);
assert.deepEqual(migrated.warehouse,[powder(6)]);
assert.deepEqual(migrated.migrationWarehouse,[powder(6)]);
assert.deepEqual(migrated.ground[0].items,[powder(6)]);
assert.equal(migrated.wallet,14);
assert.equal('universalPassives' in migrated,false);
assert.equal('universalMercyUntil' in migrated,false);
assert.deepEqual(normalizeLootSave(migrated,now),migrated);
assert.deepEqual(old.bag[0],powder(2),'normalization must leave the source untouched');

const data=new Map();
const memory={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,String(value))};
const saves=new SaveManager(memory,{now:()=>now});
memory.setItem('xuanchao-save-slot-v2:1',JSON.stringify({saveVersion:15,classId:'knight',characterName:'舊存檔',
  inventoryItems:[...copies],universalPassives:old.universalPassives,universalMercyUntil:old.universalMercyUntil}));
assert.deepEqual(saves.inspect(1).data.inventoryItems,[powder(72)]);
const session=saves.open(1);
session.storage.setItem(lootKey,JSON.stringify(old));
assert.deepEqual(saves.open(1).data.inventoryItems,[powder(74)]);
assert.equal('universalPassives' in saves.inspect(1).data,false);
memory.setItem(accountKey,JSON.stringify({sharedStorage:[powder(1),copies[2]]}));
assert.deepEqual(saves.account().sharedStorage,[powder(7)]);
const store=createLootStore(saves.open(1).storage,{accountVault:saves.open(1)});
assert.equal(store.countItem('enchant_dust'),74);
assert.equal('universalPassiveEffects' in store,false);

const role=getHeroRole('knight'),base=heroProfile(role),growth=createHeroProgression(session.storage);
assert.equal(growth.profile(role).weaponLoadLimit,base.weaponLoadLimit);
assert.equal('universalPassives' in growth.profile(role),false);
const profile={...base,universalPassives:{manaCostReduction:.25,windupReduction:.12}};
assert.equal(skillManaCost({mp:100},profile),skillManaCost({mp:100},base));
assert.equal(actionTiming({windup:1000},'guard',profile).windup,actionTiming({windup:1000},'guard',base).windup);

const listing={id:'old-listing',item:copies[0],seller:'seller',name:'旅人',at:now,total:160};
const market=cleanTradeMarket({offers:[listing],history:[{...listing,buyer:'buyer'}]});
assert.equal(market.offers.length,0);
assert.equal(market.history[0].total,160,'legacy completed-sale proceeds remain claimable');
assert.equal(tradeRestriction(copies[0]),'invalid');
memory.setItem(accountKey,JSON.stringify({sharedStorage:[powder(1)],tradeMarket:{offers:[listing,listing,{...listing,id:'sim',sim:true}]}}));
const account=saves.account();
assert.deepEqual(account.sharedStorage,[powder(7)]);
assert.equal(account.tradeMarket.offers.length,0);
memory.setItem(accountKey,JSON.stringify(account));
assert.deepEqual(saves.account().sharedStorage,[powder(7)]);
assert.ok(copies.every(item=>!Object.hasOwn(lootItems,item.id)));
for(const rank of ['small','grand','world']){
  const drops=rollLoot({rank:'boss',bodyTier:rank,level:60,family:'undead'},()=>0,'pantheon-200','knight');
  assert.ok(drops.every(item=>!item.id.startsWith('universal_passive_')));
  assert.ok(drops.some(item=>item.id.startsWith('skillbook_')));
}
console.log('Retired books converted exactly once in bags, vaults and ground drops. Legacy skill bonuses and auction listings removed.');
