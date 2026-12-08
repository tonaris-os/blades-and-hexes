import assert from 'node:assert/strict';
import { autoHuntBoss,bossAssistTarget,bossBurstScore,bossDangerWindows,bossDodgeRoute,bossInterruptSlots,bossInterruptTiming,nextBossHitDamage,threatenedOnRoute } from './map-boss-assist.js';
import { autoRotation,loadHuntPreferences } from './map-auto-combat.js';
import { balanceArena,makeSandboxBuild } from './map-balance-sandbox.js';
import { createCombat,monsterMoves,strikeCovers } from './map-combat.js';
import { getHeroRole } from './map-hero-roles.js';
import { skillsFor } from './map-hero-skills.js';
import { MonsterState } from './map-monster-ai.js';
import { monsterAttributes } from './map-monster-stats.js';
import { canStep } from './map-path.js';

const mob={hp:100,tier:'MAP_BOSS'};
assert.ok(bossAssistTarget(mob));
for(const tier of ['NORMAL','ELITE','MAP_BOSS','REGION_BOSS','WORLD_BOSS']){
  assert.equal(autoHuntBoss({...mob,tier},true),['MAP_BOSS','REGION_BOSS'].includes(tier),tier);
  assert.equal(autoHuntBoss({...mob,tier},false),false,tier);
}
assert.ok(!bossAssistTarget({...mob,ai:{returning:true}}));
assert.ok(!bossAssistTarget({...mob,tier:'ELITE'}));
const tiles={getCell:(x,y)=>({blocked:x===3&&y===1})};
const bounds=({x,y})=>Math.abs(x)<9&&Math.abs(y)<9&&!(x===2&&y===-1);
const casts=['ring','pool','cone','line'].map(shape=>({
  mob,bar:'spell',starts:0,hitAt:1600,origin:{x:0,y:0},target:{x:0,y:0},dx:1,dy:0,
  move:{shape,size:3,width:.6,angle:Math.PI/5},
}));
for(const cast of casts){
  const origin={x:2,y:0},windows=bossDangerWindows([cast],[],0),speed=.0025,radius=.28;
  assert.ok(strikeCovers(cast,origin));
  const route=bossDodgeRoute({layout:tiles,origin,start:origin,now:0,speed,radius,windows,boss:cast.origin,canEnter:bounds});
  assert.ok(route?.length,cast.move.shape);
  let prior=origin;
  for(const tile of route){
    assert.ok(bounds(tile)&&canStep(tiles,prior.x,prior.y,tile.x,tile.y));
    prior=tile;
  }
  assert.deepEqual(threatenedOnRoute(windows,origin,route,0,speed,radius),[]);
}
const basic={...casts[0],bar:null,kind:'melee',hitAt:1000};
assert.equal(bossDangerWindows([basic],[],0).length,0);
const predicted=bossDangerWindows([basic,{...basic},{...casts[0],hitAt:1600}],[],0,{includeBasic:true});
const forecast=(cast,point)=>strikeCovers(cast,point)?25:0;
assert.equal(nextBossHitDamage(predicted,{x:0,y:0},[],0,.004,forecast),50);
assert.equal(nextBossHitDamage(predicted,{x:0,y:0},[{x:5,y:0}],0,.004,forecast),0);
const arenaStrike={...casts[0],hitAt:950,move:{shape:'ring',arena:true,size:12,shelter:1.5},shelters:[{x:2,y:0}]};
const arenaWindows=bossDangerWindows([arenaStrike],[{...casts[1],next:1950,ends:2800,interval:800}],0);
const retreat=bossDodgeRoute({layout:tiles,origin:{x:0,y:0},start:{x:0,y:0},now:0,speed:.0025,radius:.28,windows:arenaWindows,
  boss:{x:0,y:0},canEnter:bounds});
assert.ok(retreat?.length);
assert.deepEqual(threatenedOnRoute(arenaWindows,{x:0,y:0},retreat,0,.0025,.28),[]);
const pulses={...casts[2],hit:true,hitAt:850,pulsesDone:1,move:{...casts[2].move,pulses:3,pulseInterval:180}};
assert.deepEqual(bossDangerWindows([pulses,{...casts[1],cancelled:true}],[],900).map(hit=>hit.time),[1030,1210]);

