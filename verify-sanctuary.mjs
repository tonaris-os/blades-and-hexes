import assert from 'node:assert/strict';
import { getRegion,mainTown } from './map-world.js';
import { createLayout } from './map-layout.js';
import { findPath } from './map-path.js';
import { createCombat } from './map-combat.js';
import { ZoneManager } from './map-zone-manager.js';
import { ZoneFlag } from './map-isometric-tilemap.js';
import { SaveManager } from './map-save.js';
import { getHeroRole } from './map-hero-roles.js';
import { createHeroProgression,heroProfile,heroXpAt,statLayoutVersion,xpCurveVersion } from './map-hero-progression.js';
import { createLootStore } from './map-loot.js';
import { createAfflictions } from './map-hero-afflictions.js';
import { canonicalRespawnPoint,deathSource,exileZoneId,outlawSanctuaryId,resolveSanctuaryRespawn,resurrectionVitals,sanctuaryPrayerFee,sanctuarySite } from './map-sanctuary.js';

const manager=new ZoneManager();
for(const id of ['core-harbor','core-bamboo','core-crypt','core-lava','core-abyss',exileZoneId,outlawSanctuaryId]){
  const zone=getRegion(id),layout=createLayout(zone),site=sanctuarySite(zone);
  const priest=layout.npcs.find(npc=>npc.sanctuary), landing=site.respawnPoint;
  assert.ok(priest,site.name);
  assert.ok(findPath(layout,zone.spawn,priest.approach,()=>true,4500),site.name+' priest');
  assert.ok(findPath(layout,zone.spawn,landing,()=>true,4500),site.name+' altar');
  assert.ok(layout.getFlags(landing.x,landing.y)&ZoneFlag.SAFE_ZONE);
  assert.ok(!layout.sanctuaryAt(site.entry.x,site.entry.y));
  assert.equal(manager.recovery(zone,layout,landing),6);
  assert.equal(manager.canPvP({...layout,getFlags:()=>ZoneFlag.PVP_BOSS_ZONE|ZoneFlag.WALKABLE},landing,zone.spawn),false);
  assert.equal(manager.permitsSanctuaryEntry(layout,landing,-1),Boolean(site.outlaw));
  assert.equal(manager.permitsSanctuaryEntry(layout,landing,0),true);
}
const canonical=canonicalRespawnPoint(null,getRegion);
assert.equal(canonical.zoneId,mainTown.id);
assert.notDeepEqual(canonical,sanctuarySite(getRegion(exileZoneId)).respawnPoint);
assert.deepEqual(canonicalRespawnPoint({zoneId:'missing',x:500,y:1},getRegion),canonical);
const europe=getRegion('core-crypt'),europeanSite=sanctuarySite(europe),europeanAnchor=europeanSite.respawnPoint;
assert.deepEqual(canonicalRespawnPoint({zoneId:europe.id,x:500,y:1,churchName:'假祭壇'},getRegion),europeanAnchor);
assert.equal(resolveSanctuaryRespawn(europeanAnchor,0,getRegion).zoneId,europe.id);
assert.equal(resolveSanctuaryRespawn(europeanAnchor,-10,getRegion).zoneId,exileZoneId);
assert.equal(resolveSanctuaryRespawn({zoneId:outlawSanctuaryId},-10,getRegion).zoneId,outlawSanctuaryId);
assert.equal(resolveSanctuaryRespawn(europeanAnchor,-10,getRegion,{zoneId:outlawSanctuaryId}).zoneId,outlawSanctuaryId);

const knight=getHeroRole('knight'), healthy=heroProfile(knight), weakened=heroProfile(knight,{},undefined,undefined,undefined,undefined,0,{},true);
for(const key of Object.keys(healthy.attributes)){
  assert.equal(weakened.baseAttributes[key],healthy.baseAttributes[key]);
  assert.equal(weakened.attributes[key],healthy.attributes[key]*.9);
}
const fieldLayout=createLayout(europe);
const healAt=point=>{
  const game=createCombat(europe,fieldLayout,0,null,null,knight,undefined,null,{initialHp:1,initialMp:1,sandbox:{targets:[],rules:{}}});
  game.update(0,point);game.update(1000,point);
  return {hp:game.player.hp-1,mp:game.skills.mp-1};
};
const regular=healAt(europe.spawn),blessed=healAt(europeanAnchor);
assert.ok(blessed.hp>=regular.hp*6&&blessed.hp<=regular.hp*6+5);
assert.ok(blessed.mp>=regular.mp*6&&blessed.mp<=regular.mp*6+5);
const killer=deathSource({name:'紅名水手',kind:'player',alignment:-110});
const afflictions=createAfflictions(()=>({}));
afflictions.apply({type:'poison',duration:4000,factor:.25},0,100,{forced:true,source:killer});
afflictions.advance(1000,(_type,damage,source)=>{
  assert.equal(damage,25);assert.deepEqual(source,killer);return false;
});

