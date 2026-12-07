export const bookmarkLimit = 50;
export const bookmarkNameLimit = 32;
export const bookmarkKey = point => point.region + '/' + point.x + '/' + point.y;

export function isBookmarkPoint(point) {
  return typeof point?.region === 'string' && /^zone-\d{2}-field-[1-9]$/.test(point.region) &&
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
    const key = bookmarkKey(point);
    if (unique.has(key)) continue;
    unique.set(key, { name, region: point.region, x: point.x, y: point.y });
    if (unique.size === bookmarkLimit) break;
  }
  return [...unique.values()];
}

export function canBookmarkTile(region, layout, x, y) {
  if (region.kind !== 'field' || x < 1 || y < 1 || x >= layout.width - 1 || y >= layout.height - 1) return false;
  const cell = layout.getCell(x, y);
  return !cell.blocked && cell.terrain !== 'water' && cell.terrain !== 'lava' &&
    !region.portals.some(gate => gate.x === x && gate.y === y);
}

