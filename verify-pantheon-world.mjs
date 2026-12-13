import assert from 'node:assert/strict';
import { regions,mainTown,getRegion,explorationMaps,mapDanger,recommendedGrindingSpots,toWorldPoint,fromWorldPoint } from './map-world.js';
import { capitalSpawn,worldMapId,worldBlocks,worldChunkSpan,canonicalWorldRegionId,worldStationIds,worldBossMapId } from './map-world-regions.js';
import { ZoneSpawnRegistry,pantheonWorldBosses,bossMapIds,ecologyBossMapIds } from './map-zone-spawn-registry.js';
import { MonsterTier,MonsterTierConfig,WorldBossContributions } from './map-monster-tiers.js';
import { createLayout,openBorderWidth } from './map-layout.js';
import { createMonsterPopulation } from './map-monsters.js';
import { routeThroughPortals,WorldChunkStream,seamlessBoundary,openBorderTarget,ZoneManager,zoneCombatPower } from './map-zone-manager.js';
import { planCarriageRoute } from './map-carriage-system.js';
import { findPath } from './map-path.js';
import { createBossRegistry,placeWorldBoss } from './map-bosses.js';
import { SaveManager } from './map-save.js';
import { createLootStore,rollLoot } from './map-loot.js';
import { lootItems } from './map-loot-catalog.js';
import { canBookmarkTile } from './map-bookmarks.js';
import { createCombat } from './map-combat.js';
import { makeSandboxBuild,sandboxFits } from './map-balance-sandbox.js';
import { getHeroRole } from './map-hero-roles.js';
import { cleanCivilizationReputation,civilizationForgeQuote,civilizationStanding,reputationRanks } from './map-civilizations.js';
import { EquipmentGenerator,weaponMonsterBonus } from './map-equipment-system.js';

const {MAP_BOSS,REGION_BOSS,WORLD_BOSS,ELITE}=MonsterTier;
const memory=new Map();
const storage={getItem:key=>memory.get(key)??null,setItem:(key,value)=>memory.set(key,value),
  get length(){return memory.size;},key:index=>[...memory.keys()][index]};
const placements=new Map(),layoutAt=region=>{
  if(!placements.has(region.id))placements.set(region.id,createLayout(region));
  return placements.get(region.id);
};
assert.equal(regions.length,201);
assert.equal(mainTown.name,'潮汐港鎮・萬國樞紐');
assert.equal(mainTown.width,92);
assert.equal(mainTown.height,92);
assert.deepEqual(new Set(mainTown.portals.map(gate=>gate.direction)),new Set(['north','east','south','west']));
assert.equal(layoutAt(mainTown).npcs.find(npc=>npc.id==='confessor').name,'阿努比斯使者・瑪特');
assert.ok(layoutAt(mainTown).npcs.some(npc=>npc.id==='auction'));
assert.ok(layoutAt(mainTown).npcs.some(npc=>npc.id==='researcher'));
for(const block of worldBlocks){
  const maps=explorationMaps.filter(map=>map.block===block.id);
  assert.equal(maps.length,block.last-block.first+1);
  assert.equal(maps[0].number,block.first);assert.equal(maps.at(-1).number,block.last);
  assert.equal(maps[0].core.levels[0],block.min);
  assert.equal(maps.at(-1).core.levels[1],block.max);
}
const anchors=new Map([[1,[1,2]],[2,[2,3]],[3,[3,4]],[28,[9,11]],[56,[19,21]],[84,[29,31]],[112,[39,41]],[142,[49,51]],[172,[59,61]],[200,[68,70]]]);
for(const [number,range] of anchors)assert.deepEqual(explorationMaps[number-1].core.levels,range);
for(const [index,map] of explorationMaps.entries()){
  const [minimum,maximum]=map.core.levels, previous=explorationMaps[index-1]?.core.levels;
  assert.ok(maximum-minimum===1||maximum-minimum===2,map.name);
  if(previous)assert.ok(minimum>=previous[0]&&maximum>=previous[1],map.name);
}
assert.deepEqual(worldBlocks.map(row=>row.id),['fuso','huaxia','lanna','nordic','greco_roman','mesoamerica','egypt_abyss']);
assert.equal(new Set(regions.map(map=>map.worldX+','+map.worldY)).size,201);
for(const map of regions){
  const world=toWorldPoint(map,map.spawn),point=fromWorldPoint(world.x,world.y);
  assert.equal(point.region,map);
  assert.ok(Math.hypot(point.x-map.spawn.x,point.y-map.spawn.y)<1e-9);
}
assert.equal(canonicalWorldRegionId('051'),'core-crypt');
assert.equal(getRegion('pantheon-101').id,'core-lava');
const scheduled=[],loaded=[];
const stream=new WorldChunkStream(map=>{loaded.push(map.id);return {getCell:()=>({})};},{limit:3,schedule:work=>scheduled.push(work)});
stream.load(explorationMaps[0]);
stream.prefetch(explorationMaps[0],getRegion);
stream.prefetch(explorationMaps[9],getRegion);
while(scheduled.length)scheduled.shift()();
assert.ok(loaded.length>1&&stream.layouts.size<=3);
assert.ok(loaded.slice(1).every(id=>explorationMaps[9].portals.some(gate=>gate.to===id&&gate.mode==='boundary')));
const service=new ZoneManager(storage);
assert.equal(service.toggleFavorite(worldMapId(12)),true);
assert.equal(service.toggleFavorite('removed-map'),false);
assert.deepEqual([...new ZoneManager(storage).favorites],[worldMapId(12)]);
assert.equal(service.toggleFavorite(worldMapId(12)),false);
const starter=getRegion(worldMapId(1)),cp=zoneCombatPower(starter).field;
assert.equal(mapDanger(mainTown,{level:1,power:0}),'safe');
assert.equal(mapDanger(starter,{level:1,power:cp},cp),'suitable');
assert.equal(mapDanger(starter,{level:1,power:cp*.8},cp),'challenge');
assert.equal(mapDanger(getRegion(worldMapId(180)),{level:60,power:1e6},1),'danger');
const recommendations=recommendedGrindingSpots({level:1,power:cp,blocks:new Set(['fuso']),current:mainTown,
  powerFor:map=>zoneCombatPower(map).field,experienceFor:()=>1});
