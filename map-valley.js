const PLATFORM = 10;
const buildings = [
  { x: -4, y: 5, prop: 'valley-hall' },
  { x: -8, y: 5, prop: 'valley-barn' },
  { x: -10, y: 12, prop: 'valley-house-stone' },
  { x: 2, y: 13, prop: 'valley-house-plaster' },
];
const ridges = [[6, -9], [19, -22], [-22, -18], [-37, -13]];
const lookout = [15, -25];
const woodland = [
  [-15, 8, 8, 10, 1], [14, -13, 8, 5, 1], [-18, -23, 11, 8, .9],
  [27, -19, 9, 9, .74], [-37, 0, 10, 10, .9], [20, 26, 14, 10, .8],
];
const key = (x, y) => `${x},${y}`;
const villageProps = new Map([
  ['-9,6', 'valley-woodpile'], ['-3,6', 'valley-barrels'],
  ['-8,13', 'valley-garden'], ['-7,13', 'valley-garden'], ['-6,13', 'valley-garden'],
  ['-8,15', 'valley-fence'], ['-6,15', 'valley-fence'],
  ['2,5', 'valley-oak'], ['-13,12', 'valley-oak'],
]);
const trees = new Map([
  ['-10,-2', 'valley-alder'], ['4,0', 'valley-alder'], ['11,0', 'valley-alder'],
  ['4,-12', 'valley-pine'], ['8,-12', 'valley-pine-young'], ['12,-10', 'valley-pine'],
  ['-12,4', 'valley-pine-young'], ['-14,6', 'valley-pine'], ['-15,7', 'valley-snag'],
  ['9,7', 'valley-oak'], ['9,-21', 'valley-snag'], ['13,-23', 'valley-pine'],
]);
const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
const blend = (start, end, amount) => start + (end - start) * amount;
const ease = n => n * n * (3 - 2 * n);
const smooth = t => ease(clamp(t));
const route = [
  [[0, 1], [0, -14], [6, -15], [10, -18], [15, -17]],
  [[0, 0], [0, 9], [-12, 9], [-19, 12], [-34, 18], [-49, 24]],
  [[0, 2], [11, 2], [19, 5], [34, 11], [49, 12]],
  [[-4, 9], [-4, 16], [4, 23], [8, 36], [8, 49]],
  [[0, -12], [-11, -12], [-20, -15], [-29, -22], [-39, -27]],
  [[15, -17], [21, -18], [34, -23], [48, -33]],
  [[10, -18], [11, -22], lookout],
];

function corridor(a, b, radius) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const length = dx * dx + dy * dy;
  return (x, y) => {
    const qx = x - a[0], qy = y - a[1];
    const t = clamp((qx * dx + qy * dy) / length);
    return (qx - dx * t) ** 2 + (qy - dy * t) ** 2 <= radius ** 2;
  };
}

const trails = route.flatMap((line, i) =>
  line.slice(1).map((point, j) => corridor(line[j], point, i < 3 ? 1.45 : 1.05)));

function riverCenter(x) {
  return -6.2 + 2.35 * Math.sin(x * .095) + .82 * Math.sin(x * .23) +
    3.4 * smooth((x - 20) / 24);
}

function wetDepth(x, y) {
  const bounded = clamp(x, -46, 49);
  if (bounded !== x) return -Math.hypot(x - bounded, y - riverCenter(bounded));
  const opening = smooth((x + 46) / 5.3) * smooth((49 - x) / 6);
  const spring = 1.95 * Math.exp(-((x + 40) ** 2) / 25);
  const downstream = 4.35 * Math.exp(-((x - 41) ** 2) / 81);
  const span = (2.5 + .24 * Math.cos(x * .25) + spring + downstream) * opening;
  return span - Math.abs(y - riverCenter(x));
}

export { wetDepth as valleyShoreDepth };

function dome(x, y, cx, cy, rx, ry, altitude) {
  const distance = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
  return altitude * Math.exp(-1.9 * distance);
}

function plateauWeight(x, y) {
  const marginX = Math.min(x + 13.5, 4.5 - x);
  const marginY = Math.min(y - .5, 16.5 - y);
  return smooth((Math.min(marginX, marginY) + 4.5) / 4.5);
}

