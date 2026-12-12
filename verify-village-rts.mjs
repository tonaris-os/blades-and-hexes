import assert from 'node:assert/strict';
import { advanceVillage,canPlaceVillageBuilding,cleanVillage,createVillage,villageOrder,villagePopulation,villageBuildingMax,
  consumeVillageRations,villageMorale,villageRaidsUnlocked,villageRaidUnlockText } from './map-village-rts.js';
import { chargeDuration,chargeCooldown,charging,formationMitigation,fortificationBonus } from './map-village-tactics.js';
import { advanceVillageWar } from './map-village-network.js';
import { resourceNodes,villageAges,villageBuildings,villageCampaigns,villageCaps,villageSize,villageUnits } from './map-village-rts-data.js';
import { createLootStore } from './map-loot.js';
import { getTome } from './map-universal-tomes.js';
import { createLayout } from './map-layout.js';
import { getRegion,mainTown,regions } from './map-world.js';
import { createCombat } from './map-combat.js';
import { createBossRegistry } from './map-bosses.js';
import { findPath } from './map-path.js';
import { SaveManager } from './map-save.js';
import { villageGuide } from './map-village-guide.js';

const start=1_800_000_000_000;
const begin=()=>createVillage(start,()=>.37);
const order=(state,type,options={})=>villageOrder(state,{type,...options},5000);
const second=(state,time)=>advanceVillage(state,start+time*1000);
const sign=(state,kind,index=0)=>{
  const def=villageUnits[kind];
  return {id:++state.seq,kind,x:62+index%3,y:64+index%4,hp:Math.round(def.hp*(1+state.age*.08)),step:0,order:'patrol'};
};
function erected(state,kind,index=0){
  const building={id:++state.seq,kind,x:63+index%5*3,y:46+Math.floor(index/5)*4,
    hp:villageBuildings[kind].hp,work:0,queue:[]};
  state.buildings.push(building);return building;
}
const treasury={food:5000,wood:5000,gold:5000,stone:5000};

{
const roster=begin();
roster.resources={...treasury};
const barracks=erected(roster,'barracks'),stable=erected(roster,'stable',2),range=erected(roster,'range',3);
const elites={akazonae:stable,teppo:range,legionary:barracks,jaguar_warrior:barracks,war_chariot:stable};
roster.age=2;
for(const [kind,building] of Object.entries(elites))
  assert.equal(order(roster,'train',{kind,id:building.id}),'locked');
roster.age=3;
for(const [kind,building] of Object.entries(elites))
  assert.equal(order(roster,'train',{kind,id:building.id}),'success');
assert.equal(order(roster,'train',{kind:'scout',id:stable.id}),'cap','elite units share their family capacity');
assert.equal(villageUnits.akazonae.speed,4.4);
assert.equal(formationMitigation({kind:'legionary'},'siege',true),.6);
assert.equal(formationMitigation({kind:'legionary'},'ranged',false),1);
assert.equal(fortificationBonus({kind:'jaguar_warrior'},'gate'),1.6);
assert.equal(fortificationBonus({kind:'jaguar_warrior'},'center'),1);
const drill=begin(),stamp=drill.time;
const trooper=sign(drill,'akazonae');
drill.units.push(trooper);
drill.campaign={site:'shogun',ids:[trooper.id],started:stamp,gate:340,towers:[130,130],center:390,guards:[]};
assert.equal(order(drill,'charge'),'success');
assert.equal(order(drill,'charge'),'chargeCooldown');
assert.ok(charging(cleanVillage(drill,start),stamp+chargeDuration-1));
assert.ok(!charging(drill,stamp+chargeDuration));
drill.time+=chargeCooldown;
assert.equal(order(drill,'charge'),'success');
const side=(kind,hp=800)=>({army:[{kind,hp,id:1,level:1}],hero:{hp:800,power:30},age:3,
  gate:800,tower:0,center:800,target:'structure',resources:{food:900}});
const war={at:stamp,end:stamp+1800,tick:stamp+32,sides:{attack:side('akazonae'),defend:side('legionary')},result:null};
war.sides.attack.chargeAt=war.tick;
advanceVillageWar(war,(war.tick+1)*1000);
assert.ok(war.sides.attack.army[0].chargeAdvance>0);
assert.equal(war.sides.attack.army[0].chargeHitAt,war.sides.attack.chargeAt);
assert.ok(war.impacts.some(impact=>impact.kind==='flame-charge'));
assert.ok(war.sides.defend.army[0].fracturedUntil>war.tick);
}