assert.equal(recommendations.length,2);
assert.ok(recommendations.every(map=>map.block==='fuso'&&map.core.levels[0]<=3));
assert.equal(starter.borders.east.to,worldMapId(2));
assert.equal(starter.borders.south.to,worldMapId(3));
const stitching=new WorldChunkStream(layoutAt), stitchedStarter=stitching.view(starter,layoutAt(starter),getRegion);
for(const edge of [starter.borders.east,starter.borders.south]){
  const arrival=openBorderTarget(starter,edge);
  const landbridge=starter.portals.find(gate=>gate.mode==='landbridge');
  assert.equal(stitchedStarter.portalAt(starter,landbridge.x,landbridge.y),landbridge);
  assert.equal(stitchedStarter.portalAt(starter,edge.x,edge.y),undefined);
  const path=findPath(stitchedStarter,starter.spawn,arrival,(x,y)=>!stitchedStarter.portalAt(stitchedStarter.owner(x,y),x,y));
  assert.ok(path?.length);assert.equal(stitchedStarter.owner(path.at(-1).x,path.at(-1).y).id,edge.to);
}
assert.ok(explorationMaps.some(map=>Object.values(map.borders).some(gate=>getRegion(gate.to).block!==map.block)));
const {rollForgingMaterials}=await import('./map-loot-table-registry.js');
for(const map of explorationMaps){
  const layout=layoutAt(map),spec=ZoneSpawnRegistry[map.id];
  assert.equal(map.id,worldMapId(map.number));
  assert.ok(routeThroughPortals(mainTown.id,map.id,getRegion)?.length,map.name);
  assert.equal(new Set(map.portals.map(gate=>gate.mode+'/'+gate.direction)).size,map.portals.length,map.name);
  const stitched=stitching.view(map,layout,getRegion);
  assert.ok(stitched);
  for(const gate of map.portals){
    const target=getRegion(gate.to),arrival={x:gate.toX,y:gate.toY};
    const back=target.portals.find(back=>back.to===map.id);
    assert.ok(back);
    if(gate.mode==='boundary'){
      assert.ok(seamlessBoundary(map,target,gate));
      assert.equal(Math.abs(target.worldX-map.worldX)+Math.abs(target.worldY-map.worldY),worldChunkSpan);
      assert.equal(back.mode,'boundary');
      assert.equal(map.width,worldChunkSpan);
      const boundaryWorld=openBorderTarget(map,gate), neighbor=layoutAt(target);
      assert.equal(stitched.owner(boundaryWorld.x,boundaryWorld.y),target);
      const vertical=['north','south'].includes(gate.direction);
      for(let offset=-openBorderWidth/2;offset<openBorderWidth/2;offset++){
        const dx=vertical?offset:0,dy=vertical?0:offset;
        const a=layout.getCell(gate.x+dx,gate.y+dy),b=neighbor.getCell(back.x+dx,back.y+dy);
        assert.ok(!a.blocked&&!b.blocked,map.name+' '+gate.direction);
        assert.equal(a.terrain,b.terrain);assert.equal(a.height,b.height);
      }
    }
    assert.ok(findPath(layout,map.spawn,gate,()=>true,3000),map.name+' '+gate.direction);
    assert.ok(!layoutAt(target).getCell(arrival.x,arrival.y).blocked,target.name);
  }
  assert.equal(Boolean(layout.station),map.number%10===0||map.number%50===1,map.name);
  if(layout.station){
    const camp=layout.station.approach;
    assert.ok(layout.isSafeArea(camp.x,camp.y));
    assert.ok(!service.canPvP(layout,camp,camp));
    assert.ok(canBookmarkTile(map,layout,camp.x,camp.y));
  }
  assert.equal(service.canPvP(layout,map.spawn,map.spawn),map.number>=180);
  assert.ok(map.core.resources.every(item=>lootItems[item]?.kind==='material'));
  for(let roll=0;roll<1;roll+=.1){const draws=[0,roll];
    const item=rollForgingMaterials(map.id,'normal',map.level,()=>draws.shift()??1)[0];
    assert.ok(map.core.resources.includes(item.id)||map.legacyBlock==='east'&&item.id==='basic_ore',map.name);
  }
  const population=createMonsterPopulation(map,layout).entry;
  assert.ok(population.every(mob=>mob.level>=map.core.levels[0]&&mob.level<=map.core.levels[1]),map.name);
  const normals=new Set(population.filter(mob=>mob.tier==='NORMAL').map(mob=>mob.name));
  assert.deepEqual(normals,new Set(spec.normal.map(mob=>mob.name)),map.name);
  assert.equal(population.filter(mob=>mob.tier===ELITE).length,spec.elites.length,map.name);
  assert.equal(Boolean(spec[MAP_BOSS]),map.number===12||map.number%5===0&&map.number!==15);
}
assert.equal(bossMapIds.length,40);
assert.deepEqual(explorationMaps.filter(map=>ZoneSpawnRegistry[map.id][REGION_BOSS]).map(map=>map.number),[50,100,150,195]);
assert.ok(ZoneSpawnRegistry[worldBossMapId][WORLD_BOSS]);
assert.equal(worldStationIds.length,21);
for(const to of worldStationIds.slice(1)){
  const number=getRegion(to).number, entry=worldMapId(Math.floor((number-1)/50)*50+1);
  assert.ok(planCarriageRoute(entry,to,getRegion,layoutAt)?.length,to);
  assert.ok(planCarriageRoute(to,entry,getRegion,layoutAt)?.length,to);
}
assert.equal(planCarriageRoute(worldMapId(50),worldMapId(200),getRegion,layoutAt),null);

