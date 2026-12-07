import { zoneRandom } from './map-core-zones.js';
import { ZoneSpawnRegistry } from './map-zone-spawn-registry.js';
import { MonsterTier } from './map-monster-tiers.js';
export const monsterFamilies = {
  wisp: { label: '靈體', scale: .76, speed: 300, bases: [5, 7, 12, 15, 13, 7], skill: 'pool' },
  beast: { label: '走獸', scale: .92, speed: 210, bases: [12, 10, 16, 4, 11, 12], skill: 'pounce' },
  crawler: { label: '甲蟲', scale: .94, speed: 268, bases: [10, 15, 10, 9, 10, 12], skill: 'spike' },
  sentinel: { label: '重甲', scale: 1.12, speed: 405, bases: [16, 20, 5, 7, 8, 14], skill: 'quake' },
  drake: { label: '龍獸', scale: 1.48, speed: 375, bases: [19, 21, 9, 17, 14, 16], skill: 'breath' },
};

const biomes = {
  coast: ['潮沫靈', '鹽脊獵犬', '汐殼蟹', '鹽岩守像', '星潮龍', '#64cfe2', '潮'],
  forest: ['孢光靈', '青苔獵犬', '腐木甲蟲', '古木守像', '根冠龍', '#a9c95c', '木'],
  frost: ['寒霧靈', '白牙雪狼', '霜殼蟲', '冰陵守像', '霜脊龍', '#a0ddff', '冰'],
  desert: ['砂旋靈', '燥砂鬣犬', '砂背甲蟲', '黃銅守像', '沙冠龍', '#e9ba63', '砂'],
  mountain: ['嵐磷靈', '斷崖灰狼', '巖背甲獸', '峽岩守像', '崇嶺龍', '#bad2c6', '岩'],
  swamp: ['腐沼靈', '泥足獵犬', '黏沼蟹', '泥盔守像', '腐澤龍', '#a4c65f', '毒'],
  volcanic: ['燼燈靈', '赤鬃獵犬', '炎甲獸', '玄火守像', '熔脊龍', '#ff8955', '火'],
  ruins: ['碎碑怨靈', '荒墟葬犬', '遺骸甲蟲', '斷碑守像', '失冠龍', '#c89ff0', '冥'],
  autumn: ['楓燈靈', '赭尾獵犬', '伏葉甲蟲', '朱砂守像', '朱翼龍', '#f3a67b', '風'],
  jungle: ['雨孢靈', '斑爪獵獸', '翠殼甲獸', '密藤守像', '雨冠龍', '#60d39a', '藤'],
  steppe: ['草渦靈', '暮風狼', '硬脊草蟲', '蹄原守像', '烈風龍', '#e2cf81', '風'],
  marsh: ['蘆燈靈', '水岸獵犬', '芒殼蟹', '沉舟守像', '荷汐龍', '#72d1ce', '水'],
};

const kinds = Object.keys(monsterFamilies);
const biomeHue = { frost: 22, desert: -16, swamp: 31, volcanic: -29, ruins: 53, autumn: -12, jungle: 17, steppe: 9, marsh: 13 };
const CHUNK = 20;
const neighbors = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clampLevel = value => Math.max(1, Math.min(60, value));
const coord = (x, y) => x + ',' + y;

function random(seed) {
  let state = seed >>> 0;
  return () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
}

export function regionMonsterLevel(region) {
  if(region.core)return region.core.levels[0];
  if(region.rift)return clampLevel(1+Math.floor((region.rift.floor-1)/8));
  const stage = region.kind === 'dungeon' ? 3 + region.floor * 2 : Math.abs(region.grid?.x ?? 0) + Math.abs(region.grid?.y ?? 0);
  return clampLevel(1 + (region.district - 1) * 4 + stage);
}

export const monsterBodyMultipliers = { normal: 1, elite: 2, small: 4, grand: 8, world: 16, world2: 32, world3: 64 };
const combatScaling = {
  normal: [1, 1, 1, 1, 10],
  elite: [1.55, 1.18, 1.14, 1.17, 10],
  small: [3.75, 1.66, 1.36, 1.49, 12],
  grand: [6.15, 1.96, 1.66, 1.8, 14],
  world: [9.7, 2.35, 2.13, 2.18, 16],
  world2: [11.9, 2.62, 2.35, 2.50, 17],
  world3: [14.1, 2.94, 2.65, 2.63, 18],
};

