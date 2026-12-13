import { cultureBossEncounter,kingdomBossRotation } from './map-boss-behavior.js';
import { findPath } from './map-path.js';
import { MonsterTier,MonsterTierConfig,monsterTier } from './map-monster-tiers.js';
import { ZoneSpawnRegistry,coreBossTiers,pantheonBossFor,zoneBossSpecies } from './map-zone-spawn-registry.js';
import { worldBossMapId,worldNumber,legacyWorldBlockId } from './map-world-regions.js';
import { regionMonsterLevel } from './map-monsters.js';
import { monsterBossAttributes } from './map-monster-stats.js';
import { smallBossTemplate } from './map-small-boss-templates.js';
import { worldBossTemplates, rovingBossIds, rovingBossTemplates } from './map-grand-boss-templates.js';

export const bossRespawnMs=MonsterTierConfig[MonsterTier.MAP_BOSS].respawnMs;
export const grandBossRespawnMs=MonsterTierConfig[MonsterTier.REGION_BOSS].respawnMs;
const grandLedgerKey = 'xuanchao-grand-roster-v1';
const storagePrefix = 'xuanchao-boss-slot-v1:';
export const coreBossLedgerKey='xuanchao-core-bosses-v1';
const adjacent = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const keyOf = (x, y) => x + ',' + y;

export const bossTypes = {
  drake: { sheet: 'boss', family: 'drake', name: '深淵龍', size: 1.7, element: '冰', color: '#a0ddff',
    skill: 'frostBreath', melee: '破甲龍爪', hp: 1.03 },
  general: { sheet: 'boss-general', family: 'sentinel', name: '斷碑將軍', size: 1.55, element: '岩', color: '#e7b36f',
    skill: 'hammerfall', melee: '裂碑揮槌', hp: 1.16 },
  priest: { sheet: 'boss-priest', family: 'wisp', name: '喪燈祭司', size: 1.49, element: '冥', color: '#d6a6f1',
    skill: 'dirge', melee: '引魂杖擊', hp: .88 },
  crab: { sheet: 'boss-crab', family: 'crawler', name: '岩冠蟹皇', size: 1.68, element: '潮', color: '#80d3c8',
    skill: 'crownThorns', melee: '碎礁重鉗', hp: 1.14 },
  warg: { sheet: 'boss-warg', family: 'beast', name: '雙焰狼王', size: 1.64, element: '火', color: '#ffaf66',
    skill: 'cinderRush', melee: '焰牙猛咬', hp: .92 },
};
const smallSkills = {
  crab: ['鏽潮穿刺', '礁脊重刺', '潮壁簇棘'],
  warg: ['荒焰突進', '追魂裂風', '裂跡雙牙'],
  general: ['踏碑碎震', '裂地重槌', '震庭破甲'],
  priest: ['殘燈封地', '幽印破陣', '碎念魂域'],
  drake: ['破霧吐息', '逆鱗霧瀑', '盤角冷流'],
};

function validRecord(record) {
  return Number.isInteger(record?.seed) && record.seed >= 0 && record.seed <= 0xffffffff &&
    Number.isFinite(record.readyAt) && record.readyAt >= 0 &&
    (!record.previous || (Number.isInteger(record.previous.x) && Number.isInteger(record.previous.y)));
}

