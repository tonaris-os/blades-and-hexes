import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { regions,getRegion } from './map-world.js';
import { createLayout } from './map-layout.js';
import { createCoreLayout } from './map-core-zones.js';
import { findPath } from './map-path.js';
import { anomalyFor,canOpenRift,regionalDay,riftTimeMs,secretRiftArena } from './map-region-events.js';
import { createRegionalCombat } from './map-regional-combat.js';
import { createLootStore,normalizeLootSave } from './map-loot.js';
import { productionBrowser } from './qa-production-browser.mjs';

const day=Date.UTC(2026,11,12,12),calendar=86_400_000;
const wonders=new Set();
assert.equal(regions.length,201);
for(const region of regions){
  const layout=createLayout(region),sites=layout.regionalSites??[];
  if(!region.number){assert.equal(sites.length,0);assert.equal(anomalyFor(region,day),null);continue;}
  assert.ok(sites.filter(p=>!p.wonder).length>=1&&sites.filter(p=>!p.wonder).length<=2,region.id);
  assert.equal(new Set(sites.map(p=>p.id)).size,sites.length);
  const unmodified=createCoreLayout(region);
  for(const at of sites){
    assert.ok(!layout.getCell(at.x,at.y).blocked&&!layout.isSafeArea(at.x,at.y),at.id);
    assert.deepEqual(findPath(layout,region.spawn,at),findPath(unmodified,region.spawn,at));
    assert.ok(findPath(layout,region.spawn,at),at.id+' must be reachable');
    if(at.wonder)wonders.add(at.kind);
  }
  assert.equal(anomalyFor(region,day),anomalyFor(region,day+1000));
}
assert.equal(wonders.size,9);
const source=getRegion('core-bamboo'), raw=new Map();
let clock=day;
const storage={getItem:id=>raw.get(id)??null,setItem:(id,value)=>raw.set(id,value)};
const loot=createLootStore(storage,{now:()=>clock,initialWallet:1});
const board=createLayout(source),point={...source.spawn,x:source.spawn.x+2};
assert.deepEqual(normalizeLootSave({},day).regionalClaims,{day:regionalDay(day),ids:[]});
assert.equal(loot.claimRegionalProp(source.id+':0',source.id,point,3,true).status,'success');
assert.equal(loot.claimRegionalProp(source.id+':0',source.id,point,3,true).status,'claimed');
assert.equal(createLootStore(storage,{now:()=>clock}).regionalClaimed(source.id+':0'),true);
assert.ok(loot.ground(source.id).at(-1).items.some(item=>item.id==='enchant_dust'));
clock+=calendar;assert.equal(loot.regionalClaimed(source.id+':0'),false);

const elite={tier:'ELITE',level:3};
assert.ok(canOpenRift(elite,()=>.0499));
assert.ok(!canOpenRift(elite,()=>.05));
assert.ok(canOpenRift({...elite,tier:'MAP_BOSS'},()=>0));
assert.ok(!canOpenRift({...elite,tier:'WORLD_BOSS'},()=>0));
const hazardHits=[],signals=[],spawns=[];
const eventSites=[{...point,kind:'pylon',id:'pylon',element:'frost'},{...point,kind:'shrine',id:'shrine'},
  {...point,kind:'chest',id:'chest'}];
const fakeLayout={getCell:()=>({blocked:false}),isSafeArea:()=>false,regionalSites:eventSites};
const world={rifts:new Map(),blessing:null};
const complete=new Set();
const fakeLoot={regionalClaimed:id=>complete.has(id),claimRegionalProp(id){complete.add(id);return {status:'success'};}};
const stormDay=Array.from({length:200},(_,i)=>day+i*calendar).find(at=>anomalyFor(source,at)?.id==='storm');
assert.ok(stormDay);
const runtime=createRegionalCombat(source,fakeLayout,world,{now:0,wall:()=>stormDay,random:()=>0,
  loot:fakeLoot,safe:()=>false,clear:()=>true,spawn:mob=>spawns.push(mob),damage:(hazard,at,credit)=>hazardHits.push({hazard,at,credit}),
  emit:(type,message)=>signals.push({type,message})});
