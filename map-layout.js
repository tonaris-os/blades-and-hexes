import { attachRegionalSites,createSecretRiftLayout } from './map-region-events.js';
import { createCoreLayout } from './map-core-zones.js';
import { createTransportLayout } from './map-transport-layout.js';
import { tileFlags } from './map-isometric-tilemap.js';
import { createValleyPlan } from './map-valley.js';
import { createCapitalPlan } from './map-capital.js';
import { placeTownPeople } from './map-town-npcs.js';

export const CHUNK_SIZE = 64;

const biome = {
  coast: ['sand', 'grass', 'stone', 'water', 'palm', 'reed'],
  forest: ['grass', 'forest', 'dirt', 'water', 'oak', 'rock'],
  frost: ['snow', 'stone', 'ice', 'water', 'pine', 'crystal'],
  desert: ['sand', 'sand', 'stone', 'water', 'rock', 'column'],
  mountain: ['stone', 'grass', 'snow', 'water', 'pine', 'rock'],
  swamp: ['swamp', 'dirt', 'grass', 'water', 'reed', 'oak'],
  volcanic: ['ash', 'stone', 'ruins', 'lava', 'rock', 'crystal'],
  ruins: ['ruins', 'dirt', 'stone', 'water', 'column', 'grave'],
  autumn: ['dirt', 'grass', 'forest', 'water', 'oak', 'grave'],
  jungle: ['forest', 'grass', 'swamp', 'water', 'palm', 'reed'],
  steppe: ['grass', 'grass', 'dirt', 'water', 'rock', 'oak'],
  marsh: ['swamp', 'grass', 'sand', 'water', 'reed', 'rock'],
};
const outside = Object.freeze({ terrain: 'water', prop: null, blocked: true, height: 0 });
const lifts = {
  coast: 43, forest: 46, frost: 58, desert: 49, mountain: 128, swamp: 27,
  volcanic: 78, ruins: 46, autumn: 56, jungle: 55, steppe: 45, marsh: 28,
};
const streamThemes = new Set(['coast', 'forest', 'swamp', 'jungle', 'marsh', 'volcanic']);
const poolThemes = new Set(['swamp', 'marsh', 'volcanic']);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));

function hash(x, y, seed) {
  let value = Math.imul(x, 0x8da6b343) ^ Math.imul(y, 0xd8163841) ^ seed;
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  return ((value ^ (value >>> 16)) >>> 0) / 0x100000000;
}

function noise(x, y, seed, scale) {
  const ix = Math.floor(x / scale), iy = Math.floor(y / scale);
  const tx = smooth(x / scale - ix), ty = smooth(y / scale - iy);
  return lerp(lerp(hash(ix, iy, seed), hash(ix + 1, iy, seed), tx),
    lerp(hash(ix, iy + 1, seed), hash(ix + 1, iy + 1, seed), tx), ty);
}

function segment(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const size = dx * dx + dy * dy;
  return { x: a.x, y: a.y, dx, dy, size,
    minX: Math.min(a.x, b.x) - 5, maxX: Math.max(a.x, b.x) + 5,
    minY: Math.min(a.y, b.y) - 5, maxY: Math.max(a.y, b.y) + 5 };
}

function onPath(x, y, paths, radius) {
  for (const edge of paths) {
    if (x < edge.minX || x > edge.maxX || y < edge.minY || y > edge.maxY) continue;
    const dx = x - edge.x, dy = y - edge.y;
    const t = edge.size ? clamp((dx * edge.dx + dy * edge.dy) / edge.size, 0, 1) : 0;
    if ((dx - t * edge.dx) ** 2 + (dy - t * edge.dy) ** 2 <= radius ** 2) return edge;
  }
  return null;
}

