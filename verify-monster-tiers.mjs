import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {MonsterTier,MonsterTierConfig,monsterTier,avoidsTier,immovableMonster,monsterBodyGrade} from './map-monster-tiers.js';
import {ZoneSpawnRegistry,coreBossTiers,pantheonWorldBosses,zoneBossSpecies} from './map-zone-spawn-registry.js';
import {worldBossMapId,worldMapId} from './map-world-regions.js';
import {getRegion,regions} from './map-world.js';
import {createLayout} from './map-layout.js';
import {createMonsterPopulation} from './map-monsters.js';
import {monsterAttributes,monsterBossAttributes,monsterStatKeys} from './map-monster-stats.js';
import {coreBossType,createBossRegistry,placeWorldBoss} from './map-bosses.js';
import {createCombat} from './map-combat.js';
import {hasPaintedMonster,paintedMonsterPose} from './map-monster-raster.js';
import {monsterDeathMs,monsterSpriteKeys} from './map-monster-sheets.js';
import {createLootStore,lootRank,monsterLootPreview} from './map-loot.js';
import {physicalHitChance} from './map-basic-strike.js';
import {monsterRaces,monsterElements,monsterDamageTypes,monsterBodies,conditionRaceMultiplier} from './map-monster-ecology.js';
import {weaponMonsterBonus} from './map-equipment-system.js';
import {statusHitChance,monsterBodyRadius} from './map-combat-mechanics.js';
import {LootTableRegistry} from './map-loot-table-registry.js';
import {createHeroProgression,heroXpAt} from './map-hero-progression.js';
import {getHeroRole} from './map-hero-roles.js';
import {loadHuntPreferences} from './map-auto-combat.js';
import {soulbound} from './map-player-trade.js';

const {NORMAL,ELITE,MAP_BOSS,REGION_BOSS,WORLD_BOSS}=MonsterTier;
const memory=()=>{const db=new Map();return {getItem:key=>db.get(key),setItem:(key,value)=>db.set(key,value)};};
const role=getHeroRole('knight');
assert.deepEqual(Object.values(MonsterTierConfig).map(tier=>[tier.size,tier.respawnMs]),[
  [1,30000],[1.2,240000],[1.45,900000],[1.75,1800000],[2.2,7200000],
]);
const hasRaster=key=>hasPaintedMonster(key)||monsterSpriteKeys.includes(key)||key==='jiangshi-original';
const mapBossArt=new Set(),regionalArt=new Set();

const fieldCatalog=Object.values(ZoneSpawnRegistry).flatMap(zone=>[...zone.normal,...zone.elites,
  zone[MAP_BOSS]??zone.localBoss,zone[REGION_BOSS]].filter(Boolean)).concat(pantheonWorldBosses);
assert.equal(fieldCatalog.length,2207);
assert.equal(new Set(fieldCatalog.map(mob=>mob.id)).size,fieldCatalog.length);
assert.equal(new Set(fieldCatalog.map(mob=>mob.name)).size,fieldCatalog.length);
for(const [key,labels] of Object.entries({race:monsterRaces,elementId:monsterElements,damageType:monsterDamageTypes,bodySize:monsterBodies}))
  assert.deepEqual(new Set(fieldCatalog.map(mob=>mob[key])),new Set(Object.keys(labels)),key);
const radii=Object.keys(monsterBodies).map(bodySize=>monsterBodyRadius({bodySize}));
assert.ok(radii.every((radius,i)=>!i||radius>radii[i-1]));
assert.ok(Object.values(ZoneSpawnRegistry).every(zone=>zone.normal.length===8&&zone.elites.length===2));
assert.equal(conditionRaceMultiplier({race:'construct'},'poison'),0);
assert.equal(conditionRaceMultiplier({race:'construct'},'bleed'),0);
assert.equal(conditionRaceMultiplier({race:'beast'},'fracture'),1.25);
const silver={weapon:{weaponMaterial:'silver'}}, holy={weapon:{weaponMaterial:'holy'}};
assert.equal(weaponMonsterBonus(silver,'knight',worldMapId(1),{race:'undead'}),.15);
assert.equal(weaponMonsterBonus(holy,'knight',worldMapId(101),{race:'demon'}),.20);
assert.equal(weaponMonsterBonus(holy,'knight',worldMapId(101),{race:'construct',element:'亡靈'}),0);

