import assert from 'node:assert/strict';
import { civilizationStanding,civilizationForgeQuote } from './map-civilizations.js';
import { equipmentBlueprint } from './map-equipment-system.js';
import { coreZoneIds } from './map-core-zones.js';
import { getRegion,mainTown,regions,returnTownFor } from './map-world.js';
import { createLayout } from './map-layout.js';
import { IsometricTilemap,ZoneFlag,overheadOpacity } from './map-isometric-tilemap.js';
import { canStep,findPath,traceWalkable } from './map-path.js';
import { createBossRegistry,placeWorldBoss } from './map-bosses.js';
import { createMonsterPopulation } from './map-monsters.js';
import { createLootStore,rollLoot } from './map-loot.js';
import { lootItems } from './map-loot-catalog.js';
import { ReturnChannel,ZoneManager } from './map-zone-manager.js';
import { createCombat,monsterMoves } from './map-combat.js';
import { getHeroRole } from './map-hero-roles.js';
import { radarCamera } from './map-region-radar.js';
import { worldBossMapId,worldMapId } from './map-world-regions.js';

const memory=new Map(),storage={getItem:id=>memory.get(id),setItem:(id,value)=>memory.set(id,value)};
const zones=[...coreZoneIds.slice(0,4),worldBossMapId].map(getRegion), layouts=zones.map(createLayout), manager=new ZoneManager(storage);
assert.ok(zones.every(Boolean));
assert.equal(returnTownFor(zones[4]).name,'潮汐港鎮・萬國樞紐');
assert.equal(manager.recovery(mainTown),4);
assert.deepEqual(mainTown===zones[0],true);
assert.ok(!layouts[0].npcs.some(npc=>npc.id==='teleporter'));
assert.ok(['merchant','smith','healer','warehouse','transport-ship','transport-airship'].every(name=>layouts[0].npcs.some(npc=>npc.id===name)));
assert.ok(layouts[0].getFlags(...Object.values(mainTown.spawn))&ZoneFlag.SAFE_ZONE);
assert.ok(layouts[2].getFlags(...Object.values(zones[2].spawn))&ZoneFlag.COMBAT_ZONE);
assert.ok(layouts[4].getFlags(...Object.values(zones[4].spawn))&ZoneFlag.PVP_BOSS_ZONE);
assert.equal(manager.canPvP(layouts[0],mainTown.spawn,mainTown.spawn),false);
assert.equal(manager.canPvP(layouts[4],zones[4].spawn,zones[4].spawn),true);
const station=getRegion(worldMapId(60));
assert.equal(manager.visited.has(station.id),false);
manager.enter(station);
assert.equal(new ZoneManager(storage).visited.has(station.id),true);

const iso=new IsometricTilemap({width:64});
const camera={x:3.6,y:22.3,screenX:180,screenY:220};
const elevation=(x,y)=>.2*x-.3*y;
for(const point of [[-7.3,9.1],[34.5,54.4],[0,0],[12,88]]){
  const pixel=iso.worldToScreen(...point,camera,elevation(...point));
  const world=iso.screenToWorld(...pixel,camera,elevation);
  assert.ok(Math.hypot(world.x-point[0],world.y-point[1])<.001);
}
assert.deepEqual(iso.worldToScreen(1,0),[32,-16]);
assert.equal(overheadOpacity({sx:50,sy:120,width:75,height:130},{x:42,y:98}),.4);
assert.equal(overheadOpacity({sx:50,sy:120,width:75,height:130},{x:86,y:123}),1);
for(const [i,zone] of zones.entries()){
  const layout=layouts[i];
  for(const portal of zone.portals){
    const target=getRegion(portal.to);
    assert.ok(target.portals.some(back=>back.to===zone.id));
    assert.ok(!createLayout(target).getCell(portal.toX,portal.toY).blocked);
    const path=findPath(layout,zone.spawn,portal);
    assert.ok(path,zone.id+' portal '+portal.to+' reachable');
    let last=zone.spawn;
    for(const step of path){assert.equal(canStep(layout,last.x,last.y,step.x,step.y),true);last=step;}
  }
}
const lava=zones[3], lavaLayout=layouts[3];
let found;
for(let i=10;i<lava.height-5&&!found;i++)for(let j=10;j<lava.width-5&&!found;j++){
  if(lavaLayout.getCell(j,i).terrain==='lava'&&
    !lavaLayout.getCell(j,i-3).blocked&&!lavaLayout.getCell(j,i+3).blocked)found={x:j,y:i};
}
assert.ok(found);
assert.equal(traceWalkable(lavaLayout,{x:found.x,y:found.y-3},{x:found.x,y:found.y+3}),false,'direct dash crosses lava');
assert.ok(findPath(lavaLayout,{x:found.x,y:found.y-3},{x:found.x,y:found.y+3}),'A* uses the crossing');

