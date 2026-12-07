const margin = 3;
const nearby = [[-1, 0], [1, 0], [0, -1], [0, 1]];

export function randomScrollLanding(region, layout, origin, mobs = [], random = Math.random, admissible=()=>true) {
  if (region.kind !== 'field' || layout.width <= margin * 2 || layout.height <= margin * 2) return null;
  const openLand = (x, y) => {
    const cell = layout.getCell(x, y);
    return !cell.blocked && cell.terrain !== 'water' && cell.terrain !== 'lava';
  };
  const valid = ({ x, y }) => x >= margin && y >= margin && x < layout.width - margin && y < layout.height - margin &&
    admissible({x,y})&&
    Math.hypot(origin.x - x, origin.y - y) >= 12 &&
    region.portals.every(gate => Math.hypot(gate.x - x, gate.y - y) > 2) &&
    mobs.every(mob => !mob.hp || Math.hypot(mob.x - x, mob.y - y) > 3) &&
    openLand(x, y) && nearby.filter(([dx, dy]) => openLand(x + dx, y + dy)).length >= 2;
  for (let attempt = 0; attempt < 32; attempt++) {
    const point = {
      x: margin + Math.floor(random() * (layout.width - margin * 2)),
      y: margin + Math.floor(random() * (layout.height - margin * 2)),
    };
    if (valid(point)) return point;
  }

  const roads = (layout.bossAnchors ?? []).filter(valid);
  return roads.length ? roads[Math.floor(random() * roads.length)] : null;
}

