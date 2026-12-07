import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { SaveManager } from './map-save.js';
import { createLootStore } from './map-loot.js';
import { EquipmentGenerator } from './map-equipment-system.js';
import { createHeroProgression,heroXpAt } from './map-hero-progression.js';
import { getHeroRole } from './map-hero-roles.js';
import { createLayout } from './map-layout.js';
import { getRegion,mainTown } from './map-world.js';
import { shopOffers } from './map-shop.js';
import { findPath } from './map-path.js';
import { radarCamera } from './map-region-radar.js';
import { npcMarkerPlacements } from './map-town-npc-art.js';
import { harborDistricts } from './map-core-zones.js';
import { harborServices,fieldEventSchedule,roamingMarket,createFieldNPC,marketPeriod } from './map-npc-system.js';

const center=createLayout(mainTown);
assert.equal(mainTown.name,'潮汐港鎮・萬國樞紐');
for(const [id,person] of Object.entries(harborServices)){
  const actual=center.npcs.find(npc=>npc.id===id);
  assert.equal(actual.name,person.name);
  assert.equal(actual.title,person.title);
  assert.ok(findPath(center,mainTown.spawn,actual.approach));
}
assert.equal(harborDistricts.length,4);
const closePosts=center.npcs.filter(npc=>Math.hypot(npc.x-mainTown.spawn.x,npc.y-mainTown.spawn.y)<8);
assert.deepEqual(closePosts.map(npc=>npc.id).sort(),['guard','merchant','quest_board','warehouse']);
for(const [index,npc] of center.npcs.entries()){
  assert.ok(findPath(center,mainTown.spawn,npc.approach),'Unreachable '+npc.id);
  for(const peer of center.npcs.slice(index+1))
    assert.ok(Math.hypot(npc.x-peer.x,npc.y-peer.y)>=8,npc.id+' crowds '+peer.id);
}
assert.ok(center.station?.carter.headLabel.includes('老車輪'));
assert.ok(center.sanctuary.y<mainTown.spawn.y);
assert.equal(center.getCell(mainTown.spawn.x-2,mainTown.spawn.y-2).prop,'core-harbor-fountain');
for(const x of [mainTown.spawn.x-7,mainTown.spawn.x+7])for(const y of [mainTown.spawn.y-5,mainTown.spawn.y+5])
  assert.equal(center.getCell(x,y).prop,null);
const confessor=center.npcs.find(npc=>npc.id==='confessor');
assert.ok(findPath(center,mainTown.spawn,confessor.approach,(x,y)=>!center.sanctuaryAt(x,y)),'Red names can approach the confessor');
assert.ok(center.facilities.find(site=>site.kind==='airship').anchor.x>mainTown.spawn.x+20);
assert.ok(center.waypoints.every(point=>findPath(center,mainTown.spawn,point)));
for(const [a,b] of center.walks)assert.ok(findPath(center,a,b));

const testPlacement=npcMarkerPlacements([
  {npc:{...harborServices.smith,x:1,y:0},sx:120,sy:142},
  {npc:{...harborServices.merchant,x:10,y:0},sx:124,sy:143},
  {npc:{...harborServices.warehouse,x:11,y:0},sx:124,sy:143},
  {npc:{job:{},title:'礦工',name:'礦工',x:2,y:0},sx:130,sy:142},
],{player:{x:0,y:0},width:220,height:200,compact:true,measure:(text,size)=>text.length*size});
assert.deepEqual(testPlacement.map(({text})=>text),['[鐵匠] 鋼心','[雜貨] 海風','箱']);
for(const [i,{box}] of testPlacement.entries()){
  for(const {box:other} of testPlacement.slice(i+1))
    assert.ok(box.right<=other.left||box.bottom<=other.top||box.left>=other.right||box.top>=other.bottom);
}

const merchant=center.npcs.find(npc=>npc.id==='merchant');
assert.ok(['red_potion','mid_red_potion','blue_potion','mid_blue_potion','antidote','return_scroll',
  'taoist_paper','archer_arrows','hexer_incense'].every(id=>shopOffers(merchant,mainTown).some(offer=>offer.item.id===id)));

