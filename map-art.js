// Original 48 × 24 isometric terrain and props for the new world.
// Terrain positions identify the top point of each diamond. Prop positions
// identify the bottom centre so callers can sort objects by their feet.
const palette = {
  grass:  ['#374e36', '#46613c', '#597344', '#758a50', '#afae72', '#283e31'],
  forest: ['#243c2f', '#344d34', '#445f39', '#5e7444', '#8b9255', '#1d3129'],
  dirt:   ['#4e4435', '#675744', '#806c50', '#a18a63', '#cab284', '#332f29'],
  stone:  ['#45494b', '#5c6060', '#727572', '#92938a', '#b7b2a0', '#343b3d'],
  sand:   ['#978359', '#b39d70', '#c8b281', '#ddc998', '#eee0b9', '#806e4e'],
  water:  ['#183e4c', '#205563', '#286b78', '#388697', '#79b9b7', '#123442'],
  snow:   ['#8b9fa6', '#a7b9bd', '#c6d4d1', '#e3e9de', '#f9f9ec', '#6e858e'],
  lava:   ['#39232a', '#663034', '#a5442b', '#d26527', '#ffbb55', '#201c26'],
  swamp:  ['#293f35', '#3c5540', '#586f4a', '#718456', '#a2ad71', '#1a342f'],
  ruins:  ['#343b3b', '#4a5150', '#626a65', '#82887a', '#aaa997', '#242d30'],
  road:   ['#4b4638', '#625a46', '#7b6e52', '#99896a', '#c1b092', '#35382f'],
  timber: ['#43352a', '#634d36', '#7c6040', '#9d7950', '#c4a275', '#302b25'],
  ice:    ['#507784', '#6c98a2', '#91b6bc', '#b9d6d6', '#e4f4e8', '#3e6573'],
  ash:    ['#343638', '#4d4b4a', '#67605b', '#81756c', '#ad9a84', '#292c2e'],
  mud:    ['#3b4033', '#4f5140', '#666348', '#807954', '#aaa074', '#292f29'],
  ground: ['#4e4435', '#675744', '#806c50', '#a18a63', '#cab284', '#332f29'],
  plaza:  ['#5f5542', '#7d715a', '#94866a', '#ab9a79', '#c7b493', '#4a4134'],
  frostStone: ['#2e454e', '#435962', '#60757d', '#84989b', '#b9c3bd', '#263a44'],
  basalt: ['#322f34', '#444045', '#585259', '#71636a', '#9d8486', '#242129'],
};
const cache = new Map();

function random(seed) {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return [canvas, canvas.getContext('2d')];
}

function polygon(ctx, points, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (const [index, point] of points.entries()) {
    if (index) ctx.lineTo(point[0], point[1]);
    else ctx.moveTo(point[0], point[1]);
  }
  ctx.closePath();
  ctx.fill();
}

function rectangle(ctx, x, y, width, height, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), width, height);
}

