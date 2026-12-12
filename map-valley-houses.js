import { paintSunlitSprite } from './map-post-processing.js';

// Atlas landmarks select textures. Roof positions come from the world grid.
const forms = new Map([
  ['valley-hall', {
    box: [0, 0, 638, 635], sill: [[64, 519], [299, 616], [590, 520]],
    eaveHeight: 81, door: { ratio: .29, height: 39 },
    roof: { type: 'hip', eaves: [[30, 184], [299, 275], [611, 173]], peak: [333, 11], rise: 32,
      trim: '#443d36', chimney: [89, 93, 109, 104, 96, 11] },
  }],
  ['valley-barn', {
    box: [640, 0, 635, 635], sill: [[695, 499], [925, 595], [1238, 503]],
    eaveHeight: 62, door: { ratio: .91, height: 54 },
    roof: { type: 'gable', eaves: [[673, 272], [925, 357], [1260, 260]], ridge: [[910, 96], [1095, 185]],
      pediment: [[930, 360], [1257, 260], [1094, 204]], rise: 32, trim: '#4a3728' },
  }],
  ['valley-house-stone', {
    box: [0, 636, 638, 598], sill: [[42, 1120], [292, 1226], [587, 1123]],
    eaveHeight: 54, door: { ratio: .56, height: 38 },
    roof: { type: 'hip', eaves: [[17, 839], [292, 935], [611, 834]], peak: [304, 659], rise: 33,
      trim: '#593c2d', chimney: [113, 708, 110, 116, 109, 26] },
  }],
  ['valley-house-plaster', {
    box: [640, 636, 635, 598], sill: [[692, 1118], [945, 1225], [1234, 1119]],
    eaveHeight: 54, door: { ratio: .61, height: 38 },
    roof: { type: 'hip', eaves: [[664, 835], [945, 927], [1256, 829]], peak: [963, 661], rise: 31, trim: '#494333' },
  }],
]);
const worldForms = new Map([
  ['world-house-frost', {
    box: [0, 0, 384, 256], sill: [[79, 214.5], [198.5, 249], [316, 213]],
    eaveHeight: 53, door: { ratio: .78, height: 40 },
    roof: { type: 'gable', eaves: [[67, 132], [198.5, 146], [329, 117]], ridge: [[145, 51], [261, 28]],
      pediment: [[199, 143], [326, 118], [262, 48]], rise: 31, trim: '#393632', chimney: [113, 38, 64, 53, 65, -5] },
  }],
  ['world-house-desert', {
    box: [384, 0, 384, 256], sill: [[430, 214], [548.5, 249.5], [696, 213]], adobe: true,
    eaveHeight: 52, door: { ratio: .58, height: 39 },
    roof: { type: 'flat', eaves: [[433, 68], [548.5, 94], [696, 64]], back: [580, 34], trim: '#8d704e' },
  }],
  ['world-house-thatch', {
    box: [0, 256, 384, 256], sill: [[77, 477], [208, 504], [325.5, 475.5]], plinth: 15,
    eaveHeight: 51, door: { ratio: .78, height: 38 },
    roof: { type: 'hip', eaves: [[58, 375], [208, 388], [341, 370]], peak: [246, 278], rise: 30, trim: '#5d4832' },
  }],
  ['world-house-coast', {
    box: [384, 256, 384, 256], sill: [[426, 474], [569, 506], [698.5, 473]],
    eaveHeight: 52, door: { ratio: .78, height: 39 },
    roof: { type: 'hip', eaves: [[424, 371], [569, 378], [708, 369]], peak: [563, 301],
      rise: 30, trim: '#3e3d39', mirrorTiles: true, chimney: [452, 286, 64, 54, 65, -3] },
  }],
]);
const districts = {
  coast: ['world-house-coast', 'world-house-coast', 'valley-house-stone'],
  forest: ['valley-house-plaster', 'valley-barn', 'valley-house-stone'],
  frost: ['world-house-frost'], desert: ['world-house-desert'],
  mountain: ['valley-house-stone', 'valley-hall', 'valley-house-plaster'],
  swamp: ['world-house-thatch', 'world-house-thatch', 'valley-barn'],
  volcanic: ['valley-house-stone', 'world-house-desert'],
  ruins: ['valley-house-stone', 'world-house-desert', 'world-house-coast'],
  autumn: ['valley-house-plaster', 'valley-house-stone', 'valley-barn'],
  jungle: ['world-house-thatch'], steppe: ['valley-barn', 'valley-house-plaster'],
  marsh: ['world-house-thatch', 'world-house-coast'],
};
const capitalHouses = ['world-house-coast', 'valley-house-plaster', 'valley-house-stone',
  'world-house-coast', 'valley-house-stone', 'valley-hall'];