function relief(x, y) {
  const slope =
    dome(x, y, 7, -17.5, 22, 19, 34) +
    dome(x, y, 22, -27, 25, 21, 83) +
    dome(x, y, -21, -25, 22, 21, 71) +
    dome(x, y, -39, -18, 20, 18, 58);
  const meadow = dome(x, y, 25, 17, 26, 20, 6);
  const bank = smooth((-wetDepth(x, y) - 1.15) / (7.5 + slope * .27));
  const land = (6 + slope + meadow) * bank;
  const platform = plateauWeight(x, y) * smooth((-wetDepth(x, y) - 1.15) / 3);
  return blend(land, PLATFORM, platform);
}

function scatter(x, y) {
  let value = Math.imul(x, 0x1f123bb5) ^ Math.imul(y, 0x5f356495);
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  return ((value ^ (value >>> 16)) >>> 0) / 0x100000000;
}

function buildingAt(x, y) {
  return buildings.find(building => x >= building.x && x <= building.x + 1 &&
    y >= building.y - 1 && y <= building.y);
}

function ridgeAt(x, y) {
  return ridges.find(([cx, cy]) => {
    const dx = x - cx, dy = y - cy;
    return ((dx + dy) / 3.6) ** 2 + ((dy - dx) / 1.45) ** 2 <= 1;
  });
}

function valleyLand(x, y, depth, altitude, rng) {
  const stony = altitude > 45 || y < riverCenter(x) - 5 && altitude > 32;
  const grove = woodland.reduce((density, area) => Math.max(density, dome(x, y, ...area)), 0);
  const thicket = Math.sin(x * .53 + y * .75) * Math.cos(x * .32 - y * .57);
  const patch = Math.sin(x * .26 - y * .35 + 1.7) * Math.cos(x * .19 + y * .23);
  const gravelBar = .17 + Math.max(0, Math.sin(x * .38 - .55) + .42 * Math.sin(y * .61)) * .27;
  const bank = depth > -3;
  const forestFloor = !stony && !bank && grove > .48;
  const terrain = stony ? 'talus' : depth > -1.15 ? 'valley-wetbank' :
    depth > -1.9 ? 'sand' : forestFloor ? 'forest' : 'valley-meadow';
  const clearOfBridge = Math.abs(x) >= 4;
  const fixedTree = clearOfBridge ? trees.get(key(x, y)) : null;
  const riversideTree = clearOfBridge && depth < -2.15 && bank &&
    (Math.abs(x) >= 10 || Math.abs(y) >= 8) && rng < .023 + Math.max(0, thicket) * .055;
  const tree = fixedTree ?? (riversideTree ? 'valley-alder' : !bank && rng < grove * .14 * (stony ? .62 : 1) ?
    (scatter(y, -x) < .52 ? 'valley-pine' : scatter(y, -x) < .94 ? 'valley-pine-young' : 'valley-snag') : null);
  if (tree) return { terrain, prop: tree, blocked: true,
    cover: !bank && scatter(y, -x) < .66 ? 'valley-fern' : null };
  if (stony && rng < .19 + Math.max(0, thicket) * .08) {
    const large = scatter(y, -x) < .26;
    return { terrain, prop: large ? 'valley-scree' : null, blocked: large,
      cover: large ? null : 'valley-pebbles' };
  }
  let cover = null;
  if (bank) {
    const damp = smooth((depth + 2.2) / 2.2);
    const growth = .14 + damp * .18 + Math.max(0, patch) * .20;
    if (clearOfBridge && depth > -2.2 && rng < growth) {
      cover = depth > -1.25 && scatter(y, -x) < .72 ? 'valley-reeds' : 'valley-sedge';
    } else if (rng < gravelBar) cover = 'valley-pebbles';
  } else if (grove > .30 && rng < .22 + grove * .22 + patch * .14) cover = 'valley-fern';
  else if (stony && altitude < 52 && patch > .25 && rng < .31) cover = 'valley-seedgrass';
  else if (!stony && rng < .36 + patch * .29) {
    cover = thicket > .31 && rng < .13 ? 'valley-flowers' :
      patch < .10 && rng < .18 ? 'valley-seedgrass' : 'valley-grass';
  }
  return { terrain, prop: null, blocked: false, cover };
}