const tutorial=begin(),next=()=>villageGuide(tutorial,5000);
assert.deepEqual([next().stage,next().tab],['wood','workers']);
assert.equal(order(tutorial,'job',{id:2,kind:'wood'}),'success');
assert.deepEqual([next().stage,next().tab],['house',null]);
tutorial.resources={...treasury};
assert.equal(next().kind,'house');
assert.equal(order(tutorial,'build',{kind:'house',x:64,y:65,worker:2}),'success');
assert.equal(next().tab,null,'The guide must wait until the house is finished');
second(tutorial,30);
assert.equal(next().kind,'mill');
erected(tutorial,'mill',2);
assert.equal(next().kind,'barracks');
const tutorialBarracks=erected(tutorial,'barracks',3);
assert.equal(next().tab,'overview');
assert.equal(order(tutorial,'age'),'success');
assert.equal(next().tab,null);
second(tutorial,65);
assert.equal(next().kind,'mint');
erected(tutorial,'mint',1);
assert.equal(next().tab,'train');
assert.equal(order(tutorial,'train',{kind:'militia',id:tutorialBarracks.id}),'success');
assert.equal(next().tab,null);
second(tutorial,84);
assert.equal(next(),null);
assert.equal(tutorial.onboardingComplete,true);
tutorial.units=tutorial.units.filter(unit=>unit.kind==='villager');
assert.equal(villageGuide(cleanVillage(tutorial,start+84_000),5000),null);

const repair=begin(),repairCenter=repair.buildings[0];
repairCenter.hp-=18;repair.resources={food:0,wood:2,gold:0,stone:1};
assert.equal(order(repair,'job',{id:2,kind:'build'}),'success');
second(repair,30);
assert.equal(repairCenter.hp,villageBuildingMax(repairCenter,0)-12);
assert.deepEqual(repair.resources,{food:0,wood:1,gold:0,stone:0});
repair.resources.stone=2;second(repair,45);
assert.equal(repairCenter.hp,villageBuildingMax(repairCenter,0)-6);
assert.equal(repair.units[0].job,'build');
const damagedWall=erected(repair,'wall');
repairCenter.hp=villageBuildingMax(repairCenter,0);damagedWall.hp-=6;
repair.resources.wood=1;second(repair,75);
assert.equal(damagedWall.hp,villageBuildingMax(damagedWall,0));
const sustained=begin(),hungry=begin();
for(const state of [sustained,hungry]){
  const u=sign(state,'militia');
  Object.assign(u,{hp:20,order:'hold',combatAt:state.time});
  state.units.push(u);
}
sustained.resources.food=3;
second(sustained,5);assert.equal(sustained.units[1].hp,20);
second(sustained,12);assert.ok(sustained.units[1].hp>20);
second(hungry,12);assert.equal(hungry.units[1].hp,20);
second(sustained,120);assert.equal(sustained.resources.food,2);
assert.equal(consumeVillageRations({resources:{food:1},rationTicks:119},1),false);
assert.deepEqual(villageMorale(false),{attack:.85,incoming:1});
assert.equal(villageMorale(true).attack,1.10);

const original=begin(),harbor=createLayout(mainTown),steward=harbor.npcs.find(npc=>npc.id==='steward');
assert.ok(steward&&findPath(harbor,mainTown.spawn,steward.approach));
assert.deepEqual(original.buildings.map(row=>row.kind),['center']);
assert.equal(original.units.length,1);
assert.deepEqual(original.resources,{food:0,wood:0,gold:0,stone:0});
assert.equal(order(original,'train',{id:1,kind:'villager'}),'cap');
assert.equal(order(original,'build',{kind:'house',x:64,y:65}),'funds');
assert.equal(order(original,'job',{id:2,kind:'wood'}),'success');
second(original,35);
assert.ok(original.resources.wood>=35);
assert.ok(resourceNodes.some(n=>n.kind==='wood'));
assert.equal(canPlaceVillageBuilding(original,'house',60,60),false);
assert.equal(order(original,'job',{id:2,kind:'stone'}),'success');
second(original,59);
assert.equal(order(original,'build',{kind:'house',x:64,y:65,worker:2}),'success');
assert.equal(original.buildings[1].work,12);
second(original,80);
assert.equal(original.buildings[1].work,0);
assert.equal(villagePopulation(original).villagerLimit,3);
assert.equal(villagePopulation(original).dailyTax,6);
assert.equal(villagePopulation(original).prosperity,1);
assert.equal(order(original,'job',{id:2,kind:'food'}),'success');
const serialized=structuredClone(original);
second(original,124);
const loaded=cleanVillage(serialized,start+124_000);
second(loaded,124);
assert.deepEqual(loaded.resources,original.resources);
assert.ok(loaded.resources.food>=40);
assert.equal(order(loaded,'train',{id:1,kind:'villager'}),'success');
second(loaded,145);
assert.equal(villagePopulation(loaded).villagers,2);
assert.equal(villagePopulation(loaded).queuedVillagers,0);