export function monsterAttributes(family, level, rank) {
  const tier = rank === 'boss' ? 'small' : rank;
  const body = monsterBodyMultipliers[tier] ?? monsterBodyMultipliers.normal;
  const [bulk, offense, plating, casting, leash] = combatScaling[tier] ?? combatScaling.normal;
  const [str, con, dex, int, wis, cha] = monsterFamilies[family].bases.map((value, index) =>
    Math.round(value + level * [.8, 1.05, .49, .74, .43, .25][index]));
  return { str: str * body, con: con * body, dex: dex * body, int: int * body, wis: wis * body, cha: cha * body,
    hp: Math.round((23 + con * 3.2) * bulk), attack: Math.round((5 + str * .8) * offense),
    armor: Math.round(con * .29 * plating), focus: Math.round((5 + int * .95) * casting),
    alert: 3.2 + Math.min(2.1, wis * .043), rally: 3 + cha * .032,
    stride: Math.max(145, monsterFamilies[family].speed - dex * 1.6),
    interval: Math.max(720, 1880 - dex * 17), leash,
  };
}

function buildMob(region, point, family, id, group = null, rank = 'normal', adjustment = 0) {
  const zone = biomes[region.theme] ?? biomes.coast;
  const level = clampLevel(regionMonsterLevel(region) + adjustment + (rank === 'boss' ? 4 : rank === 'elite' ? 2 : 0));
  const impactMaterial=family==='wisp'?(region.theme==='ruins'?'undead':'mineral'):undefined;
  const originalName=family==='drake'&&rank!=='boss'?zone[4].replace(/龍$/,'幼龍'):zone[kinds.indexOf(family)];
  return { ...point, id, family, rank, tier:rank==='elite'?MonsterTier.ELITE:MonsterTier.NORMAL, group, level, element: zone[6],
    color:zone[5],impactMaterial,name:originalName,
    hue:biomeHue[region.theme]??0,attrs:monsterAttributes(family,level,rank) };
}

function buildable(layout, x, y) {
  const cell = layout.getCell(x, y);
  return !layout.isSafeArea(x, y) && !cell.blocked && !cell.bridge && !cell.prop && cell.terrain !== 'water' && cell.terrain !== 'lava';
}

function reachable(layout, origin) {
  const found = [{ x: origin.x, y: origin.y, length: 0 }], seen = new Set([coord(origin.x, origin.y)]);
  for (let index = 0; index < found.length; index++) {
    const node = found[index];
    if (node.length >= 29) continue;
    for (const [dx, dy] of neighbors) {
      const x = node.x + dx, y = node.y + dy, id = coord(x, y);
      if (seen.has(id) || layout.getCell(x, y).blocked) continue;
      seen.add(id);
      found.push({ x, y, length: node.length + 1 });
    }
  }
  return found;
}

function corePopulation(region,layout){
  const {width,spawn,seed,core}=region;
  const ecology=ZoneSpawnRegistry[region.id];
  if(!ecology)return {entry:[],targets:[],chunk:()=>[]};
  const [minimum,maximum]=core.levels, mobs=[],targets=[],occupied=new Set();
  const canSpawn=(x,y)=>{
    const cell=layout.getCell(x,y);
    const point={x,y};
    return !layout.isSafeArea(x,y)&&!cell.blocked&&!cell.bridge&&!cell.prop&&
      !occupied.has(coord(x,y))&&distance(point,spawn)>3&&region.portals.every(portal=>distance(point,portal)>6)&&
      !(core.boss&&distance(point,region.landmarks[0])<11);
  };
  const groups=Array.from({length:26},(_,index)=>({
    x:Math.floor(10+(index%7)*(width-20)/6),
    y:spawn.y+[-15,-6,7,19][Math.floor(index/7)],
  }));
  groups.unshift(...ecology.elites.map((_,index)=>({x:spawn.x-9-index*5,y:spawn.y+(index?-13:12)})));
  for(const [index,anchor] of groups.entries()){
    const elite=index<ecology.elites.length;
    const count=elite?1:index%4===1?4:3;
    const group='ecology-'+index;
    for(let member=0;member<count;member++){
      for(let attempt=0;attempt<48;attempt++){
        const x=anchor.x+Math.floor(zoneRandom(index*19+member,attempt,seed)*11)-5;
        const y=anchor.y+Math.floor(zoneRandom(attempt,index*19+member,seed+99)*9)-4;
        if(!canSpawn(x,y))continue;
        occupied.add(coord(x,y));
        const species=elite?ecology.elites[index]:ecology.normal[(index+member)%ecology.normal.length];
        const {family,name,element,color,aggro,impactMaterial,culture,origin,art}=species;
        const spread=Math.min(maximum,60)-minimum;
        const level=elite?species.level:Math.min(maximum,minimum+Math.floor(x/(width-1)*spread*.91)+Number(member===2));
        const rank=elite?'elite':'normal',attrs=monsterAttributes(family,level,rank);
        if(core.dress==='lava')attrs.armor=Math.ceil(attrs.armor*1.65+6);
        if(core.dress==='bamboo')attrs.alert=Math.min(attrs.alert,3.4);
        const id=elite?species.id:species.id+'-'+group+'-'+member;
        mobs.push({x,y,id,name,level,rank,tier:elite?MonsterTier.ELITE:MonsterTier.NORMAL,family,element,aggro,attrs,impactMaterial,culture,origin,art,
          group,color,frostWeakness:core.dress==='lava'?1.27:1,hue:core.dress==='lava'?-23:core.dress==='crypt'?42:core.dress==='bamboo'?24:53,
          ecologyElite:elite?id:null,
          type:elite?{moves:[{base:species.move,name:species.attack,bar:'physical'}]}:null});
        if(member===0&&(elite||index%5===0))targets.push({x,y,label:elite?name+' · 精英':name+'棲地'});
        break;
      }
    }
  }
  return {entry:mobs,targets,chunk:()=>[]};
}