const store=new Map(), storage={getItem:key=>store.get(key),setItem:(key,value)=>store.set(key,value)};
const preferences=loadHuntPreferences(storage);
assert.equal(preferences.autoAttackBosses,true);
preferences.setAutoAttackBosses(false);
assert.equal(loadHuntPreferences(storage).autoAttackBosses,false);

const {region,layout}=balanceArena(),hero=region.spawn;
const role=getHeroRole('mage'),build=makeSandboxBuild(role,35,{rarity:'uncommon',enchant:0,tomeRank:0});
const skills=skillsFor(role),loadout=[skills[0],skills[2],skills[4]];
const spec={x:hero.x+1,y:hero.y,id:'boss-assist-target',name:'測試首領',rank:'boss',tier:'MAP_BOSS',family:'sentinel',level:35,
  attrs:monsterAttributes('sentinel',35,'small')};
const game=createCombat(region,layout,0,null,null,role,{profile:()=>build.profile},()=>loadout,
  {random:()=>.43,sandbox:{targets:[spec],rules:{invincible:true}}});
game.update(0,hero);
const boss=game.units.find(unit=>unit.id===spec.id);
game.select(boss);
game.attack(hero,1,boss);game.update(310,hero);
boss.nextSkill=boss.nextAction=Infinity;
const time=game.player.attackLockedUntil+50;
assert.ok(game.castSkill(0,hero,time).spec);
const priorMotion=game.skills.motion;
boss.cast={mob:boss,kind:'dirge',bar:'spell',move:monsterMoves.dirge,origin:boss.home,target:hero,starts:time,
  hitAt:time+340,ends:time+1300,dx:-1,dy:0,hit:false};
boss.ai.transition(MonsterState.CASTING);
const interrupt=boss.cast, permit=unit=>unit===boss;
assert.deepEqual(bossInterruptSlots(game.skills,loadout,()=>true,hero,boss,time+30),[]);
assert.ok(game.castSkill(1,hero,time+30,{permit,fighting:true,interrupt}).error);
assert.equal(game.skills.motion,priorMotion);
interrupt.hitAt=time+1700;interrupt.ends=time+2400;
game.player.attackLockedUntil=time+900;
assert.deepEqual(bossInterruptSlots(game.skills,loadout,id=>id!==loadout[1].id,hero,boss,time+45),[]);
assert.deepEqual(bossInterruptSlots(game.skills,loadout,()=>true,hero,boss,time+45),[1]);
const tacticalBar=Array(7).fill(null).concat(loadout[1]);
assert.deepEqual(bossInterruptSlots(game.skills,tacticalBar,()=>true,hero,boss,time+45),[]);
assert.ok(bossInterruptTiming(game.skills,1,loadout[1],hero,boss,time+45));
assert.ok(game.castSkill(0,hero,time+45,{permit,fighting:true,interrupt}).error);
const counter=game.castSkill(1,hero,time+45,{permit,fighting:true,interrupt});
assert.equal(counter.spec.id,loadout[1].id);
assert.notEqual(game.skills.motion,priorMotion);
assert.ok(game.skills.interrupting(interrupt));
assert.ok(game.player.attackLockedUntil<=time+45);
for(let tick=time+60;tick<time+1530;tick+=20)game.update(tick,hero);
assert.equal(interrupt.cancelled,true);
assert.notEqual(boss.cast,interrupt);
for(const tier of ['MAP_BOSS','REGION_BOSS','WORLD_BOSS']){
  const root={...skills[3],id:'poise-root-test',kind:'target',style:'prayer',power:0,range:5,mp:0,windup:100,
    conditions:[{type:'root',duration:1000}]};
  const trial=createCombat(region,layout,0,null,null,role,{profile:()=>build.profile},()=>[root],
    {random:()=>.1,sandbox:{targets:[{...spec,tier}],rules:{invincible:true}}});
  trial.update(0,hero);
  const target=trial.units.find(unit=>unit.id===spec.id);
  target.nextSkill=target.nextAction=Infinity;
  trial.select(target);
  assert.ok(trial.castSkill(0,hero,25).spec);
  trial.update(trial.skills.motion.impactAt,hero);
  assert.ok(target.poise<target.poiseMax,tier);
  assert.equal(trial.skills.status(target,'root',1000),0,tier);
}
const protectAt=time+1500;
game.protectArrival(protectAt);
assert.equal(game.player.immuneUntil,protectAt+2000);
assert.equal(game.player.arrivalProtectedUntil,protectAt+2000);
const incoming={...interrupt,cancelled:false,hit:false,origin:hero,target:hero,move:{...monsterMoves.dirge,shape:'ring',size:15,arena:true}};
const exposed=createCombat(region,layout,0,null,null,role,{profile:()=>build.profile},()=>loadout,{random:()=>.43,sandbox:{targets:[spec],rules:{}}});
exposed.update(0,hero);
exposed.protectArrival(100);
assert.ok(exposed.roll(101));
assert.equal(exposed.player.immuneUntil,2100);
assert.equal(exposed.forecastPlayerHit(incoming,hero,2099),0);
assert.ok(exposed.forecastPlayerHit(incoming,hero,2100)>0);
const recovery=time+1500;
assert.equal(bossBurstScore(game.skills,2,hero,{...boss,poiseBrokenUntil:recovery+150},recovery),0);
assert.ok(bossBurstScore(game.skills,2,hero,{...boss,poiseBrokenUntil:recovery+3000},recovery)>0);
const order=autoRotation([loadout[0],loadout[2],{...loadout[1],id:'locked'}],{
  enabled:id=>id!=='locked',hp:.9,mp:.9,fighting:true,castingLocked:false,restrained:false,canCleanse:()=>false,
  activeBuff:()=>false,liveSummons:0,marked:true,role:role.id,bossFight:true,burstScore:slot=>slot===1?2:0,
});
assert.equal(order[0],1);
assert.ok(!order.includes(2));
console.log('Boss warning geometry, terrain and arena shelter, interrupt pre-emption and timing, enabled slots, burst window and persistent consent setting verified.');