function makeTile(kind, variation) {
  const colors = palette[kind] ?? palette.grass;
  const [canvas, ctx] = makeCanvas(48, 24);
  const rand = random(variation * 91453 + kind.length * 9829);
  const diamond = [[24, 0], [48, 12], [24, 24], [0, 12]];
  polygon(ctx, diamond, colors[1]);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.lineTo(48, 12);
  ctx.lineTo(24, 24);
  ctx.lineTo(0, 12);
  ctx.closePath();
  ctx.clip();

  for (let index = 0; index < 62; index++) {
    const x = Math.floor(rand() * 48);
    const y = Math.floor(rand() * 24);
    const width = 1 + Math.floor(rand() * 4);
    const color = colors[Math.floor(rand() * 4)];
    rectangle(ctx, x, y, width, rand() > .8 ? 2 : 1, color);
  }

  if (['stone', 'ruins', 'road', 'plaza', 'frostStone', 'basalt'].includes(kind)) {
    for (let row = -1; row < 5; row++) {
      const y = row * 7;
      rectangle(ctx, 0, y, 48, 1, colors[0]);
      for (let x = (row % 2) * 10 - 5; x < 48; x += 20) {
        rectangle(ctx, x, y + 1, 1, 6, colors[0]);
        rectangle(ctx, x + 2, y + 1, 11, 1, colors[3]);
        if (kind === 'ruins' && rand() > .58) {
          rectangle(ctx, x + 12, y + 4, 4, 1, '#677b52');
        }
      }
    }
  } else if (kind === 'water' || kind === 'ice') {
    for (let index = 0; index < 7; index++) {
      const x = Math.floor(rand() * 38);
      const y = Math.floor(rand() * 22);
      rectangle(ctx, x, y, 3 + Math.floor(rand() * 7), 1, colors[3]);
      if (index % 3 === 0) rectangle(ctx, x + 2, y + 1, 2, 1, colors[4]);
    }
  } else if (kind === 'timber') {
    for (let row = -1; row < 6; row++) {
      const y = row * 6;
      rectangle(ctx, 0, y, 48, 1, colors[0]);
      rectangle(ctx, 0, y + 1, 48, 1, colors[3]);
      for (let x = (row % 2) * 10; x < 48; x += 20) {
        rectangle(ctx, x, y + 1, 1, 5, colors[0]);
        rectangle(ctx, x + 3, y + 3, 8, 1, colors[2]);
      }
    }
  } else if (kind === 'lava') {
    for (let index = 0; index < 4; index++) {
      const x = Math.floor(rand() * 37);
      const y = Math.floor(rand() * 21);
      rectangle(ctx, x, y, 3, 1, colors[3]);
      rectangle(ctx, x + 3, y + 1, 4, 1, colors[4]);
      rectangle(ctx, x + 7, y + 2, 3, 1, colors[2]);
    }
  } else if (kind === 'forest' || kind === 'grass' || kind === 'swamp') {
    for (let index = 0; index < 6; index++) {
      const x = Math.floor(rand() * 46);
      const y = Math.floor(rand() * 22);
      rectangle(ctx, x, y, 1, 2, colors[5]);
      rectangle(ctx, x + 1, y - 1, 1, 2, colors[3]);
      if (kind === 'grass' && rand() > .8) rectangle(ctx, x + 2, y - 2, 1, 1, '#e5d0a2');
    }
  }
  ctx.restore();
  return canvas;
}

function makeTileCached(kind, seed) {
  const variation = (seed >>> 0) % 32;
  const name = palette[kind] ? kind : 'grass';
  const key = 'tile:' + name + ':' + variation;
  if (!cache.has(key)) cache.set(key, makeTile(name, variation));
  return cache.get(key);
}

export function drawTerrain(ctx, terrain, sx, sy, seed = 0) {
  ctx.drawImage(makeTileCached(terrain, seed), Math.round(sx) - 24, Math.round(sy));
}

function trunk(ctx, x, y, width, height) {
  rectangle(ctx, x, y, width, height, '#362b24');
  rectangle(ctx, x + 2, y, Math.max(1, width - 4), height, '#694b32');
  rectangle(ctx, x + width - 3, y + 2, 2, height - 2, '#846444');
  for (let line = 0; line < height; line += 7) {
    rectangle(ctx, x + 1 + (line % 3), y + line, 1, 3, '#302721');
  }
}