export function createBossRegistry(storage, { now = Date.now, random = Math.random, worldRegions = [] } = {}) {
  const fallback = new Map();
  const fixed=new Map(worldRegions.filter(region=>region.core?.boss).map(region=>[region.core.boss,region.id]));
  const maps=worldRegions.filter(region=>region.kind!=='settlement'&&!region.core&&!region.rift).map(region=>region.id);
  const mapIds=new Set(maps);
  const nextSeed = previous => {
    const seed = Math.floor(random() * 0x100000000) >>> 0;
    return seed === previous ? (seed + 1) >>> 0 : seed;
  };
  function read(key) {
    try {
      const raw = storage?.getItem(key);
      if (raw) return JSON.parse(raw);
    } catch {
      // Local previews can be run in embedded browsers without persistent storage.
    }
    return fallback.get(key);
  }
  function write(key, value) {
    fallback.set(key, value);
    try {
      storage?.setItem(key, JSON.stringify(value));
    } catch {
      // Keep the encounter active in the current page when storage is unavailable.
    }
    return value;
  }
  function rosterSlots() {
    if(maps.length<rovingBossIds.length-fixed.size&&!fixed.size)return [];
    const saved = read(grandLedgerKey);
    const roster = Object.create(null), reserved = new Set();
    let changed = !saved;
    for (const id of rovingBossIds) {
      const record = saved?.[id];
      const assigned=fixed.get(id);
      const mapId=assigned??record?.mapId;
      if(validRecord(record)&&(assigned||mapIds.has(mapId))&&!reserved.has(mapId)){
        roster[id]=record.mapId===mapId?record:{...record,mapId};
        if(record.mapId!==mapId)changed=true;
        reserved.add(mapId);
      } else {
        changed = true;
      }
    }
    const instant = now();
    for (const id of rovingBossIds) {
      const prior = roster[id];
      if (prior && (!prior.readyAt || prior.readyAt > instant)) continue;
      const open = maps.filter(mapId => !reserved.has(mapId));
      const mapId=fixed.get(id)??open[Math.floor(random()*open.length)]??prior?.mapId??maps.find(name=>!reserved.has(name));
      if (!mapId) continue;
      if (prior) reserved.delete(prior.mapId);
      reserved.add(mapId);
      roster[id] = { mapId, seed: nextSeed(prior?.seed), readyAt: 0, previous: prior?.previous ?? null, revivedAt:prior?instant:0 };
      changed = true;
    }
    if (changed) write(grandLedgerKey, roster);
    return rovingBossIds.flatMap(id => roster[id] ? [{ id, tier: worldBossTemplates[id] ? 'world' : 'grand', ...roster[id] }] : []);
  }
  function readCoreLedger(){
    const value=read(coreBossLedgerKey);
    return value&&typeof value==='object'&&!Array.isArray(value)?value:{};
  }
  function coreSlotsFor(mapId,ledger,state,time){
    const ecology=ZoneSpawnRegistry[mapId];
    if(!ecology)return [];
    const entries=[];
    for(const tier of coreBossTiers){
      const spec=zoneBossSpecies(mapId,tier);
      if(!spec)continue;
      const prior=ledger[spec.id];
      let record=prior;
      if(!validRecord(prior)||prior.readyAt&&prior.readyAt<=time){
        record=ledger[spec.id]={seed:nextSeed(prior?.seed),readyAt:0,previous:prior?.previous??null,
          generation:(Number.isSafeInteger(prior?.generation)&&prior.generation>0?prior.generation:0)+1,
          revivedAt:validRecord(prior)?time:0};
        state.changed=true;
      }
      if(tier===MonsterTier.WORLD_BOSS&&mapId===worldBossMapId){
        const active=pantheonBossFor(record.generation),next=pantheonBossFor((record.generation??1)+1);
        entries.push({...record,id:spec.id,tier,name:record.readyAt?next.name:active.name,mapId,variant:active.id});
      }else entries.push({...record,id:spec.id,tier,name:spec.name,mapId});
    }
    return entries;
  }
  function allCoreSlots(mapIds){
    const ledger=readCoreLedger(),time=now(),state={changed:false};
    const entries=mapIds.flatMap(id=>coreSlotsFor(id,ledger,state,time));
    if(state.changed)write(coreBossLedgerKey,ledger);
    return entries;
  }
  return {
    time: now,
    coreSlots:mapId=>allCoreSlots([mapId]),
    allCoreSlots,
    defeatCore(slot,location){
      const ledger=readCoreLedger(),prior=ledger[slot.id];
      if(!validRecord(prior)||prior.seed!==slot.seed||prior.readyAt)return null;
      const cooldown=MonsterTierConfig[slot.tier].respawnMs;
      ledger[slot.id]={...prior,readyAt:now()+cooldown,previous:{x:location.x,y:location.y}};
      write(coreBossLedgerKey,ledger);
      return ledger[slot.id];
    },
    resolve(id) {
      const key = storagePrefix + id;
      const saved = read(key);
      const prior = validRecord(saved) ? saved : null;
      if (prior && (!prior.readyAt || prior.readyAt > now())) return prior;
      return write(key, { seed: nextSeed(prior?.seed), readyAt: 0, previous: prior?.previous ?? null });
    },
    defeat(id, seed, location) {
      const key = storagePrefix + id;
      const prior = read(key);
      if (!validRecord(prior) || prior.seed !== seed || prior.readyAt) return null;
      return write(key, { seed, readyAt: now() + bossRespawnMs, previous: { x: location.x, y: location.y } });
    },
    rosterSlots,
    grandRoster() { return rosterSlots().filter(slot => slot.tier === 'grand'); },
    worldRoster() { return rosterSlots().filter(slot => slot.tier === 'world'); },
    rovingAt(mapId) { return rosterSlots().find(slot => slot.mapId === mapId) ?? null; },
    defeatRoving(id, mapId, seed, location) {
      const roster = Object.fromEntries(rosterSlots().map(({ id: key, tier, ...slot }) => [key, slot]));
      const prior = roster[id];
      if (!prior || prior.seed !== seed || prior.mapId !== mapId || prior.readyAt) return null;
      const cooldown=worldBossTemplates[id]?MonsterTierConfig[MonsterTier.WORLD_BOSS].respawnMs:grandBossRespawnMs;
      roster[id] = { ...prior, readyAt: now() + cooldown,
        previous: { mapId, x: location.x, y: location.y } };
      write(grandLedgerKey, roster);
      return roster[id];
    },
  };
}

