import { regions } from './map-world.js';
import { createLayout } from './map-layout.js';

const fields = new Map();
for (const region of regions) {
  if(region.kind==='field'&&region.grid)fields.set(key(region.district, region.grid.x, region.grid.y), region);
}

const cliff = Object.freeze({ terrain: 'rockmass', blocked: true, solid: true, prop: null });
const ocean = Object.freeze({ terrain: 'water', blocked: true, prop: null });

function key(district, x, y) {
  return district + ':' + x + ',' + y;
}

export function createDistrictView(region, localLayout) {
  if(region.kind!=='field'||!region.grid)return null;
  const { width, height, district, grid } = region;
  const layouts = new Map([[region.id, localLayout]]);
  const entries = new Map([[region.id, new Map(region.portals.map(portal => [portal.x + ',' + portal.y, portal]))]]);

  function owner(x, y) {
    if (x >= 0 && y >= 0 && x < width && y < height) return region;
    return fields.get(key(district, grid.x + Math.floor(x / width), grid.y + Math.floor(y / height)));
  }

  function layoutFor(field) {
    if (!layouts.has(field.id)) layouts.set(field.id, createLayout(field));
    return layouts.get(field.id);
  }

  function local(field, x, y) {
    return { x: x + region.originX - field.originX, y: y + region.originY - field.originY };
  }

  function getCell(x, y) {
    const field = owner(x, y);
    if (!field) return region.theme === 'coast' && x + region.originX < -width ? ocean : cliff;
    if (field === region) return localLayout.getCell(x, y);
    const point = local(field, x, y);
    return layoutFor(field).getCell(point.x, point.y);
  }

  function getHeight(x, y) {
    const minX = (-1 - grid.x) * width, minY = (-1 - grid.y) * height;
    const boundedX = Math.max(minX, Math.min(minX + width * 3 - .001, x));
    const boundedY = Math.max(minY, Math.min(minY + height * 3 - .001, y));
    const field = owner(boundedX, boundedY);
    const point = local(field, boundedX, boundedY);
    return layoutFor(field).getHeight(point.x, point.y);
  }

  function portalAt(field, x, y) {
    if (!field) return undefined;
    if (!entries.has(field.id)) {
      entries.set(field.id, new Map(field.portals.map(portal => [portal.x + ',' + portal.y, portal])));
    }
    const point = local(field, x, y);
    return entries.get(field.id).get(point.x + ',' + point.y);
  }

  return {
    // Path keys use the total district width. Local coordinates may extend
    // negative when the player is near a neighbor on the west or north.
    width: width * 3,
    height: height * 3,
    terrainOriginX: region.originX,
    terrainOriginY: region.originY,
    owner, getCell, getHeight, local, layoutFor, portalAt,
  };
}