function makeTree(ctx, pine, variation) {
  const rand = random(9854 + variation * 2461);
  const x = 48;
  ctx.fillStyle = '#101f1b80';
  ctx.beginPath();
  ctx.ellipse(x, 92, 21, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  trunk(ctx, x - 4, pine ? 50 : 55, 9, pine ? 42 : 37);
  if (pine) {
    const shades = ['#233e32', '#304e35', '#3b5c39', '#4f7042', '#66834c'];
    for (let tier = 0; tier < 5; tier++) {
      const top = 6 + tier * 9;
      const w = 9 + tier * 4;
      polygon(ctx, [[x, top], [x + w, top + 25], [x + 3, top + 21],
        [x - 3, top + 22], [x - w, top + 25]], shades[tier % shades.length]);
      polygon(ctx, [[x, top + 2], [x + w - 5, top + 21], [x + 2, top + 17]], shades[Math.min(4, tier + 1)]);
      for (let k = 0; k < 4; k++) {
        const px = x - w + Math.floor(rand() * w * 2);
        rectangle(ctx, px, top + 18 + Math.floor(rand() * 5), 3, 1, shades[Math.floor(rand() * 4)]);
      }
    }
  } else {
    const leaves = ['#213a2b', '#2a4930', '#3b5a34', '#51703a', '#6d8846', '#94a45c'];
    for (let i = 0; i < 38; i++) {
      const angle = rand() * Math.PI * 2;
      const radius = Math.sqrt(rand());
      const px = x + Math.cos(angle) * radius * 25;
      const py = 36 + Math.sin(angle) * radius * 24;
      const size = 8 + Math.floor(rand() * 9);
      polygon(ctx, [[px - size / 2, py], [px - size / 3, py - size / 2],
        [px + size / 3, py - size / 2], [px + size / 2, py], [px + size / 3, py + size / 3],
        [px - size / 3, py + size / 3]], leaves[Math.min(5, Math.floor(rand() * 6))]);
      rectangle(ctx, px - 2, py - 2, 4, 1, '#93aa6155');
    }
  }
}

function makeRock(ctx, variation) {
  const rand = random(variation * 137 + 54);
  polygon(ctx, [[25, 89], [30, 73], [42, 65], [63, 68], [74, 82], [69, 92], [49, 96]], '#293435');
  polygon(ctx, [[29, 83], [37, 70], [53, 67], [66, 74], [69, 85], [50, 90]], '#68736b');
  polygon(ctx, [[37, 70], [53, 67], [61, 72], [47, 76], [34, 76]], '#929b88');
  polygon(ctx, [[29, 83], [34, 76], [47, 76], [50, 90], [35, 91]], '#505d57');
  for (let i = 0; i < 9; i++) {
    rectangle(ctx, 31 + rand() * 34, 75 + rand() * 12, 2 + Math.floor(rand() * 3), 1, i % 2 ? '#a3a791' : '#394c41');
  }
}

function makePalm(ctx, variation) {
  const rand = random(variation * 1553 + 57);
  polygon(ctx, [[38, 92], [44, 75], [46, 58], [47, 34], [52, 32], [53, 60], [52, 78], [56, 92]], '#57452c');
  for (let i = 0; i < 7; i++) {
    rectangle(ctx, 45 + Math.floor(i / 2), 43 + i * 7, 8, 1, i % 2 ? '#a18b5c' : '#352f25');
  }
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1;
    const radius = 19 + Math.floor(rand() * 13);
    const y = 24 + Math.floor(i / 2) * 5;
    polygon(ctx, [[49, 35], [49 + side * 10, y], [49 + side * radius, y + 4],
      [49 + side * (radius - 6), y + 8], [49 + side * 9, y + 6]], i % 3 ? '#4b773c' : '#315831');
    rectangle(ctx, 49 + side * 10 - (side < 0 ? 6 : 0), y + 4, 6, 1, '#94a957');
  }
  rectangle(ctx, 47, 32, 5, 4, '#a9864d');
}