const stack=(id,quantity)=>({id,rarity:'common',level:1,quantity});
const records=new Map();
let denySlot=false,denyAccount=false;
const storage={getItem:id=>records.get(id)??null,removeItem:id=>records.delete(id),
  setItem(id,value){
    if(denySlot&&id.startsWith('xuanchao-save-slot-')||denyAccount&&id==='xuanchao-account-v1')throw Error('simulated quota');
    records.set(id,value);
  },get length(){return records.size;},key:index=>[...records.keys()][index]};
let now=0;
for(let cycle=2800;cycle<10000;cycle++){
  const guess=cycle*marketPeriod+1000, offer=roamingMarket(guess);
  if(offer&&fieldEventSchedule(getRegion(offer.regionId),guess).some(event=>event.kind==='scout')){now=guess;break;}
}
assert.ok(now);
const market=roamingMarket(now), field=getRegion(market.regionId), fieldLayout=createLayout(field);
const scout=fieldEventSchedule(field,now).find(event=>event.kind==='scout');
const actors=[market,scout].map(event=>createFieldNPC(field,fieldLayout,event));
assert.ok(actors.every(Boolean));
assert.ok(actors.every(person=>findPath(fieldLayout,field.spawn,person.approach)));
assert.equal(roamingMarket(market.expires),null);

const saves=new SaveManager(storage,{now:()=>now});
saves.create(1,'knight','鋼印');saves.create(2,'taoist','夜舟');
const slot1=saves.open(1), slot2=saves.open(2);
const gear=EquipmentGenerator.generate('gear_weapon_knight',20,'rare');
const key='xuanchao-adventure-loot-v1';
const bag=[gear,stack('red_potion',5),stack('return_scroll',2),stack('hemostatic_herb',10),
  stack('fire_crystal',4),stack('enchant_dust',10),stack('tome_page_iga',4),stack('epic_cache',1)];
slot1.storage.setItem(key,JSON.stringify({bag,wallet:1500}));
const one=createLootStore(slot1.storage,{now:()=>now,accountVault:slot1,random:()=>.31,gearLevelAt:()=>30});
const two=createLootStore(slot2.storage,{now:()=>now,accountVault:slot2,gearLevelAt:()=>30});
assert.equal(one.warehouseSize,100);
denyAccount=true;
assert.equal(one.transferWarehouse('deposit',gear.uid,1).status,'storage');
assert.ok(one.bag.some(item=>item.uid===gear.uid));
assert.equal(two.warehouse.length,0);
denyAccount=false;denySlot=true;
assert.equal(one.transferWarehouse('deposit',gear.uid,1).status,'success');
assert.ok(saves.account().pending,'post-commit projection failure leaves the transaction journal');
assert.ok(!saves.inspect(1).data.inventoryItems.some(item=>item.uid===gear.uid));
assert.equal(two.warehouse[0].uuid,gear.uuid);
denySlot=false;
assert.equal(two.transferWarehouse('withdraw',gear.uid,1).fee,0);
assert.equal(one.warehouse.length,0);
assert.equal(saves.account().pending,null);
assert.ok(two.bag.some(item=>item.uuid===gear.uuid));
assert.equal(two.transferWarehouse('deposit',gear.uid,1).status,'success');
assert.equal(one.transferWarehouse('withdraw',gear.uid,1).status,'success');
const kept=gear.affixes[0];
assert.equal(one.reforgeGear(gear.uid,kept.id).status,'success');
assert.deepEqual(one.bag.find(item=>item.uid===gear.uid).affixes[0],kept);
assert.equal(one.craftSupply('high_red_potion').status,'invalid');
assert.equal(one.craftSupply('high_red_potion',0,undefined,{workshop:true}).status,'success');
assert.equal(one.exchangeTomePages('tyr').status,'success');
assert.equal(one.countItem('tome_page_tyr'),1);
assert.equal(one.buyBlackMarket(field,market,'enchant_protection').status,'success');
assert.equal(one.buyBlackMarket(field,market,'enchant_protection').status,'success');
assert.equal(one.buyBlackMarket(field,market,'enchant_protection').status,'soldOut');
assert.equal(one.buyBlackMarket(field,market,'epic_cache').status,'invalid');
assert.equal(one.buyBlackMarket(field,market,'enchant_weapon_blessed').status,'success');
assert.equal(one.countItem('enchant_weapon_blessed'),1);
const opened=one.openEpicCache('knight');
assert.equal(opened.gear.rarity,'epic');
assert.equal(opened.gear.requiredLevel,30);