const finalMap=getRegion(worldBossMapId);
let time=1000;
const registry=createBossRegistry(storage,{now:()=>time,random:()=>.25,worldRegions:regions});
for(const mapId of ecologyBossMapIds){
  const map=getRegion(mapId),layout=layoutAt(map),peers=[];
  for(const slot of registry.coreSlots(mapId)){
    const boss=placeWorldBoss(map,layout,slot,peers);
    assert.ok(boss?.approach,map.name+' '+slot.name);
    assert.ok(findPath(layout,map.spawn,boss.approach,()=>true,4500),slot.name);
    peers.push(boss);
  }
}
const worldActors=[];
for(let i=0;i<4;i++){
  const expected=pantheonWorldBosses[i%3];
  const slot=registry.coreSlots(worldBossMapId).find(record=>record.tier===WORLD_BOSS);
  assert.equal(slot.name,expected.name);
  assert.equal(slot.generation,i+1);
  const placed=placeWorldBoss(finalMap,layoutAt(finalMap),slot);
  worldActors.push(placed);
  assert.equal(placed.type.behavior,expected.behavior);
  assert.equal(placed.level,70);
  const cooldown=registry.defeatCore(slot,placed.home??placed);
  assert.equal(cooldown.readyAt-time,MonsterTierConfig[WORLD_BOSS].respawnMs);
  assert.equal(registry.coreSlots(worldBossMapId).find(record=>record.tier===WORLD_BOSS).name,pantheonWorldBosses[(i+1)%3].name);
  time=cooldown.readyAt;
}