function makeColumn(ctx, broken) {
  polygon(ctx, [[31, 89], [48, 82], [66, 89], [48, 97]], '#2c3433');
  polygon(ctx, [[36, 85], [36, 22], [47, 16], [59, 22], [59, 85], [47, 91]], '#626b65');
  polygon(ctx, [[36, 22], [47, 16], [47, 89], [36, 85]], '#7c867b');
  polygon(ctx, [[47, 16], [59, 22], [59, 85], [47, 89]], '#495552');
  rectangle(ctx, 39, 28, 2, 50, '#a3a898');
  rectangle(ctx, 44, 25, 1, 58, '#3c504c');
  rectangle(ctx, 52, 25, 1, 58, '#364541');
  if (broken) {
    polygon(ctx, [[35, 22], [36, 15], [41, 18], [44, 11], [48, 16], [52, 11], [59, 20], [48, 25]], '#9ba293');
  } else {
    polygon(ctx, [[32, 19], [48, 12], [64, 19], [48, 27]], '#abb0a0');
    polygon(ctx, [[32, 19], [48, 27], [48, 32], [32, 24]], '#7e8980');
    polygon(ctx, [[48, 27], [64, 19], [64, 24], [48, 32]], '#4c5c57');
  }
}

function makeTorch(ctx, variation) {
  polygon(ctx, [[35, 91], [48, 86], [61, 91], [48, 97]], '#252f28');
  trunk(ctx, 46, 43, 5, 49);
  rectangle(ctx, 41, 42, 15, 3, '#49362b');
  polygon(ctx, [[43, 43], [42, 37], [45, 31], [45, 22], [49, 28],
    [53, 18 + variation % 4], [54, 28], [57, 33], [54, 43]], '#b54a22');
  polygon(ctx, [[45, 41], [45, 33], [49, 28], [50, 33], [53, 27],
    [54, 35], [52, 41]], '#f9b74e');
  rectangle(ctx, 48, 35, 3, 6, '#fff1a0');
}

function makeBuilding(ctx, variation) {
  polygon(ctx, [[7, 82], [44, 68], [89, 83], [51, 98]], '#26332d');
  polygon(ctx, [[11, 49], [45, 33], [45, 81], [11, 93]], '#776951');
  polygon(ctx, [[45, 33], [84, 49], [84, 90], [45, 81]], '#4e5147');
  for (let line = 0; line < 4; line++) {
    polygon(ctx, [[13, 59 + line * 7], [44, 47 + line * 7], [44, 49 + line * 7], [13, 61 + line * 7]], '#594e40');
    polygon(ctx, [[47, 48 + line * 7], [82, 62 + line * 7], [82, 64 + line * 7], [47, 50 + line * 7]], '#39433d');
  }
  polygon(ctx, [[4, 47], [42, 18], [51, 18], [15, 54]], '#6c3e32');
  polygon(ctx, [[42, 18], [54, 19], [91, 50], [83, 54]], '#482e2a');
  polygon(ctx, [[4, 47], [15, 54], [48, 39], [42, 18]], '#9b6044');
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 5; col++) {
      const x = 12 + row * 5 + col * 7;
      const y = 46 - row * 5 - col * 3;
      rectangle(ctx, x, y, 4, 1, '#d28a5a');
    }
  }
  polygon(ctx, [[49, 52], [61, 57], [61, 82], [49, 78]], '#272a27');
  polygon(ctx, [[51, 56], [59, 59], [59, 78], [51, 75]], '#806b42');
  rectangle(ctx, 56, 68, 2, 2, '#f5ce77');
  polygon(ctx, [[20, 65], [28, 62], [28, 70], [20, 73]], '#d2a965');
  polygon(ctx, [[65, 60], [75, 64], [75, 73], [65, 69]], variation % 2 ? '#ffbf65' : '#d2b98a');
}