const sprites = new Map();
const houseSources = new Map();
const pendingHouses = new Map();
let houseWarmupScheduled = false;
const WIDTH = 144, HEIGHT = 198, BASE_X = 72, BASE_Y = 164;
export const RESOLUTION = 3;
const HALF_WIDTH = 48, FRONT = 24;
let maskCanvas;

export async function loadValleyHouseArt(source) {
  await loadHouses(source, forms, 1275, 1234);
}

export async function loadWorldHouseArt(source) {
  await loadHouses(source, worldForms, 768, 512);
}

export async function loadTownCenterArt(source) {
  const image = new Image();
  image.src = source;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0);
  // The nearest corner of the stone sill sits half a tile in front of the anchor.
  saveSprite('town-center', canvas, 100, 188);
}

export function worldHouseName(theme, seed, capital) {
  const styles = capital ? capitalHouses : districts[theme] ?? districts.forest;
  return styles[(seed >>> 0) % styles.length];
}

async function loadHouses(source, catalogue, width, height) {
  const image = new Image();
  image.src = source;
  await image.decode();
  if (image.naturalWidth !== width || image.naturalHeight !== height) {
    throw new Error('Unexpected house atlas dimensions');
  }
  await Promise.all([...catalogue].map(async ([kind, form]) => {
    const [x, y, width, height] = form.box;
    const previewWidth = Math.ceil(width / RESOLUTION);
    const previewHeight = Math.ceil(height / RESOLUTION);
    let preview;
    if (globalThis.createImageBitmap) {
      try {
        preview = await createImageBitmap(image, x, y, width, height, {
          resizeWidth: previewWidth, resizeHeight: previewHeight, resizeQuality: 'high',
        });
      } catch { /* Fall back to a regular Canvas on older browsers. */ }
    }
    if (!preview) {
      preview = document.createElement('canvas');
      preview.width = previewWidth;
      preview.height = previewHeight;
      preview.getContext('2d').drawImage(image, x, y, width, height, 0, 0, previewWidth, previewHeight);
    }
    houseSources.set(kind, {image, form, preview});
  }));
}

function scheduleHouseWarmup() {
  if (houseWarmupScheduled) return;
  houseWarmupScheduled = true;
  const warm = deadline => {
    houseWarmupScheduled = false;
    const stop = performance.now() + Math.min(4, deadline?.timeRemaining() || 2);
    do {
      const [kind, job] = pendingHouses.entries().next().value;
      if (job.next().done) pendingHouses.delete(kind);
    } while (pendingHouses.size && performance.now() < stop);
    if (pendingHouses.size) scheduleHouseWarmup();
  };
  if (globalThis.requestIdleCallback) requestIdleCallback(warm, {timeout: 140});
  else setTimeout(warm, 16);
}

function* bakeHouse(kind, image, form) {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH * RESOLUTION;
  canvas.height = HEIGHT * RESOLUTION;
  const ctx = canvas.getContext('2d', {willReadFrequently: true});
  ctx.scale(RESOLUTION, RESOLUTION);
  ctx.imageSmoothingQuality = 'high';
  // The footprint center projects 12 px above its frontmost cell anchor.
  ctx.translate(BASE_X, BASE_Y - 12);
  paintFoundation(ctx, form);
  yield* drawHouseWalls(ctx, image, form);
  drawHouseRoof(ctx, image, form);
  yield;
  // Resolve deferred Canvas work before the world layer draws this sprite.
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  saveSprite(kind, canvas, BASE_X, BASE_Y, pixels);
}