function activeFight(spec){
  // Keep the authored profile and isolate the time-based mechanics from spawn terrain.
  const role=getHeroRole('knight'),build=makeSandboxBuild(role,spec.level,sandboxFits.epic),point={x:20,y:20};
  const layout={width:60,height:60,isSafeArea:()=>false,getCell:(x,y)=>({blocked:x<1||x>=59||y<1||y>=59})};
  const map={...finalMap,portals:[],spawn:point};
  const hero={x:21,y:20};
  const combat=createCombat(map,layout,0,null,null,role,{profile:()=>({...build.profile,maxHp:60_000})},
    ()=>build.loadout,{random:()=>.01,sandbox:{targets:[{...spec,...point}],rules:{}}});
  combat.update(0,hero);
  const [mob]=combat.units;
  mob.hp=Math.round(mob.attrs.hp*.65);mob.nextAction=Infinity;mob.nextSkill=Infinity;
  combat.attack(hero,1,mob);
  const at=combat.heroStrike.hitAt+1;
  combat.update(at,hero);
  assert.equal(mob.phase,2);
  assert.equal(combat.units.filter(unit=>unit.master===mob).length,3);
  return {combat,mob,hero,at};
}
{
  const {combat,mob,hero,at}=activeFight(worldActors[0]);
  assert.ok(combat.units.some(unit=>unit.name==='阿努比斯木乃伊援軍'));
  mob.roarAt=at+10;
  combat.update(at+10,hero);
  assert.equal(mob.cast.move.name,'滅世龍吟');
  assert.equal(mob.cast.bar,'spell');
}
{
  const {combat,mob,hero,at}=activeFight(worldActors[1]);
  mob.specialIndex=1;mob.nextSkill=mob.nextAction=at+10;
  combat.update(at+10,hero);
  const cast=mob.cast;
  assert.equal(cast.kind,'serpentVolley');
  for(let i=0;i<8;i++){
    combat.update(cast.hitAt+i*cast.move.pulseInterval,hero);
    assert.equal(cast.pulsesDone,i+1);
  }
}
{
  const {combat,mob,hero,at}=activeFight(worldActors[2]);
  assert.ok(mob.solarShield>0);
  mob.roarAt=at+10;
  combat.update(at+10,hero);
  const cast=mob.cast;
  assert.equal(cast.kind,'solarEclipse');assert.equal(cast.shelters.length,3);
  combat.update(cast.hitAt,cast.shelters[0]);
  assert.ok(combat.impacts.some(hit=>hit.amount==='日蝕庇護'));
}
const contribution=new WorldBossContributions();
contribution.add('tank','knight','damageTaken',700);
contribution.add('medic','priest','healing',500);
contribution.add('attack','samurai','damage',300);
assert.deepEqual(contribution.ranking().map(row=>row.id),['tank','attack','medic']);

const highRisk=getRegion(worldMapId(180)),sample={level:56,family:'beast',rank:'boss',tier:'MAP_BOSS'};
const edgeRoll=()=>.35;
const dropsAt=map=>rollLoot(sample,edgeRoll,map.id,'knight',0,null,0,false,map);
const gearDrops=items=>items.some(item=>lootItems[item.id]?.kind==='equipment');
assert.ok(gearDrops(dropsAt(highRisk)));
assert.ok(!gearDrops(dropsAt(getRegion(worldMapId(179)))));
assert.equal(dropsAt(highRisk).find(item=>item.id==='tide_coin').quantity,
  dropsAt(getRegion(worldMapId(179))).find(item=>item.id==='tide_coin').quantity);
const sword=EquipmentGenerator.generate('gear_weapon_knight',1,'common',{role:'knight',random:()=>.9});
const smith=createLootStore(null,{initialWallet:300,initialBag:[sword,{id:'moonlit_silver_ore',quantity:6,rarity:'common',level:1}],
  smithContextAt:()=>true,gearLevelAt:()=>70});