function makeCavernWall(ctx, alongX, variation) {
  const tip = alongX ? 75 : 22;
  const outer = [[48, 94], [tip, 81], [tip, 52], [48, 66]];
  polygon(ctx, outer, alongX ? '#353940' : '#464d50');
  polygon(ctx, [[48, 66], [tip, 52], [tip - 9, 47], [48, 60]], '#626b68');
  const length = tip - 48;
  for (let row = 0; row < 4; row++) {
    const offset = 5 + row * 6;
    polygon(ctx, [[48, 66 + offset], [tip, 52 + offset], [tip, 54 + offset], [48, 68 + offset]], '#282f34');
    for (const fraction of [0.31, 0.71]) {
      const gap = fraction + (row % 2 ? .1 : -.06);
      rectangle(ctx, 48 + length * gap, 69 + offset - 14 * gap, 1, 4, '#333a40');
    }
  }
  rectangle(ctx, 48 + length * .45, 58 + variation % 3, 3, 1, '#899290');
}

function makeFlowerbed(ctx, variation) {
  polygon(ctx, [[31, 91], [48, 82], [66, 89], [48, 98]], '#766950');
  polygon(ctx, [[35, 90], [48, 84], [62, 89], [48, 95]], '#4e5639');
  const rand = random(46207 + variation * 11);
  for (let i = 0; i < 14; i++) {
    const x = 40 + Math.floor(rand() * 17), y = 87 + Math.floor(rand() * 5);
    rectangle(ctx, x, y - 2, 1, 4, '#94a765');
    rectangle(ctx, x, y - 3, 2, 2, i % 3 ? '#d49b6b' : '#b87674');
  }
}

function makeReed(ctx, variation) {
  const rand = random(variation + 39200);
  for (let i = 0; i < 11; i++) {
    const x = 32 + Math.floor(rand() * 32);
    const height = 15 + Math.floor(rand() * 21);
    rectangle(ctx, x, 95 - height, 1, height, i % 2 ? '#709264' : '#435d48');
    rectangle(ctx, x - 1, 91 - height, 3, 5, '#544236');
    rectangle(ctx, x + (i % 2 ? 1 : -3), 86 - height / 2, 4, 1, '#95ae70');
  }
}

function makeGrave(ctx) {
  polygon(ctx, [[26, 91], [47, 84], [68, 91], [47, 98]], '#313a35');
  polygon(ctx, [[36, 88], [36, 55], [39, 48], [46, 45], [54, 48], [58, 55], [58, 88], [47, 92]], '#747a70');
  polygon(ctx, [[40, 86], [40, 57], [43, 52], [47, 51], [51, 53], [54, 58], [54, 87]], '#999a89');
  rectangle(ctx, 46, 59, 2, 15, '#5b6158');
  rectangle(ctx, 42, 64, 10, 2, '#5b6158');
  rectangle(ctx, 39, 81, 6, 2, '#627657');
}

function makeWell(ctx) {
  polygon(ctx, [[20, 86], [47, 76], [77, 86], [49, 98]], '#28322d');
  polygon(ctx, [[26, 77], [47, 69], [70, 77], [70, 89], [49, 97], [26, 89]], '#555d54');
  polygon(ctx, [[26, 77], [47, 86], [47, 97], [26, 89]], '#8a9080');
  polygon(ctx, [[47, 86], [70, 77], [70, 89], [47, 97]], '#606e61');
  polygon(ctx, [[26, 77], [47, 69], [70, 77], [47, 86]], '#adb29d');
  polygon(ctx, [[32, 77], [47, 72], [63, 77], [47, 83]], '#233c3b');
  polygon(ctx, [[37, 77], [47, 74], [58, 77], [47, 81]], '#4e8687');
  rectangle(ctx, 37, 77, 9, 1, '#b0d5c8');
  for (const [x,y] of [[31,83],[39,87],[52,87],[61,84]]) {
    rectangle(ctx, x, y, 4, 1, '#bcc0a9');
  }
  trunk(ctx, 31, 52, 4, 25);
  trunk(ctx, 62, 52, 4, 25);
  polygon(ctx, [[24, 53], [47, 43], [72, 53], [48, 62]], '#664938');
  polygon(ctx, [[24, 53], [47, 39], [48, 47], [30, 57]], '#9b704c');
  polygon(ctx, [[47, 39], [72, 53], [65, 57], [48, 47]], '#76533e');
  rectangle(ctx, 48, 56, 1, 19, '#d6bf8d');
  rectangle(ctx, 46, 73, 5, 4, '#725333');
}