export function createValleyPlan(region) {
  const { spawn, portals = [], arrivals = [] } = region;
  const protectedPoints = [...portals, ...arrivals]
    .map(({ x, y }) => [x - spawn.x, y - spawn.y])
    .filter(([x, y]) => Math.hypot(x, y) < 68);
  const landmarks = [
    [0, -1, 'bridge', '山谷橋南口'],
    [-5, 9, 'square', '石堤村廣場'],
    [15, 6, 'meadow', '青禾草地'],
    [...lookout, 'lookout', '北岸望山臺'],
    [-27, -16, 'spring', '上游石泉'],
    [33, 9, 'shore', '下游草岸'],
  ].map(([x, y, kind, label]) => ({ x: spawn.x + x, y: spawn.y + y, kind, label }));

  function influence(x, y) {
    const core = 1 - smooth((Math.hypot(x * .85, y) - 49) / 13);
    return protectedPoints.reduce((weight, [px, py]) =>
      weight * smooth((Math.hypot(x - px, y - py) - 3) / 8), core);
  }

  function getHeight(x, y, fallbackHeight = 0) {
    x -= spawn.x;
    y -= spawn.y;
    // The terrain keeps a longer grade than the material and placement masks.
    // Entrances can keep their original collision cells without forcing a cliff.
    const influenceAtPoint = 1 - smooth((Math.hypot(x * .85, y) - 49) / 36);
    if (!influenceAtPoint) return fallbackHeight;
    return blend(fallbackHeight, relief(x, y), influenceAtPoint);
  }

  function getCell(x, y, originalCell) {
    x -= spawn.x;
    y -= spawn.y;
    if (influence(x, y) < .46) {
      if (originalCell.prop === 'mountain') return { ...originalCell, prop: 'valley-ridge' };
      if (originalCell.prop === 'rock') return { ...originalCell, prop: 'valley-scree' };
      if (originalCell.prop === 'reed') return { ...originalCell, prop: 'valley-sedge' };
      return originalCell;
    }
    const depth = wetDepth(x, y);
    const rng = scatter(x, y);
    if (depth > 0) {
      const bridge = Math.abs(x) <= 1 ? 'y' : null;
      const shallow = depth < 1.05;
      return { terrain: 'water', blocked: !bridge, bridge, prop: null, shallow,
        cover: shallow && !bridge && rng < .27 ? 'valley-pebbles' : null, submerged: shallow };
    }
    const house = buildingAt(x, y);
    if (house) {
      const anchor = x === house.x && y === house.y;
      return { terrain: 'timber', blocked: true, prop: anchor ? house.prop : null,
        footprint: house.prop };
    }
    const ridge = ridgeAt(x, y);
    if (ridge && x === ridge[0] && y === ridge[1]) {
      return { terrain: 'talus', prop: 'valley-ridge', blocked: true };
    }
    const village = plateauWeight(x, y) >= 1;
    const trail = trails.some(test => test(x, y)) || originalCell.terrain === 'road' && Math.hypot(x, y) > 42;
    if (trail) {
      return { terrain: village ? 'plaza' : 'road', prop: null, blocked: false };
    }
    if (ridge) return { terrain: 'talus', prop: null, blocked: true };
    if (village) {
      const lamp = (x === -2 || x === -11) && (y === 7 || y === 11);
      const square = x >= -7 && x <= -3 && y >= 7 && y <= 11;
      const yard = buildings.some(house => Math.hypot(x - house.x, y - house.y) < 3);
      const prop = lamp ? 'lantern' : villageProps.get(key(x, y)) ?? null;
      const garden = prop === 'valley-garden' || prop === 'valley-fence';
      const terrain = square ? 'plaza' : yard || garden ? 'dirt' : 'valley-meadow';
      const cover = !prop && !square && rng < (yard ? .11 : .33) ?
        (rng < .06 ? 'valley-flowers' : 'valley-grass') : null;
      return { terrain, prop, cover, blocked: prop === 'valley-oak' || prop === 'valley-fence' };
    }
    return valleyLand(x, y, depth, relief(x, y), rng);
  }

  return { getHeight, getCell, landmarks,
    isVillage: (x, y) => plateauWeight(x - spawn.x, y - spawn.y) > .67 };
}
