import assert from 'node:assert/strict';
import { CarriageSystem,encounterChance,planCarriageRoute } from './map-carriage-system.js';
import { carriageStationIds,cleanStations,linkedCarriageStations,stationFare } from './map-carriage-stations.js';
import { boardingRule,branchEntries,departureAt,transportModes,transportStops,vehicleRoutes } from './map-transport-routes.js';
import { getRegion,mainTown } from './map-world.js';
import { createLayout } from './map-layout.js';
import { findPath } from './map-path.js';
import { routeThroughPortals,ReturnChannel,transportNavigation,planAutoNavigation } from './map-zone-manager.js';
import { worldMapId } from './map-world-regions.js';
import { createLootStore,rollLoot } from './map-loot.js';
import { SaveManager } from './map-save.js';
import { createCombat } from './map-combat.js';
import { shopOffers } from './map-shop.js';
import { canonicalRespawnPoint } from './map-sanctuary.js';

const layouts=new Map();
function layoutAt(region){
  if(!layouts.has(region.id))layouts.set(region.id,createLayout(region));
  return layouts.get(region.id);
}
const harbor=mainTown.id, east=branchEntries[0], europe=branchEntries[1], america=branchEntries[2];
const qualified={alignment:100,level:25}, red={alignment:-1,level:60};
assert.deepEqual(transportNavigation(harbor,worldMapId(12),getRegion,qualified),
  {kind:'ship',from:harbor,to:east,npcId:'transport-ship'});
assert.deepEqual(transportNavigation(europe,worldMapId(102),getRegion,qualified),
  {kind:'ship',from:europe,to:harbor,npcId:'transport-ship'});
assert.equal(transportNavigation(harbor,america,getRegion,qualified).kind,'airship');
assert.equal(transportNavigation(harbor,america,getRegion,{level:24}),null);
assert.equal(transportNavigation(harbor,america,getRegion,{level:24,pass:true}).kind,'airship');
assert.equal(transportNavigation(harbor,east,getRegion,red),null);
assert.ok(routeThroughPortals(harbor,east,getRegion).every(leg=>leg.gate.mode==='landbridge'));
assert.equal(transportNavigation(east,worldMapId(8),getRegion,qualified,[worldMapId(10)]).kind,'carriage');
assert.equal(transportNavigation(east,worldMapId(8),getRegion,qualified,[]),null);
const pilot=(from,to,{traveler=qualified,wallet=500,known=[],failed=new Set()}={})=>
  planAutoNavigation(from,to,getRegion,{wallet,known,failed,rule:ride=>boardingRule(ride.kind,ride.to,traveler)});
assert.equal(pilot(harbor,worldMapId(12)).ride?.kind,'ship');
assert.equal(pilot(east,worldMapId(9),{known:[worldMapId(10)]}).ride?.to,worldMapId(10));
assert.equal(pilot(east,worldMapId(9)).gate?.to,worldMapId(2));
assert.equal(pilot(harbor,east,{traveler:red}).gate?.mode,'landbridge');
assert.equal(pilot(harbor,east,{wallet:49}).gate?.mode,'landbridge');
assert.equal(pilot(harbor,east,{wallet:89,failed:new Set(['ship/'+harbor+'/'+east])}).gate?.mode,'landbridge');
assert.equal(pilot(harbor,america).ride?.kind,'airship');
assert.equal(boardingRule('ship',east,red),'red');
assert.equal(boardingRule('airship',harbor,red),'red');
assert.equal(boardingRule('smuggler',america,red),'');
assert.equal(boardingRule('airship',america,{level:24}),'permit');
assert.equal(boardingRule('airship',harbor,{level:1}),'');
assert.equal(boardingRule('airship',america,{level:1,pass:true}),'');
assert.equal(departureAt(120001),240000);
assert.equal(encounterChance,.20);
assert.equal(transportModes.ship.chance,.15);
assert.equal(transportModes.airship.chance,.15);