const reputationLoot=createLootStore(null);
const guildTerritory=getRegion(worldMapId(1));
for(let i=0;i<4;i++)reputationLoot.recordAdventureKill({tier:'MAP_BOSS',id:'test-boss'},guildTerritory);
assert.equal(reputationLoot.civilizationStanding('fuso').name,'友善');
assert.equal(reputationLoot.civilizationStanding('fuso').drop,.03);
assert.equal(reputationLoot.civilizationStanding('huaxia').points,0);
const baseRecipe=equipmentBlueprint('gear_t1_heavy_1_weapon_knight',1);
const favoured=civilizationForgeQuote(baseRecipe,{fuso:3000});
assert.equal(favoured.nation,'fuso');assert.ok(favoured.fee<baseRecipe.fee);
assert.equal(civilizationStanding({fuso:3000},'fuso').fare,.20);
const bamboo=createMonsterPopulation(zones[1],layouts[1]).entry;
assert.ok(bamboo.filter(mob=>!mob.aggro).length>bamboo.length/2);
for(const name of ['山魈彘妖','水虎河童','湘西白毛殭屍'])assert.ok(bamboo.some(mob=>mob.name===name));
const crypt=createMonsterPopulation(zones[2],layouts[2]).entry, elite=crypt.find(mob=>mob.rank==='elite');
assert.ok(crypt.every(mob=>mob.aggro&&mob.level>=16&&mob.level<=30));
const drops=rollLoot(elite,()=>0,zones[2].id,'taoist');
assert.ok(drops.some(item=>item.id==='enchant_armor'||item.id==='enchant_weapon'));
assert.ok(drops.some(item=>lootItems[item.id]?.bookTier==='intermediate'));
assert.ok(!rollLoot(elite,()=>.98,zones[2].id,'taoist').some(item=>lootItems[item.id]?.skillId));
const lavaMobs=createMonsterPopulation(lava,lavaLayout).entry;
assert.ok(lavaMobs.every(mob=>mob.level>=31&&mob.level<=48&&mob.frostWeakness>1));
assert.ok(lavaMobs.some(mob=>mob.aggro));

let time=5000;
const loot=createLootStore(storage,{storageKey:'world-drop-test',now:()=>time});
const {rollForgingMaterials}=await import('./map-loot-table-registry.js');
assert.equal(rollForgingMaterials(zones[1].id,'normal',10,()=>0)[0].id,'hemostatic_herb');
const lavaRolls=[0,.30];
assert.equal(rollForgingMaterials(lava.id,'normal',31,()=>lavaRolls.shift()??1)[0].id,'fire_crystal');

const register=createBossRegistry(storage,{worldRegions:regions,now:()=>time,random:()=>.31});
const world=register.coreSlots(worldBossMapId).find(record=>record.id==='leviathan');
assert.equal(world.mapId,zones[4].id);
const dragon=placeWorldBoss(zones[4],layouts[4],world);
assert.equal(dragon.name,'深海骸骨冥王・奧西里斯');
for(const [roll,rarity] of [[.01,'rare'],[.52,'legendary']]){
  const treasure=rollLoot(dragon,()=>roll,zones[4].id,'mage');
  assert.ok(treasure.some(stack=>stack.rarity===rarity&&lootItems[stack.id].kind==='equipment'));
  assert.ok(treasure.some(stack=>stack.id==='mythic_shard'));
}
assert.ok(!rollLoot(dragon,()=>.999999,zones[4].id,'mage').some(stack=>lootItems[stack.id].kind==='equipment'));
assert.ok(register.defeatCore(world,dragon));
const pending=register.coreSlots(worldBossMapId).find(record=>record.id==='leviathan');
assert.equal(pending.readyAt-time,2*3600000);
time=pending.readyAt;
assert.equal(register.coreSlots(worldBossMapId).find(record=>record.id==='leviathan').readyAt,0);
assert.equal(register.coreSlots(worldBossMapId).find(record=>record.id==='leviathan').name,'百鬼妖皇・八岐大蛇');