export function saveSprite(kind, canvas, anchorX, anchorY, pixels = null) {
  sprites.set(kind, {canvas, pixels, anchorX, anchorY});
}

function lineY(a, b, x) {
  return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
}

function* drawHouseWalls(ctx, image, form) {
  const [left, front, right] = form.sill;
  const [boxX, boxY, width, height] = form.box;
  const [leftEave, nearEave, rightEave] = form.roof.eaves;
  const { eaveHeight, door } = form;
  const step = 1 / RESOLUTION;

  // Project each wall independently, keeping the sill and eave on parallel planes.
  for (const side of [-1, 1]) {
    const sourceCorner = side < 0 ? left : right;
    const outerEave = side < 0 ? leftEave : rightEave;
    const sourceStep = Math.abs(sourceCorner[0] - front[0]) * step / HALF_WIDTH;
    for (let column = 0; column < HALF_WIDTH * RESOLUTION; column++) {
      if (column > 0 && column % 32 === 0) yield;
      const x = side < 0 ? -(column + 1) * step : column * step;
      const sourceX = front[0] + x * sourceStep / step;
      if (sourceX < boxX || sourceX + sourceStep > boxX + width) continue;
      const sourceBase = lineY(front, sourceCorner, sourceX);
      const sourceEave = lineY(nearEave, outerEave, sourceX);
      const destEave = FRONT - Math.abs(x) * FRONT / HALF_WIDTH - eaveHeight;
      const sourceDoorHeight = (sourceBase - sourceEave) * door.ratio;
      const sourceLintel = sourceBase - sourceDoorHeight;
      const destLintel = destEave + eaveHeight - door.height;
      paintBand(sourceEave, sourceLintel, destEave, (eaveHeight - door.height) / (sourceLintel - sourceEave));
      paintBand(sourceLintel, boxY + height, destLintel, door.height / sourceDoorHeight);

      function paintBand(top, bottom, destTop, scale) {
        const bandHeight = bottom - top + 1;
        ctx.drawImage(image, sourceX, top - 1, sourceStep, bandHeight, x, destTop - scale, step, bandHeight * scale);
      }
    }
  }
}

function roofPoint(u, v, z) {
  return [(u + v) * HALF_WIDTH / 2, (v - u) * FRONT / 2 - z];
}

function fillPolygon(ctx, points, fill) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawHouseRoof(ctx, image, form) {
  const { roof, eaveHeight } = form;
  const [sourceLeft, sourceNear, sourceRight] = roof.eaves;
  const edge = roof.type === 'flat' ? 1 : 1.075;
  const left = roofPoint(-edge, -edge, eaveHeight);
  const near = roofPoint(-edge, edge, eaveHeight);
  const right = roofPoint(edge, edge, eaveHeight);
  const back = roofPoint(edge, -edge, eaveHeight);

  if (roof.type === 'flat') {
    fillPolygon(ctx, [left, near, right, back], roof.trim);
    drawRoofQuad(ctx, image, [left, near, right, back], [sourceLeft, sourceNear, sourceRight, roof.back]);
    return;
  }

  const texture = roof.chimney ? clearAtlasChimney(image, roof.chimney) : image;
  const z = eaveHeight + roof.rise;
  const trim = [left, near, right];
  if (roof.type === 'gable') {
    const farRidge = roofPoint(0, -edge, z);
    const nearRidge = roofPoint(0, edge, z);
    const gable = [roofPoint(-1, 1, eaveHeight), roofPoint(1, 1, eaveHeight), roofPoint(0, 1, z)];
    fillPolygon(ctx, gable, roof.trim);
    drawRoofTriangle(ctx, image, roof.pediment, gable);
    fillPolygon(ctx, [left, near, nearRidge, farRidge], roof.trim);
    drawRoofQuad(ctx, texture, [left, near, nearRidge, farRidge], [sourceLeft, sourceNear, roof.ridge[1], roof.ridge[0]]);
    trim.splice(2, 0, nearRidge);
  } else {
    const peak = roofPoint(0, 0, z);
    fillPolygon(ctx, [left, near, right, peak], roof.trim);
    drawRoofTriangle(ctx, texture, [sourceLeft, sourceNear, roof.peak], [left, near, peak]);
    const rightFace = [near, right, peak];
    drawRoofTriangle(ctx, texture, [sourceNear, roof.mirrorTiles ? sourceLeft : sourceRight, roof.peak], rightFace);
    if (roof.mirrorTiles) {
      fillPolygon(ctx, rightFace, 'rgba(31,37,44,.23)');
      fillPolygon(ctx, [peak, [near[0] - 1.1, near[1]], [near[0] + 1.1, near[1]]], '#535b64');
    }
  }
  const lowerTrim = trim.map(([x, y]) => [x, y + 2]);
  fillPolygon(ctx, [...trim, ...lowerTrim.reverse()], roof.trim);
  if (roof.chimney) drawRoofChimney(ctx, eaveHeight, roof.rise);
}

