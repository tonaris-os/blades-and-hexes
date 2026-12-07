// The bridge occupies the same three walkable lanes over the valley river.
export const VALLEY_BRIDGE = Object.freeze({ y: -6.5, halfWidth: 1.5, halfLength: 3 });
const { halfWidth, halfLength } = VALLEY_BRIDGE;
const posts = [-3.0, -1.88, -.70, .62, 1.82, 3.0];
const postHeights = [15.2, 16.2, 16.8, 16.2, 15.9, 15.1];

let timber;
let rear;
let front = [];

function arch(u) {
  return 7.5 * Math.max(0, 1 - (u / halfLength) ** 2);
}

export function valleyBridgeLift(x, y) {
  return Math.abs(x) <= halfWidth ? arch(y) : 0;
}

function point(u, v, z = arch(u)) {
  return [24 * (u + v), 12 * (u - v) - z];
}

function random(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

function line(ctx, from, to, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(...from);
  ctx.lineTo(...to);
  ctx.stroke();
}

function polygon(ctx, points, fill) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const position of points.slice(1)) ctx.lineTo(...position);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function beam(ctx, from, to, width, cut, shade) {
  const dx = to[0] - from[0], dy = to[1] - from[1];
  const length = Math.hypot(dx, dy);
  ctx.save();
  ctx.translate(...from);
  ctx.rotate(Math.atan2(dy, dx));
  ctx.drawImage(timber, ...cut, 0, -width / 2, length, width);
  ctx.fillStyle = shade;
  ctx.fillRect(0, -width / 2, length, width);
  line(ctx, [0, -width / 2 + .35], [length, -width / 2 + .35], '#dcc3a26f', .65);
  line(ctx, [0, width / 2 - .3], [length, width / 2 - .3], '#2d251eb5', .7);
  ctx.restore();
}

function bolt(ctx, x, y, radius = .63) {
  ctx.fillStyle = '#2e2c28';
  ctx.beginPath();
  ctx.ellipse(x, y, radius * 1.25, radius, -.36, 0, 2 * Math.PI);
  ctx.fill();
  ctx.fillStyle = '#aea391';
  ctx.fillRect(x - radius * .55, y - radius * .65, radius * .78, radius * .46);
}

function paintTrestles(ctx) {
  for (const u of [-1.67, 1.55]) {
    const feet = [-1.14, 1.14].map(v => point(u, v, -13));
    const shoulders = [-1.14, 1.14].map(v => point(u, v, arch(u) - 3));
    for (const [i, foot] of feet.entries()) {
      ctx.fillStyle = '#273e3d57';
      ctx.beginPath();
      ctx.ellipse(foot[0] + 1, foot[1] + 1, 13, 4, -.17, 0, 2 * Math.PI);
      ctx.fill();
      beam(ctx, shoulders[i], foot, 5.2, [105, 290, 316, 48], 'rgba(31,31,21,.39)');
      line(ctx, [foot[0] - 4.7, foot[1]], [foot[0] + 3.8, foot[1] - 1], '#bed1ba72', .8);
    }
    beam(ctx, shoulders[0], shoulders[1], 5, [30, 175, 602, 51], 'rgba(28,23,18,.28)');
    beam(ctx, shoulders[0], feet[1], 3.0, [165, 320, 480, 34], 'rgba(29,25,19,.33)');
    beam(ctx, shoulders[1], feet[0], 3.0, [85, 208, 424, 39], 'rgba(34,30,24,.39)');
  }
  for (const v of [-1.35, .95]) {
    for (let i = 0; i < posts.length - 1; i++) {
      const start = posts[i], end = posts[i + 1];
      beam(ctx, point(start, v, arch(start) - 5), point(end, v, arch(end) - 5),
        v < 0 ? 4.8 : 3.5, [112, 255, 628, 72], 'rgba(32,26,21,.27)');
    }
  }
}

function paintRailPost(ctx, i, v, near) {
  const u = posts[i], h = postHeights[i];
  const base = point(u, v, arch(u) - 1.7), top = point(u, v, arch(u) + h + 1.7);
  beam(ctx, top, base, near ? 3.85 : 3.3, [200 + i * 45, 7 + i * 58, 326, 44],
    near ? 'rgba(51,35,24,.12)' : 'rgba(39,32,25,.26)');
  polygon(ctx, [[top[0] - 2, top[1]], [top[0] + .35, top[1] - 1.2], [top[0] + 2.2, top[1] - .15],
    [top[0] - .05, top[1] + 1]], '#ac9677');
  bolt(ctx, top[0] + .45, top[1] + 4.8);
  if (i > 0 && i < posts.length - 1) {
    line(ctx, [base[0] - 2.5, base[1] - 2], [base[0] + 2.2, base[1] - 3.2], '#413b31', 1.25);
  }
}

