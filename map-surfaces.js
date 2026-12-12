// Continuous 2D surface materials. The world grid remains the navigation grid.
const W = 336, H = 192, DENSITY = 2;
const surfaces = {
  grass: [[92, 107, 62], [36, 48, 19], 'plants'],
  forest: [[56, 78, 52], [24, 40, 21], 'plants'],
  dirt: [[116, 87, 62], [40, 27, 18], 'earth'],
  ground: [[116, 87, 62], [40, 27, 18], 'earth'],
  road: [[113, 98, 74], [33, 29, 20], 'earth'],
  sand: [[161, 138, 95], [44, 39, 28], 'sand'],
  swamp: [[74, 90, 59], [32, 37, 22], 'plants'],
  mud: [[76, 67, 51], [34, 24, 17], 'earth'],
  snow: [[178, 186, 181], [26, 37, 41], 'snow'],
  ash: [[83, 73, 69], [29, 22, 20], 'earth'],
  water: [[41, 90, 96], [24, 56, 60], 'water'],
  ice: [[104, 147, 155], [37, 44, 52], 'ice'],
  lava: [[82, 40, 38], [32, 23, 17], 'lava'],
  stone: [[111, 108, 94], [30, 24, 17], 'paving'],
  ruins: [[94, 95, 79], [37, 32, 20], 'ruins'],
  plaza: [[138, 117, 84], [30, 27, 21], 'paving'],
  frostStone: [[90, 111, 116], [29, 34, 33], 'paving'],
  basalt: [[69, 65, 67], [32, 27, 27], 'ruins'],
  rockmass: [[46, 44, 47], [36, 32, 28], 'bedrock'],
  talus: [[98, 101, 86], [42, 39, 24], 'bedrock'],
  'valley-meadow': [[106, 121, 65], [45, 52, 29], 'plants'],
  'valley-wetbank': [[113, 111, 82], [35, 34, 21], 'sand'],
  'shallow-water': [[54, 112, 112], [31, 53, 46], 'water'],
  timber: [[105, 75, 54], [47, 30, 20], 'wood'],
};
const textures = new Map();
const weakSurfaces = new WeakMap();

function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function stringSeed(label) {
  let seed = 1107;
  for (const character of label) seed = Math.imul(seed ^ character.charCodeAt(0), 16777619);
  return seed;
}

function rgb(values) {
  return 'rgb(' + values.map(value => Math.round(value)).join(',') + ')';
}

function fade(t) {
  return t * t * (3 - 2 * t);
}

function noise(width, height, rand) {
  const samples = Float32Array.from({ length: width * height }, rand);
  return (u, v) => {
    const sx = u * width, sy = v * height;
    const x = Math.floor(sx), y = Math.floor(sy);
    const tx = fade(sx - x), ty = fade(sy - y);
    const index = (i, j) => (j % height) * width + i % width;
    const a = samples[index(x, y)] * (1 - tx) + samples[index(x + 1, y)] * tx;
    const b = samples[index(x, y + 1)] * (1 - tx) + samples[index(x + 1, y + 1)] * tx;
    return a * (1 - ty) + b * ty;
  };
}

