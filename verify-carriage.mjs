import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { CarriageSystem,planCarriageRoute,carriageLanding,expressDuration } from './map-carriage-system.js';
import { carriageStationIds,stationFare } from './map-carriage-stations.js';
import { getRegion } from './map-world.js';
import { createLayout } from './map-layout.js';
import { findPath,canStep } from './map-path.js';
import { SaveManager } from './map-save.js';
import { createLootStore } from './map-loot.js';
import { createCombat } from './map-combat.js';
import { EquipmentGenerator } from './map-equipment-system.js';
import { heroXpAt } from './map-hero-progression.js';

const [harbor,bamboo,crypt,lava,abyss]=carriageStationIds;
const opts={world:getRegion,layoutAt:createLayout};
for(const from of carriageStationIds){
  const map=getRegion(from), layout=createLayout(map), station=layout.station;
  assert.equal(station.carter.name,'老車輪');
  assert.ok(findPath(layout,map.spawn,station.approach));
  for(const at of [station.pad,station.post,station.approach])assert.equal(layout.isSafeArea(at.x,at.y),true);
  if(from!==harbor)assert.equal(layout.isSafeArea(map.spawn.x,map.spawn.y),false);
  for(const to of carriageStationIds){
    if(to===from)continue;
    const legs=planCarriageRoute(from,to,getRegion,createLayout);
    assert.equal(legs.length,Math.abs(carriageStationIds.indexOf(from)-carriageStationIds.indexOf(to))+1);
    assert.ok(legs.every(leg=>leg.path.every((point,i)=>{
      const last=leg.path[i-1]??leg.start;
      return canStep(leg.layout,last.x,last.y,point.x,point.y)&&Math.hypot(point.x-last.x,point.y-last.y)<=Math.SQRT2;
    })));
    const run=new CarriageSystem({...opts,random:()=>.01});
    assert.ok(run.start(from,to,0).event,'Every trip has an outdoor stretch eligible for ambush');
  }
}
const keys=new Map();
let fail=false;
const storage={getItem:key=>keys.get(key)??null,setItem(key,value){if(fail)throw Error('quota');keys.set(key,value);},
  removeItem:key=>keys.delete(key),get length(){return keys.size;},key:i=>[...keys.keys()][i]};
