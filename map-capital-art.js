import { RESOLUTION, saveSprite } from './map-valley-houses.js';

const project = (x, y, z = 0) => [(x + y) * 24, (y - x) * 12 - z];

export async function loadCapitalArt(keepSource, marketSource) {
  const keep = new Image(), market = new Image();
  keep.src = keepSource;
  market.src = marketSource;
  await Promise.all([keep.decode(), market.decode()]);
  prepare('capital-keep', 300, 220, 150, 198, ctx => ctx.drawImage(keep, 0, 0, 300, 220));
  for (const [index, variant] of ['capital-stall', 'capital-stall-russet'].entries()) {
    prepare(variant, 62, 56, 18, 49, ctx => ctx.drawImage(market, index * 186, 0, 186, 168, 0, 0, 62, 56));
  }
  for (const axis of ['x', 'y']) {
    prepare('capital-wall-' + axis, 76, 78, 38, 62, ctx => fortWall(ctx, axis));
    prepare('capital-buttress-' + axis, 76, 90, 38, 70, ctx => fortWall(ctx, axis, true));
    prepare('capital-gate-' + axis, 152, 105, 76, 80, ctx => fortGate(ctx, axis));
  }
  prepare('capital-tower', 88, 103, 44, 84, fortTower);
}

function prepare(prop, width, height, anchorX, anchorY, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width * RESOLUTION;
  canvas.height = height * RESOLUTION;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.scale(RESOLUTION, RESOLUTION);
  if (prop !== 'capital-keep' && !prop.startsWith('capital-stall')) ctx.translate(anchorX, anchorY);
  paint(ctx);
  saveSprite(prop, canvas, anchorX, anchorY);
}

function polygon(ctx, points, style) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fillStyle = style;
  ctx.fill();
}

function stoneFace(ctx, start, end, height, tone, arch = false) {
  const width = end[0] - start[0];
  ctx.save();
  ctx.transform(1, (end[1] - start[1]) / width, 0, 1, start[0], start[1]);
  ctx.beginPath();
  ctx.rect(0, -height, width, height);
  if (arch) {
    ctx.moveTo(width / 2 - 31, 1);
    ctx.lineTo(width / 2 - 31, -25);
    ctx.ellipse(width / 2, -25, 31, 22, 0, Math.PI, 2 * Math.PI);
    ctx.lineTo(width / 2 + 31, 1);
    ctx.closePath();
  }
  ctx.clip('evenodd');
  ctx.fillStyle = '#504839';
  ctx.fillRect(0, -height, width, height);
  for (let row = 0; row * 5 < height; row++) {
    const y = -5 - row * 5;
    for (let col = 0; col * 9 < width + 10; col++) {
      const hash = ((row + 17) * 1345 ^ (col + 8) * 2197) >>> 0;
      const x = (col - 1) * 9 + (row % 2) * 4.5;
      const shade = tone + (hash % 22) - 10 + Math.min(row, 9) * .8;
      ctx.fillStyle = `rgb(${shade + 11},${shade + 6},${shade - 3})`;
      ctx.fillRect(x + .25, y + .3, 8.5, 4.45);
      ctx.fillStyle = 'rgba(245,222,180,.22)';
      ctx.fillRect(x + .7, y + .55, 7.4, .65);
      ctx.fillStyle = 'rgba(48,41,34,.27)';
      ctx.fillRect(x + 1.5 + hash % 4, y + 2.3, 1.5 + hash % 3, .62);
    }
  }
  if (arch) {
    ctx.beginPath();
    ctx.moveTo(width / 2 - 32, 0);
    ctx.lineTo(width / 2 - 32, -25);
    ctx.ellipse(width / 2, -25, 32, 23, 0, Math.PI, 2 * Math.PI);
    ctx.lineTo(width / 2 + 32, 0);
    ctx.strokeStyle = '#c1ae8d';
    ctx.lineWidth = 3.6;
    ctx.stroke();
  }
  ctx.restore();
}