assert.equal(one.harborErrand().step,'active');
assert.equal(one.harborErrand().step,'done');
assert.equal(one.harborErrand().status,'claimed');
const before=scout&&one.countItem('red_potion');
const reward=one.rescueScout(field,scout);
assert.equal(reward.status,'success');
assert.equal(one.countItem('red_potion'),before-1);
assert.equal(reward.page,undefined);
assert.equal(one.rescueScout(field,scout).status,'claimed');
const progression=createHeroProgression(slot1.storage,undefined,undefined,{npcXpFor:()=>one.npcXp});
assert.equal(progression.profile(getHeroRole('knight')).xp,80+reward.xp);
const reloaded=saves.open(1),reloadLoot=createLootStore(reloaded.storage,{now:()=>now,accountVault:reloaded});
const after=createHeroProgression(reloaded.storage,undefined,undefined,{npcXpFor:()=>reloadLoot.npcXp});
assert.equal(after.profile(getHeroRole('knight')).xp,80+reward.xp);
assert.equal(reloadLoot.hasRescued(scout.id),true);
now=market.expires;
assert.equal(reloadLoot.buyBlackMarket(field,market,'enchant_protection').status,'expired');
console.log('Verified harbor district spacing and routes, near/far labels, quiet workers, shared warehouse, NPC transactions and field events.');

