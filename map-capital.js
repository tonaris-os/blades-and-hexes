const LIMIT = 12;
const marketSites = [[-7, 2], [-7, 4], [-7, 6], [-7, 8], [-3, 3], [-3, 5], [-3, 7], [-3, 9],
  [-19, -3], [-17, -3], [-15, -3], [-19, 3], [-17, 3], [-15, 3]];
const innerHouses = [
  ...[-9, -6, -3].flatMap(y => [-10, -8, -6, -4].map(x => [x, y])),
  [-10, 4], [-10, 7], [-10, 10], [2, -9],
  [9, 3], [9, 6], [9, 9], [2, 10], [4, 10], [6, 10],
];
const outerHouses = [
  ...[-15, 16].flatMap(y => [-11, -8, -5, 3, 6, 9].map(x => [x, y])),
  ...[-16, 15].flatMap(x => [-10, -7, -4, 4, 7, 10].map(y => [x, y])),
  [-21, -5], [-21, 6], [-18, -5], [-18, 6],
];
const walks = [
  [[-9, -8], [-3, -8]], [[-9, -5], [-3, -5]], [[-5, 3], [-5, 9]],
  [[-20, 0], [-14, 0]], [[0, 2], [0, 9]], [[2, -1], [8, -1]],
];

export function createCapitalPlan(spawn) {
  const key = (x, y) => x + ',' + y;
  const stalls = new Set(marketSites.map(([x, y]) => key(x, y)));
  const people = new Set([[-6, 2], [-6, 5], [-6, 7], [-4, 3], [-4, 8], [-20, -1], [-16, 2],
    [-15, -2], [-18, 1]].map(([x, y]) => key(x, y)));
  const plaza = (x, y) => x >= -8 && x <= -2 && y >= 1 && y <= 10 ||
    x >= -21 && x <= -14 && Math.abs(y) <= 4;
  const keep = (x, y) => x >= 4 && x <= 9 && y >= -9 && y <= -4;
  const forecourt = (x, y) => x >= 3 && x <= 10 && y >= -3 && y <= -1;
  const rampart = (x, y) => Math.max(Math.abs(x), Math.abs(y)) === LIMIT;
  const street = (x, y) => x >= -10 && x <= -2 && (y === -8 || y === -5) ||
    x >= 8 && x <= 10 && (y === 4 || y === 7) ||
    Math.abs(x) <= 10 && (y === -14 || y === 14);
  const points = [
    [3, -3, '王城正門'], [-5, 4, '中央市集'], [-7, -8, '內城住宅區'], [-17, 0, '渡港商街'],
    [0, LIMIT + 2, '南城門外'],
    [0, -LIMIT - 2, '北城門外'], [-LIMIT - 2, 0, '渡港門外'], [LIMIT + 2, 0, '東城門外'],
  ];
  return {
    waypoints: points.map(([x, y, label]) => ({ x: spawn.x + x, y: spawn.y + y, label })),
    innerHouses,
    outerHouses,
    walks: walks.map(route => route.map(([x, y]) => ({ x: spawn.x + x, y: spawn.y + y }))),
    street,
    reserves(x, y) {
      return Math.abs(Math.max(Math.abs(x), Math.abs(y)) - LIMIT) <= 1 ||
        plaza(x, y) || keep(x, y) || forecourt(x, y) || street(x, y) ||
        Math.abs(x) <= 1 && Math.abs(y) <= LIMIT + 2 || Math.abs(y) <= 1 && Math.abs(x) <= LIMIT + 2;
    },
    cell(x, y) {
      if (keep(x, y)) return { terrain: 'plaza', blocked: true, footprint: 'capital-keep',
        prop: x === 4 && y === -4 ? 'capital-keep' : null };
      if (rampart(x, y)) {
        const axis = Math.abs(y) === LIMIT ? 'x' : 'y';
        const across = axis === 'x' ? x : y;
        if (Math.abs(across) <= 1) return { terrain: 'plaza', paving: true, blocked: false,
          prop: across === 0 ? 'capital-gate-' + axis : null };
        const tower = Math.abs(x) === LIMIT && Math.abs(y) === LIMIT;
        const buttress = Math.abs(across) === 6;
        return { terrain: 'plaza', blocked: true,
          prop: tower ? 'capital-tower' : Math.abs(across) === 2 ? null :
            (buttress ? 'capital-buttress-' : 'capital-wall-') + axis };
      }
      if (plaza(x, y)) {
        const id = key(x, y), blocked = stalls.has(id);
        const prop = blocked ? ((x + y) & 2) ? 'capital-stall-russet' : 'capital-stall' :
          people.has(id) ? 'capital-citizen' : null;
        return { terrain: 'plaza', paving: true, blocked, prop };
      }
      if (forecourt(x, y) || Math.abs(x) <= 1 && Math.abs(y) <= LIMIT + 2 ||
        Math.abs(y) <= 1 && Math.abs(x) <= LIMIT + 2) return { terrain: 'plaza', paving: true, blocked: false, prop: null };
      const wallBand = Math.max(Math.abs(x), Math.abs(y));
      if (wallBand === LIMIT - 1 || wallBand === LIMIT + 1)
        return { terrain: wallBand < LIMIT ? 'plaza' : 'dirt', blocked: false, prop: null };
      return null;
    },
  };
}