runtime.update(point,11999);assert.equal(runtime.hazards.length,0);
runtime.update(point,12000);assert.equal(runtime.hazards[0].kind,'storm');assert.equal(hazardHits.length,0);
runtime.update(point,13150);assert.equal(hazardHits.length,1);assert.equal(hazardHits[0].credit,false);
assert.equal(runtime.interact(eventSites[1],point,15000,()=>null).status,'success');
assert.equal(runtime.blessing(15000).speed,.35);
assert.equal(runtime.blessing(195000),null);
assert.equal(runtime.interact(eventSites[2],point,15100,()=>null).status,'success');
assert.equal(spawns[0].regionEvent,'guardian');
const guardian={...spawns[0],hp:0};
const drop=loot.drop(guardian,source.id,point,'knight',0,3,()=>true);
assert.ok(drop.items.some(item=>item.id.startsWith('collection_')||item.rarity==='rare'));
runtime.strike(15200,()=>true,false);
assert.equal(hazardHits.at(-1).hazard.radius,3.5);
assert.ok(!runtime.discharge(eventSites[0],15201,true));
assert.ok(runtime.discharge(eventSites[0],43200,true));
runtime.onKill(elite,point,20000);
assert.equal(runtime.rift(20000).until,80000);
assert.equal(runtime.rift(80000),null);
const arena=secretRiftArena(source,15,createLayout);
assert.ok(!getRegion(arena.region.id)||getRegion(arena.region.id).id!==arena.region.id);
assert.equal(riftTimeMs,45000);
assert.equal(arena.targets.length,24);
assert.ok(arena.targets.every(target=>findPath(arena.layout,arena.region.spawn,target)));
for(const kind of ['coin','book']){
  const monster=arena.targets.find(target=>target.regionEvent===kind);
  const spoils=loot.drop({...monster,hp:0},arena.region.id,monster,'knight',0,15,()=>true);
  assert.ok(spoils.items.some(item=>item.id==='tide_coin'&&item.quantity>15));
  assert.ok(spoils.items.some(item=>item.id==='enchant_dust'));
  if(kind==='book')assert.ok(spoils.items.some(item=>item.id==='tome_page_swift_art'));
}
loot.clearRiftDrops(arena.region.id);
assert.deepEqual(loot.ground(arena.region.id),[]);
console.log('201 identities, 200 non-blocking reachable regional overlays, nine wonders, daily seasons, shrine, chest, pylon and rift rules verified.');

if(process.argv.includes('--browser')){
  const {browser,page,origin,assets,errors}=await productionBrowser({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  try{
    const module=assets+'map-preview.js';
    await page.route(origin+module,async route=>{
      const body=await readFile(new URL('./dist'+module,import.meta.url),'utf8');
      await route.fulfill({contentType:'text/javascript',body:body+`
        export const regionalTest=()=>{
          const props=combat?.regionalEvents.visibleSites(gameClock.now())??[];
          const gate=combat?.regionalEvents.rift(gameClock.now());
          return {id:region.id,at:player,props,gate,painted:paintedRegionEvents.map(n=>({id:n.regionalProp.id,x:n.sx*scale,y:n.sy*scale,scale})),
            targets:combat?.units.filter(mob=>mob.regionEvent).length,deadline:riftRun?.until};
        };
        export function markTestRift(){
          const at={...player};
          combat.regionalEvents.onKill({tier:'ELITE'},at,gameClock.now());requestFrame();
        }
        export function expireTestRift(){riftRun.until=performance.now()-1;requestFrame();}
      `});
    });
    await page.addInitScript(()=>{Math.random=()=>0.02;});
    await page.goto(origin);
    await page.evaluate(async assets=>{
      const [{SaveManager},{getRegion},{createLayout}]=await Promise.all(['map-save.js','map-world.js','map-layout.js'].map(f=>import(assets+f)));
      const region=getRegion('core-bamboo'),board=createLayout(region);
      const at=board.regionalSites.find(p=>!p.wonder);
      const saves=new SaveManager(localStorage);saves.create(1,'knight','異象驗收');
      const game=saves.open(1);
      game.bind(()=>({currentZoneId:region.id,gridX:at.x,gridY:at.y}));
      game.dismissTutorial();
    },assets);
    await page.goto(origin+'/play/regional#play-1');
    const badge=page.locator('#minimap-anomaly');
    await badge.waitFor();
    await badge.tap();
    await page.locator('#minimap-anomaly-info:popover-open').waitFor();
    assert.match(await page.locator('#minimap-anomaly-info').textContent(),/12 秒|20%|18%|30%/);
    await badge.tap();
    const before=await page.evaluate(async module=>(await import(module)).regionalTest(),module);
    assert.equal(before.id,'core-bamboo');
    assert.ok(before.props.length);
    await page.evaluate(async module=>(await import(module)).markTestRift(),module);
    const clicked=await page.waitForFunction(async module=>{
      const value=(await import(module)).regionalTest();
      return value.painted.find(n=>n.id===value.gate?.id);
    },module);
    const entry=await clicked.jsonValue();
    const point=await page.locator('#scene').evaluate((canvas,p)=>{
      const rect=canvas.getBoundingClientRect();
      return {x:rect.left+p.x,y:rect.top+p.y-24*p.scale};
    },entry);
    await page.touchscreen.tap(point.x,point.y);
    const exit=page.locator('#rift-run');
    await exit.waitFor({timeout:10000});
    const inRift=await page.evaluate(async module=>(await import(module)).regionalTest(),module);
    assert.equal(inRift.id,'golden-rift');assert.equal(inRift.targets,24);
    assert.ok(inRift.deadline>0);
    await page.evaluate(async module=>(await import(module)).expireTestRift(),module);
    await exit.waitFor({state:'hidden'});
    const back=await page.evaluate(async module=>(await import(module)).regionalTest(),module);
    assert.deepEqual([back.id,back.at],[before.id,before.at]);
    assert.deepEqual(errors,[]);
    console.log('390 × 844: tappable anomaly information, on-map Golden Rift entry, isolated battle scene and exact return verified.');
  }finally{await browser.close();}
}