const levels=begin();levels.resources={...treasury};
levels.nextRaid+=3600;
assert.equal(order(levels,'age'),'locked');
for(const [index,kind] of ['house','mill','barracks','range','stable','mine','workshop','tower','gate'].entries())erected(levels,kind,index);
for(let i=1;i<4;i++){
  assert.equal(order(levels,'age'),'success');
  second(levels,levels.time-start/1000+villageAges[i].seconds);
  assert.equal(levels.age,i);
}
assert.ok(levels.buildings.find(b=>b.kind==='gate').hp>villageBuildings.gate.hp);
const barracks=levels.buildings.find(b=>b.kind==='barracks');
assert.equal(order(levels,'train',{id:barracks.id,kind:'militia'}),'success');
second(levels,levels.time-start/1000+20);
const newRecruit=levels.units.find(u=>u.kind==='militia');
assert.equal(newRecruit.order,'patrol');
assert.equal(order(levels,'upgrade',{ids:[newRecruit.id]}),'success');
assert.equal(newRecruit.kind,'sword');
assert.equal(villageSize,160);
const frontier=begin();frontier.resources={...treasury};
assert.ok(canPlaceVillageBuilding(frontier,'house',129,128));
assert.equal(order(frontier,'build',{kind:'house',x:129,y:128,worker:2}),'success');
assert.ok(cleanVillage(frontier,start).buildings.some(b=>b.kind==='house'&&b.x===129&&b.y===128));
assert.ok(!canPlaceVillageBuilding(frontier,'house',160,128));

const capacity=begin();capacity.age=3;capacity.buildings[0].level=5;capacity.resources={...treasury};
const barr=erected(capacity,'barracks');
for(let i=0;i<4;i++)assert.equal(order(capacity,'train',{id:barr.id,kind:'militia'}),'success');
assert.equal(order(capacity,'train',{id:barr.id,kind:'militia'}),'cap');
assert.equal(villagePopulation(capacity).villagerLimit,1);
assert.equal(order(capacity,'train',{id:1,kind:'villager'}),'cap');
const house=erected(capacity,'house',1);house.level=5;
assert.equal(villagePopulation(capacity).villagerLimit,6);
assert.equal(villagePopulation(capacity).dailyTax,30);
assert.equal(villagePopulation(capacity).prosperity,5);
assert.equal(order(capacity,'train',{id:1,kind:'villager'}),'success');
assert.equal(order(capacity,'train',{id:barr.id,kind:'militia'}),'cap');
barr.level=5;
for(const [index,kind] of ['range','stable','workshop'].entries())erected(capacity,kind,index+2).level=5;
assert.equal(villagePopulation(capacity).armyLimit,50);
for(const [kind,count] of [['militia',16],['bow',15],['scout',10],['ram',4]]){
  for(let i=0;i<count;i++)capacity.units.push(sign(capacity,kind,i));
}
const workshop=capacity.buildings.find(b=>b.kind==='workshop');
assert.equal(order(capacity,'train',{id:barr.id,kind:'militia'}),'cap');
assert.equal(order(capacity,'train',{id:workshop.id,kind:'ram'}),'success');
assert.equal(order(capacity,'train',{id:workshop.id,kind:'ram'}),'cap');