export function createMonsterPopulation(region, layout) {
  if(region.core)return corePopulation(region,layout);
  if (region.kind === 'settlement') return { entry: [], targets: [], chunk: () => [] };
  const safe = [region.spawn, ...region.arrivals, ...region.portals, ...(layout.waypoints ?? [])];
  const allowed = (x, y) => buildable(layout, x, y) && safe.every(point => distance({ x, y }, point) >= 3.45);
  const randomEntry = random(region.seed ^ 0x795a);
  const deck = ['wisp', 'beast', 'crawler', 'sentinel'];
  const order = [...deck.slice(region.district % 4), ...deck.slice(0, region.district % 4)];
  const clear = reachable(layout, region.spawn).filter(point => allowed(point.x, point.y));
  const near = clear.filter(point => point.length >= 5 && point.length <= 14);
  const entry = [], targets = [];
  const anchors = near.filter(point => Math.abs(point.x - region.spawn.x + point.y - region.spawn.y) <= 6);
  const initial = anchors.find(point => point.length >= 6) ?? near[0] ?? clear[0];
  if (initial) {
    const dragonRange = region.kind === 'field' && region.district >= 7 && region.grid?.y === 0 && Math.abs(region.grid?.x) === 1;
    entry.push(buildMob(region, initial, dragonRange ? 'drake' : order[0], 'entry-solo-0'));
    targets.push({ x: initial.x, y: initial.y, label: '散居區' });
  }
  const camps = clear.filter(point => point.length >= 10 && point.length <= 24 && (!initial || distance(point, initial) >= 7));
  let camp = null;
  for (const point of camps) {
    const group = clear.filter(member => distance(point, member) <= 2.2 && (!initial || distance(member, initial) >= 6));
    if (group.length < 4) continue;
    camp = point;
    const width = region.kind === 'dungeon' ? 4 : 5;
    const members = [point, ...group.filter(member => member !== point).sort((a, b) => distance(b, point) - distance(a, point))];
    members.slice(0, width).forEach((member, index) => entry.push(buildMob(region, member,
      order[(index + 1) % order.length], 'entry-camp-' + index, 'entry-camp', index === 0 ? 'elite' : 'normal')));
    targets.push({ x: point.x, y: point.y, label: '怪物聚落' });
    break;
  }
  for (const point of near) {
    if (entry.length >= (camp ? 9 : 5)) break;
    if (entry.every(member => distance(member, point) >= 4.2) && randomEntry() > .34)
      entry.push(buildMob(region, point, order[entry.length % order.length], 'entry-solo-' + entry.length));
  }
  const elitePoint = clear.find(point => point.length >= 11 && entry.every(member => distance(member, point) >= 5.6));
  if (elitePoint) {
    entry.push(buildMob(region, elitePoint, order[0], 'entry-elite', null, 'elite'));
    targets.push({ x: elitePoint.x, y: elitePoint.y, rank: 'elite', label: '菁英怪' });
  }

  function chunk(cx, cy) {
    const roll = random(region.seed + Math.imul(cx, 0x7535) + Math.imul(cy, 0x1e35a7bd));
    const units = [], tries = [];
    for (let attempt = 0; attempt < 30; attempt++) {
      const x = cx * CHUNK + 1 + Math.floor(roll() * (CHUNK - 2));
      const y = cy * CHUNK + 1 + Math.floor(roll() * (CHUNK - 2));
      const point = { x, y };
      if (distance(point, region.spawn) < 16 || !allowed(x, y) || entry.some(member => distance(member, point) < 4)) continue;
      if (tries.every(other => distance(other, point) >= 4.4)) tries.push(point);
    }
    for (const [index, point] of tries.slice(0, 2 + Number(roll() > .56)).entries()) {
      const id = coord(cx, cy) + '-' + index;
      const family = deck[(roll() * 4) | 0];
      const together = index === 0 && roll() > .58;
      const group = together ? id : null;
      units.push(buildMob(region, point, family, id, group, together ? 'elite' : 'normal', (roll() * 3 | 0) - 1));
      if (!together) continue;
      for (const [dx, dy] of neighbors) {
        const x = point.x + dx, y = point.y + dy;
        if (allowed(x, y)) units.push(buildMob(region, { x, y }, deck[(roll() * 4) | 0], id + '-' + coord(dx, dy), group));
      }
    }
    return units;
  }
  return { entry, targets, chunk };
}

export const monsterChunkSize = CHUNK;