assert.equal(carriageStationIds.length,24);
assert.ok(cleanStations([east]).includes(worldMapId(10)));
assert.equal(linkedCarriageStations(east).length,5);
assert.equal(stationFare(east,worldMapId(10)),15);
assert.equal(stationFare(east,worldMapId(50)),40);
assert.equal(stationFare(east,europe),0);
assert.equal(planCarriageRoute(east,europe,getRegion,layoutAt),null);
for(const id of [harbor,...branchEntries,...[2,52,102,152].map(worldMapId),...transportStops.map(stop=>stop.id)]){
  const region=getRegion(id),layout=layoutAt(region);
  for(const facility of layout.facilities){
    assert.ok(findPath(layout,region.spawn,facility.approach,()=>true,7500),id+' approach');
    assert.ok(findPath(layout,facility.approach,facility.pad,()=>true,7500),id+' boarding');
    assert.ok(!layout.getCell(facility.pad.x,facility.pad.y).blocked);
    for(const route of vehicleRoutes(id,facility.kind))
      assert.ok(layoutAt(getRegion(route.to)).facilities.some(entry=>entry.kind===facility.kind));
  }
}
const build=(random=.99)=>new CarriageSystem({world:getRegion,layoutAt,random:()=>random});
let trip=build(.01),now=0,ambush;
assert.ok(trip.start(east,worldMapId(10),now));
for(;now<200_000&&!ambush;now+=120){
  const event=trip.update(now,4);
  if(event?.type==='ambush')ambush=event;
}
assert.ok(ambush&&ambush.specs.length===3);
assert.ok(trip.ally.player.hp>0);
assert.equal(trip.resolve({alive:1,playerAlive:100,now}),null);
assert.equal(trip.resolve({alive:0,playerAlive:100,now,award:()=>assert.fail('Land escort pays at arrival')})?.type,'victory');
assert.equal(trip.current.escorted,true);
let arrival;
for(;now<200_000&&!arrival;now+=240){
  const event=trip.update(now,4);
  if(event?.type==='arrive')arrival=event;
}
assert.equal(arrival?.ride.goal.id,worldMapId(10));

trip=build(.8);
const ship=trip.startVehicle(harbor,east,'ship','scheduled',10_000,130_000);
assert.equal(trip.update(119_999),null);
assert.equal(trip.update(120_000)?.type,'depart');
assert.equal(trip.update(125_000),null);
assert.equal(ship.progress,.25);
assert.ok(trip.requestLanding());
assert.equal(trip.update(130_000)?.type,'layover');
const relay=trip.update(130_001);
assert.equal(relay.type,'dock');
assert.equal(relay.region.id,ship.route.stop);
assert.ok(getRegion(relay.region.id));
assert.equal(trip.active,false);
trip=build(.8);
const flight=trip.startVehicle(harbor,america,'airship','scheduled',0,0);
assert.equal(trip.update(750)?.type,'depart');
assert.equal(trip.update(8750)?.type,'layover');
assert.equal(trip.update(11750),null);
assert.equal(trip.update(19750)?.region.id,america);
assert.ok(flight.progress===1);
for(const [kind,destination] of [['ship',europe],['airship',america],['smuggler',worldMapId(52)]]){
  const from=kind==='smuggler'?worldMapId(2):harbor;
  trip=build(.01);
  const ride=trip.startVehicle(from,destination,kind,'charter',0,0);
  assert.equal(trip.update(750)?.type,'depart');
  const assault=trip.update(750+ride.duration*.35,28);
  assert.equal(assault.type,'ambush');
  const deckLayout=createLayout(ride.deck),engine=createCombat(ride.deck,deckLayout,0);
  assert.ok(assault.specs.every(mob=>mob.rank==='elite'&&!deckLayout.getCell(mob.x,mob.y).blocked));
  assert.ok(engine.startCarriageAmbush(assault.specs,trip.ally,ride.anchor,100));
  assert.equal(engine.escortRemaining,assault.specs.length);
  assert.equal(trip.resolve({alive:0,playerAlive:100,now:5000,award:()=> 'weight'}).type,'pending');
  assert.equal(trip.resolve({alive:0,playerAlive:100,now:5005,award:(id,reward)=>reward===kind?'success':'invalid'}).type,'victory');
  assert.equal(trip.escort,null);
}