function clearAtlasChimney(image, [x, y, width, height, dx, dy]) {
  const patch = document.createElement('canvas');
  patch.width = width;
  patch.height = height;
  const patchCtx = patch.getContext('2d');
  patchCtx.drawImage(image, x + dx, y + dy, width, height, 0, 0, width, height);
  patchCtx.globalCompositeOperation = 'destination-in';
  patchCtx.scale(width, height);
  const blend = patchCtx.createRadialGradient(.5, .5, .32, .5, .5, .5);
  blend.addColorStop(0, 'black');
  blend.addColorStop(1, 'transparent');
  patchCtx.fillStyle = blend;
  patchCtx.fillRect(0, 0, 1, 1);

  const atlas = document.createElement('canvas');
  atlas.width = image.width;
  atlas.height = image.height;
  const atlasCtx = atlas.getContext('2d');
  atlasCtx.drawImage(image, 0, 0);
  atlasCtx.drawImage(patch, x, y);
  return atlas;
}

function drawRoofChimney(ctx, eaveHeight, rise) {
  const u = -.62, v = -.36;
  const base = eaveHeight + rise * .47;
  const top = base + 13;
  const outline = (z, r) => [roofPoint(u - r, v - r, z), roofPoint(u - r, v + r, z),
    roofPoint(u + r, v + r, z), roofPoint(u + r, v - r, z)];
  const lower = outline(base - 4, .10), upper = outline(top, .10);
  fillPolygon(ctx, [upper[0], upper[1], lower[1], lower[0]], '#837663');
  fillPolygon(ctx, [upper[1], upper[2], lower[2], lower[1]], '#625a4e');
  for (const z of [base + 1, base + 5, base + 9]) {
    const row = outline(z, .10);
    ctx.beginPath();
    ctx.moveTo(...row[0]);
    ctx.lineTo(...row[1]);
    ctx.lineTo(...row[2]);
    ctx.strokeStyle = '#514839';
    ctx.lineWidth = .6;
    ctx.stroke();
  }
  fillPolygon(ctx, outline(top, .13), '#a39885');
  fillPolygon(ctx, outline(top + .1, .07), '#352e28');
}

function quadSampler([a, b, c, d]) {
  const ux = b[0] - c[0], uy = b[1] - c[1];
  const vx = d[0] - c[0], vy = d[1] - c[1];
  const ex = a[0] - b[0] + c[0] - d[0], ey = a[1] - b[1] + c[1] - d[1];
  const det = ux * vy - uy * vx;
  const g = (ex * vy - ey * vx) / det, h = (ux * ey - uy * ex) / det;
  const bx = b[0] * (1 + g) - a[0], by = b[1] * (1 + g) - a[1];
  const dx = d[0] * (1 + h) - a[0], dy = d[1] * (1 + h) - a[1];
  return (u, v) => {
    const divisor = 1 + g * u + h * v;
    return [(a[0] + bx * u + dx * v) / divisor, (a[1] + by * u + dy * v) / divisor];
  };
}