for(const key of ['kappa','banshee','jaguar','jackal','yamata','huitzilopochtli']){
  const pose=(action,phase)=>paintedMonsterPose(key,{action,phase}).index;
  assert.equal(new Set([pose('idle',0),pose('walk',.2),pose('melee',.4),pose('melee',.64)]).size,4);
}
assert.equal(new Set(pantheonWorldBosses.map(boss=>boss.art)).size,3);
assert.ok(pantheonWorldBosses.every(boss=>hasRaster(boss.art)));
assert.equal(immovableMonster({tier:MAP_BOSS}),true);
assert.equal(immovableMonster({tier:ELITE}),false);
assert.equal(avoidsTier({tier:REGION_BOSS},true),true);
assert.equal(avoidsTier({tier:WORLD_BOSS},false),false);
assert.equal(avoidsTier({tier:MAP_BOSS},true),false);
assert.equal(lootRank({tier:REGION_BOSS}),'grand');
assert.equal(LootTableRegistry.chance(WORLD_BOSS,55).fragments[0],4);
assert.ok(LootTableRegistry.chance(NORMAL,30).gear>=.012&&LootTableRegistry.chance(NORMAL,30).gear<=.02);
assert.ok(LootTableRegistry.chance(ELITE,30).gear>=.08&&LootTableRegistry.chance(ELITE,30).gear<=.12);
assert.ok(LootTableRegistry.chance(MAP_BOSS,30).gear>0);

const [heavy,swift,caster]=['bulwark','skirmisher','occult'].map(archetype=>monsterAttributes('sentinel',30,NORMAL,{archetype}));
assert.ok(heavy.hp>swift.hp&&heavy.armor>caster.armor&&heavy.poise>swift.poise&&heavy.debuffReduction>swift.debuffReduction);
assert.ok(swift.evasion>heavy.evasion&&swift.rangedAttack>heavy.rangedAttack&&swift.stride<heavy.stride&&swift.interval<heavy.interval);
assert.ok(caster.focus>heavy.focus&&caster.magicArmor>heavy.magicArmor&&caster.mpRegen>heavy.mpRegen&&caster.dotMultiplier>heavy.dotMultiplier);
assert.ok(caster.castRecoverySpeed>heavy.castRecoverySpeed&&caster.statusSpirit>heavy.statusSpirit);
assert.ok(heavy.attack>caster.attack&&heavy.armorBreak>caster.armorBreak&&swift.criticalDamage>heavy.criticalDamage);
assert.ok(physicalHitChance({level:30,accuracyBonus:.05},{level:30,attrs:swift})<
  physicalHitChance({level:30,accuracyBonus:.05},{level:30,attrs:heavy}));
assert.notEqual(physicalHitChance({level:30,accuracyBonus:.35},{level:30,attrs:swift}),
  physicalHitChance({level:30,accuracyBonus:.05},{level:30,attrs:swift}));
assert.ok(statusHitChance(.88,20,heavy.statusSpirit)>statusHitChance(.88,20,caster.statusSpirit));
for(const [tier,multiple] of [[NORMAL,1],[ELITE,2],[MAP_BOSS,4],[REGION_BOSS,8]]){
  const attrs=monsterAttributes('sentinel',30,tier);
  for(const key of monsterStatKeys)assert.equal(attrs[key],heavy[key]*multiple);
}
const worldProfiles=pantheonWorldBosses.map((boss,i)=>{
  const type=coreBossType(worldBossMapId,WORLD_BOSS,i+1);
  const grade=monsterBodyGrade(WORLD_BOSS,type.worldOrder);
  const stats=monsterBossAttributes(type,type.level,grade);
  assert.equal(stats.tierMultiplier,[16,32,64][i]);
  const rage=monsterBossAttributes(type,type.level,grade,3);
  assert.ok(rage.str>stats.str&&rage.agi>stats.agi&&rage.hp===stats.hp&&rage.attack>stats.attack);
  return stats;
});
assert.ok(worldProfiles[0].hp<worldProfiles[1].hp&&worldProfiles[1].hp<worldProfiles[2].hp);