function paintRailSpan(ctx, i, v, near) {
  const start = posts[i], end = posts[i + 1];
  const edge = (u, index, fraction) => point(u, v, arch(u) + postHeights[index] * fraction);
  const cut = [129 + i * 47, 30 + i * 64, 470, 39];
  const shade = near ? 'rgba(63,43,24,.08)' : 'rgba(39,32,25,.24)';
  beam(ctx, edge(start, i, .44), edge(end, i + 1, .44), near ? 2.15 : 1.75, cut, shade);
  beam(ctx, edge(start, i, 1), edge(end, i + 1, 1), near ? 3.85 : 3.45, cut, shade);
  paintRailPost(ctx, i, v, near);
  if (i === posts.length - 2) paintRailPost(ctx, i + 1, v, near);
}

function paintPlanks(ctx) {
  const rand = random(41033);
  const widths = Array.from({ length: 25 }, () => .18 + rand() * .14);
  const unit = 2 * halfLength / widths.reduce((total, width) => total + width, 0);
  let u = -halfLength;
  for (const [i, weight] of widths.entries()) {
    const end = u + weight * unit;
    const v0 = -halfWidth + (rand() - .5) * .050;
    const v1 = halfWidth + (rand() - .5) * .042;
    const a = point(u, v0), b = point(u, v1), c = point(end, v0);
    polygon(ctx, [a, b, point(end, v1), c], '#473e33');
    const gap = .013 + rand() * .014;
    const [x, y] = point(u + gap / 2, v0);
    const across = point(u + gap / 2, v1);
    const advance = point(end - gap / 2, v0);
    ctx.save();
    ctx.transform(across[0] - x, across[1] - y, advance[0] - x, advance[1] - y, x, y);
    ctx.drawImage(timber, rand() * 190, rand() * 351, 680, 71 + rand() * 24, 0, 0, 1, 1);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(114,84,50,.11)' : 'rgba(255,221,170,.05)';
    ctx.fillRect(0, 0, 1, 1);
    ctx.restore();
    line(ctx, [x, y], across, '#e2c7a273', .52);
    for (const v of [-1.26, 1.25]) {
      const [bx, by] = point((u + end) / 2, v);
      bolt(ctx, bx, by, .53 + rand() * .15);
    }
    u = end;
  }
}

function bake(width, height, left, top, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width * 3;
  canvas.height = height * 3;
  const ctx = canvas.getContext('2d');
  ctx.scale(3, 3);
  ctx.translate(-left, -top);
  ctx.imageSmoothingQuality = 'high';
  paint(ctx);
  return { canvas, width, height, left, top };
}

export async function loadValleyBridgeArt(source) {
  const image = new Image();
  image.src = source;
  await image.decode();
  if (image.naturalWidth !== 896 || image.naturalHeight !== 448) throw new Error('Unexpected valley timber size');
  timber = image;
  rear = bake(254, 168, -127, -88, ctx => {
    paintTrestles(ctx);
    for (let i = 0; i < posts.length - 1; i++) paintRailSpan(ctx, i, halfWidth - .09, false);
    paintPlanks(ctx);
  });
  front = posts.slice(0, -1).map((u, i) => {
    const [x, depth] = point((u + posts[i + 1]) / 2, -halfWidth + .09, 0);
    return {
      depth,
      ...bake(84, 62, x - 42, depth - 42, ctx => paintRailSpan(ctx, i, -halfWidth + .09, true)),
    };
  });
}

export function valleyBridgeFrontDepths() {
  return front.map(part => part.depth);
}

export function paintValleyBridge(ctx, sx, sy, section = null) {
  const part = section === null ? rear : front[section];
  if (part) ctx.drawImage(part.canvas, sx + part.left, sy + part.top, part.width, part.height);
}

export function paintTimberBoard(ctx, start, across, advance, random) {
  if (!timber) return;
  const [x, y] = start;
  ctx.save();
  ctx.transform(across[0] - x, across[1] - y, advance[0] - x, advance[1] - y, x, y);
  ctx.drawImage(timber, random() * 215, random() * 341, 620, 82, 0, 0, 1, 1);
  ctx.fillStyle = 'rgba(108,77,48,.13)';
  ctx.fillRect(0, 0, 1, 1);
  ctx.restore();
}
