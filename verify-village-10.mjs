import assert from 'node:assert/strict';
import { SaveManager,accountKey } from './map-save.js';
import { ancientHeroes,ancientCanFight,ancientCooldownMs,cleanAncientState,ancientOrder,settleAncient } from './map-ancient-heroes.js';
import { villageBuildingUpgrade,villageOrder,advanceVillage,createVillage,villageMonsterRange,villageCenterLevel,
  villageUnitStats,villageSafePoint,decorateVillageSoldier } from './map-village-rts.js';
import { villageBuildings } from './map-village-rts-data.js';
import { changeSoldierLoyalty,soldierDeserts,soldierFactors,tickSoldierLoyalty } from './map-village-honor.js';
import { changeEstate,villageRebuildCooldownMs } from './map-village-estate.js';
import { cleanVillageNetwork } from './map-village-network.js';
import { BalanceSandboxManager,makeTestTargets } from './map-balance-sandbox.js';
import { getHeroRole } from './map-hero-roles.js';
import { createCombat } from './map-combat.js';

const start=Date.UTC(2027,1,5),lootKey='xuanchao-adventure-loot-v1',slotKey=id=>'xuanchao-save-slot-v2:'+id;
const entries=new Map();let now=start,reject=false;
const storage={getItem:key=>entries.get(key)??null,setItem(key,value){if(reject&&key===accountKey)throw Error('write rejected');entries.set(key,value);}};
const manager=new SaveManager(storage,{now:()=>now});
for(const [slot,name] of [[1,'北港'],[2,'南港'],[3,'東港']])manager.create(slot,'knight',name);
for(const [slot,age] of [[1,1],[2,3]]){
  const row=JSON.parse(entries.get(slotKey(slot))),legacy=createVillage(start);
  legacy.age=age;
  legacy.version=2;
  if(slot===2)legacy.buildings.push({id:7,kind:'blacksmith',level:5,hp:180,x:54,y:56,work:0,queue:[]});
  storage.setItem(slotKey(slot),JSON.stringify({...row,version:'0.9.0',saveVersion:12,villageRTS:legacy}));
}
const first=manager.open(1),second=manager.open(2);
assert.equal(first.data.villageRTS.age,3);
assert.equal(villageCenterLevel(first.data.villageRTS),5);
assert.equal(manager.account().villageEstate.archives.length,1);
assert.equal(first.villageOwner,second.villageOwner);
assert.deepEqual(first.data.villageRTS,second.data.villageRTS);
first.storage.setItem(lootKey,JSON.stringify({wallet:25000,bag:[]}));
const beforeSale=await manager.export(1);
assert.equal(first.villageNetworkCommand({kind:'estate-buy',to:'caravan-1'}).status,'owned');
assert.equal(first.ancientCommand({kind:'summon',id:'ancient-1'}).status,'success');
second.syncVillageFromNetwork();
assert.equal(second.ancient.hero.id,'ancient-1');
assert.equal(second.ancientCommand({kind:'summon',id:'ancient-2'}).status,'owned');
assert.equal(first.villageNetworkCommand({kind:'estate-list',price:2101}).status,'success');
now+=95_000;
reject=true;
assert.throws(()=>first.villageNetworkCommand({kind:'estate-auto'}),/write rejected/);
assert.ok(first.data.villageRTS);
assert.equal(first.data.gold,25000);
assert.equal(first.data.villageRebuildCooldownUntil,0);
reject=false;
const sale=first.villageNetworkCommand({kind:'estate-auto'});
assert.equal(sale.status,'success');assert.equal(sale.receipt.tax,106);
assert.equal(first.data.gold,26995);
assert.equal(first.data.villageRTS,null);
const rebuildAt=now+432_000_000;
assert.equal(villageRebuildCooldownMs,432_000_000);
assert.equal(first.data.villageRebuildCooldownUntil,rebuildAt);
assert.throws(()=>second.commitVillage(createVillage(now)),/領地已更新/);
second.syncVillageFromNetwork();
assert.equal(second.data.villageRTS,null);
assert.equal(second.ancient.hero.id,'ancient-1');
assert.equal(second.data.villageRebuildCooldownUntil,rebuildAt);
assert.equal(manager.inspect(3).data.villageRebuildCooldownUntil,rebuildAt);
assert.throws(()=>second.commitVillage(createVillage(now)),/冷卻中/);
assert.equal(first.villageNetworkCommand({kind:'estate-buy',to:'caravan-1'}).status,'cooldown');
assert.equal(first.villageNetworkCommand({kind:'visit',to:'caravan-1',move:'enter'}).status,'success');
assert.equal(first.villageNetworkCommand({kind:'buy',id:'caravan:academy_rune',count:1,market:'caravan-1'}).status,'success');
assert.ok(first.data.inventoryItems.some(item=>item.id==='academy_rune'));
const soldBackup=await manager.export(1);
const code=JSON.parse(atob(soldBackup));
const payload=JSON.parse(Buffer.from(code.payload,'base64').toString('utf8'));
assert.equal(payload.villageRebuildCooldownUntil,rebuildAt);
payload.villageRebuildCooldownUntil=0;
const altered=btoa(JSON.stringify({...code,payload:Buffer.from(JSON.stringify(payload)).toString('base64')}));
await assert.rejects(manager.previewImport(altered,1),/校驗碼不符/);
const imported=new Map(),freshManager=new SaveManager({
  getItem:key=>imported.get(key)??null,setItem:(key,value)=>imported.set(key,value),
},{now:()=>now});
await freshManager.import(soldBackup,1);
const fresh=freshManager.open(1);
assert.equal(fresh.data.villageRebuildCooldownUntil,rebuildAt);
assert.throws(()=>fresh.commitVillage(createVillage(now)),/冷卻中/);
const initialized=new Map(),initializedManager=new SaveManager({
  getItem:key=>initialized.get(key)??null,setItem:(key,value)=>initialized.set(key,value),
},{now:()=>now});
initializedManager.create(2,'knight','另一個角色');
const initializedSlot=initializedManager.open(2);
assert.equal(initializedSlot.data.villageRebuildCooldownUntil,0);
await initializedManager.import(soldBackup,1);
initializedSlot.syncVillageFromNetwork();
assert.equal(initializedSlot.data.villageRebuildCooldownUntil,rebuildAt);
assert.throws(()=>initializedSlot.commitVillage(createVillage(now)),/冷卻中/);
await manager.import(beforeSale,4);
const restored=manager.open(4);
assert.equal(restored.data.villageRTS,null);
assert.equal(restored.data.villageRebuildCooldownUntil,rebuildAt);
assert.throws(()=>restored.commitVillage(createVillage(now)),/冷卻中/);
now=rebuildAt-1;
assert.throws(()=>fresh.commitVillage(createVillage(now)),/冷卻中/);
assert.equal(first.villageNetworkCommand({kind:'estate-buy',to:'caravan-1'}).status,'cooldown');
now=rebuildAt;
assert.equal(fresh.commitVillage(createVillage(now)),true);
assert.equal(villageCenterLevel(fresh.data.villageRTS),1);
const peer=first.villageDirectory().actors.find(row=>row.id===sale.receipt.buyer);
assert.equal(peer.village.buildings.find(b=>b.kind==='blacksmith').level,5);
const purchased=first.villageNetworkCommand({kind:'estate-buy',to:'caravan-1'});
assert.equal(purchased.status,'success');
assert.ok(first.data.villageRTS.units.length>1);
assert.equal(first.ancient.hero.id,'ancient-1');
assert.equal(first.villageNetworkCommand({kind:'estate-buy',to:'caravan-2'}).status,'owned');
second.syncVillageFromNetwork();
assert.deepEqual(second.data.villageRTS,first.data.villageRTS);
assert.equal(first.ancientBattle('ancient-1',{hp:-9999}),true);
assert.equal(first.ancient.hero,null);
assert.equal(first.ancient.readyAt,now+ancientCooldownMs);
second.syncVillageFromNetwork();
assert.equal(second.ancientCommand({kind:'summon',id:'ancient-3'}).status,'cooldown');
const copy=new SaveManager({getItem:()=>null,setItem(){throw Error('read only');}},{now:()=>now});
assert.equal(first.data.version,'1.0.0');
const packet=await copy.previewImport(await manager.export(1),1);
assert.equal(packet.accountAncient.readyAt,now+ancientCooldownMs);
assert.ok(packet.villageRTS);
now+=ancientCooldownMs;
assert.equal(first.ancientCommand({kind:'summon',id:'ancient-3'}).status,'success');