function boundaryPoint(point, width, height) {
  const edges = [
    [point.x, { x: 0, y: point.y }, 'x'],
    [width - 1 - point.x, { x: width - 1, y: point.y }, 'x'],
    [point.y, { x: point.x, y: 0 }, 'y'],
    [height - 1 - point.y, { x: point.x, y: height - 1 }, 'y'],
  ];
  const [distance, end, axis] = edges.reduce((nearest, edge) => edge[0] < nearest[0] ? edge : nearest);
  return distance <= 12 ? { end, axis } : null;
}

function route(a, b, kind, seed, width, height) {
  if (kind === 'settlement' || kind === 'dungeon') {
    const horizontal = hash(b.x, b.y, seed) < .5;
    const turn = horizontal ? { x: b.x, y: a.y } : { x: a.x, y: b.y };
    return [segment(a, turn), segment(turn, b)];
  }
  const vx = b.x - a.x, vy = b.y - a.y;
  const length = Math.hypot(vx, vy) || 1;
  const bends = Math.ceil(length / 24);
  const points = [a];
  const phase = hash(a.x, b.y, seed) * 8;
  for (let i = 1; i < bends; i++) {
    const t = i / bends;
    const stretch = Math.min(19, length * .14) * Math.sin(t * Math.PI * 2.3 + phase) * Math.sin(t * Math.PI);
    points.push({
      x: clamp(Math.round(lerp(a.x, b.x, t) + vy / length * stretch), 1, width - 2),
      y: clamp(Math.round(lerp(a.y, b.y, t) - vx / length * stretch), 1, height - 2),
    });
  }
  points.push(b);
  return points.slice(1).map((point, i) => segment(points[i], point));
}

function makeDungeonRooms(spawn, anchors, width, height, seed) {
  const sites = [spawn, ...anchors];
  for (let j = 1; j < 6; j++) for (let i = 1; i < 6; i++) {
    if (hash(i, j, seed) < .33) continue;
    sites.push({ x: Math.round(width * (i + (hash(i, j, seed ^ 34) - .5) * .56) / 6),
      y: Math.round(height * (j + (hash(i, j, seed ^ 67) - .5) * .56) / 6) });
  }
  return sites.map((site, i) => ({
    ...site, rx: 4 + Math.floor(hash(i, 1, seed) * 8), ry: 4 + Math.floor(hash(i, 2, seed) * 7),
  }));
}

const TOWN_BLOCK = 8;
const plazaFountain = [-3, -2];
const plazaTorches = [[-4, 2], [3, 1]];
const townFixtures = [plazaFountain, [-3, 3], ...plazaTorches, [-2, -2], [2, 2]];
const squareFrontage = [
  [-8, -3], [-5, -3], [3, -4], [6, -4], [3, 4], [6, 4],
  [-10, 4], [-7, 4], [-4, -7], [4, -8], [-4, 9], [3, 8],
];

const CENTER_SIZE = 4;

function placeTownCenter(spawn, paths, marks, capital) {
  // The south-facing door opens onto the plaza, outside the solid footprint.
  const sites = [[4, -3], [5, -3], [5, -2], [4, -5], [5, -5], [6, -4], [6, -6], [7, -5], [7, -7]];
  for (const [dx, dy] of capital ? [[4, 6], [6, 5], ...sites] : sites) {
    const x = spawn.x + dx, y = spawn.y + dy;
    const fits = Array.from({ length: CENTER_SIZE * CENTER_SIZE }, (_, index) => {
      const px = x + index % CENTER_SIZE, py = y - Math.floor(index / CENTER_SIZE);
      return !capital?.reserves(px - spawn.x, py - spawn.y) && !onPath(px, py, paths, 1.6) && !marks.some(mark =>
        Math.max(Math.abs(px - mark.x), Math.abs(py - mark.y)) < 2) &&
        !townFixtures.some(([tx, ty]) => px === spawn.x + tx && py === spawn.y + ty);
    }).every(Boolean);
    if (fits) return { x, y, door: { x: x + 1, y: y + 1, label: '城鎮中心' } };
  }
  return null;
}