let wall=1_000_000,frozen=false;
const values=new Map(),storage={getItem:key=>values.get(key)??null,setItem(key,value){
  if(frozen)throw new Error('storage unavailable');
  values.set(key,value);
},removeItem:key=>values.delete(key)};
const saves=new SaveManager(storage,{now:()=>wall});
saves.create(1,'knight','回魂驗證');
let live={currentZoneId:europe.id,gridX:europeanAnchor.x,gridY:europeanAnchor.y,currentHP:30,currentMP:30};
const slot=saves.open(1);
slot.bind(()=>live);
slot.storage.setItem('xuanchao-role-progress-v1-knight',JSON.stringify({xp:heroXpAt(20)+2000,statVersion:statLayoutVersion,xpCurveVersion,spent:[]}));
slot.bindSanctuary(europeanAnchor);
slot.storage.setItem('xuanchao-adventure-loot-v1',JSON.stringify({wallet:100,bag:[{id:'red_potion',rarity:'common',level:1,quantity:4}],
  hardRules:{alignment:-3100}}));
assert.throws(()=>slot.bindSanctuary(europeanAnchor),/紅名/);
const loot=createLootStore(slot.storage,{accountVault:slot,now:()=>wall,random:()=>.1});
const progress=createHeroProgression(slot.storage);
const previous=saves.inspect(1).data.exp;
live={...live,currentHP:0};
const settle=()=>progress.settleDeath(knight,-3100,(xpLoss,record)=>loot.deathDrop(europe.id,europe.spawn,()=>true,(bag,result)=>{
  slot.commitDeath(bag,record,{killer:killer.name,kind:killer.kind,killerAlignment:killer.alignment,alignment:-3100,xpLoss,drops:result.drops});
}));
frozen=true;
assert.equal(settle().status,'storage');
assert.equal(loot.countItem('red_potion'),4);
assert.equal(progress.profile(knight).xp,previous);
frozen=false;
assert.equal(settle().status,'success');
const dead=saves.inspect(1).data;
assert.equal(dead.currentHP,0);
assert.equal(dead.deathReport.killerAlignment,-110);
assert.ok(dead.deathReport.xpLoss>0);
assert.equal(loot.countItem('red_potion'),3);
assert.equal(dead.hardRules.achievements.deaths,1);
assert.equal(dead.exp,previous-dead.deathReport.xpLoss);
const reload=saves.open(1);
const revived=resurrectionVitals(weakened);
reload.reviveAtSanctuary(revived);
let saved=saves.inspect(1).data;
assert.equal(saved.currentZoneId,exileZoneId);
assert.equal(saved.currentHP,revived.hp);
assert.equal(saved.currentMP,revived.mp);
assert.equal(saved.soulWeaknessUntil,wall+60000);
assert.equal(saved.deathReport,null);
assert.deepEqual(saved.respawnPoint,europeanAnchor);
assert.throws(()=>reload.reviveAtSanctuary(revived),/已復活/);
const exileLoot=createLootStore(reload.storage,{accountVault:reload,now:()=>wall});
assert.equal(exileLoot.paySanctuaryPrayer(sanctuaryPrayerFee,next=>reload.commitSanctuaryPrayer(next,{hp:healthy.maxHp,mp:healthy.maxMp})).status,'success');
saved=saves.inspect(1).data;
assert.equal(saved.gold,75);
assert.equal(saved.currentHP,healthy.maxHp);
assert.equal(saved.soulWeaknessUntil,0);
assert.deepEqual((await saves.import(await saves.export(1),2)).respawnPoint,europeanAnchor);
console.log('Seven sanctuary layouts, walkable altars, 6× sanctuary healing, no PvP, death-source metadata, atomic death and retry, red exile, 35%/25% revival, and paid cure verified.');