function block(ctx, x, y, width, depth, low, high, tone) {
  const left = project(x - width / 2, y - depth / 2, low);
  const front = project(x - width / 2, y + depth / 2, low);
  const right = project(x + width / 2, y + depth / 2, low);
  const back = project(x + width / 2, y - depth / 2, low);
  const height = high - low;
  stoneFace(ctx, left, front, height, tone);
  stoneFace(ctx, front, right, height, tone - 19);
  polygon(ctx, [left, front, right, back].map(([px, py]) => [px, py - height]), '#b4a58b');
}

function fortWall(ctx, axis, buttress = false) {
  const horizontal = axis === 'x';
  const footprint = horizontal ? [1.008, .67] : [.67, 1.008];
  block(ctx, 0, 0, ...footprint, 0, 6, 91);
  block(ctx, 0, 0, footprint[0] * .91, footprint[1] * .91, 6, 33, 124);
  block(ctx, 0, 0, ...footprint, 33, 37, 142);
  for (const offset of (horizontal ? [.26, -.26] : [-.26, .26])) {
    const [x, y] = horizontal ? [offset, .21] : [-.21, offset];
    block(ctx, x, y, horizontal ? .29 : .22, horizontal ? .22 : .29, 37, 44, 137);
  }
  if (buttress) {
    block(ctx, 0, 0, .86, .86, 0, 7, 100);
    block(ctx, 0, 0, .72, .72, 7, 43, 131);
    block(ctx, 0, 0, .87, .87, 43, 49, 144);
  }
}

function fortTower(ctx, x = 0, y = 0, height = 62, flag = false) {
  block(ctx, x, y, 1.03, 1.03, 0, 8, 96);
  block(ctx, x, y, .83, .83, 8, height - 5, 127);
  block(ctx, x, y, 1.04, 1.04, height - 5, height, 144);
  for (const [cx, cy] of [[.37, -.37], [-.37, -.37], [.37, .37], [-.37, .37]]) {
    block(ctx, x + cx, y + cy, .27, .27, height, height + 7, 141);
  }
  const slit = project(x + .05, y + .419, height - 19);
  polygon(ctx, [slit, [slit[0] + 3.8, slit[1] - 1.9], [slit[0] + 3.8, slit[1] + 5.5], [slit[0], slit[1] + 7.4]], '#39342a');
  if (flag) {
    const [px, py] = project(x - .2, y + .43, height - 25);
    polygon(ctx, [[px, py], [px + 11, py - 5.5], [px + 11, py + 14.5], [px + 5, py + 14], [px, py + 20]], '#38666a');
    polygon(ctx, [[px + 5, py + 2], [px + 7, py + 6], [px + 5, py + 10], [px + 3, py + 7]], '#d1ad6a');
  }
}

function fortGate(ctx, axis) {
  const along = axis === 'x' ? (s, n) => [s, n] : (s, n) => [-n, s];
  const at = (s, n, h = 0) => project(...along(s, n), h);
  const start = at(-1.82, .36), end = at(1.82, .36);
  const height = 55;
  if (axis === 'x') fortTower(ctx, ...along(1.78, 0), 64, true);
  else fortTower(ctx, ...along(-1.78, 0), 64, true);
  polygon(ctx, [at(-1.76, -.35, height), at(1.76, -.35, height),
    at(1.76, .36, height), at(-1.76, .36, height)], '#a69a81');
  stoneFace(ctx, start, end, height, 133, true);
  for (const s of (axis === 'x' ? [1, .5, 0, -.5, -1] : [-1, -.5, 0, .5, 1])) {
    const dimensions = axis === 'x' ? [.25, .24] : [.24, .25];
    block(ctx, ...along(s, .25), ...dimensions, height, height + 6, 142);
  }
  if (axis === 'x') fortTower(ctx, ...along(-1.78, 0), 64, true);
  else fortTower(ctx, ...along(1.78, 0), 64, true);
}