function townFootprints(spawn, radius, paths, marks, seed, center, capital) {
  const sites = new Map();
  const key = (x, y) => x + ',' + y;

  function addHouse(x, y, joined = false) {
    const tiles = [[x, y], [x + 1, y], [x, y - 1], [x + 1, y - 1]];
    const canBuild = ([px, py]) => {
      const dx = px - spawn.x, dy = py - spawn.y;
      if (Math.hypot(dx * .85, dy) > radius - 1 || Math.hypot(dx, dy) < 4) return false;
      if (capital?.reserves(dx, dy)) return false;
      if (center && px >= center.x - 1 && px <= center.x + CENTER_SIZE &&
        py >= center.y - CENTER_SIZE && py <= center.y + 2) return false;
      if (townFixtures.some(([tx, ty]) => dx === tx && dy === ty)) return false;
      if (onPath(px, py, paths, 1.6) || marks.some(point =>
        Math.max(Math.abs(px - point.x), Math.abs(py - point.y)) < 2)) return false;
      if (joined) return !sites.has(key(px, py));
      return [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]
        .every(([ox, oy]) => !sites.has(key(px + ox, py + oy)));
    };
    if (tiles.every(canBuild)) tiles.forEach(([tx, ty], index) => sites.set(key(tx, ty), index === 0));
  }

  if (capital) {
    for (const [dx, dy] of capital.innerHouses) addHouse(spawn.x + dx, spawn.y + dy, true);
    for (const [dx, dy] of capital.outerHouses) addHouse(spawn.x + dx, spawn.y + dy);
  }
  for (const [dx, dy] of squareFrontage) addHouse(spawn.x + dx, spawn.y + dy);
  const limit = Math.ceil(radius / (.85 * TOWN_BLOCK));
  for (let row = -limit; row <= limit; row++) for (let column = -limit; column <= limit; column++) {
    const parcel = hash(column, row, seed ^ 875);
    const x = spawn.x + column * TOWN_BLOCK, y = spawn.y + row * TOWN_BLOCK;
    if (Math.hypot(x + 4 - spawn.x, y + 4 - spawn.y) < 9) continue;
    if (parcel > .20) addHouse(x + 3, y + 5);
    if (parcel > .56) addHouse(x + 6, y + 5);
  }
  return sites;
}

export const openBorderWidth=14;

function openBorderTerrain(region){
  const borders=Object.values(region.borders??{});
  if(!borders.length)return null;
  const {width,height,spawn}=region;
  return (x,y)=>{
    for(const edge of borders){
      const vertical=edge.direction==='north'||edge.direction==='south';
      const depth=vertical?(edge.direction==='north'?y:height-1-y):(edge.direction==='west'?x:width-1-x);
      const length=vertical?height:width, middle=vertical?spawn.y:spawn.x;
      const positive=edge.direction==='south'||edge.direction==='east';
      const reach=positive?Math.max(40,length-middle*2+8):Math.min(40,middle-8);
      if(depth<0||depth>=reach)continue;
      const axis=vertical?x:y, seam=vertical?edge.x:edge.y, interior=vertical?spawn.x:spawn.y;
      const blend=Math.min(1,Math.max(0,(depth-5)/(reach-8)));
      const center=Math.round(seam+(interior-seam)*blend);
      const half=Math.round(openBorderWidth/2-(openBorderWidth/2-2)*blend);
      const offset=axis-center;
      if(offset< -half||offset>=half)continue;
      return {terrain:Math.abs(offset)<=1?'road':'dirt',seamGround:true,height:0,prop:null,blocked:false};
    }
    return null;
  };
}