assert.equal(ancientHeroes.length,200);
assert.equal(new Set(ancientHeroes.map(hero=>hero.name)).size,200);
for(const civilization of new Set(ancientHeroes.map(hero=>hero.civilization))){
  assert.equal(ancientHeroes.filter(hero=>hero.civilization===civilization).length,50);
}
for(const rank of ['normal','elite'])assert.equal(ancientCanFight({rank}),true);
for(const rank of ['small','grand','world','boss'])assert.equal(ancientCanFight({rank}),false);
assert.equal(ancientCanFight({rank:'elite',master:{rank:'boss'}}),false);
const role=getHeroRole('knight'), {region,layout}=new BalanceSandboxManager({role,level:20,fit:'epic'}).arena;
const companion=cleanAncientState({hero:{id:'ancient-1',xp:5000}});
const position=region.spawn;
const makeTargets=rank=>makeTestTargets('dummy',layout,position,{x:1,y:0},20)
  .map(target=>({...target,rank,tier:undefined,bossTier:undefined,trainingDummy:false,aggro:false}));
for(const rank of ['normal','elite','small','grand','world']){
  const game=createCombat(region,layout,0,null,null,role,undefined,null,{sandbox:{targets:makeTargets(rank),rules:{invincible:true}},
    ancientField:{read:()=>companion,write:()=>true},random:()=>.99});
  game.update(0,position);
  const initial=game.units[0].hp;
  for(let t=100;t<2200;t+=100)game.update(t,position);
  if(['normal','elite'].includes(rank))assert.ok(game.units[0].hp<initial);
  else {assert.equal(game.units[0].hp,initial);assert.equal(game.ancientWaiting,true);}
}
const deserter=cleanAncientState();
ancientOrder(deserter,{kind:'summon',id:'ancient-4'},0,now);
deserter.hero.loyalty=29;
assert.ok(settleAncient(deserter,now));
assert.equal(deserter.reason,'desertion');
assert.equal(deserter.readyAt,now+ancientCooldownMs);