if(process.argv.includes('--districts')){
  const {productionBrowser}=await import('./qa-production-browser.mjs');
  const {browser,page,assets,origin,errors}=await productionBrowser({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  try{
    await page.addInitScript(()=>{
      window.markerText=[];
      const stroke=OffscreenCanvasRenderingContext2D.prototype.strokeText;
      OffscreenCanvasRenderingContext2D.prototype.strokeText=function(text,...params){
        if(!window.markerText.includes(text))window.markerText.push(text);
        return stroke.call(this,text,...params);
      };
    });
    await page.goto(origin);
    const worker=await page.evaluate(async assets=>{
      const {SaveManager}=await import(assets+'map-save.js');
      const {mainTown}=await import(assets+'map-world.js');
      const {createLayout}=await import(assets+'map-layout.js');
      const saves=new SaveManager(localStorage),layout=createLayout(mainTown);
      const worker=layout.workers.find(person=>person.id==='mine');
      for(const [id,name,point] of [[1,'港鎮驗收',mainTown.spawn],[2,'礦工驗收',worker.approach]]){
        saves.create(id,'knight',name);
        const session=saves.open(id);
        session.bind(()=>({currentZoneId:mainTown.id,gridX:point.x,gridY:point.y}));
        session.dismissTutorial();
      }
      return worker;
    },assets);
    const enter=async(id,key)=>{
      await page.goto(origin+'/play/harbor-'+key+'#play-'+id);
      await page.waitForFunction(()=>document.getElementById('region-name').textContent.includes('潮汐港鎮'));
    };
    await enter(1,'plaza');
    await page.waitForFunction(()=>window.markerText.some(text=>text.includes('[雜貨] 海風')));
    assert.ok(!(await page.evaluate(()=>window.markerText)).some(text=>/波卡洪塔斯|礦工|獵人|採集員|搬運工/.test(text)));
    if(process.env.XUANCHAO_NPC_QA)await page.locator('.game').screenshot({path:process.env.XUANCHAO_NPC_QA});
    await page.locator('#hud-drawer-toggle').tap();
    await page.locator('#atlas-toggle').tap();
    const navigation=page.locator('#atlas .npc-navigation');
    await navigation.locator('summary').tap();
    assert.equal(await navigation.locator('#atlas-npc-navigation > p').count(),4);
    await navigation.locator('[data-navigate-npc=smith]').tap();
    const npc=page.locator('#npc-dialog[open]');
    await npc.waitFor({timeout:16000});
    assert.equal(await npc.locator('#npc-name').textContent(),harborServices.smith.name);
    assert.equal(await npc.locator('#npc-origin').textContent(),harborServices.smith.origin);

    await enter(2,'worker');
    const scene=page.locator('#scene'),{width,height}=await scene.boundingBox();
    const dx=worker.x-worker.approach.x,dy=worker.y-worker.approach.y;
    assert.equal(await page.locator('#worker-speech').isHidden(),true);
    await scene.tap({position:{x:width/2+(dx+dy)*24,y:height*.51+(dy-dx)*12-22}});
    await page.locator('#worker-speech:not([hidden])').waitFor();
    assert.equal(await page.locator('#worker-speech').textContent(),worker.job.detail);
    assert.equal(await npc.count(),0);
    await page.locator('#worker-speech').waitFor({state:'hidden',timeout:6500});
    assert.deepEqual(errors,[]);
    console.log('Mobile plaza labels, grouped navigation, full-name smith dialogue and click-only worker speech verified.');
  }finally{await browser.close();}
}

if(process.argv.includes('--browser')){
  const {chromium}=createRequire(import.meta.url)('C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright');
  const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  try{
    const preview=new URL('./玄潮群島-角色大廳試玩.html',import.meta.url).href;
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    page.setDefaultTimeout(20000);
    const errors=[];
    page.on('pageerror',error=>{errors.push(error.message);console.error(error.message);});
    await page.addInitScript(epoch=>{window.testNpcClock=epoch;Date.now=()=>window.testNpcClock;},market.started+1000);
    const tap=selector=>page.locator(selector).tap();
    const seed=(id,inventoryItems,currentZoneId,extra={})=>({saveVersion:5,classId:id,characterName:'遠征'+id,
      exp:heroXpAt(35),gold:1000,inventoryItems,currentZoneId,tutorialSeen:true,...extra});
    const add=async (id,data)=>{
      await tap('#roster-import');
      await page.locator('#save-import-slot').selectOption(String(id));
      await page.locator('#save-code').fill(Buffer.from(JSON.stringify(data)).toString('base64'));
      await tap('#save-import');
      await tap('#save-transfer button[aria-label="關閉存檔備份"]');
    };
    const enter=async (id,name)=>{
      await tap('[data-slot="'+id+'"] .slot-card');
      await page.waitForFunction(expected=>document.querySelector('#region-name')?.textContent===expected,name);
    };
    const reset=async()=>{await page.reload();await tap('#title-start');};
    const npc=async (id,name)=>{
      await tap('#minimap-toggle');
      const details=page.locator('#region-map .npc-navigation');
      if(!await details.evaluate(element=>element.open))await details.locator('summary').tap();
      await tap('#radar-npc-navigation [data-navigate-npc="'+id+'"]');
      await page.locator('#npc-dialog').waitFor({state:'visible'});
      assert.equal(await page.locator('#npc-name').textContent(),name);
    };
    const close=()=>tap('#npc-close');
    const saved=(slot)=>page.evaluate(id=>JSON.parse(localStorage.getItem('xuanchao-save-slot-v2:'+id)),slot);
    await page.goto(preview);await tap('#title-start');
    await add(1,seed('knight',bag,'core-harbor'));
    await add(2,seed('taoist',[],'core-harbor'));
    await add(3,seed('priest',[stack('red_potion',3)],field.id,{gridX:actors[0].approach.x,gridY:actors[0].approach.y}));
    await enter(1,mainTown.name);
    await npc('merchant','海風');
    assert.match(await page.locator('#npc-shop-title').textContent(),/補給商店/);
    assert.ok(await page.locator('[data-shop-item="mid_blue_potion"]').count()||
      await page.getByText('碧泉濃藥',{exact:true}).count());
    await close();
    await tap('#atlas-toggle');
    const worldNav=page.locator('#atlas-npc-navigation');
    if(!await worldNav.locator('..').evaluate(element=>element.open))await worldNav.locator('../summary').tap();
    await worldNav.locator('[data-navigate-npc="smith"]').tap();
    await page.locator('#npc-dialog').waitFor();
    assert.equal(await page.locator('#npc-name').textContent(),'鋼心');
    assert.equal(await page.locator('#npc-economy [data-mode="inherit"]').textContent(),'強化轉移');
    await close();
    await npc('healer','星塵');
    assert.equal(await page.locator('[data-mode="reforge"]').count(),1);
    await tap('#npc-harbor-quest');
    await tap('#npc-harbor-quest');
    assert.match(await page.locator('#npc-event-feedback').textContent(),/已交付/);
    assert.equal((await saved(1)).exp,heroXpAt(35)+80);
    if(process.argv.includes('--proof'))await page.screenshot({path:'刃與咒-秘術工坊實測.png'});
    await close();
    await npc('teleporter','海螺');
    assert.equal(await page.locator('#teleport-destinations button').count(),5);
    await close();
    await npc('warehouse','金庫');
    assert.match(await page.locator('#warehouse-slots').textContent(),/100 格/);
    await tap('[data-warehouse-item="'+gear.uid+'"]');
    await tap('#warehouse-submit');
    assert.match(await page.locator('#warehouse-status').textContent(),/已存入/);
    await reset();await enter(2,mainTown.name);await npc('warehouse','金庫');
    await tap('[data-warehouse-mode="withdraw"]');
    assert.equal(await page.locator('[data-warehouse-item="'+gear.uid+'"]').count(),1);
    if(process.argv.includes('--proof'))await page.screenshot({path:'刃與咒-帳號共用倉庫實測.png'});
    await tap('#warehouse-submit');
    assert.ok((await saved(2)).inventoryItems.some(item=>item.uuid===gear.uuid));

    await reset();await enter(3,field.name);
    async function talkOnRadar(person){
      await tap('#minimap-toggle');
      const map=page.locator('#region-map-canvas');
      const bounds=await map.evaluate(node=>({w:node.clientWidth,h:node.clientHeight,l:node.clientLeft,t:node.clientTop}));
      const {iso,camera}=radarCamera({width:408,height:264},field,field.spawn,true);
      const [x,y]=iso.worldToScreen(person.x,person.y,camera);
      await map.tap({position:{x:x/408*bounds.w+bounds.l,y:y/264*bounds.h+bounds.t}});
      try{await page.locator('#npc-dialog').waitFor({state:'visible',timeout:18000});}catch(error){
        console.error({person:person.name,x,y,bounds,dom:await page.evaluate(()=>({epoch:Date.now(),mapOpen:document.querySelector('#region-map').open,regionStatus:document.querySelector('#region-map-status').textContent,notice:document.querySelector('#npc-broadcast').textContent,status:[...document.querySelectorAll('[role=status]')].map(item=>item.textContent.trim()).filter(Boolean)}))});
        throw error;
      }
    }
    await talkOnRadar(actors[0]);
    assert.equal(await page.locator('#npc-role').textContent(),'黑市走私商');
    for(let n=0;n<2;n++)await tap('[data-market-item="enchant_protection"]');
    assert.equal(await page.locator('[data-market-item="enchant_protection"]').isDisabled(),true);
    if(process.argv.includes('--proof'))await page.screenshot({path:'刃與咒-野外黑市實測.png'});
    await page.evaluate(boundary=>{window.testNpcClock=boundary;},market.expires);
    await page.getByText('已離開',{exact:true}).waitFor();
    assert.equal(await page.locator('[data-market-item="enchant_blessed"]').isDisabled(),true);
    await close();
    await talkOnRadar(actors[1]);
    assert.equal(await page.locator('#npc-name').textContent(),'受傷的遠征軍');
    await tap('#npc-rescue');
    assert.match(await page.locator('#npc-event-feedback').textContent(),/救援完成/);
    assert.equal(await page.locator('#npc-rescue').isDisabled(),true);
    if(process.argv.includes('--proof'))await page.screenshot({path:'刃與咒-野外救援實測.png'});
    assert.deepEqual(errors,[]);
    console.log('Mobile-size navigation reached all five NPCs, followed by quest hand-in, cross-slot withdrawal and real wild market/scout dialogue.');
  }finally{await browser.close();}
}