for(const [age,level] of [[0,1],[1,4],[2,8],[3,7]]){
  const peaceful=begin();peaceful.age=age;peaceful.buildings[0].level=level;
  peaceful.nextRaid=peaceful.time+1;
  for(let i=0;i<3;i++)erected(peaceful,'tower',i);
  second(peaceful,300);
  assert.equal(villageRaidsUnlocked(peaceful),false);
  assert.equal(peaceful.nextRaid,0);
  assert.equal(peaceful.raid,null);
  assert.equal(peaceful.wilds.length,8);
  assert.ok(peaceful.wilds.every(unit=>Math.hypot(unit.x-60,unit.y-60)>18));
}
const unlocking=begin();unlocking.age=3;unlocking.buildings[0].level=7;unlocking.resources={...treasury};
assert.equal(order(unlocking,'reinforce',{id:1}),'success');
assert.ok(villageRaidsUnlocked(unlocking)&&unlocking.raidUnlockNoticePending);
assert.equal(unlocking.raidUnlockedAt,unlocking.time);
assert.ok(unlocking.nextRaid>=unlocking.time+7200);
assert.equal(unlocking.log.filter(row=>row.text===villageRaidUnlockText).length,1);
const restoredUnlock=cleanVillage(unlocking,start);
assert.equal(restoredUnlock.nextRaid,unlocking.nextRaid);
assert.equal(restoredUnlock.raidUnlockNoticePending,true);
const legacyRaid={kind:'raiders',units:[{id:77,kind:'raider',hp:40,x:58,y:28}]};
const legacyPeace=cleanVillage({...unlocking,age:2,raid:legacyRaid},start);
assert.equal(legacyPeace.raid,null);
assert.equal(legacyPeace.nextRaid,0);
assert.equal(legacyPeace.raidUnlockNoticePending,false);
const future=start+72*3_600_000;
const eligibleLegacy=cleanVillage({...unlocking,raidUnlockedAt:undefined,raidUnlockNoticePending:undefined},future);
assert.equal(eligibleLegacy.raidUnlockedAt,future/1000);
const firstScheduledRaid=eligibleLegacy.nextRaid;
advanceVillage(eligibleLegacy,future,10);
assert.equal(eligibleLegacy.nextRaid,firstScheduledRaid);
assert.equal(eligibleLegacy.raid,null);
const aging=begin();aging.age=2;aging.buildings[0].level=8;
aging.buildings[0].queue.push({kind:'age',age:3,work:1});
second(aging,1);
assert.equal(aging.raidUnlockedAt,aging.time);
assert.equal(aging.raidUnlockNoticePending,true);

const patrol=begin();patrol.age=3;patrol.buildings[0].level=8;
for(let i=0;i<4;i++)erected(patrol,'tower',i);
patrol.units.push(...Array.from({length:18},(_,i)=>sign(patrol,'knight',i)));
second(patrol,1);
patrol.nextRaid=patrol.time+1;
second(patrol,2);
assert.ok(patrol.raid?.units.length>=3);
const marching=patrol.units.at(-1).x;
second(patrol,90);
assert.equal(patrol.raid,null);
assert.notEqual(patrol.units.at(-1).x,marching);
assert.equal(patrol.losses,0);

for(const [site,def] of Object.entries(villageCampaigns)){
  const state=begin();state.age=3;
  const types=[...Array(6).fill('trebuchet'),...Array(10).fill('paladin'),...Array(8).fill('crossbow'),...Array(6).fill('sword')];
  state.units.push(...types.map((kind,i)=>sign(state,kind,i)));
  const ids=state.units.filter(u=>u.kind!=='villager').map(u=>u.id);
  assert.equal(order(state,'siege',{kind:site,ids:ids.slice(6)}),'siege');
  assert.equal(order(state,'siege',{kind:site,ids}),'success');
  order(state,'focus',{kind:'center'});
  for(let i=1;i<90&&state.campaign;i++){
    second(state,i);
    if(state.campaign?.gate||state.campaign?.towers.some(Boolean))assert.equal(state.campaign.center,def.center);
  }
  assert.equal(state.campaign,null);
  assert.deepEqual(state.victories,[site]);
  assert.equal(state.resources.gold,def.resources.gold);
  assert.equal(state.rewards.length,1);
  assert.ok(state.units.some(u=>u.order==='patrol'));
  assert.ok(getTome(def.page));
}
const earlyFailure=begin();earlyFailure.age=2;
earlyFailure.units.push(sign(earlyFailure,'ram'),sign(earlyFailure,'militia'),sign(earlyFailure,'militia'));
assert.equal(order(earlyFailure,'siege',{kind:'shogun',ids:earlyFailure.units.slice(1).map(u=>u.id)}),'success');
earlyFailure.units.filter(u=>u.order==='expedition').forEach(u=>{u.hp=0;});
second(earlyFailure,220);
assert.equal(earlyFailure.campaign,null);
assert.equal(earlyFailure.raid,null);
assert.equal(earlyFailure.losses,0);
const failure=begin();failure.age=3;failure.buildings[0].level=8;
failure.units.push(sign(failure,'ram'),sign(failure,'militia'),sign(failure,'militia'));
assert.equal(order(failure,'siege',{kind:'shogun',ids:failure.units.slice(1).map(u=>u.id)}),'success');
failure.units.filter(u=>u.order==='expedition').forEach(u=>{u.hp=0;});
second(failure,1);
assert.equal(failure.losses,0);
assert.equal(failure.raid.kind,'counter');
assert.ok(failure.buildings[0].hp>0);
second(failure,220);
assert.equal(failure.losses,1);
assert.equal(failure.age,0);
assert.deepEqual(failure.resources,{food:0,wood:0,gold:0,stone:0});
assert.equal(failure.units.length,1);
assert.equal(failure.buildings.length,1);
assert.match(failure.lastEvent.text,/城鎮中心已被夷為平地/);