const village=createVillage(now,()=>.42);
village.age=3;
village.resources={food:1000,wood:2e5,stone:2e5,gold:0};
const barracks={id:++village.seq,kind:'barracks',x:55,y:55,work:0,queue:[],hp:175};
village.buildings.push(barracks);
assert.equal(villageBuildingUpgrade(village,barracks).locked,'center');
assert.deepEqual(villageMonsterRange(village),[3,5]);
for(let i=1;i<10;i++){
  assert.equal(villageOrder(village,{type:'reinforce',id:1}),'success');
  assert.equal(villageOrder(village,{type:'reinforce',id:barracks.id}),'success');
}
assert.equal(villageOrder(village,{type:'reinforce',id:1}),'locked');
assert.equal(villageOrder(village,{type:'reinforce',id:barracks.id}),'locked');
assert.deepEqual(villageMonsterRange(village),[50,58]);
advanceVillage(village,now+1000);
assert.equal(village.wilds.length,8);
assert.ok(village.wilds.every(u=>u.monsterLevel>=50&&u.monsterLevel<=58&&!villageSafePoint(u)));
const soldier={id:++village.seq,kind:'sword',hp:80,level:4,x:60,y:63,order:'hold',step:0,loyalty:70,merit:60,medal:0};
village.units.push(soldier);
assert.equal(decorateVillageSoldier(village,soldier.id,44,village.time).status,'funds');
assert.equal(decorateVillageSoldier(village,soldier.id,1000,village.time).status,'success');
assert.equal(soldier.loyalty,85);
assert.equal(soldierFactors(soldier).critical,.05);
assert.ok(soldierFactors(soldier).attack>1.12);
changeSoldierLoyalty(soldier,-60);
assert.ok(soldierFactors(soldier).defense<1);
soldier.hp=1;
assert.ok(Array.from({length:100},(_,i)=>i).some(i=>soldierDeserts(soldier,villageUnitStats(soldier).hp,i)));
tickSoldierLoyalty(soldier,false,1000);
tickSoldierLoyalty(soldier,false,1600);
assert.equal(soldier.loyalty,22);
changeSoldierLoyalty(soldier,65);
soldier.hp=110;
village.raid={kind:'demons',units:[{id:++village.seq,kind:'demon',monsterLevel:50,x:60,y:64,hp:4}]};
const offline={ancient:cleanAncientState({hero:{id:'ancient-1'}}),offline:true};
advanceVillage(village,now+4000,10,null,offline);
assert.ok(village.defenseReport?.offline);
assert.ok(village.rewards.some(r=>r.site==='defense'));
assert.ok(offline.ancient.hero.merit>0);
assert.equal(village.buildings[0].hp>villageBuildings.center.hp,true);

const network=cleanVillageNetwork();
const player={id:'seller',wallet:11,village},buyer={id:'buyer',wallet:5000,village:null};
const actors=new Map([[player.id,player],[buyer.id,buyer]]);
assert.equal(changeEstate(network,actors,'seller',{kind:'estate-list',price:4000},now).status,'success');
assert.equal(changeEstate(network,actors,'buyer',{kind:'estate-buy',to:'seller'},now).status,'success');
assert.equal(player.village,null);assert.equal(buyer.village,village);
assert.equal(player.wallet,3811);assert.equal(buyer.wallet,1000);
assert.equal(player.villageRebuildCooldownUntil,now+villageRebuildCooldownMs);
assert.equal(changeEstate(network,actors,'buyer',{kind:'estate-buy',to:'seller'},now).status,'owned');
console.log('Account village migration, atomic estate sales, five-day rebuild cooldown, signed transfers, loyalty, heroes and offline defense verified.');