if(process.argv.includes('--browser')){
  const {productionBrowser}=await import('./qa-production-browser.mjs');
  const {browser,page,assets,origin,errors}=await productionBrowser({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  try{
    await page.goto(origin);
    const church=await page.evaluate(async assets=>{
      const {SaveManager}=await import(assets+'map-save.js');
      const {getRegion,regions}=await import(assets+'map-world.js');
      const {worldMapId}=await import(assets+'map-world-regions.js');
      const {createLayout}=await import(assets+'map-layout.js');
      const {createBossRegistry,placeWorldBoss}=await import(assets+'map-bosses.js');
      const {createMonsterPopulation}=await import(assets+'map-monsters.js');
      const {sanctuarySite}=await import(assets+'map-sanctuary.js');
      const {traceWalkable}=await import(assets+'map-path.js');
      const zone=getRegion(worldMapId(12)),layout=createLayout(zone),population=createMonsterPopulation(zone,layout);
      const ledger=createBossRegistry(localStorage,{worldRegions:regions});
      const boss=placeWorldBoss(zone,layout,ledger.coreSlots(zone.id)[0],population.entry);
      if(!boss)throw Error('Missing tier-3 boss for the retreat fixture.');
      const positions=[];
      for(let dy=-9;dy<=9;dy++)for(let dx=-9;dx<=9;dx++){
        const x=boss.x+dx,y=boss.y+dy,distance=Math.hypot(dx,dy);
        if(distance<7||distance>9||layout.getCell(x,y).blocked||layout.isSafeArea(x,y)||
          !traceWalkable(layout,{x,y},boss)||population.entry.some(mob=>Math.hypot(mob.x-x,mob.y-y)<6))continue;
        positions.push({x,y,distance});
      }
      const point=positions.sort((a,b)=>b.distance-a.distance)[0];
      if(!point)throw Error('Missing safe approach for the retreat fixture.');
      const church=sanctuarySite(getRegion(worldMapId(51))).respawnPoint;
      const manager=new SaveManager(localStorage);
      manager.create(1,'knight','撤退驗收');
      const session=manager.open(1);
      session.bind(()=>({currentZoneId:zone.id,gridX:point.x,gridY:point.y,currentHP:12,respawnPoint:church}));
      session.storage.setItem('xuanchao-adventure-loot-v1',JSON.stringify({bag:[
        {id:'return_scroll',rarity:'common',level:1,quantity:1},
      ]}));
      session.storage.setItem('xuanchao-hunting-v1',JSON.stringify({potions:{hp:0,mp:0,weight:true}}));
      session.dismissTutorial();
      manager.create(2,'knight','巡邏迴避驗收');
      const bypass=manager.open(2);
      bypass.bind(()=>({currentZoneId:zone.id,gridX:point.x,gridY:point.y}));
      bypass.storage.setItem('xuanchao-hunting-v1',JSON.stringify({autoAttackBosses:false}));
      bypass.dismissTutorial();
      manager.create(3,'knight','世界首領驗收');
      const worldSession=manager.open(3),altar=getRegion(worldMapId(200)),altarLayout=createLayout(altar);
      const altarPopulation=createMonsterPopulation(altar,altarLayout);
      const worldLedger=createBossRegistry(worldSession.storage,{worldRegions:regions});
      const slots=worldLedger.coreSlots(altar.id);
      worldLedger.defeatCore(slots.find(slot=>slot.tier==='MAP_BOSS'),altar.spawn);
      const worldBoss=placeWorldBoss(altar,altarLayout,slots.find(slot=>slot.tier==='WORLD_BOSS'),altarPopulation.entry);
      let worldPoint;
      for(let y=worldBoss.y-6;y<=worldBoss.y+6&&!worldPoint;y++)for(let x=worldBoss.x-6;x<=worldBoss.x+6;x++){
        const distance=Math.hypot(x-worldBoss.x,y-worldBoss.y);
        if(distance<4||distance>6||altarLayout.getCell(x,y).blocked||altarLayout.isSafeArea(x,y)||
          !traceWalkable(altarLayout,{x,y},worldBoss))continue;
        worldPoint={x,y};break;
      }
      if(!worldPoint)throw Error('Missing approach for the world boss.');
      worldSession.bind(()=>({currentZoneId:altar.id,gridX:worldPoint.x,gridY:worldPoint.y}));
      worldSession.dismissTutorial();
      return church;
    },assets);
    await page.goto(origin+'/play/retreat#play-1');
    await page.locator('#combat-auto').tap();
    await page.locator('#return-channel').waitFor({state:'visible',timeout:5000});
    await page.waitForFunction(name=>document.querySelector('#combat-log')?.textContent.includes(name),church.churchName,{timeout:10000});
    assert.equal(await page.locator('#combat-auto').getAttribute('aria-pressed'),'false');
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('xuanchao-save-slot-v2:1')));
    assert.equal(saved.currentZoneId,church.zoneId);
    assert.deepEqual([saved.gridX,saved.gridY],[church.x,church.y]);
    assert.equal(saved.inventoryItems.some(item=>item.id==='return_scroll'),false);
    const auto=page.locator('#combat-auto');
    await page.goto(origin+'/play/bypass#play-2');
    const startingTile=await page.locator('#coordinates').textContent();
    await auto.tap();
    await page.waitForFunction(tile=>document.getElementById('coordinates').textContent!==tile,startingTile,{timeout:5000});
    assert.equal(await auto.getAttribute('data-boss-assist'),'false');
    assert.equal(await auto.getAttribute('aria-pressed'),'true');

    await page.goto(origin+'/play/world#play-3');
    await auto.tap();
    assert.equal(await auto.getAttribute('data-boss-assist'),'false');
    assert.equal(await auto.getAttribute('aria-pressed'),'true');
    await auto.tap();
    await page.locator('#hud-drawer-toggle').tap();
    await page.locator('#atlas-toggle').tap();
    await page.locator('[data-atlas-tab=bosses]').tap();
    const countdown=page.locator('[data-atlas-boss-map="pantheon-200"][data-boss-tier="MAP_BOSS"]');
    const before=await countdown.textContent();
    assert.match(before,/距重生還有 \d+:\d+/);
    await page.waitForFunction(text=>document.querySelector('[data-atlas-boss-map="pantheon-200"][data-boss-tier="MAP_BOSS"]').textContent!==text,
      before,{timeout:3500});
    await page.locator('.atlas-row[data-region="pantheon-200"]').tap();
    const confirm=page.locator('#quest-boss-confirm');
    await confirm.waitFor({timeout:12000});
    assert.equal(await auto.getAttribute('aria-pressed'),'false');
    await confirm.locator('[value=engage]').tap();
    await page.waitForFunction(()=>document.getElementById('combat-auto').dataset.bossAssist==='true');
    assert.deepEqual(errors,[]);
    console.log('Browser verified boss emergency return, bypass without pausing, live respawn countdown, and explicit world-boss consent.');
  }finally{await browser.close();}
}