const at=zones[2].spawn, fight=createCombat(zones[2],layouts[2],0,null,loot,getHeroRole('mage'),undefined,null,
  {zoneManager:manager,initialHp:140,initialMp:22,random:()=>.5});
fight.update(0,at);
assert.equal(fight.player.hp,140);
assert.equal(fight.skills.mp,22);
const channel=new ReturnChannel();
channel.start({key:'return',at:100,region:zones[2].id,damage:fight.player.damageSerial});
assert.equal(channel.poll({time:1599,region:zones[2].id,damage:fight.player.damageSerial,living:true}),null);
const mob=fight.units[0];
assert.ok(mob);
for(const unit of fight.units)unit.nextAction=Infinity;
Object.assign(mob,{x:at.x+1,y:at.y,home:{x:at.x+1,y:at.y},step:null});
fight.update(1,at);
assert.ok(mob.active);
const hitAt=300;
mob.nextAction=Infinity;
mob.cast={mob,kind:'pool',origin:{...at},target:{...at},dx:1,dy:0,
  move:monsterMoves.pool,starts:10,hitAt,ends:650};
fight.update(hitAt,at);
assert.ok(fight.player.damageSerial>0);
assert.deepEqual(channel.poll({time:hitAt,region:zones[2].id,damage:fight.player.damageSerial,living:true}),{result:'interrupted'});
channel.start({key:'return',at:100,region:zones[2].id,damage:fight.player.damageSerial});
assert.deepEqual(channel.poll({time:1600,region:zones[2].id,damage:fight.player.damageSerial,living:true}),{result:'ready',key:'return'});

console.log('Five layouts, projection, blocking and A*, reciprocal gates, flags, ecology, monster material sourcing, pinned boss and tiered loot, carry-over vitals, and real hit interruption verified.');