const saves=new SaveManager(storage,{now:()=>1000000});
saves.create(1,'taoist','山霧');saves.create(2,'mage','沉冥');
const session=saves.open(1), lootKey='xuanchao-adventure-loot-v1';
session.storage.setItem(lootKey,JSON.stringify({wallet:100,bag:[]}));
const loot=createLootStore(session.storage,{accountVault:session,random:()=>.51});
assert.equal(loot.payCarriageFare(3,bamboo,{x:15,y:49}),'locked');
assert.equal(loot.unlockStation(bamboo),'success');
assert.equal(loot.unlockStation(bamboo),'known');
assert.deepEqual(saves.inspect(1).data.unlockedStations,[bamboo]);
assert.deepEqual(saves.inspect(2).data.unlockedStations,[]);
const landing=createLayout(getRegion(bamboo)).station.approach, savedBefore=saves.raw(1);
fail=true;
assert.equal(loot.payCarriageFare(3,bamboo,landing),'storage');
assert.equal(loot.wallet,100);assert.equal(saves.raw(1),savedBefore);
fail=false;
assert.equal(loot.payCarriageFare(stationFare(harbor,bamboo),bamboo,landing),'success');
assert.equal(saves.inspect(1).data.gold,100-stationFare(harbor,bamboo));
assert.equal(saves.inspect(1).data.currentZoneId,bamboo);
assert.equal(saves.inspect(1).data.gridX,landing.x);
assert.equal(saves.inspect(1).data.gridY,landing.y);
const trip=new CarriageSystem({...opts,random:()=>.25});
assert.equal(trip.beginExpress(harbor,bamboo,500).until,500+expressDuration);
assert.equal(trip.update(1699),null);
assert.equal(trip.update(1700).type,'express');
let rolls=0;
trip.random=()=>{rolls++;return .25;};
assert.equal(trip.start(harbor,abyss,0).event,null);
const crossed=[];
for(let now=25;trip.active&&now<120000;now+=25){
  const action=trip.update(now,20);
  if(action?.type==='cross')crossed.push(action.leg.region.id);
  if(action?.type==='arrive')assert.deepEqual(action.at,action.ride.legs.at(-1).layout.station.approach);
}
assert.deepEqual(crossed,[bamboo,crypt,lava,abyss]);assert.equal(rolls,1);
assert.equal(trip.active,false);
const run=new CarriageSystem({...opts,random:()=>.01});run.start(harbor,bamboo,0);
let event,now=0;
while(!event&&now<30000){
  now+=30;
  const step=run.update(now,50);
  if(step?.type==='ambush')event=step;
}
assert.ok(event);
const {leg,ride,specs}=event;
assert.equal(specs.length,3);assert.ok(specs.every(mob=>mob.name==='荒野劫匪'&&mob.level===15));
const player=carriageLanding(leg.layout,ride.position,leg.region.portals,specs,at=>!leg.layout.isSafeArea(at.x,at.y));
assert.ok(player&&findPath(leg.layout,ride.position,player));
const engine=createCombat(leg.region,leg.layout,now,null,null,undefined,undefined,null,{alliesAt:()=>run.ally?[run.ally]:[],random:()=>.5});
engine.update(now,player);
assert.equal(engine.startCarriageAmbush(specs,run.ally,player,now),true);
assert.equal(engine.escortRemaining,specs.length);
assert.ok(engine.units.filter(mob=>mob.escortBandit).every(mob=>mob.ai.threat.has(ride.cart.id)));
for(let time=now;time<now+85000&&ride.cart.hp>0;time+=65)engine.update(time,player);
assert.equal(ride.cart.hp,0,'Actual enemy attacks destroy the unprotected carriage');
assert.equal(run.resolve({alive:specs.length,playerAlive:true,award:()=>{throw Error('rewards on failure');},now}).type,'failure');
engine.clearCarriageAmbush(now);assert.equal(engine.escortRemaining,0);
const winning=new CarriageSystem({...opts,random:()=>.01});
winning.start(crypt,lava,0);
for(let i=0;i<2000&&!winning.escort;i++)winning.update(i*30,32);
assert.ok(winning.escort);
const award=id=>loot.awardCarriageEscort(id), victoryId=winning.escort.id;
assert.equal(winning.resolve({alive:0,playerAlive:true,award:()=> 'storage',now:5000}).type,'pending');
assert.equal(winning.resolve({alive:0,playerAlive:true,award,now:5001}).type,'victory');
assert.equal(award(victoryId),'success');assert.equal(loot.countItem('carriage_gift'),1);
const reloaded=saves.open(1), restored=createLootStore(reloaded.storage,{accountVault:reloaded,random:()=>.51});
assert.equal(restored.awardCarriageEscort(victoryId),'success');assert.equal(restored.countItem('carriage_gift'),1);
assert.equal(restored.openCarriageGift().id,'enchant_dust');assert.equal(restored.countItem('carriage_gift'),0);
console.log('Five safe stations, 20 A* itineraries, exact fare and destination commit, exploration save, chance threshold, damage and destruction, victory continuation and reward receipts verified.');