let wall=10_000;
const storage=memory(), registry=createBossRegistry(storage,{now:()=>wall,random:()=>.413,worldRegions:regions});
for(const [id,ecology] of Object.entries(ZoneSpawnRegistry)){
  const zone=getRegion(id),layout=createLayout(zone);
  const entries=createMonsterPopulation(zone,layout).entry,slots=registry.coreSlots(id);
  assert.deepEqual(new Set(entries.map(mob=>mob.name)),new Set([...ecology.normal,...ecology.elites].map(mob=>mob.name)));
  assert.ok(entries.every(mob=>hasRaster(mob.art??mob.type.art)),id+' monster art');
  assert.ok(entries.every(mob=>mob.attrs.tierMultiplier===(mob.tier===ELITE?2:1)&&
    monsterStatKeys.every(stat=>Number.isInteger(mob.attrs[stat])&&mob.attrs[stat]>0)),id+' real mob stats');
  assert.ok(entries.every(unit=>!layout.getCell(unit.x,unit.y).blocked&&!layout.isSafeArea(unit.x,unit.y)));
  assert.deepEqual(slots.map(slot=>slot.tier),coreBossTiers.filter(tier=>zoneBossSpecies(id,tier)));
  for(const slot of slots){
    const mob=placeWorldBoss(zone,layout,slot,entries);
    assert.ok(mob,'Spawn fits '+slot.name);
    assert.equal(mob.name,zoneBossSpecies(id,slot.tier).name);
    assert.equal(monsterTier(mob),slot.tier);
    assert.ok(hasRaster(mob.art??mob.type.art),mob.name+' boss art');
    if(slot.tier===REGION_BOSS)regionalArt.add(mob.art??mob.type.art);
    if(slot.tier===MAP_BOSS){
      if(ecology.campaignBoss)mapBossArt.add(mob.art??mob.type.art);
      assert.deepEqual(mob.type.moves.map(item=>item.bar),['physical','spell']);
    }
    const delay=MonsterTierConfig[slot.tier].respawnMs;
    assert.equal(registry.defeatCore(slot,mob).readyAt-wall,delay);
    assert.equal(registry.defeatCore(slot,mob),null);
    const reloaded=createBossRegistry(storage,{now:()=>wall,random:()=>.413,worldRegions:regions});
    wall+=delay-1;
    assert.equal(reloaded.coreSlots(id).find(record=>record.id===slot.id).readyAt-wall,1);
    wall++;
    const revived=reloaded.coreSlots(id).find(record=>record.id===slot.id);
    assert.equal(revived.readyAt,0);assert.equal(revived.revivedAt,wall);assert.notEqual(revived.seed,slot.seed);
  }
}
assert.equal(regionalArt.size,4);
assert.equal(mapBossArt.size,40);