if(process.argv.includes('--mobile')){
  const {createRequire}=await import('node:module');
  const {resolve}=await import('node:path');
  const {pathToFileURL}=await import('node:url');
  const {chromium}=createRequire(import.meta.url)('C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright');
  const url=pathToFileURL(resolve('玄潮群島-世界探索試玩.html')).href;
  const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    const errors=[];
    page.on('pageerror',error=>{errors.push(error.message);console.error(error.message);});
    await page.addInitScript(()=>{
      window.zoneFades=0;
      const observer=new MutationObserver(entries=>entries.forEach(entry=>{
        if(entry.target.id==='map-fade'&&entry.attributeName==='hidden'&&!entry.target.hidden)window.zoneFades++;
      }));
      document.addEventListener('DOMContentLoaded',()=>observer.observe(document.getElementById('map-fade'),{attributes:true}));
      if(!localStorage.getItem('xuanchao-hero-trial-v1'))localStorage.setItem('xuanchao-hero-trial-v1',
        JSON.stringify({wallet:500,bag:[{id:'return_scroll',quantity:2,level:1,rarity:'common'}]}));
    });
    await page.goto(url,{timeout:65000});
    await page.locator('#hero-roster-enter').tap({timeout:45000});
    const name=page.locator('#region-name');
    assert.equal(await name.textContent(),'潮汐港鎮');
    if(process.argv.includes('--proof'))await page.screenshot({path:'玄潮群島-潮汐港鎮實測.png'});
    await page.getByRole('button',{name:'區域地圖',exact:true}).tap();
    const map=page.locator('#region-map');
    assert.match(await map.locator('#region-map-rule').textContent(),/安全區.*×4/);
    const radar=map.locator('canvas');
    const css=await radar.evaluate(canvas=>({width:canvas.clientWidth,height:canvas.clientHeight}));
    const ruler=radarCamera({width:408,height:264},mainTown,mainTown.spawn,true);
    const point={x:mainTown.spawn.x+4,y:mainTown.spawn.y};
    const [px,py]=ruler.iso.worldToScreen(point.x,point.y,ruler.camera);
    await radar.tap({position:{x:px/408*css.width,y:py/264*css.height}});
    await map.waitFor({state:'hidden'});
    try{await page.waitForFunction(({x,y})=>document.querySelector('#coordinates').textContent===x+' · '+y,point,{timeout:5000});}
    catch(error){console.error(await page.evaluate(()=>({point:document.querySelector('#coordinates').textContent,
      hint:document.querySelector('#hint').textContent})),errors);throw error;}
    const route=async value=>{
      await page.locator('.hud-navigation summary').tap();
      await page.locator('#exit-select').selectOption(value);
      await page.locator('#route-exit').tap();
    };
    await route('npc-teleporter');
    const service=page.locator('#npc-teleport');
    await service.waitFor({state:'visible'});
    assert.equal(await service.locator('[data-teleport-town="core-crypt"]').isDisabled(),true);
    await service.locator('[data-teleport-town="core-bamboo"]').tap();
    await service.locator('#teleport-confirm').tap();
    await page.waitForFunction(()=>document.querySelector('#region-name').textContent==='青苔淺灘');
    await page.locator('#map-fade').waitFor({state:'hidden'});
    if(process.argv.includes('--proof'))await page.screenshot({path:'玄潮群島-青苔淺灘實測.png'});
    const pouch=page.locator('#loot-dialog');
    await page.locator('#loot-open').tap();
    await pouch.locator('[data-item="return_scroll/common/1"]').tap();
    await pouch.locator('[data-action="use"]').tap();
    await page.locator('#return-channel').waitFor({state:'visible'});
    assert.equal(await name.textContent(),'青苔淺灘');
    await page.waitForFunction(()=>document.querySelector('#region-name').textContent==='潮汐港鎮');
    await page.locator('#map-fade').waitFor({state:'hidden'});
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('xuanchao-hero-trial-v1')));
    assert.equal(saved.wallet,488);
    assert.equal(saved.bag.find(item=>item.id==='return_scroll').quantity,1);
    const fadesBefore=await page.evaluate(()=>window.zoneFades);
    await route('0');
    try{await page.waitForFunction(()=>document.querySelector('#region-name').textContent==='青苔淺灘',null,{timeout:20000});}
    catch(error){console.error(await page.evaluate(()=>({point:document.querySelector('#coordinates').textContent,
      hint:document.querySelector('#hint').textContent,route:document.querySelector('#exit-select').value,zoneFades:window.zoneFades})),errors);throw error;}
    assert.ok(await page.evaluate(before=>window.zoneFades>before,fadesBefore));
    await page.locator('#map-fade').waitFor({state:'hidden'});
    await route('0');
    await page.waitForFunction(()=>document.querySelector('#region-name').textContent==='潮汐港鎮');
    await page.locator('#map-fade').waitFor({state:'hidden'});
    await route('0');
    await page.waitForFunction(()=>document.querySelector('#region-name').textContent==='青苔淺灘');
    await page.locator('#map-fade').waitFor({state:'hidden'});
    const node=[{x:6,y:52},{x:7,y:52},{x:8,y:52}].find(at=>!layouts[1].getCell(at.x,at.y).blocked&&findPath(layouts[1],{x:5,y:52},at));
    assert.ok(node);
    await page.getByRole('button',{name:'區域地圖',exact:true}).tap();
    const guide=radarCamera({width:408,height:264},zones[1],zones[1].spawn,true);
    const tile=guide.iso.worldToScreen(node.x,node.y,guide.camera);
    await radar.tap({position:{x:tile[0]/408*css.width,y:tile[1]/264*css.height}});
    await page.waitForFunction(({x,y})=>document.querySelector('#coordinates').textContent===x+' · '+y,node,{timeout:12000});
    assert.deepEqual(errors,[]);
    console.log('Mobile: radar click-to-walk, locked/paid routes, charged scroll return, reciprocal portal fades and local waypoint navigation verified.');
  }finally{await browser.close();}
}