function makeStatue(ctx) {
  polygon(ctx, [[24, 91], [48, 82], [72, 91], [48, 99]], '#252e2c');
  polygon(ctx, [[30, 80], [48, 73], [66, 80], [66, 90], [48, 97], [30, 90]], '#63716b');
  polygon(ctx, [[30, 80], [48, 87], [48, 97], [30, 90]], '#94a092');
  polygon(ctx, [[48, 87], [66, 80], [66, 90], [48, 97]], '#50625e');
  polygon(ctx, [[37, 74], [39, 59], [36, 47], [40, 38], [45, 36],
    [45, 25], [48, 21], [53, 24], [53, 36], [59, 40], [62, 52],
    [57, 62], [59, 74], [49, 79]], '#9da99b');
  polygon(ctx, [[39, 59], [42, 43], [48, 41], [48, 76], [38, 74]], '#c2caba');
  polygon(ctx, [[49, 41], [57, 42], [60, 51], [54, 61], [56, 74], [49, 77]], '#748a80');
  rectangle(ctx, 46, 26, 5, 7, '#d2d5c4');
  rectangle(ctx, 50, 28, 3, 5, '#82978c');
  rectangle(ctx, 60, 27, 3, 45, '#b4b9a4');
  polygon(ctx, [[57, 27], [61, 15], [65, 27]], '#cfdbca');
}

function makeCrystal(ctx, variation) {
  polygon(ctx, [[26, 91], [47, 84], [70, 91], [48, 98]], '#273937');
  polygon(ctx, [[41, 89], [34, 68], [42, 42], [49, 54], [53, 38], [62, 58], [58, 87], [49, 93]], '#286f75');
  polygon(ctx, [[42, 42], [49, 54], [49, 86], [38, 69]], '#5cb0a4');
  polygon(ctx, [[53, 38], [62, 58], [56, 85], [49, 86], [49, 54]], '#87d4bd');
  rectangle(ctx, 50, 57, 2, 8, '#ddf5cb');
  rectangle(ctx, 60, 49 + variation % 6, 2, 2, '#c6f5de');
}

function makeProp(kind, variation) {
  const [canvas, ctx] = makeCanvas(96, 100);
  if (kind === 'oak' || kind === 'tree' || kind === 'pine') makeTree(ctx, kind === 'pine', variation);
  else if (kind === 'palm') makePalm(ctx, variation);
  else if (kind === 'rock') makeRock(ctx, variation);
  else if (kind === 'column' || kind === 'pillar' || kind === 'ruin') makeColumn(ctx, kind === 'ruin' || variation % 2);
  else if (kind === 'torch' || kind === 'lantern') makeTorch(ctx, variation);
  else if (kind === 'building') makeBuilding(ctx, variation);
  else if (kind === 'wall-x' || kind === 'wall-y') makeCavernWall(ctx, kind === 'wall-x', variation);
  else if (kind === 'flowerbed') makeFlowerbed(ctx, variation);
  else if (kind === 'reed') makeReed(ctx, variation);
  else if (kind === 'grave') makeGrave(ctx);
  else if (kind === 'well' || kind === 'fountain') makeWell(ctx);
  else if (kind === 'statue') makeStatue(ctx);
  else if (kind === 'crystal') makeCrystal(ctx, variation);
  return canvas;
}

export function drawProp(ctx, prop, sx, sy, seed = 0) {
  const variation = (seed >>> 0) % 8;
  const key = 'prop:' + prop + ':' + variation;
  if (!cache.has(key)) cache.set(key, makeProp(prop, variation));
  ctx.drawImage(cache.get(key), Math.round(sx) - 48, Math.round(sy) - 96);
}
