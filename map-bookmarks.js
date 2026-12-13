import { canonicalWorldRegionId,capitalId,capitalSpawn,legacyWorldId,worldNumber } from './map-world-regions.js';

export const bookmarkLimit = 50;
export const bookmarkNameLimit = 32;
export const bookmarkKey = point => point.region + '/' + point.x + '/' + point.y;

export function isBookmarkPoint(point) {
  return typeof point?.region === 'string' && (point.region===capitalId||legacyWorldId(point.region)||worldNumber(point.region)!==null) &&
    [point.x, point.y].every(value => Number.isSafeInteger(value) && value >= 0);
}

export function bookmarkName(value) {
  if (typeof value !== 'string') return '';
  const name = value.trim();
  return name.length <= bookmarkNameLimit && !/[\r\n\t]/.test(name) ? name : '';
}

export function cleanBookmarks(value) {
  if (!Array.isArray(value)) return [];
  const unique = new Map();
  for (const point of value) {
    const name = bookmarkName(point?.name);
    if (!name || !isBookmarkPoint(point)) continue;
    const key = bookmarkKey({...point,region:canonicalWorldRegionId(point.region)});
    if (unique.has(key)) continue;
    unique.set(key, { name, region: canonicalWorldRegionId(point.region), x: point.x, y: point.y });
    if (unique.size === bookmarkLimit) break;
  }
  const active=new Set([...unique.values()].filter(point=>!legacyWorldId(point.region)).map(bookmarkKey));
  const plazaOffsets=Array.from({length:80},(_,i)=>(i%2?1:-1)*(2+Math.floor(i/2)));
  let plazaIndex=0;
  return [...unique.values()].map(point=>{
    if(!legacyWorldId(point.region))return point;
    let replacement;
    do {
      const offset=plazaOffsets[plazaIndex++];
      replacement={name:point.name,region:capitalId,x:capitalSpawn.x,y:capitalSpawn.y+offset};
    }while(active.has(bookmarkKey(replacement)));
    active.add(bookmarkKey(replacement));
    return replacement;
  });
}

export function canBookmarkTile(region, layout, x, y) {
  if (x < 1 || y < 1 || x >= layout.width - 1 || y >= layout.height - 1) return false;
  if(region.core?.zone==='PVP_BOSS_ZONE'&&!layout.isSafeArea(x,y))return false;
  const cell = layout.getCell(x, y);
  return !cell.blocked && cell.terrain !== 'water' && cell.terrain !== 'lava' &&
    !region.portals.some(gate => gate.x === x && gate.y === y);
}