assert.equal(smith.equip('knight',sword.uid).status,'success');
assert.equal(smith.forgeSilverWeapon('knight').status,'success');
assert.equal(smith.wallet,180);
assert.equal(weaponMonsterBonus(smith.gear('knight'),'knight',getRegion(worldMapId(75)),{element:'亡靈'}),.15);

const manager=new SaveManager(storage,{now:()=>time});
manager.create(1,'knight','舊世界旅人');
const key='xuanchao-save-slot-v2:1',old=JSON.parse(storage.getItem(key));
old.currentZoneId='zone-05-dungeon-4-8';old.gridX=27;old.gridY=28;old.gold=177;
const lootKey='xuanchao-adventure-loot-v1',bag=JSON.parse(old.modules[lootKey]);
bag.bookmarks=Array.from({length:50},(_,i)=>({region:'zone-08-field-6',name:'故鄉 '+i,x:30+i,y:30}));
bag.wallet=177;
bag.bag.push({id:'rift_scroll_500',rarity:'rare',quantity:3,level:1});
old.modules[lootKey]=JSON.stringify(bag);
storage.setItem(key,JSON.stringify(old));
const imported=manager.open(1);
assert.equal(imported.data.currentZoneId,mainTown.id);
assert.deepEqual({x:imported.data.gridX,y:imported.data.gridY},capitalSpawn);
assert.equal(imported.data.gold,177);
assert.ok(imported.data.inventoryItems.some(item=>item.id==='rift_scroll_500'&&item.quantity===3));
const migratedBag=JSON.parse(imported.storage.getItem(lootKey));
assert.deepEqual(migratedBag.civilizationReputation,{});
assert.deepEqual(cleanCivilizationReputation({fuso:400,huaxia:-1,egypt_abyss:3_000_000,east:500}),{fuso:400,egypt_abyss:1_000_000});
for(const rank of reputationRanks)assert.equal(civilizationStanding({fuso:rank.threshold},'fuso').name,rank.name);
const fusoRecipe={item:{setTier:1,slot:'weapon'},fee:500};
assert.equal(civilizationForgeQuote(fusoRecipe,{fuso:3000}).fee,420);
assert.equal(civilizationForgeQuote(fusoRecipe,{huaxia:3000}).fee,500);
const adventurer=createLootStore(imported.storage);
for(let i=0;i<20;i++)adventurer.recordAdventureKill({rank:'elite',tier:ELITE},starter);
adventurer.recordAdventureKill({rank:'boss',tier:MAP_BOSS},getRegion(worldMapId(50)));
assert.equal(adventurer.civilizationStanding('fuso').name,'友善');
assert.equal(adventurer.civilizationStanding('huaxia').points,25);
assert.equal(adventurer.civilizationStanding('fuso').fare,.05);
assert.ok(gearDrops(rollLoot(sample,()=>.35,getRegion(worldMapId(179)).id,'knight',0,null,0,false,getRegion(worldMapId(179)),0,{reputationDrop:.12})));
assert.ok(!gearDrops(rollLoot(sample,()=>.35,getRegion(worldMapId(179)).id,'knight',0,null,0,false,getRegion(worldMapId(179)))));
imported.flush();
assert.deepEqual(manager.open(1).data.civilizationReputation,{fuso:100,huaxia:25});
assert.equal(migratedBag.bookmarks.length,50);
assert.equal(new Set(migratedBag.bookmarks.map(point=>point.y)).size,50);
assert.ok(migratedBag.bookmarks.every(point=>point.region===mainTown.id&&canBookmarkTile(mainTown,layoutAt(mainTown),point.x,point.y)));
const roundTrip=await manager.previewImport(await manager.export(1),2);
assert.equal(roundTrip.currentZoneId??roundTrip.data?.currentZoneId,mainTown.id);
assert.deepEqual(roundTrip.civilizationReputation??roundTrip.data?.civilizationReputation,{fuso:100,huaxia:25});
console.log('201 regions, 200 reciprocal portal networks, 21 stations, every spawn pool and regional material group, 40 campaign bosses, 200 local boss habitats, four regional bosses, 2-hour three-boss rotation, seven reputations and legacy migration verified.');
