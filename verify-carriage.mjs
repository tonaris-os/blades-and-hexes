import assert from 'node:assert/strict';
import { CarriageSystem,encounterChance,planCarriageRoute,vehicleMotion } from './map-carriage-system.js';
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
assert.equal(transportNavigation(east,worldMapId(12),getRegion,qualified,[worldMapId(10)]).kind,'carriage');
assert.equal(transportNavigation(east,worldMapId(12),getRegion,qualified,[]),null);
const pilot=(from,to,{traveler=qualified,wallet=500,known=[],failed=new Set()}={})=>
  planAutoNavigation(from,to,getRegion,{wallet,known,failed,rule:ride=>boardingRule(ride.kind,ride.to,traveler)});
assert.equal(pilot(harbor,worldMapId(12)).ride?.kind,'ship');
assert.equal(pilot(east,worldMapId(20),{known:[worldMapId(20)]}).ride?.to,worldMapId(20));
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
const visualShip={kind:'ship',mode:'ride',deck:{},motionOrigin:100,progress:.25,duration:20000};
const boatMotion=vehicleMotion(visualShip,650);
assert.ok(Math.abs(boatMotion.bob)>0&&Math.abs(boatMotion.bob)<=3.1);
assert.equal(boatMotion.wake,1);
assert.equal(boatMotion.travel,5000);
assert.equal(vehicleMotion({...visualShip,mode:'layover'},650).wake,0);
assert.equal(vehicleMotion({...visualShip,kind:'airship'},650).wake,0);
assert.deepEqual(vehicleMotion(visualShip,0),{bob:0,wake:0,travel:0});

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
console.log('Verified 24 local stations, fares, moving and moored effects, sky/sea/smuggler routes, combat encounters, docks, loot receipts and both interruptible scrolls.');

if(process.argv.includes('--browser')){
  const {productionBrowser}=await import('./qa-production-browser.mjs');
  const {browser,page,assets,origin,errors}=await productionBrowser({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  try{
    await page.clock.setFixedTime(new Date('2026-12-08T04:00:00Z'));
    await page.addInitScript(()=>{
      Math.random=()=>.82;
      window.vesselLayers=[];
      const drawImage=CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
        if(this.canvas.id==='scene'&&image instanceof OffscreenCanvas&&image.width===536&&image.height===407){
          const matrix=this.getTransform();
          window.vesselLayers.push({x:matrix.e,y:matrix.f,scale:matrix.a});
          if(window.vesselLayers.length>120)window.vesselLayers.shift();
        }
        return drawImage.call(this,image,...args);
      };
    });
    await page.goto(origin);
    await page.evaluate(async assets=>{
      const {SaveManager}=await import(assets+'map-save.js');
      const {mainTown}=await import(assets+'map-world.js');
      const {createLayout}=await import(assets+'map-layout.js');
      const saves=new SaveManager(localStorage),layout=createLayout(mainTown);
      for(const [slot,kind] of [[1,'ship'],[2,'airship']]){
        saves.create(slot,'knight',kind==='ship'?'帆船驗收':'飛船驗收');
        const session=saves.open(slot),facility=layout.facilities.find(value=>value.kind===kind);
        session.bind(()=>({currentZoneId:mainTown.id,gridX:facility.approach.x,gridY:facility.approach.y}));
        session.storage.setItem('xuanchao-adventure-loot-v1',JSON.stringify({wallet:350,bag:[
          {id:'expedition_pass',rarity:'common',level:1,quantity:1},
        ]}));
        session.dismissTutorial();
      }
    },assets);
    for(const [slot,kind,expected,board] of [[1,'ship','遠洋三桅帆船','#travel-charter'],[2,'airship','煉金秘術飛船','#travel-board']]){
      await page.goto(origin+'/play/transport-'+kind+'#play-'+slot);
      await page.waitForFunction(()=>document.getElementById('region-name').textContent.includes('潮汐港鎮'));
      await page.locator('#hud-drawer-toggle').tap();
      await page.locator('.hud-navigation summary').tap();
      await page.locator('#exit-select').selectOption('npc-transport-'+kind);
      await page.locator('#route-exit').tap();
      await page.locator('#carriage-dialog[open]').waitFor();
      await page.locator(board).tap();
      await page.waitForFunction(name=>document.getElementById('region-name').textContent===name,expected);
      await page.waitForFunction(()=>document.getElementById('travel-progress').value>.10);
      const framing=await page.evaluate(()=>{
        const {width,height}=document.getElementById('scene');
        const layers=window.vesselLayers.filter(layer=>layer.scale>.5);
        const last=layers.at(-1),previous=layers.at(-2);
        return {width,height,last,previous,animated:new Set(layers.map(layer=>layer.y.toFixed(2))).size>2};
      });
      const {width,height,last,previous,animated}=framing;
      assert.ok(last&&previous&&animated,JSON.stringify(framing));
      assert.deepEqual(last,previous,'Hull and foreground rail share the projected anchor');
      assert.ok(last.x-245*last.scale>=0&&last.x+260*last.scale<=width);
      assert.ok(last.y-220*last.scale>=0&&last.y+165*last.scale<=height);
      if(process.env.XUANCHAO_TRANSPORT_QA)await page.locator('.game').screenshot({path:process.env.XUANCHAO_TRANSPORT_QA+'-'+kind+'.png'});
    }
    assert.deepEqual(errors,[]);
    console.log('Mobile sea and air travel rendered synchronized hull and foreground rails inside the viewport.');
  }finally{await browser.close();}
}