export function coreBossType(regionId,tier,generation=1){
  const rotating=regionId===worldBossMapId&&tier===MonsterTier.WORLD_BOSS;
  const config=rotating?pantheonBossFor(generation):zoneBossSpecies(regionId,tier);
  if(!config)return null;
  const base=tier===MonsterTier.WORLD_BOSS?worldBossTemplates[config.id]:bossTypes[config.familyKey];
  const mapNumber=config.mapNumber??worldNumber(regionId);
  const encounter=tier===MonsterTier.MAP_BOSS?cultureBossEncounter(legacyWorldBlockId(regionId),mapNumber):null;
  const bossRotation=config.behavior&&config.behavior!=='foxSovereign'?null:kingdomBossRotation(mapNumber,config.moves);
  return {...bossTypes[base?.familyKey??config.familyKey],...base,...config,mapNumber,encounter,bossRotation,hp:config.weight??base?.hp??base?.weight??1};
}

function bossFor(region, rovingId) {
  if(region.rift&&!region.rift.boss)return null;
  if (rovingId) {
    const spec = rovingBossTemplates[rovingId];
    const weight = worldBossTemplates[rovingId] ? spec.weight : (spec?.weight ?? 0) - .46;
    return spec ? { ...bossTypes[spec.familyKey], ...spec, hp: bossTypes[spec.familyKey].hp * weight } : null;
  }
  const script = smallBossTemplate(region);
  if (!script) return null;
  const base = bossTypes[script.familyKey], variant = script.skillVariant;
  return { ...base, ...script,
    sheet: script.alternateBody ? 'boss-small-' + script.familyKey : base.sheet,
    color: script.accent, size: base.size * (.93 + script.echelon * .015),
    moves: [{ base: base.skill, name: smallSkills[script.familyKey][variant],bar:'physical',
      rangeScale: [.95, 1, 1.08][variant], areaScale: [.85, 1, 1.12][variant], windupScale: [.90, 1, 1.16][variant] },
      {base:base.skill==='dirge'?'corrosiveBreath':'dirge',name:'領域封咒',bar:'spell'}] };
}

function randomFor(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let n = seed;
    n = Math.imul(n ^ (n >>> 15), n | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 0x100000000;
  };
}

function canSpawn(layout, point) {
  const cell = layout.getCell(point.x, point.y);
  return !cell.blocked && !cell.bridge && !cell.prop && !['water', 'lava', 'shallow-water'].includes(cell.terrain) &&
    !layout.isSafeArea(point.x, point.y) &&
    adjacent.filter(([dx, dy]) => !layout.getCell(point.x + dx, point.y + dy).blocked).length === 4;
}