if(process.argv.includes('--browser')){
  const {chromium}=createRequire(import.meta.url)('C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright');
  const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  try{
    const url=new URL('./玄潮群島-角色大廳試玩.html',import.meta.url).href, errors=[];
    async function scenario(random,{role='mage',start=harbor,at=null}={}){
      const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
      const page=await context.newPage();
      page.setDefaultTimeout(19000);
      page.on('pageerror',error=>{console.error(error.message);errors.push(error.message);});
      await page.addInitScript(result=>{Math.random=()=>result;},random);
      await page.goto(url);
      const tap=(selector)=>page.locator(selector).tap();
      await tap('#title-start');await tap('#roster-import');
      await page.locator('#save-import-slot').selectOption('1');
      const approach=at??createLayout(getRegion(start)).station.approach;
      const staff={...EquipmentGenerator.generate('gear_weapon_'+role,50,'mythic'),enchant:15};
      const bag=[staff,{id:'red_potion',level:1,rarity:'common',quantity:12},{id:'blue_potion',level:1,rarity:'common',quantity:12}];
      const code={saveVersion:7,classId:role,characterName:'驛路測試',exp:heroXpAt(50),gold:500,tutorialSeen:true,
        currentZoneId:start,gridX:approach.x,gridY:approach.y,baseStats:{int:90,vit:34,dex:25},inventoryItems:bag,equippedItems:{weapon:staff}};
      await page.locator('#save-code').fill(Buffer.from(JSON.stringify(code)).toString('base64'));
      await tap('#save-import');await tap('#save-transfer button[aria-label="關閉存檔備份"]');
      await tap('[data-slot="1"] .slot-card');
      await page.waitForFunction(name=>document.querySelector('#region-name')?.textContent===name,getRegion(start).name);
      const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('xuanchao-save-slot-v2:1')));
      const walkUnlock=async id=>{
        const start=await page.locator('#coordinates').textContent();
        await page.evaluate(()=>document.activeElement?.blur());
        await page.keyboard.down('w');await page.keyboard.down('a');
        await page.waitForTimeout(255);await page.keyboard.up('w');await page.keyboard.up('a');
        try{await page.waitForFunction(zone=>JSON.parse(localStorage.getItem('xuanchao-save-slot-v2:1')).unlockedStations.includes(zone),id,{timeout:7000});}
        catch(error){console.error({id,start,end:await page.locator('#coordinates').textContent(),notice:await page.locator('#carriage-notice').textContent(),mode:await page.locator('.game').getAttribute('data-carriage'),open:await page.locator('dialog[open]').count(),save:await save()});throw error;}
      };
      async function open(){
        const route=page.locator('#exit-select'), details=route.locator('xpath=ancestor::details');
        if(!await details.evaluate(element=>element.open))await details.locator('summary').tap();
        await route.selectOption('npc-carter');
        await tap('#route-exit');
        await page.locator('#carriage-dialog').waitFor();
      }
      return {page,tap,save,walkUnlock,open,context};
    }
    const first=await scenario(.98);
    const {page,tap,save,walkUnlock,open}=first;
    await walkUnlock(harbor);
    await open();
    assert.equal(await page.locator('#carriage-express').isDisabled(),true);
    assert.equal(await page.locator('#carriage-stations button').count(),5);
    if(process.argv.includes('--proof')) await page.screenshot({path:'刃與咒-驛站路線圖實測.png'});
    await tap('#carriage-free');
    await page.locator('#carriage-hud[data-mode="ride"]').waitFor();
    const at=await page.locator('#coordinates').textContent();
    await page.waitForFunction(coords=>document.querySelector('#coordinates').textContent!==coords,at);
    if(process.argv.includes('--proof')) await page.screenshot({path:'刃與咒-商隊實景實測.png'});
    await tap('#carriage-dismount');
    assert.ok(await page.locator('#carriage-hud').isHidden());
    assert.equal((await save()).currentZoneId,harbor);
    await open();await tap('#carriage-free');
    await page.waitForFunction(()=>document.querySelector('#region-name').textContent==='青苔淺灘');
    await page.locator('#carriage-hud').waitFor({state:'hidden'});
    assert.ok(!(await save()).unlockedStations.includes(bamboo));
    await walkUnlock(bamboo);
    await open();await tap('[data-station="'+harbor+'"]');await tap('#carriage-express');
    await page.locator('.game[data-carriage="express"]').waitFor();
    assert.equal((await save()).currentZoneId,harbor);
    assert.equal((await save()).gold,500-stationFare(harbor,bamboo));
    await page.waitForFunction(()=>document.querySelector('#region-name').textContent==='潮汐港鎮');
    await first.context.close();

    const second=await scenario(.01);
    await second.open();await second.tap('#carriage-free');
    await second.page.locator('#carriage-hud[data-mode="ambush"]').waitFor();
    assert.equal(await second.page.locator('#carriage-hp').isVisible(),true);
    assert.match(await second.page.locator('#carriage-hud-detail').textContent(),/伏兵 3/);
    if(process.argv.includes('--proof'))await second.page.screenshot({path:'刃與咒-商隊伏擊實測.png'});
    await second.tap('#combat-auto');
    await second.page.waitForFunction(()=>JSON.parse(localStorage.getItem('xuanchao-save-slot-v2:1')).inventoryItems
      .some(item=>item.id==='carriage_gift'),undefined,{timeout:22000});
    await second.page.locator('#carriage-hud').waitFor({state:'hidden'});
    await second.tap('#loot-open');await second.tap('[data-item="carriage_gift/common/1"]');
    await second.tap('#loot-detail button[data-action="use"]');
    assert.match(await second.page.locator('#loot-bag-feedback').textContent(),/獲得/);
    await second.context.close();
    const taoist=await scenario(.98,{role:'taoist',start:bamboo,at:{x:8,y:getRegion(bamboo).spawn.y}});
    await taoist.page.keyboard.press('2');await taoist.page.waitForTimeout(1500);
    await taoist.open();await taoist.tap('#carriage-free');
    await taoist.page.waitForFunction(()=>document.querySelector('#carriage-hud-detail').textContent.includes('使魔隨行'));
    await taoist.page.waitForFunction(()=>document.querySelector('#region-name').textContent==='沉船墓灣');
    assert.match(await taoist.page.locator('#carriage-hud-detail').textContent(),/使魔隨行/);
    await taoist.tap('#carriage-dismount');
    await taoist.page.locator('#carriage-hud').waitFor({state:'hidden'});
    assert.deepEqual(errors,[]);
    console.log('Mobile-size preview: unlock, station dialogue, animated ride, jump off, cross-map route, express arrival, real ambush combat and bag opening verified.');
  }finally{await browser.close();}
}