function encounter(id){
  const zone=getRegion(id),layout=createLayout(zone), store=memory();
  const clock={wall:10_000};
  const bossRegistry=createBossRegistry(store,{now:()=>clock.wall,random:()=>.33,worldRegions:regions});
  const allyLoot=createLootStore(store,{storageKey:'helper-bag',now:()=>clock.wall});
  const healerLoot=createLootStore(store,{storageKey:'healer-bag',now:()=>clock.wall});
  const loot=createLootStore(store,{storageKey:'hero-bag',now:()=>clock.wall,random:()=>.13});
  const attacker={id:'ally',hp:2000},healer={id:'healer',hp:2000};
  let at=zone.spawn, settlement,notice;
  const game=createCombat(zone,layout,0,bossRegistry,loot,role,createHeroProgression(),null,{
    participantId:'tester',random:()=>.1,alliesAt:()=>[{player:attacker,position:at,roleId:'archer',loot:allyLoot},
      {player:healer,position:at,roleId:'priest',loot:healerLoot}],
    onWorldSettlement(_boss,rows){settlement=rows;},onBossRespawn(mob){notice=mob;},
  });
  game.update(0,at);
  return {game,clock,loot,bossRegistry,allyLoot,healerLoot,attacker,healer,go(point,time){at=point;game.update(time,at);},
    get settlement(){return settlement;},get notice(){return notice;}};
}
{
  const scene=encounter(worldMapId(50)), {game,attacker,loot}=scene;
  const mob=game.units.find(unit=>unit.tier===REGION_BOSS);
  scene.go(mob.approach,10);
  assert.ok(mob.poiseMax>0);
  for(let i=0;i<20&&mob.poise;i++)game.allyHit(attacker,mob,1,20+i,{armorBreak:true,heavy:true});
  assert.equal(mob.poise,0);
  const hp=mob.hp;
  game.allyHit(attacker,mob,20,100);
  assert.equal(hp-mob.hp,27);
  assert.ok(game.impacts.some(hit=>hit.amount==='破防癱瘓！'));
  scene.go(mob.approach,mob.poiseBrokenUntil);
  assert.equal(mob.poise,mob.poiseMax);
  loot.acceptBounty(REGION_BOSS);
  game.allyHit(game.player,mob,4,3200); // Only actual registered allies can use the external hit entry.
  assert.equal(loot.bounties[REGION_BOSS],0);
}
{
  const scene=encounter(worldBossMapId), {game,attacker,healer,loot,healerLoot,allyLoot}=scene;
  const boss=game.units.find(unit=>unit.tier===WORLD_BOSS);
  const opening=boss.attrs;
  const preview=monsterLootPreview(boss,worldBossMapId,'knight');
  assert.ok(preview.some(([name,rate])=>name.includes('典籍')&&rate===LootTableRegistry.chance(WORLD_BOSS,boss.level).tome));
  assert.ok(preview.some(([name,rate])=>name.includes('神話')&&rate===.82));
  scene.go(boss.approach,10);
  game.allyHit(attacker,boss,Math.floor(boss.attrs.hp*.34),20);
  scene.go(boss.approach,186);
  assert.equal(boss.phase,2);
  assert.ok(boss.attrs.int>opening.int&&boss.attrs.spi>opening.spi);
  game.allyHealed(healer,Math.floor(boss.attrs.hp*.36),190,attacker);
  game.allyHit(attacker,boss,Math.floor(boss.attrs.hp*.39),220);
  scene.go(boss.approach,221);
  assert.equal(boss.phase,3);
  assert.ok(boss.attrs.str>opening.str&&boss.attrs.agi>opening.agi&&boss.attrs.hp===opening.hp);
  game.allyHit(attacker,boss,boss.hp,300);
  const [fallen]=game.fallenMonsters(301);
  assert.equal(fallen.id,boss.id);
  assert.equal(fallen.deathAt,300);
  assert.equal(fallen.cast,null);
  assert.equal(game.fallenMonsters(300+monsterDeathMs).length,0);
  assert.equal(game.worldSeconds,7200);
  assert.equal(loot.bag.filter(item=>item.id.startsWith('world_cache_')).length,0);
  const worldGround=loot.ground(worldBossMapId).flatMap(drop=>drop.items);
  assert.equal(worldGround.filter(item=>item.id==='tide_coin').length,9);
  assert.ok(worldGround.filter(item=>item.uid).length<=1);
  assert.deepEqual(scene.settlement.map(row=>row.id),['ally','healer']);
  assert.ok(scene.settlement.every(row=>row.delivered));
  assert.equal(allyLoot.bag[0].id,'world_cache_gold');
  assert.equal(healerLoot.bag[0].id,'world_cache_silver');
  assert.equal(soulbound(healerLoot.bag[0]),true);
  const {receipt,chest}=scene.settlement[1];
  assert.equal(healerLoot.awardWorldChest(receipt,chest,boss.level).status,'already');
  assert.equal(healerLoot.openWorldChest(chest+'/legendary/'+boss.level,getHeroRole('priest')).status,'success');
  assert.equal(healerLoot.countItem('mythic_shard'),11);
  scene.clock.wall+=7200000;
  scene.go(boss.approach,1500);
  assert.equal(scene.notice?.name,pantheonWorldBosses[1].name);
}
{
  const store=memory(),loot=createLootStore(store);
  const limited=createLootStore(store,{storageKey:'quota',capacityAt:()=>0});
  assert.equal(limited.awardWorldChest('trial-cache-01','world_cache_bronze',55).status,'success');
  assert.equal(limited.openWorldChest('world_cache_bronze/legendary/55',role).status,'weight');
  assert.equal(limited.countItem('world_cache_bronze'),1);
  assert.equal(loot.acceptBounty(NORMAL).status,'success');
  loot.recordBountyKill({tier:ELITE});
  assert.equal(loot.bounties[NORMAL],0);
  for(let i=0;i<10;i++)loot.recordBountyKill({tier:NORMAL});
  const saved=createLootStore(store);
  assert.equal(saved.claimBounty(NORMAL).status,'success');
  assert.equal(saved.claimBounty(NORMAL).status,'missing');
  const options=loadHuntPreferences(store);assert.equal(options.autoAttackBosses,true);
  options.setAutoAttackBosses(false);assert.equal(loadHuntPreferences(store).autoAttackBosses,false);
}
console.log('Five spawn pools and draw scales, tier loot, persisted boss clocks, region poise, world phases and personal damage/healing settlement, bounties and hunt preferences verified.');