function drawRoofQuad(ctx, image, corners, sourceCorners) {
  const sourceLeft = Math.floor(Math.min(...sourceCorners.map(([x]) => x)));
  const sourceTop = Math.floor(Math.min(...sourceCorners.map(([, y]) => y)));
  const sourceWidth = Math.ceil(Math.max(...sourceCorners.map(([x]) => x))) - sourceLeft + 2;
  const sourceHeight = Math.ceil(Math.max(...sourceCorners.map(([, y]) => y))) - sourceTop + 2;
  const raster = document.createElement('canvas');
  raster.width = sourceWidth;
  raster.height = sourceHeight;
  const rasterCtx = raster.getContext('2d', { willReadFrequently: true });
  rasterCtx.drawImage(image, -sourceLeft, -sourceTop);
  const source = rasterCtx.getImageData(0, 0, sourceWidth, sourceHeight).data;
  const left = Math.floor(Math.min(...corners.map(([x]) => x)));
  const top = Math.floor(Math.min(...corners.map(([, y]) => y)));
  const width = Math.ceil(Math.max(...corners.map(([x]) => x))) - left;
  const height = Math.ceil(Math.max(...corners.map(([, y]) => y))) - top;
  raster.width = width * RESOLUTION;
  raster.height = height * RESOLUTION;
  const sample = quadSampler(sourceCorners);
  const result = rasterCtx.createImageData(raster.width, raster.height);
  const [a, b, , d] = corners;
  const ax = b[0] - a[0], ay = b[1] - a[1], bx = d[0] - a[0], by = d[1] - a[1];
  const det = ax * by - ay * bx;
  for (let py = 0; py < raster.height; py++) for (let px = 0; px < raster.width; px++) {
    const x = left + (px + .5) / RESOLUTION - a[0], y = top + (py + .5) / RESOLUTION - a[1];
    const u = Math.max(0, Math.min(1, (x * by - y * bx) / det));
    const v = Math.max(0, Math.min(1, (ax * y - ay * x) / det));
    const [sx, sy] = sample(u, v);
    const ix = Math.floor(sx), iy = Math.floor(sy);
    const fx = sx - ix, fy = sy - iy;
    const p = ((iy - sourceTop) * sourceWidth + ix - sourceLeft) * 4;
    const q = p + sourceWidth * 4;
    const out = (py * raster.width + px) * 4;
    for (let c = 0; c < 4; c++) {
      result.data[out + c] = (source[p + c] * (1 - fx) + source[p + c + 4] * fx) * (1 - fy) +
        (source[q + c] * (1 - fx) + source[q + c + 4] * fx) * fy;
    }
  }
  rasterCtx.putImageData(result, 0, 0);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(...corners[0]);
  for (const point of corners.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(raster, left, top, width, height);
  ctx.restore();
}

function drawRoofTriangle(ctx, image, [o, u, v], [a, b, c]) {
  const ux = u[0] - o[0], uy = u[1] - o[1];
  const vx = v[0] - o[0], vy = v[1] - o[1];
  const det = ux * vy - uy * vx;
  const mxx = ((b[0] - a[0]) * vy - (c[0] - a[0]) * uy) / det;
  const myx = ((b[1] - a[1]) * vy - (c[1] - a[1]) * uy) / det;
  const mxy = ((c[0] - a[0]) * ux - (b[0] - a[0]) * vx) / det;
  const myy = ((c[1] - a[1]) * ux - (b[1] - a[1]) * vx) / det;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(...a);
  ctx.lineTo(...b);
  ctx.lineTo(...c);
  ctx.closePath();
  ctx.clip();
  ctx.transform(mxx, myx, mxy, myy, a[0] - mxx * o[0] - mxy * o[1], a[1] - myx * o[0] - myy * o[1]);
  ctx.drawImage(image, 0, 0);
  ctx.restore();
}

function paintFoundation(ctx, form) {
  const plinth = form.plinth ?? 4;
  const outline = new Path2D();
  outline.moveTo(-HALF_WIDTH, 1);
  outline.lineTo(0, FRONT + 1);
  outline.lineTo(HALF_WIDTH, 1);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(27,24,19,.14)';
  ctx.lineWidth = 9;
  ctx.stroke(outline);
  ctx.strokeStyle = 'rgba(25,23,18,.40)';
  ctx.lineWidth = 3;
  ctx.stroke(outline);
  ctx.restore();

  for (const side of [-1, 1]) {
    const x = side * HALF_WIDTH;
    const wall = new Path2D();
    wall.moveTo(x, -plinth);
    wall.lineTo(0, FRONT - plinth);
    wall.lineTo(0, FRONT + 1);
    wall.lineTo(x, 1);
    wall.closePath();
    const tone = ctx.createLinearGradient(x, -plinth, 0, FRONT + 1);
    tone.addColorStop(0, form.adobe ? '#8a7254' : side < 0 ? '#8a8270' : '#6e6454');
    tone.addColorStop(1, '#4b4538');
    ctx.fillStyle = tone;
    ctx.fill(wall);
    if (plinth < 8) continue;
    ctx.save();
    ctx.clip(wall);
    ctx.strokeStyle = '#37352c';
    ctx.lineWidth = .8;
    for (let course = 0; course < 2; course++) {
      const y = -4 - course * 5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(0, FRONT + y);
      for (let brick = 0; brick < 5; brick++) {
        const t = (brick + .28 + course * .38) / 5;
        ctx.moveTo(x * (1 - t), y + FRONT * t);
        ctx.lineTo(x * (1 - t) + side * .7, y + FRONT * t - 4.8);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
}

function coversExplorer(sprite, left, top, explorer) {
  if (!explorer) return false;
  const x = Math.round((explorer.x - left) * RESOLUTION);
  return [-26, -15, -5].some(offset => {
    const y = Math.round((explorer.y + offset - top) * RESOLUTION);
    const {canvas}=sprite;
    if(x<0||x>=canvas.width||y<0||y>=canvas.height)return false;
    sprite.pixels??=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
    return sprite.pixels[(y*canvas.width+x)*4+3]>155;
  });
}

function softenAroundExplorer(sprite, left, top, explorer) {
  if (!maskCanvas) maskCanvas = document.createElement('canvas');
  if (maskCanvas.width !== sprite.canvas.width) maskCanvas.width = sprite.canvas.width;
  if (maskCanvas.height !== sprite.canvas.height) maskCanvas.height = sprite.canvas.height;
  const mask = maskCanvas.getContext('2d');
  mask.clearRect(0, 0, maskCanvas.width, maskCanvas.height);
  mask.drawImage(sprite.canvas, 0, 0);
  const x = (explorer.x - left) * RESOLUTION;
  const y = (explorer.y - top - 16) * RESOLUTION;
  const radius = 24 * RESOLUTION;
  const fade = mask.createRadialGradient(x, y, 0, x, y, radius);
  fade.addColorStop(0, 'rgba(0,0,0,.8)');
  fade.addColorStop(.53, 'rgba(0,0,0,.67)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  mask.globalCompositeOperation = 'destination-out';
  mask.fillStyle = fade;
  mask.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  mask.globalCompositeOperation = 'source-over';
  return maskCanvas;
}

export function paintValleyHouse(ctx, kind, anchorX, anchorY, explorer) {
  const sprite = sprites.get(kind);
  if (!sprite) {
    const source = houseSources.get(kind);
    if (!source) return false;
    if (!pendingHouses.has(kind)) {
      pendingHouses.set(kind, bakeHouse(kind, source.image, source.form));
      scheduleHouseWarmup();
    }
    const {preview, form} = source;
    const [x, y, width, height] = form.box;
    const [sillX, sillY] = form.sill[1];
    const scaleX = HALF_WIDTH * 2 / (form.sill[2][0] - form.sill[0][0]);
    const scaleY = (form.eaveHeight + form.roof.rise) / (sillY - y);
    ctx.drawImage(preview, anchorX - (sillX - x) * scaleX, anchorY + 12 - (sillY - y) * scaleY,
      width * scaleX, height * scaleY);
    return true;
  }
  const left = anchorX - sprite.anchorX, top = anchorY - sprite.anchorY;
  const artwork = coversExplorer(sprite, left, top, explorer) ?
    softenAroundExplorer(sprite, left, top, explorer) : sprite.canvas;
  if(artwork===sprite.canvas)paintSunlitSprite(ctx,artwork,0,0,artwork.width,artwork.height,left,top,
    artwork.width/RESOLUTION,artwork.height/RESOLUTION);
  else ctx.drawImage(artwork,left,top,artwork.width/RESOLUTION,artwork.height/RESOLUTION);
  return true;
}