export function createLayout(region) {
  if(region.transit)return createTransportLayout(region);
  if(region.secretRift)return createSecretRiftLayout(region);
  if(region.core)return attachRegionalSites(region,createCoreLayout(region,openBorderTerrain(region)));
  const { width, height, kind, theme, spawn, portals = [], landmarks = [], arrivals = [] } = region;
  const valley = region.design === 'valley' ? createValleyPlan(region) : null;
  const seed = (Number(region.seed) || 60493) | 0;
  const { originX = 0, originY = 0, terrainSeed = seed } = region;
  const lift = lifts[theme] ?? lifts.forest;
  const [base, lush, bare, liquid, tallProp, lowProp] = biome[theme] ?? biome.forest;
  const chamberFloor = theme === 'frost' ? 'frostStone' : theme === 'volcanic' ? 'basalt' : 'stone';
  const marks = [...portals, ...landmarks, ...arrivals].filter(({ x, y }) => Number.isFinite(x) && Number.isFinite(y));
  const rooms = kind === 'dungeon' ? makeDungeonRooms(spawn, marks, width, height, seed) : [];
  const useStream = streamThemes.has(theme) && kind !== 'dungeon';
  const usePools = poolThemes.has(theme);
  const riverAt = x => height * (.36 + .48 * noise(x + originX, 11, terrainSeed ^ 4383, 204)) - originY;
  const riverWidth = x => 2.8 + 2.8 * noise(x + originX, 73, terrainSeed ^ 0x1472b, 44);
  const shoreAt = gy => width * (-.94 + noise(0, gy, terrainSeed ^ 0x474c, 103) * .16);
  const paths = [];
  const docks = [];
  const gateTargets = new Map();
  if (kind !== 'dungeon') for (const portal of portals) {
    const edge = boundaryPoint(portal, width, height);
    if (!edge || portal.mode && !['road', 'ferry'].includes(portal.mode)) continue;
    if (portal.mode === 'ferry') docks.push({ portal, ...edge });
    const inward = edge.axis === 'x'
      ? { x: edge.end.x === 0 ? 12 : width - 13, y: portal.y }
      : { x: portal.x, y: edge.end.y === 0 ? 12 : height - 13 };
    // Both sides of a field seam share the same straight road cross-section.
    gateTargets.set(portal, inward);
    for (const landing of arrivals) {
      if (Math.abs(landing.x - portal.x) + Math.abs(landing.y - portal.y) <= 8 &&
        (edge.axis === 'x' ? landing.y === portal.y : landing.x === portal.x)) gateTargets.set(landing, inward);
    }
    paths.push(segment(edge.end, inward));
  }
  for (const point of new Set(marks.map(mark => gateTargets.get(mark) ?? mark))) {
    const startBank = spawn.y - riverAt(spawn.x), endBank = point.y - riverAt(point.x);
    if (kind === 'field' && useStream && startBank * endBank < 0 && Math.min(Math.abs(startBank), Math.abs(endBank)) > 8) {
      // A short north–south crossing joins the roads on either side of the river.
      const x = Math.round((point.x + spawn.x) / 2), mid = riverAt(x);
      const before = { x, y: Math.round(mid + Math.sign(startBank) * (riverWidth(x) + 4)) };
      const after = { x, y: Math.round(mid + Math.sign(endBank) * (riverWidth(x) + 4)) };
      if (before.y > 0 && before.y < height - 1 && after.y > 0 && after.y < height - 1) {
        paths.push(segment(before, after), ...route(spawn, before, kind, seed, width, height),
          ...route(after, point, kind, seed, width, height));
        continue;
      }
    }
    paths.push(...route(spawn, point, kind, seed, width, height));
  }
  // Generated chambers branch from their nearest connected chamber.
  for (const [i, room] of rooms.entries()) {
    if (!i) continue;
    const previous = rooms.slice(0, i).reduce((near, point) =>
      Math.hypot(point.x - room.x, point.y - room.y) < Math.hypot(near.x - room.x, near.y - room.y) ? point : near);
    paths.push(...route(previous, room, kind, seed, width, height));
  }
  const townRadius = Math.min(width, height) * .31;
  const capital = region.capital ? createCapitalPlan(spawn) : null;
  const townCenter = kind === 'settlement' ? placeTownCenter(spawn, paths, [spawn, ...marks], capital) : null;
  const houses = kind === 'settlement' ? townFootprints(spawn, townRadius, paths, [spawn, ...marks], seed, townCenter, capital) : null;
  let nearRidge;
  if (kind === 'field' && theme === 'mountain') {
    // Keep the nearest ridge in the portrait camera's horizontal field.
    const candidates = [];
    for (let dy = -12; dy <= 12; dy++) for (let dx = -12; dx <= 12; dx++) {
      const distance = Math.hypot(dx, dy), lateral = Math.abs(dx + dy);
      if (distance < 5.8 || lateral > 5) continue;
      candidates.push({ x: spawn.x + dx, y: spawn.y + dy,
        score: distance + lateral * .8 + (dy > dx ? 5 : 0) });
    }
    candidates.sort((a, b) => a.score - b.score);
    nearRidge = candidates.find(({ x, y }) => x > 1 && y > 1 && x < width - 2 && y < height - 2 &&
      !onPath(x, y, paths, 3.5) && marks.every(mark => Math.hypot(x - mark.x, y - mark.y) > 3));
  }
  const cache = new Map();

  function groundWetness(gx, gy) {
    const broad = noise(gx, gy, terrainSeed, 42);
    const detail = noise(gx + 19, gy - 10, terrainSeed ^ 0x1472b, 13);
    return { heightNoise: broad * .73 + detail * .27, detail };
  }

  function generatedHeight(x, y) {
    if (kind !== 'field' || !Number.isFinite(x) || !Number.isFinite(y)) return 0;
    // Both sides of a zone boundary evaluate the same world-space surface.
    // Approaches taper to the same datum as the water and bridge decks.
    const gx = originX + x, gy = originY + y;
    let bank = 1;
    if (useStream) bank *= smooth(clamp((Math.abs(y - riverAt(x)) - riverWidth(x) - 2.2) / 55, 0, 1));
    if (theme === 'coast') bank *= smooth(clamp((gx - shoreAt(gy) - 1.5) / 73, 0, 1));
    if (usePools) bank *= smooth(clamp((groundWetness(gx, gy).heightNoise - .34) /
      (theme === 'volcanic' ? .83 : .43), 0, 1));
    if (!bank) return 0;
    const broad = noise(gx, gy, terrainSeed ^ 0x278b, 101);
    const ridge = noise(gx + 31, gy - 67, terrainSeed ^ 0x928c, 42);
    const rolling = smooth(clamp(broad * .79 + ridge * .21, 0, 1));
    return lift * (.065 + .935 * rolling) * bank;
  }

  function getHeight(x, y) {
    const height = generatedHeight(x, y);
    return valley ? valley.getHeight(x, y, height) : height;
  }

  function land(x, y) {
    const gx = originX + x, gy = originY + y;
    const { heightNoise, detail } = groundWetness(gx, gy);
    const coast = theme === 'coast' && gx < shoreAt(gy);
    const river = useStream && Math.abs(y - riverAt(x)) < riverWidth(x);
    const pool = usePools && heightNoise < .27;
    const bareThreshold = theme === 'desert' ? .25 : theme === 'steppe' ? .22 : .35;
    const terrain = coast || river || pool ? liquid : heightNoise > .57 ? lush : heightNoise < bareThreshold ? bare : base;
    return { terrain, heightNoise, detail };
  }

  function field(x, y, road, rand, path) {
    const { terrain, heightNoise, detail } = land(x, y);
    if (road) {
      if (terrain === liquid) {
        const bridge = path && Math.abs(path.dx) >= Math.abs(path.dy) ? 'x' : 'y';
        return { terrain, prop: null, blocked: false, bridge };
      }
      return { terrain: 'road', prop: null, blocked: false };
    }
    if (terrain === liquid) return { terrain, prop: null, blocked: true };
    const populated = heightNoise > .54 ? .12 : .045;
    const prop = rand < populated ? (detail > .49 ? tallProp : lowProp) : null;
    return { terrain, prop, blocked: prop !== null && prop !== 'reed' && prop !== 'grave' };
  }

  function settlement(x, y, road, rand, path) {
    const dx = x - spawn.x, dy = y - spawn.y;
    const dist = Math.hypot(dx * .85, dy);
    if (dist > townRadius) return field(x, y, road, rand, path);
    const capitalCell = capital?.cell(dx, dy);
    if (capitalCell) return capitalCell;
    if (townCenter && x >= townCenter.x && x < townCenter.x + CENTER_SIZE &&
      y <= townCenter.y && y > townCenter.y - CENTER_SIZE) {
      const anchor = x === townCenter.x && y === townCenter.y;
      return { terrain: 'plaza', prop: anchor ? 'town-center' : null, blocked: true, footprint: 'town-center' };
    }
    if (townCenter && x >= townCenter.x && x < townCenter.x + CENTER_SIZE &&
      y > townCenter.y && y <= townCenter.y + 2) return { terrain: 'plaza', prop: null, blocked: false };
    const building = houses.get(x + ',' + y);
    if (building !== undefined) return { terrain: 'timber', prop: building ? 'building' : null, blocked: true,
      footprint: 'town-house' };
    const wardX = ((dx % TOWN_BLOCK) + TOWN_BLOCK) % TOWN_BLOCK;
    const wardY = ((dy % TOWN_BLOCK) + TOWN_BLOCK) % TOWN_BLOCK;
    const plaza = dist < 8.4;
    const street = wardX < 2 || wardY < 2 || road || plaza || capital?.street(dx, dy);
    const marketPlaza = Math.abs(dx) + Math.abs(dy) <= 8;
    const plazaFloor = marketPlaza ? 'plaza' : 'stone';
    if (marketPlaza && !road && dx * dy > 0 && Math.abs(dx) === 2 && Math.abs(dy) === 2) {
      return { terrain: plazaFloor, prop: 'flowerbed', blocked: false };
    }
    if (plaza && !road && dx === plazaFountain[0] && dy === plazaFountain[1]) return { terrain: 'stone', prop: 'fountain', blocked: true };
    if (plaza && !road && dx === -3 && dy === 3) return { terrain: 'stone', prop: 'statue', blocked: true };
    if (street) {
      const centralLamp = plaza && !road && plazaTorches.some(([tx, ty]) => dx === tx && dy === ty);
      const border = plaza && Math.abs(dx - dy) === 3 && ((dx + dy) & 3) === 1;
      return { terrain: border ? 'ruins' : plazaFloor, paving: capital?.street(dx, dy),
        prop: centralLamp || !plaza && !road && wardX === 1 && wardY === 1 ? 'torch' : null,
        blocked: false };
    }
    const parcel = hash(Math.floor(dx / TOWN_BLOCK), Math.floor(dy / TOWN_BLOCK), seed ^ 875);
    const garden = parcel <= .20;
    const plant = garden && rand < .12;
    return { terrain: garden ? lush : 'dirt', prop: plant ? tallProp : null,
      blocked: Boolean(plant && tallProp !== 'reed' && tallProp !== 'grave') };
  }

  function dungeon(x, y, road, rand, localRooms) {
    const room = localRooms.find(({ x: cx, y: cy, rx, ry }) => Math.abs(x - cx) <= rx && Math.abs(y - cy) <= ry);
    if (!room && !road) {
      const cavity = noise(x, y, seed ^ 823, 15) < .36;
      const wall = localRooms.find(({ x: cx, y: cy, rx, ry }) =>
        x >= cx - rx && x <= cx + rx + 1 && y >= cy - ry - 1 && y <= cy + ry &&
        (x === cx + rx + 1 || y === cy - ry - 1));
      const wallProp = wall ? (x === wall.x + wall.rx + 1 ? 'wall-y' : 'wall-x') : null;
      const solid = !cavity || Boolean(wallProp);
      return { terrain: solid ? 'rockmass' : liquid, prop: wallProp, blocked: true, solid };
    }
    const edge = room && (Math.abs(x - room.x) === room.rx || Math.abs(y - room.y) === room.ry);
    const decoration = edge && !road ? (rand < .06 ? 'torch' : rand < .14 ? 'column' : null) :
      !road && rand < .018 ? (theme === 'frost' || theme === 'volcanic' ? 'crystal' : 'grave') : null;
    return { terrain: !road && (edge || rand < .13) && chamberFloor === 'stone' ? 'ruins' : chamberFloor, prop: decoration,
      blocked: !road && (decoration === 'column' || decoration === 'crystal') };
  }

  function protectedTownRoad(x, y) {
    if (onPath(x, y, paths, 1.6) || [spawn, ...marks].some(mark =>
      Math.max(Math.abs(x - mark.x), Math.abs(y - mark.y)) < 2)) return true;
    if (townCenter?.door.x === x && townCenter.door.y === y) return true;
    return capital?.waypoints.some(point => point.x === x && point.y === y) ||
      capital?.walks.some(([from, to]) => x >= Math.min(from.x, to.x) && x <= Math.max(from.x, to.x) &&
        y >= Math.min(from.y, to.y) && y <= Math.max(from.y, to.y));
  }

  const { npcs, workers } = kind === 'settlement' ? placeTownPeople(region, (x, y) =>
    settlement(x, y, protectedTownRoad(x, y), hash(x, y, seed ^ 999), onPath(x, y, paths, 1.6)),
  protectedTownRoad) : { npcs: [], workers: [] };
  const npcCells = kind === 'settlement' ? new Map([...npcs, ...workers].map(npc => [npc.x + ',' + npc.y, npc])) : null;

  function getChunk(cx, cy) {
    const key = cx + ',' + cy;
    const prior = cache.get(key);
    if (prior) {
      cache.delete(key);
      cache.set(key, prior);
      return prior;
    }
    const x0 = cx * CHUNK_SIZE, y0 = cy * CHUNK_SIZE;
    const inChunk = (minX, minY, maxX, maxY) => minX < x0 + CHUNK_SIZE && maxX >= x0 && minY < y0 + CHUNK_SIZE && maxY >= y0;
    const localPaths = paths.filter(e => inChunk(e.minX, e.minY, e.maxX, e.maxY));
    const localRooms = rooms.filter(({ x, y, rx, ry }) => inChunk(x - rx - 1, y - ry - 1, x + rx + 1, y + ry + 1));
    const localMarks = [spawn, ...marks].filter(({ x, y }) => inChunk(x - 2, y - 2, x + 2, y + 2));
    const cells = Array.from({ length: CHUNK_SIZE * CHUNK_SIZE }, (_, i) => {
      const x = x0 + i % CHUNK_SIZE, y = y0 + Math.floor(i / CHUNK_SIZE);
      if (x < 0 || y < 0 || x >= width || y >= height) return outside;
      const rand = hash(x, y, seed ^ 999);
      const path = onPath(x, y, localPaths, kind === 'field' ? 2.05 : 1.6);
      const road = path ||
        localMarks.some(point => Math.max(Math.abs(x - point.x), Math.abs(y - point.y)) < 2);
      for (const { portal, end, axis } of docks) {
        const along = axis === 'x' ? x : y;
        const across = axis === 'x' ? y : x;
        const shore = axis === 'x' ? portal.x : portal.y;
        const waterEdge = axis === 'x' ? end.x : end.y;
        const center = axis === 'x' ? portal.y : portal.x;
        if (Math.abs(across - center) <= 9 && along >= Math.min(shore, waterEdge) && along <= Math.max(shore, waterEdge)) {
          return Object.freeze({ terrain: 'water', prop: null, blocked: Math.abs(across - center) > 1, height: 0,
            bridge: Math.abs(across - center) > 1 ? null : axis });
        }
      }
      let cell = kind === 'dungeon' ? dungeon(x, y, road, rand, localRooms) :
        kind === 'settlement' ? settlement(x, y, road, rand, path) : field(x, y, road, rand, path);
      const surfaceHeight = getHeight(x, y);
      if (kind === 'dungeon' && !road && !cell.blocked && Math.abs(x - spawn.x) === 3 && Math.abs(y - spawn.y) === 2) {
        cell.prop = 'torch';
      }
      if (kind === 'field' && !road && !cell.blocked && Math.abs(x - spawn.x) === 3 && y === spawn.y + 2) {
        cell.prop = tallProp;
        cell.blocked = tallProp !== 'reed';
      }
      if (kind === 'field' && theme === 'mountain' && !road) {
        const gx = originX + x, gy = originY + y;
        const ridgeSeed = Math.floor(gx / 47), ridgeRow = Math.floor(gy / 47);
        const ridgeX = ridgeSeed * 47 + 10 + Math.floor(hash(ridgeSeed, ridgeRow, terrainSeed ^ 834) * 27);
        const ridgeY = ridgeRow * 47 + 10 + Math.floor(hash(ridgeRow, ridgeSeed, terrainSeed ^ 915) * 27);
        const nearSpawn = nearRidge?.x === x && nearRidge?.y === y;
        const highRidge = gx === ridgeX && gy === ridgeY && surfaceHeight >= 76 &&
          Math.hypot(x - spawn.x, y - spawn.y) > 16 && !onPath(x, y, localPaths, 4.4);
        if (nearSpawn || highRidge) {
          cell.prop = 'mountain';
          cell.blocked = true;
        }
      }
      if (valley) cell = valley.getCell(x, y, cell);
      const npc = npcCells?.get(x + ',' + y);
      if (npc) cell = { ...cell, blocked: true, npc };
      cell.height = surfaceHeight;
      return Object.freeze(cell);
    });
    const chunk = Object.freeze({ cx, cy, x: x0, y: y0, width: CHUNK_SIZE, height: CHUNK_SIZE, cells: Object.freeze(cells) });
    if (cache.size >= 48) cache.delete(cache.keys().next().value);
    cache.set(key, chunk);
    return chunk;
  }

  function getCell(x, y) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x >= width || y >= height) return outside;
    return getChunk(Math.floor(x / CHUNK_SIZE), Math.floor(y / CHUNK_SIZE)).cells[y % CHUNK_SIZE * CHUNK_SIZE + x % CHUNK_SIZE];
  }
  return {
    width, height, chunkSize: CHUNK_SIZE, getCell, getChunk, getHeight,
    getFlags:(x,y)=>tileFlags(getCell(x,y),'COMBAT_ZONE',region.kind==='settlement'||Boolean(valley?.isVillage(x,y))),
    isSafeArea: (x, y) => region.kind === 'settlement' || !!valley?.isVillage(x, y),
    bossAnchors: kind === 'dungeon' ? rooms : kind === 'field' ? paths.flatMap(edge =>
      [.18, .34, .51, .67, .83].map(t => ({
        x: Math.round(edge.x + edge.dx * t), y: Math.round(edge.y + edge.dy * t),
      }))) : [],
    waypoints: capital ? [...capital.waypoints, ...(townCenter ? [townCenter.door] : [])] :
      townCenter ? [townCenter.door] : valley?.landmarks,
    walks: capital?.walks,
    npcs,
    workers,
    getNaturalTerrain: (x, y) => land(x, y).terrain,
  };
}