if(process.argv.includes('--browser')){
  const {chromium}=createRequire(import.meta.url)('C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright');
  const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    const url=new URL('./玄潮群島-角色大廳試玩.html',import.meta.url).href;
    await page.goto(url);
    const zone=getRegion('core-bamboo'),layout=createLayout(zone);
    const death=registry.coreSlots(zone.id).find(slot=>slot.tier===REGION_BOSS);
    const near=placeWorldBoss(zone,layout,{...death,readyAt:0},[]);
    await page.evaluate(({id,at,xp})=>{
      localStorage.setItem('xuanchao-save-slot-v2:1',JSON.stringify({saveVersion:7,characterName:'潮痕',classId:'knight',
        exp:xp,currentZoneId:id,gridX:at.x,gridY:at.y,tutorialSeen:true}));location.hash='play-1';
    },{id:zone.id,at:near.approach,xp:heroXpAt(35)});
    await page.reload();
    await page.waitForFunction(()=>document.getElementById('region-name').textContent==='青苔淺灘');
    await page.locator('#encounter-hud[data-tier="REGION_BOSS"]').waitFor();
    assert.match(await page.locator('#encounter-title').textContent(),/噬潮者/);
    assert.equal(await page.locator('#encounter-poise').isVisible(),true);
    if(process.argv.includes('--proof')){
      await page.waitForTimeout(4400);await page.screenshot({path:'刃與咒-地區首領與韌性.png'});
    }
    await page.locator('#minimap-toggle').tap();
    assert.equal(await page.locator('#radar-boss-roster > p').count(),2);
    assert.match(await page.locator('#radar-boss-roster').textContent(),/獨眼巴克.*存活中/);
    await page.getByRole('button',{name:'關閉區域地圖'}).tap();
    await page.locator('#hud-settings-open').tap();
    assert.equal(await page.locator('#auto-avoid-major').isChecked(),true);
    await page.locator('#auto-avoid-major').uncheck();
    await page.getByRole('button',{name:'關閉戰鬥設定'}).tap();
    await page.locator('#bounty-open').tap();
    await page.locator('[data-bounty="ELITE"]').tap();
    assert.match(await page.locator('#bounty-feedback').textContent(),/已接取/);
    await page.getByRole('button',{name:'關閉懸賞告示板'}).tap();
    await page.keyboard.press('Backquote');
    const launch=await page.locator('#balance-spawn-osiris').getAttribute('href');
    assert.ok(launch.endsWith('/world'));
    const lab=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
    lab.on('pageerror',error=>errors.push(error.message));
    await lab.goto(launch);
    await lab.locator('#encounter-hud[data-tier="WORLD_BOSS"]').waitFor();
    assert.match(await lab.locator('#encounter-title').textContent(),/奧西里斯/);
    assert.equal(await lab.locator('#encounter-poise').isVisible(),false);
    if(process.argv.includes('--proof')){
      await lab.waitForTimeout(4500);await lab.screenshot({path:'刃與咒-世界首領奧西里斯.png'});
    }
    assert.deepEqual(errors,[]);
    console.log('Mobile view: region double bar, radar, avoid setting, bounty acceptance, and isolated GM world boss launch verified.');
  }finally{await browser.close();}
}