const memory=new Map(),storage={getItem:key=>memory.get(key)??null,setItem:(key,value)=>memory.set(key,value),
  removeItem:key=>memory.delete(key)};
const saves=new SaveManager(storage);
saves.create(1,'knight','港灣驗證');
const session=saves.open(1);
session.storage.setItem('xuanchao-adventure-loot-v1',JSON.stringify({wallet:300,bag:[]}));
const loot=createLootStore(session.storage,{random:()=>.5,accountVault:session});
assert.equal(loot.payTravelFare(75),'success');
assert.equal(loot.payTravelFare(280),'funds');
assert.equal(loot.wallet,225);
assert.equal(loot.awardCarriageEscort('qa-carriage-1','carriage'),'success');
assert.equal(loot.awardCarriageEscort('qa-carriage-1','carriage'),'success');
assert.equal(loot.wallet,249);
assert.equal(loot.countItem('carriage_gift'),1);
assert.equal(loot.awardCarriageEscort('qa-ship-1','ship'),'success');
assert.equal(loot.countItem('sailor_cache'),1);
assert.equal(loot.openSailorCache().id,'sea_chart');
assert.equal(loot.awardCarriageEscort('qa-airship-1','airship'),'success');
assert.equal(loot.countItem('enchant_weapon'),1);
assert.ok(!rollLoot({rank:'normal',level:7},()=>0,east).some(item=>item.id==='return_scroll'));
assert.ok(rollLoot({rank:'boss',tier:'MAP_BOSS',level:12},()=>0,east).some(item=>item.id==='return_scroll'));
const sale=shopOffers({id:'merchant'},mainTown,'knight').find(offer=>offer.item.id==='return_scroll');
assert.ok(sale?.unitPrice>0);
const balance=loot.wallet;
assert.equal(loot.purchase(sale,1),'success');
assert.equal(loot.wallet,balance-sale.unitPrice);
assert.equal(loot.countItem('return_scroll'),1);
const channel=new ReturnChannel();
for(const itemId of ['return_scroll','blink_scroll']){
  channel.start({key:'qa',itemId,region:east,damage:0,at:0});
  assert.equal(channel.poll({time:1499,region:east,damage:0,living:true}),null);
  assert.equal(channel.poll({time:1500,region:east,damage:0,living:true}).itemId,itemId);
  channel.start({key:'qa',itemId,region:east,damage:0,at:0});
  assert.equal(channel.poll({time:600,region:east,damage:1,living:true}).result,'interrupted');
}
channel.start({key:'retreat',itemId:'return_scroll',region:east,damage:0,at:0,sanctuary:true});
assert.deepEqual(channel.poll({time:1500,region:east,damage:0,living:true}),
  {result:'ready',key:'retreat',itemId:'return_scroll',sanctuary:true});
const church=canonicalRespawnPoint({zoneId:europe},getRegion);
assert.equal(church.zoneId,europe);
assert.equal(layoutAt(getRegion(europe)).sanctuaryAt(church.x,church.y).name,church.churchName);
session.bind(()=>({currentZoneId:relay.region.id,gridX:relay.region.spawn.x,gridY:relay.region.spawn.y}));
session.dismissTutorial();
assert.equal(saves.inspect(1).data.currentZoneId,relay.region.id);
console.log('Verified 24 local stations, fee bounds, timed sailing, sky/sea/smuggler routes, combat encounters, docks, level/alignment, loot receipts, safe saves, and both interruptible scrolls.');