function microTexture(ctx, colors, contrast, kind, rand) {
  const width = W * DENSITY, height = H * DENSITY;
  const pixels = ctx.createImageData(width, height);
  const broad = noise(8, 5, rand), medium = noise(28, 21, rand), fine = noise(95, 92, rand);
  const water = kind === 'water' || kind === 'ice';
  for (let y = 0; y < height; y++) {
    const v = y / height;
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const a = broad(u, v), b = medium(u, v), c = fine(u, v);
      const flow = water ? .13 * Math.cos(v * Math.PI * 66 + a * 5 + b * 2) : 0;
      const light = (a - .5) * .98 + (b - .5) * .45 + (c - .5) * .19 + flow;
      const grain = (rand() - .5) * 2.8;
      const i = (y * width + x) * 4;
      pixels.data[i] = colors[0] + contrast[0] * light + grain;
      pixels.data[i + 1] = colors[1] + contrast[1] * light + grain;
      pixels.data[i + 2] = colors[2] + contrast[2] * light + grain;
      pixels.data[i + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
}

function line(ctx, a, control, b, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(...a);
  ctx.quadraticCurveTo(...control, ...b);
  ctx.stroke();
}

function scatter(ctx, kind, rand) {
  const count = kind === 'plants' ? 1300 : kind === 'sand' || kind === 'snow' ? 870 : 620;
  const stems = kind === 'plants';
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const x = rand() * W, y = rand() * H, n = rand();
    if (x < 6 || x > W - 6 || y < 6 || y > H - 6) continue;
    if (stems && i % 4 === 0) {
      const h = 1 + rand() * 4.7;
      line(ctx, [x, y], [x + 1, y - h * .64], [x + 1.8, y - h],
        ['#29322270', '#c1b57958', '#9da96f6d'][i % 3], .30 + n * .52);
      if (i % 19 === 0) {
        line(ctx, [x, y], [x - 1, y - h * .39], [x - 2.3, y - h * .76], '#69764888', .52);
      }
    } else {
      ctx.fillStyle = n > .61 ? '#eece9b2d' : '#161c172f';
      ctx.beginPath();
      ctx.ellipse(x, y, .26 + rand() * (stems ? 2.1 : 1.35), .18 + rand() * .78, -.28, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const stones = kind === 'earth' ? 72 : kind === 'plants' ? 21 : 25;
  for (let i = 0; i < stones; i++) {
    const x = 6 + rand() * (W - 12), y = 6 + rand() * (H - 12), r = .45 + rand() * 1.5;
    ctx.fillStyle = '#2d292735';
    ctx.beginPath();
    ctx.ellipse(x + .3, y + .4, r * 1.33, r * .65, -.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e7ca9c57';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * .53, -.34, 0, Math.PI * 2);
    ctx.fill();
  }
}

function dunes(ctx, rand) {
  const phases = Array.from({ length: 3 }, () => rand() * Math.PI * 2);
  const crests = yy => x => yy + Math.sin(x / W * Math.PI * 2 + phases[0]) * 7 +
    Math.sin(x / W * Math.PI * 4 + phases[1]) * 2.2;
  ctx.lineCap = 'round';
  for (let y = -12; y < H + 15; y += 24) {
    const at = crests(y);
    for (let stripe = -3; stripe <= 5; stripe++) {
      ctx.strokeStyle = stripe < 0 ? '#fbe0ac32' : '#815d3b27';
      ctx.lineWidth = stripe < 0 ? 1.1 : .75;
      ctx.beginPath();
      for (let x = -2; x <= W + 2; x += 2) {
        const offset = stripe * (1.8 + .35 * Math.cos(x / W * Math.PI * 2 + phases[2]));
        const dy = at(x) + offset;
        if (x === -2) ctx.moveTo(x, dy); else ctx.lineTo(x, dy);
      }
      ctx.stroke();
    }
  }
}

function stoneFace(ctx, x, y, w, h, tint, rand) {
  const irregular = Array.from({ length: 5 }, rand);
  const p = new Path2D();
  p.moveTo(x + w * .12, y + h * irregular[0] * .14);
  p.quadraticCurveTo(x + w * .62, y - h * .07, x + w * .89, y + h * .12);
  p.quadraticCurveTo(x + w, y + h * .12, x + w * (.95 + irregular[1] * .06), y + h * .52);
  p.quadraticCurveTo(x + w * .96, y + h * .85, x + w * .82, y + h * (.87 + irregular[2] * .12));
  p.quadraticCurveTo(x + w * .48, y + h * .98, x + w * .13, y + h * .87);
  p.quadraticCurveTo(x + w * .01, y + h * .82, x + w * irregular[3] * .08, y + h * .46);
  p.quadraticCurveTo(x + w * .02, y + h * .04, x + w * .12, y + h * irregular[0] * .14);
  p.closePath();

  const grad = ctx.createLinearGradient(x, y, x + w * .27, y + h);
  const tone = (rand() - .43) * 31;
  grad.addColorStop(0, rgb(tint.map(n => n + tone + 23)));
  grad.addColorStop(.27, rgb(tint.map(n => n + tone + 8)));
  grad.addColorStop(.76, rgb(tint.map(n => n + tone - 2)));
  grad.addColorStop(1, rgb(tint.map(n => n + tone - 19)));
  ctx.save();
  ctx.translate(.28, .85);
  ctx.fillStyle = '#201e21bb';
  ctx.fill(p);
  ctx.restore();
  ctx.fillStyle = grad;
  ctx.fill(p);
  ctx.save();
  ctx.clip(p);
  for (let i = 0; i < 23; i++) {
    const sx = x + rand() * w, sy = y + rand() * h;
    const size = .2 + rand() * 1.8;
    ctx.fillStyle = i % 2 ? '#e9cfa62b' : '#28252229';
    ctx.beginPath();
    ctx.ellipse(sx, sy, size, size * .42, -.6, 0, Math.PI * 2);
    ctx.fill();
  }
  if (w > 18 && irregular[4] > .55) {
    const px = x + .36 * w, py = y + .57 * h;
    line(ctx, [px, py], [px + 3.7, py - .6], [px + 7, py - 2.1], '#231d224d', .38);
  }
  ctx.restore();
}

function wrap(ctx, x, y, w, h, paint) {
  for (const dx of x < 0 ? [0, W] : x + w > W ? [0, -W] : [0]) {
    for (const dy of y < 0 ? [0, H] : y + h > H ? [0, -H] : [0]) {
      ctx.save();
      ctx.translate(dx, dy);
      paint();
      ctx.restore();
    }
  }
}

function paving(ctx, tint, type, rand) {
  const rows = type === 'ruins' ? 16 : 22;
  const rowHeight = H / rows;
  for (let r = 0; r < rows; r++) {
    let offset = -16 + rand() * 16;
    const widths = [];
    let remaining = W;
    while (remaining > 44) {
      const width = 12 + rand() * 23;
      widths.push(width);
      remaining -= width;
    }
    widths.push(remaining);
    for (const width of widths) {
      const y = r * rowHeight + .7 + rand() * 1.3;
      const h = rowHeight * (.84 + rand() * .17);
      const seed = Math.floor(rand() * 65536);
      if (type === 'ruins' && rand() < .075) { offset += width; continue; }
      wrap(ctx, offset, y, width + 1, h + 1, () => stoneFace(ctx, offset, y, width - 1.3, h, tint, random(seed)));
      offset += width;
    }
  }
  for (let i = 0; i < 48; i++) {
    const x = 10 + rand() * (W - 20), y = 10 + rand() * (H - 20);
    const speckle = ctx.createRadialGradient(x, y, 0, x, y, 3 + rand() * 7);
    speckle.addColorStop(0, '#4248307e');
    speckle.addColorStop(1, '#42483000');
    ctx.fillStyle = speckle;
    ctx.fillRect(x - 10, y - 10, 20, 20);
  }
}

function waves(ctx, kind, rand) {
  ctx.lineCap = 'round';
  const ice = kind === 'ice';
  for (let i = 0; i < 360; i++) {
    const x = 8 + rand() * (W - 30), y = 5 + rand() * (H - 10);
    const length = 2 + rand() * (i % 11 ? 10 : 25), bend = (rand() - .5) * 1.8;
    const light = i % 4 === 0;
    line(ctx, [x, y], [x + length * .54, y - bend], [x + length, y - .3],
      light ? '#b5e0cc63' : '#193c4e50', light ? .33 + rand() * .39 : .8 + rand() * .75);
    if (light && !ice && i % 7 === 0) {
      line(ctx, [x + 1, y + 2], [x + length * .41, y + 2.7], [x + length * .70, y + 1.7],
        '#69aaa883', .53);
    }
  }
  if (ice) {
    for (let i = 0; i < 52; i++) {
      const x = 15 + rand() * (W - 30), y = 10 + rand() * (H - 20);
      line(ctx, [x, y], [x - 3, y + 4], [x - 11, y + 5 + rand() * 5], '#b5e3dd65', .41);
    }
  }
}

function wood(ctx, rand) {
  for (let row = 0; row < 24; row++) {
    const y = row * H / 24;
    const stripe = ctx.createLinearGradient(0, y, 0, y + 8);
    const light = rand() > .54;
    stripe.addColorStop(0, '#3e2b21a5');
    stripe.addColorStop(.19, light ? '#d0a7786e' : '#b78e5c46');
    stripe.addColorStop(.69, '#926d4a18');
    stripe.addColorStop(1, '#38241b7d');
    ctx.fillStyle = stripe;
    ctx.fillRect(0, y, W, 8);
    for (let i = 0; i < 22; i++) {
      const x = rand() * (W - 28), yy = y + 2 + rand() * 5;
      line(ctx, [x, yy], [x + 11, yy - .7], [x + 24, yy - .1], '#d8a9633c', .46);
    }
    const join = (row * 83 + 70) % W;
    ctx.fillStyle = '#35291fde';
    ctx.fillRect(join, y, 1, 8);
    ctx.fillRect(join + 2, y + 2, .85, 1);
  }
}

function embers(ctx, rand) {
  for (let i = 0; i < 42; i++) {
    const x = 13 + rand() * (W - 27), y = 15 + rand() * (H - 30);
    const light = ctx.createRadialGradient(x, y, .4, x, y, 5 + rand() * 8);
    light.addColorStop(0, '#ffc465e3');
    light.addColorStop(.21, '#de6f39ba');
    light.addColorStop(1, '#a8492400');
    ctx.fillStyle = light;
    ctx.fillRect(x - 13, y - 13, 26, 26);
    line(ctx, [x - 5, y + 1], [x, y - 1.4], [x + 5, y + 3], '#e77e3c92', .73);
  }
}

function strata(ctx, rand) {
  for (let i = 0; i < 123; i++) {
    const x = 11 + rand() * (W - 41), y = 5 + rand() * (H - 16);
    const length = 6 + rand() * 25, depth = 2 + rand() * 9;
    const fill = ctx.createLinearGradient(x, y, x + length * .2, y + depth);
    fill.addColorStop(0, '#b5a38a27');
    fill.addColorStop(.54, '#645b5125');
    fill.addColorStop(1, '#19171fad');
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x, y + depth);
    ctx.lineTo(x + length * .32, y);
    ctx.lineTo(x + length * .68, y + depth * .17);
    ctx.lineTo(x + length, y + depth * .77);
    ctx.lineTo(x + length * .38, y + depth * 1.4);
    ctx.closePath();
    ctx.fill();
    line(ctx, [x, y + depth], [x + length * .19, y + depth * .39], [x + length * .32, y], '#99867251', .56);
  }
}

function styleOf(name, theme) {
  const style = surfaces[name] ?? surfaces.grass;
  if (name === 'sand' && theme === 'desert') return [[179, 145, 94], [51, 41, 23], 'sand'];
  if (name === 'grass' && theme === 'steppe') return [[104, 121, 61], [45, 53, 24], 'plants'];
  if (name === 'grass' && theme === 'autumn') return [[111, 106, 60], style[1], style[2]];
  if (name === 'forest' && theme === 'jungle') return [[56, 85, 52], style[1], style[2]];
  if (name === 'water' && theme === 'frost') return [[47, 89, 112], style[1], style[2]];
  if (name === 'water' && (theme === 'swamp' || theme === 'marsh')) return [[57, 80, 61], style[1], style[2]];
  return style;
}

function texture(name, theme) {
  const [base, contrast, kind] = styleOf(name, theme);
  const key = name + ':' + base.join(',');
  if (textures.has(key)) return textures.get(key);
  const image = document.createElement('canvas');
  image.width = W * DENSITY;
  image.height = H * DENSITY;
  const ctx = image.getContext('2d');
  const rand = random(stringSeed(key));
  const ground = kind === 'paving' || kind === 'ruins' ? base.map((a, i) => a - contrast[i] * .78) : base;
  microTexture(ctx, ground, contrast, kind, rand);
  ctx.scale(DENSITY, DENSITY);
  if (kind === 'paving' || kind === 'ruins') paving(ctx, base, kind, rand);
  else if (kind === 'bedrock') strata(ctx, rand);
  else if (kind === 'water' || kind === 'ice') waves(ctx, kind, rand);
  else if (kind === 'wood') wood(ctx, rand);
  else if (kind === 'lava') embers(ctx, rand);
  else {
    if (kind === 'sand' && theme === 'desert') dunes(ctx, rand);
    scatter(ctx, kind, rand);
  }
  textures.set(key, image);
  return image;
}

function vertex(x, y, phase) {
  return [
    (x + y) * 24 + Math.sin(x * 2.41 + y * 3.36 + phase) * 1.25 + Math.sin(x + y * .72 + phase) * 1.15,
    (y - x) * 12 + Math.sin(x * 3.11 - y * 1.89 + phase) * 1.25 + Math.sin(y * .78 + x + phase) * 1.1,
  ];
}

const sides = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const neighbors = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const corners = [[0, 0], [1, 0], [1, 1], [0, 1]];
const turns = [1, 0, 3, 2];
const rigid = new Set(['stone', 'plaza', 'basalt', 'frostStone', 'ruins', 'timber', 'rockmass', 'talus']);

function roundCorner(vertex, adjacent, fraction) {
  return [
    vertex[0] + (adjacent[0] - vertex[0]) * fraction,
    vertex[1] + (adjacent[1] - vertex[1]) * fraction,
  ];
}

function contour(path, first, outgoing, point, roundness) {
  let edge = first;
  const loop = [];
  do {
    edge.visited = true;
    loop.push(edge);
    const entries = outgoing.get(edge.end);
    const direction = turns.map(turn => (edge.direction + turn) % 4);
    edge = direction.map(turn => entries?.[turn]).find(next => next === first || (next && !next.visited));
  } while (edge && edge !== first);
  if (edge !== first || loop.length < 4) return;
  const positions = loop.map(({ x, y }) => point(x, y));
  const size = positions.length;
  const firstPosition = positions[0];
  path.moveTo(...roundCorner(firstPosition, positions[1], roundness(loop[0].x, loop[0].y)));
  for (let i = 1; i <= size; i++) {
    const current = i % size;
    const previous = (i - 1) % size;
    const next = (i + 1) % size;
    const position = positions[current];
    const rounding = roundness(loop[current].x, loop[current].y);
    path.lineTo(...roundCorner(position, positions[previous], rounding));
    path.quadraticCurveTo(...position, ...roundCorner(position, positions[next], rounding));
  }
  path.closePath();
}

function compile(layout, bounds, seed) {
  const outlines = new Map();
  const { fromX, fromY, toX, toY } = bounds;
  const span = toX - fromX + 2;
  const key = (x, y) => (x - fromX) + (y - fromY) * span;
  const inside = (x, y) => x >= fromX && y >= fromY && x <= toX && y <= toY;
  const grid = new Map();
  for (let y = fromY; y <= toY; y++) {
    for (let x = fromX; x <= toX; x++) {
      const cell = layout.getCell(x, y);
      grid.set(key(x, y), cell.terrain === 'water' && cell.shallow ? 'shallow-water' : cell.terrain);
    }
  }
  const at = (x, y) => inside(x, y) ? grid.get(key(x, y)) : null;
  const roundness = (x, y) => {
    const nw = at(x - 1, y - 1), ne = at(x, y - 1), se = at(x, y), sw = at(x - 1, y);
    if (new Set([nw, ne, se, sw]).size > 2 || (nw === se && ne === sw)) return 0;
    if ([nw, ne, se, sw].some(name => name === 'timber')) return .16;
    return rigid.has(nw) && rigid.has(ne) && rigid.has(se) && rigid.has(sw) ? .31 : .49;
  };
  for (let y = fromY; y <= toY; y++) {
    for (let x = fromX; x <= toX; x++) {
      const name = at(x, y);
      for (let dir = 0; dir < 4; dir++) {
        const [ox, oy] = neighbors[dir];
        if (at(x + ox, y + oy) === name) continue;
        const cx = x + corners[dir][0], cy = y + corners[dir][1];
        const [dx, dy] = sides[dir];
        if (!outlines.has(name)) outlines.set(name, new Map());
        const outgoing = outlines.get(name);
        const start = key(cx, cy);
        if (!outgoing.has(start)) outgoing.set(start, []);
        outgoing.get(start)[dir] = { x: cx, y: cy, direction: dir, end: key(cx + dx, cy + dy), visited: false };
      }
    }
  }
  const ox = layout.terrainOriginX ?? 0, oy = layout.terrainOriginY ?? 0;
  const point = (x, y) => {
    const [px, py] = vertex(x - .5 + ox, y - .5 + oy, seed * .00037);
    return [px - (ox + oy) * 24, py - (oy - ox) * 12 - (layout.getHeight?.(x - .5, y - .5) ?? 0)];
  };
  const groups = new Map();
  for (const [name, outgoing] of outlines) {
    const path = new Path2D();
    for (const entries of outgoing.values()) {
      for (const edge of entries) {
        if (edge && !edge.visited) contour(path, edge, outgoing, point, roundness);
      }
    }
    groups.set(name, path);
  }
  return { groups, point };
}

function relief(layout, bounds, point, theme) {
  if (!layout.terrainOriginX && layout.terrainOriginX !== 0) return null;
  const { fromX, fromY, toX, toY } = bounds;
  const corners = [point(fromX, fromY), point(toX + 1, toY + 1),
    point(fromX, toY + 1), point(toX + 1, fromY)];
  const left = Math.floor(Math.min(...corners.map(p => p[0]))) - 4;
  const right = Math.ceil(Math.max(...corners.map(p => p[0]))) + 4;
  const top = Math.floor(Math.min(...corners.map(p => p[1]))) - 90;
  const bottom = Math.ceil(Math.max(...corners.map(p => p[1]))) + 90;
  const step = 3, density = .43;
  const image = document.createElement('canvas');
  image.width = Math.ceil((right - left) * density);
  image.height = Math.ceil((bottom - top) * density);
  const ctx = image.getContext('2d');
  ctx.setTransform(density, 0, 0, density, -left * density, -top * density);
  const dry = theme === 'desert';
  const tint = value => {
    const alpha = Math.min(.31, Math.abs(value) * (dry ? .14 : .12));
    return 'rgba(' + (value > 0 ? dry ? '255,223,154,' : '238,228,180,' :
      dry ? '108,62,37,' : '38,34,49,') + alpha + ')';
  };
  function light(x, y) {
    const east = (layout.getHeight(x + 2, y) - layout.getHeight(x - 2, y)) / 4;
    const south = (layout.getHeight(x, y + 2) - layout.getHeight(x, y - 2)) / 4;
    return -east * .83 + south * .47;
  }
  for (let y = fromY; y <= toY; y += step) {
    const yy = Math.min(y + step, toY + 1);
    for (let x = fromX; x <= toX; x += step) {
      const xx = Math.min(x + step, toX + 1);
      const scores = [light(x - .5, y - .5), light(xx - .5, yy - .5)];
      const average = light((x + xx) / 2 - .5, (y + yy) / 2 - .5);
      if (Math.max(Math.abs(scores[0]), Math.abs(scores[1]), Math.abs(average)) < .075) continue;
      const vertices = [point(x, y), point(xx, y), point(xx, yy), point(x, yy)];
      const fill = ctx.createLinearGradient(...vertices[0], ...vertices[2]);
      fill.addColorStop(0, tint(scores[0]));
      fill.addColorStop(.5, tint(average));
      fill.addColorStop(1, tint(scores[1]));
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(...vertices[0]);
      for (const p of vertices.slice(1)) ctx.lineTo(...p);
      ctx.closePath();
      ctx.fill();
    }
  }
  return { image, left, top, width: right - left, height: bottom - top };
}

const strokes = {
  water: [['#344d4657', 7], ['#7597876f', 2.4], ['#bbd1b78e', .63]],
  'shallow-water': [['#79a99232', 3.8]],
  'valley-wetbank': [['#77807348', 1.6]],
  ice: [['#678b9073', 5.2], ['#cbdddca1', .85]],
  lava: [['#4e272bc9', 7], ['#c7753e92', 1.5]],
  grass: [['#a3a2732b', 2.1]],
  forest: [['#687b573a', 2.9]],
  rockmass: [['#1111199d', 7.5], ['#50494b94', 3], ['#80746b8e', .9]],
};

const groundGroups={
  grass:'green',forest:'green','valley-meadow':'green',meadow:'green',swamp:'green',
  road:'track',mud:'track',dirt:'track',sand:'track','valley-wetbank':'track',ash:'track',
  plaza:'stone',stone:'stone',basalt:'stone',ruins:'stone',talus:'stone',frostStone:'stone',
  water:'water','shallow-water':'water',
};
const transitionPaint={
  bank:['#283d3d55','#9dab7979','#dec8a3a2','#51483a94'],
  paving:['#594d315a','#828d6779','#c0b58aac','#46453798'],
  trail:['#493a2a55','#7c8c607b','#b8aa759a','#594d3492'],
};

// Both neighbouring rasters use the same world-space edge and seed.
export function paintTerrainTransitions(ctx,layout,bounds,project,seed=0){
  const ox=layout.terrainOriginX??0,oy=layout.terrainOriginY??0;
  const group=(x,y)=>groundGroups[layout.getCell(x,y).terrain];
  ctx.save();ctx.lineCap='round';
  for(let y=bounds.fromY-1;y<=bounds.toY;y++)for(let x=bounds.fromX-1;x<=bounds.toX;x++){
    const kind=group(x,y);
    if(!kind)continue;
    for(let direction=0;direction<2;direction++){
      const east=direction===0;
      if(east&&y<bounds.fromY||!east&&x<bounds.fromX)continue;
      const next=group(x+Number(east),y+Number(!east));
      if(!next||kind===next)continue;
      const a=project(x+(east?.5:-.5),y+(east?-.5:.5)),b=project(x+.5,y+.5);
      const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy)||1;
      const nx=-dy/length,ny=dx/length;
      const rand=random(Math.imul(x+ox,73856093)^Math.imul(y+oy,19349663)^seed^Math.imul(direction+1,83492791));
      const style=kind==='water'||next==='water'?'bank':kind==='stone'||next==='stone'?'paving':'trail';
      const [shade,moss,chip,dark]=transitionPaint[style];
      const bent=(rand()-.5)*9;
      // Short strokes and variable-width islands leave gaps along the grid edge.
      const point=(t,offset)=>[a[0]+dx*t+nx*offset,a[1]+dy*t+ny*offset];
      ctx.beginPath();ctx.moveTo(...point(.11,bent*.15));ctx.quadraticCurveTo(...point(.48,bent),...point(.82,-bent*.55));
      ctx.strokeStyle=shade;ctx.lineWidth=4+4*rand();ctx.stroke();
      for(let i=0;i<4;i++){
        const t=(i+.25+rand()*.65)/4,offset=(rand()-.5)*(style==='bank'?13:10);
        const [px,py]=point(t,offset);
        const width=1.1+rand()*2.2;
        ctx.fillStyle=i===1?moss:i%2?dark:chip;
        ctx.beginPath();ctx.ellipse(px,py,width,width*(.35+rand()*.22),-.25+rand()*.5,0,Math.PI*2);ctx.fill();
        if((kind==='green'||next==='green')&&rand()<.47){
          ctx.beginPath();ctx.moveTo(px-1,py+.5);ctx.quadraticCurveTo(px-2,py-2,px-3,py-3.7);
          ctx.moveTo(px,py+.8);ctx.quadraticCurveTo(px+.4,py-2.6,px+2,py-4.5);
          ctx.strokeStyle=moss;ctx.lineWidth=.75;ctx.stroke();
        }
      }
    }
  }
  ctx.restore();
}

export function paintSurface(ctx, layout, bounds, origin, theme, seed) {
  const key = [bounds.fromX, bounds.fromY, bounds.toX, bounds.toY].join(',');
  let layer = weakSurfaces.get(layout);
  if (!layer || layer.key !== key) {
    const { groups, point } = compile(layout, bounds, seed);
    const reliefLayer=relief(layout,bounds,point,theme);
    const extent=[point(bounds.fromX,bounds.fromY),point(bounds.toX+1,bounds.toY+1),
      point(bounds.fromX,bounds.toY+1),point(bounds.toX+1,bounds.fromY)];
    const left=Math.floor(Math.min(...extent.map(q=>q[0])))-18,top=Math.floor(Math.min(...extent.map(q=>q[1])))-48;
    const width=Math.ceil(Math.max(...extent.map(q=>q[0])))-left+18,height=Math.ceil(Math.max(...extent.map(q=>q[1])))-top+48;
    const detail=document.createElement('canvas');detail.width=width;detail.height=height;
    const ink=detail.getContext('2d');
    ink.translate(-left,-top);
    paintTerrainTransitions(ink,layout,bounds,(x,y)=>point(x+.5,y+.5),seed);
    layer = {key,groups,relief:reliefLayer,detail,left,top,patterns:layer?.patterns??new Map()};
    weakSurfaces.set(layout, layer);
  }
  ctx.save();
  ctx.translate(...origin);
  for (const [name, path] of layer.groups) {
    if (!layer.patterns.has(name)) {
      const pattern = ctx.createPattern(texture(name, theme), 'repeat');
      const ox = layout.terrainOriginX ?? 0, oy = layout.terrainOriginY ?? 0;
      pattern.setTransform(new DOMMatrix().translate(-(ox + oy) * 24, -(oy - ox) * 12).scale(1 / DENSITY));
      layer.patterns.set(name, pattern);
    }
    ctx.fillStyle = layer.patterns.get(name);
    ctx.fill(path);
  }
  if (layer.relief) {
    const { image, left, top, width, height } = layer.relief;
    ctx.drawImage(image, left, top, width, height);
  }
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const [name, entries] of Object.entries(strokes)) {
    const path = layer.groups.get(name);
    if (!path) continue;
    const edge = name === 'water' && layer.groups.has('shallow-water') ?
      [['#33584c24', 5], ['#80a79625', 1.1]] : entries;
    for (const [color, width] of edge) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke(path);
    }
  }
  ctx.drawImage(layer.detail,layer.left,layer.top);
  ctx.restore();
}