export function placeWorldBoss(region, layout, record, peers = [], rovingId = null) {
  if (region.kind === 'settlement' || !record || record.readyAt) return null;
  const modern=record.tier&&coreBossType(region.id,record.tier,record.generation);
  const type = modern || bossFor(region, rovingId);
  if (!type) return null;
  const roll = randomFor(record.seed ^ region.seed);
  const previous = !record.previous?.mapId || record.previous.mapId === region.id ? record.previous : null;
  const home = region.spawn;
  const gates = new Set(region.portals.map(portal => keyOf(portal.x, portal.y)));
  const forbidden = [...region.portals, ...region.arrivals, ...(layout.waypoints ?? [])];
  const fits = point => canSpawn(layout, point) && gap(home, point) > 8 &&
    forbidden.every(mark => gap(mark, point) >= 5) && peers.every(peer => gap(peer, point) >= 4.6) &&
    (!previous || gap(previous, point) >= 7);
  const anchors = layout.bossAnchors ?? [home];
  const probes = new Set();
  function tested(point) {
    const key = keyOf(point.x, point.y);
    if (probes.has(key)) return false;
    probes.add(key);
    if (!fits(point)) return false;
    const margin = region.kind === 'field' ? 28 : 19;
    return Boolean(findPath(layout, home, point, (x, y) =>
      x >= Math.min(home.x, point.x) - margin && x <= Math.max(home.x, point.x) + margin &&
      y >= Math.min(home.y, point.y) - margin && y <= Math.max(home.y, point.y) + margin &&
      !gates.has(keyOf(x, y))));
  }
  let point=null;
  if((rovingId&&region.core?.boss===rovingId)||record.tier===MonsterTier.WORLD_BOSS){
    const anchor=anchors[0];
    const sites=[{x:anchor.x+3,y:anchor.y},{x:anchor.x+2,y:anchor.y+3},{x:anchor.x+2,y:anchor.y-3}];
    point=sites.find(site=>canSpawn(layout,site)&&(!previous||gap(previous,site)>2))??sites.find(site=>canSpawn(layout,site));
  }
  if(modern&&record.tier!==MonsterTier.WORLD_BOSS){
    const side=record.tier===MonsterTier.REGION_BOSS?1:-1;
    for(const radius of [12,16,21]){
      for(const offset of [5,-5,0,8,-8]){
        const site={x:home.x+offset,y:home.y+side*radius};
        if(tested(site)){point=site;break;}
      }
      if(point)break;
    }
  }
  for (let i = 0; i < 85 && !point; i++) {
    const a = anchors[Math.floor(roll() * anchors.length)] ?? home;
    const r = region.kind === 'field' ? 13 : 7;
    const candidate = { x: a.x + Math.floor(roll() * (2 * r + 1)) - r, y: a.y + Math.floor(roll() * (2 * r + 1)) - r };
    if (tested(candidate)) point = candidate;
  }
  // Thin corridors and valley banks have a reachable alternative near the entrance.
  for (let i = 0; i < 84 && !point; i++) {
    const angle = roll() * Math.PI * 2, r = 10 + roll() * 19;
    const candidate = { x: home.x + Math.round(Math.cos(angle) * r), y: home.y + Math.round(Math.sin(angle) * r) };
    if (tested(candidate)) point = candidate;
  }
  if (!point) {
    const reachable = [{ ...home, depth: 0 }];
    const seen = new Set([keyOf(home.x, home.y)]);
    for (let index = 0; index < reachable.length && !point; index++) {
      const cell = reachable[index];
      if (cell.depth > 8 && fits(cell)) { point = { x: cell.x, y: cell.y }; break; }
      if (cell.depth >= 48) continue;
      for (const [dx, dy] of adjacent) {
        const x = cell.x + dx, y = cell.y + dy, key = keyOf(x, y);
        if (seen.has(key) || gates.has(key) || layout.getCell(x, y).blocked) continue;
        seen.add(key);
        reachable.push({ x, y, depth: cell.depth + 1 });
      }
    }
  }
  if (!point) return null;
  const mapLevel = regionMonsterLevel(region);
  const tier = modern?MonsterTierConfig[record.tier].loot:worldBossTemplates[rovingId] ? 'world' : rovingId ? 'grand' : 'small';
  const level = modern||tier === 'world' ? type.level :
    Math.min(60, tier === 'grand' ? Math.max(12, mapLevel + 8) : mapLevel + 3 + type.echelon);
  const bodyTier = type.worldOrder > 1 ? 'world' + type.worldOrder : tier;
  const attrs = monsterBossAttributes(type,level,bodyTier);
  const proximity = [];
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const candidate = { x: point.x + dx, y: point.y + dy };
    if (Math.hypot(dx, dy) >= 1.65 && !layout.getCell(candidate.x, candidate.y).blocked &&
        !layout.isSafeArea(candidate.x, candidate.y) && !gates.has(keyOf(candidate.x, candidate.y))) proximity.push(candidate);
  }
  const approach = proximity.sort((a, b) => gap(a, home) - gap(b, home)).find(p =>
    findPath(layout, point, p, (x, y) => Math.abs(x - point.x) <= 3 && Math.abs(y - point.y) <= 3 &&
      !gates.has(keyOf(x, y)))) ?? point;
  return { ...point, id: modern?type.id:rovingId ? tier + '-boss-' + rovingId : 'world-boss', group: null, type, seed: record.seed,
    tier:modern?record.tier:monsterTier({bossTier:tier}),coreSlot:modern?record:null,
    race:type.race,elementId:type.elementId,damageType:type.damageType,bodySize:type.bodySize,bodyScale:type.bodyScale,
    collectionKey:type.collectionKey,visual:type.visual,myth:type.myth,
    bossTier: tier, bodyTier, rovingId, family: type.family, rank: 'boss', level, mapNumber:type.mapNumber, attrs,
    name:type.name,element:type.element,color:type.color,hue:type.hue??0,culture:type.culture,origin:type.origin,
    approach: { ...approach, label: type.name + '附近' } };
}