const storage=()=>{
  const rows=new Map();
  return {getItem:key=>rows.get(key)??null,setItem:(key,value)=>rows.set(key,String(value))};
};
const registry=createBossRegistry(storage(),{now:()=>start,random:()=>.42,worldRegions:regions});
const bossMap=getRegion('pantheon-012'),bossLayout=createLayout(bossMap);
const bossCombat=createCombat(bossMap,bossLayout,0,registry,null,undefined,undefined,null,{random:()=>0});
bossCombat.observeCarriageTravel(bossMap.spawn,1);
const nearbyBoss=bossCombat.units.find(unit=>unit.tier==='MAP_BOSS');
const closeToBoss=[{x:nearbyBoss.x+1,y:nearbyBoss.y},{x:nearbyBoss.x-1,y:nearbyBoss.y},
  {x:nearbyBoss.x,y:nearbyBoss.y+1},{x:nearbyBoss.x,y:nearbyBoss.y-1}]
  .find(p=>!bossLayout.getCell(p.x,p.y).blocked&&!bossLayout.isSafeArea(p.x,p.y));
assert.equal(bossCombat.villageEntryLock(closeToBoss,false),null);
bossCombat.attack(closeToBoss,500,nearbyBoss);
bossCombat.update(930,closeToBoss);
assert.equal(bossCombat.villageEntryLock(closeToBoss,false),'boss');

const fieldMap=getRegion('core-bamboo'),fieldLayout=createLayout(fieldMap);
const fieldCombat=createCombat(fieldMap,fieldLayout,0,registry);
fieldCombat.observeCarriageTravel(fieldMap.spawn,1);
const threat=fieldCombat.units.find(unit=>unit.aggro!==false&&!fieldLayout.isSafeArea(unit.x,unit.y));
const fieldPosition={x:threat.x,y:threat.y};
fieldCombat.update(500,fieldPosition);
assert.equal(fieldCombat.villageEntryLock(fieldPosition,true),'red');
assert.equal(fieldCombat.villageEntryLock(fieldPosition,false),null);

const rows=storage(),now=start+900_000,saves=new SaveManager(rows,{now:()=>now});
saves.create(1,'knight','領地測試');
saves.create(2,'mage','另一座領地');
const session=saves.open(1);
session.bind(()=>({currentZoneId:getRegion('core-bamboo').id,gridX:45,gridY:44}));
session.commitVillage({...failure,rewards:[{id:'siege-1800000000-5',site:'roman'}],victories:['roman']});
const before=session.data,loot=createLootStore(session.storage,{accountVault:session,gearLevelAt:()=>1});
const setItem=rows.setItem;
rows.setItem=(key,value)=>{if(key==='xuanchao-account-v1')throw Error('storage');setItem(key,value);};
assert.equal(loot.claimVillageReward('siege-1800000000-5').status,'storage');
assert.equal(loot.countItem('village_siege_cache'),0);
assert.equal(session.data.villageRTS.rewards.length,1);
rows.setItem=setItem;
assert.equal(loot.claimVillageReward('siege-1800000000-5').status,'success');
assert.equal(loot.claimVillageReward('siege-1800000000-5').status,'invalid');
assert.equal(loot.openVillageCache('knight').gear.rarity,'rare');
assert.equal(loot.countItem('enchant_dust'),6);
assert.deepEqual([session.data.level,session.data.exp,session.data.equippedItems,session.data.currentZoneId],
  [before.level,before.exp,before.equippedItems,before.currentZoneId]);
assert.deepEqual(saves.open(2).data.villageRTS,session.data.villageRTS);
const envelope=await saves.export(1);
const imported=new SaveManager(storage(),{now:()=>now});
await imported.import(envelope,1);
assert.deepEqual(imported.open(1).data.villageRTS,session.data.villageRTS);
console.log('RTS founding, transport NPC, 4 resources and ages, 6/50 quotas, patrol raids, three staged sieges, durable collapse and atomic RPG rewards passed.');
