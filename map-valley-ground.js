import { drawSurfaceCrop,offscreenSurface } from './map-render-viewport.js';
import { valleyShoreDepth } from './map-valley.js';

// Color tiles are sampled in world-space. The elevation mesh only projects them.
import { paintTerrainTransitions } from './map-surfaces.js';

const TILE = 256;
const CHUNK = 10;
const SAMPLE_SIDE = CHUNK + 5;
const GRASS = 0, DIRT = 1, TALUS = 2, PAVING = 3, FOREST = 4, SILT = 5, WET = 6, WATER = 7;
const terrainMaterial = {
  grass: GRASS, 'valley-meadow': GRASS, snow: TALUS, road: DIRT, dirt: DIRT,
  timber: DIRT, ground: DIRT, mud: WET, 'valley-wetbank': WET, sand: SILT,
  rockmass: TALUS, stone: TALUS, talus: TALUS, plaza: PAVING, forest: FOREST,
  swamp: WET, water: WATER, ice: WATER,
};
const gains = [1.22, 1.16, 1.09, 1.16, 1.19, 1.14, 1.11, 1.26];
const caches = new WeakMap();
let textures;
let worldTextures, shallowTexture;
const worldCaches = new WeakMap();

function featherTile(data) {
  const border = 18;
  for (const vertical of [false, true]) {
    for (let step = 0; step < border; step++) {
      const weight = .5 * (1 - step / border) ** 2;
      for (let p = 0; p < TILE; p++) {
        const near = vertical ? (step * TILE + p) * 4 : (p * TILE + step) * 4;
        const far = vertical ? ((TILE - 1 - step) * TILE + p) * 4 : (p * TILE + TILE - 1 - step) * 4;
        for (let color = 0; color < 3; color++) {
          const first = data[near + color], second = data[far + color];
          data[near + color] = first + (second - first) * weight;
          data[far + color] = second + (first - second) * weight;
        }
      }
    }
  }
}

export async function loadValleyGroundArt(source) {
  const image = new Image();
  image.src = source;
  await image.decode();
  if (image.naturalWidth !== TILE * 4 || image.naturalHeight !== TILE * 2) {
    throw new Error('Unexpected valley ground atlas dimensions');
  }

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = TILE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  textures = gains.map((gain, index) => {
    ctx.drawImage(image, index % 4 * TILE, Math.floor(index / 4) * TILE, TILE, TILE, 0, 0, TILE, TILE);
    const { data } = ctx.getImageData(0, 0, TILE, TILE);
    for (let p = 0; p < data.length; p += 4) {
      for (let c = 0; c < 3; c++) data[p + c] *= gain;
    }
    featherTile(data);
    return data;
  });
}

// Original world atlas, ordered by biome and special materials.
export async function loadWorldGroundArt(source) {
  const image = new Image();
  image.src = source;
  await image.decode();
  if (image.naturalWidth !== TILE * 4 || image.naturalHeight !== TILE * 4) {
    throw new Error('Unexpected world ground atlas dimensions');
  }
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = TILE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  worldTextures = Array.from({ length: 16 }, (_, index) => {
    ctx.clearRect(0, 0, TILE, TILE);
    ctx.drawImage(image, index % 4 * TILE, Math.floor(index / 4) * TILE,
      TILE, TILE, 0, 0, TILE, TILE);
    const { data } = ctx.getImageData(0, 0, TILE, TILE);
    featherTile(data);
    return data;
  });
  shallowTexture=worldTextures[13].map((value,i)=>i%4===3?255:Math.round(value*.70+worldTextures[5][i]*.22+[11,17,13][i%4]));
}

const noiseTable = Float32Array.from({ length: 128 * 128 }, (_, i) => {
  let value = Math.imul(i + 931, 0x45d9f3b);
  value = Math.imul(value ^ (value >>> 15), 0x45d9f3b);
  return ((value ^ (value >>> 13)) >>> 0) / 4294967296;
});
const noiseIndex = (x, y) => (x & 127) + ((y & 127) << 7);
const ease = t => t * t * (3 - 2 * t);
const blend = (a, b, t) => a + (b - a) * t;
const bilinear=(a,b,c,d,u,v)=>blend(blend(a,b,u),blend(c,d,u),v);
const below = (value, min, max) => Math.max(min, Math.min(max, value));
const ramp = (min, max, value) => ease(below((value - min) / (max - min), 0, 1));

function noise(x, y) {
  const u = Math.floor(x), v = Math.floor(y);
  const a = ease(x - u), b = ease(y - v);
  return blend(blend(noiseTable[noiseIndex(u, v)], noiseTable[noiseIndex(u + 1, v)], a),
    blend(noiseTable[noiseIndex(u, v + 1)], noiseTable[noiseIndex(u + 1, v + 1)], a), b);
}

function groundSamples(layout, cornerX, cornerY, spawn) {
  const kinds = new Uint8Array(SAMPLE_SIDE * SAMPLE_SIDE);
  const depths = new Float32Array(kinds.length);
  const nearShore = (x, y) => x >= -48 && x <= 52 && Math.abs(y) < 20;
  for (let y = 0; y < SAMPLE_SIDE; y++) {
    for (let x = 0; x < SAMPLE_SIDE; x++) {
      const gx = cornerX + x - 2, gy = cornerY + y - 2;
      const vx = gx - spawn.x, vy = gy - spawn.y;
      const cell = layout.getCell(gx, gy);
      const index = x + y * SAMPLE_SIDE;
      const sampleShore = nearShore(vx, vy);
      const kind = terrainMaterial[cell.terrain] ?? DIRT;
      const square = ((vx + 5) / 4.6) ** 2 + ((vy - 9) / 3.95) ** 2 + noise(gx * .67, gy * .81) * .24;
      kinds[index] = kind === PAVING && square > 1.17 ? DIRT :
        kind === WATER && (sampleShore || cell.shallow) ? WET : kind;
      depths[index] = sampleShore ? Math.max(-6, valleyShoreDepth(vx, vy)) : -6;
    }
  }
  return { kinds, depths, baseX: cornerX - 2, baseY: cornerY - 2 };
}

function materialAt(pixels, destination, wx, wy, light, samples) {
  if (samples.world) return worldMaterialAt(pixels, destination, wx, wy, light, samples);
  const n1 = noise(wx * 1.34, wy * 1.26) - .5;
  const n2 = noise(wx * 1.19 + 23, wy * 1.51 + 37) - .5;
  const broad = noise(wx * .20, wy * .24) - .5;
  const u = wx + n1 * .63;
  const v = wy + n2 * .61;
  const cellX = Math.floor(u), cellY = Math.floor(v);
  const tx = ease(u - cellX), ty = ease(v - cellY);
  const first = (cellY - samples.baseY) * SAMPLE_SIDE + cellX - samples.baseX;
  const second = first + SAMPLE_SIDE;
  const sampleX = Math.floor(wx * 52 + n2 * 13 + broad * 44) & 255;
  const sampleY = Math.floor(wy * 52 + n1 * 16 - broad * 37) & 255;
  const pixel = (sampleX + (sampleY << 8)) * 4;
  const { kinds, depths } = samples;
  const a = textures[kinds[first]], b = textures[kinds[first + 1]];
  const c = textures[kinds[second]], d = textures[kinds[second + 1]];
  const depth = blend(blend(depths[first], depths[first + 1], tx),
    blend(depths[second], depths[second + 1], tx), ty) + n2 * .23;
  const wet = depth > -1.4 ? ramp(-1.4, -.20, depth) * .84 : 0;
  const water = depth > -.16 ? ramp(-.16, .80, depth) : 0;
  const contrast = 1 + light + broad * .17 + n1 * .018;
  for (let i = 0; i < 3; i++) {
    const k = pixel + i;
    const dry = blend(blend(a[k], b[k], tx), blend(c[k], d[k], tx), ty);
    const bank = blend(dry, textures[WET][k], wet);
    const shaded = bank * contrast;
    const river = textures[WATER][k] + broad * 10 + (i === 2 ? 4 : i === 1 ? 3 : 0);
    pixels[destination + i] = blend(shaded, river, water);
  }
  pixels[destination + 3] = 255;
}

function rasterTriangle(pixels, width, left, top, corners, samples) {
  const [a, b, c] = corners;
  const minX = Math.floor(Math.min(a.x, b.x, c.x));
  const minY = Math.floor(Math.min(a.y, b.y, c.y));
  const maxX = Math.ceil(Math.max(a.x, b.x, c.x));
  const maxY = Math.ceil(Math.max(a.y, b.y, c.y));
  const denominator = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);
  if (Math.abs(denominator) < .0001) return;
  const ax = (b.y - c.y) / denominator, ay = (c.x - b.x) / denominator;
  const bx = (c.y - a.y) / denominator, by = (a.x - c.x) / denominator;
  for (let y = minY; y < maxY; y++) {
    let wa = ax * (minX + .5 - c.x) + ay * (y + .5 - c.y);
    let wb = bx * (minX + .5 - c.x) + by * (y + .5 - c.y);
    let offset = ((y - top) * width + minX - left) * 4;
    for (let x = minX; x < maxX; x++, wa += ax, wb += bx, offset += 4) {
      const wc = 1 - wa - wb;
      if (Math.min(wa, wb, wc) < -.00001) continue;
      materialAt(pixels, offset, wa * a.wx + wb * b.wx + wc * c.wx,
        wa * a.wy + wb * b.wy + wc * c.wy, wa * a.light + wb * b.light + wc * c.light, samples);
    }
  }
}

function coverRasterEdges(pixels, width, height) {
  // One pixel of sampling margin prevents seams when a viewport rescales adjacent chunks.
  const stride = width * 4;
  const alpha = new Uint8Array(width * height);
  for (let i = 0; i < alpha.length; i++) alpha[i] = pixels[i * 4 + 3];
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      if (alpha[i]) continue;
      let source = 0;
      if (alpha[i - 1]) source = -4;
      else if (alpha[i + 1]) source = 4;
      else if (alpha[i - width]) source = -stride;
      else if (alpha[i + width]) source = stride;
      if (!source) continue;
      const at = i * 4;
      for (let c = 0; c < 4; c++) pixels[at + c] = pixels[at + c + source];
    }
  }
}

function* makeChunkJob(layout, cx, cy, spawn, region = null,density=1) {
  const x0 = cx * CHUNK, y0 = cy * CHUNK, span = CHUNK + 1;
  const samples = region ? worldSamples(layout, x0, y0, region) : groundSamples(layout, x0, y0, spawn);
  const points = [];
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (let row = 0; row < span; row++) {
    for (let col = 0; col < span; col++) {
      const wx = x0 + col - .5, wy = y0 + row - .5;
      const z = layout.getHeight?.(wx, wy) ?? 0;
      const slopeX = ((layout.getHeight?.(wx + 1, wy) ?? 0) - (layout.getHeight?.(wx - 1, wy) ?? 0)) * .5;
      const slopeY = ((layout.getHeight?.(wx, wy + 1) ?? 0) - (layout.getHeight?.(wx, wy - 1) ?? 0)) * .5;
      const x = (wx + wy) * 24*density, y = ((wy - wx) * 12 - z)*density;
      const light = below(-slopeX * .031 + slopeY * .021, -.25, .22);
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
      points.push({ x, y, wx, wy, light });
    }
  }
  left = Math.floor(left) - 2;
  top = Math.floor(top) - 2;
  const width = Math.ceil(right) - left + 2, height = Math.ceil(bottom) - top + 2;
  const canvas=offscreenSurface(width,height);
  const ctx=canvas.getContext('2d');
  const image=ctx.createImageData(width,height);
  for (let row = 0; row < CHUNK; row++) {
    for (let col = 0; col < CHUNK; col++) {
      const i = col + row * span;
      const a = points[i], b = points[i + 1], c = points[i + span], d = points[i + span + 1];
      rasterTriangle(image.data, width, left, top, [a, b, c], samples);
      rasterTriangle(image.data, width, left, top, [b, d, c], samples);
    }
    yield;
  }
  coverRasterEdges(image.data, width, height);
  ctx.putImageData(image, 0, 0);
  ctx.setTransform(density,0,0,density,-left,-top);
  ctx.globalCompositeOperation='source-atop';
  paintTerrainTransitions(ctx,layout,{fromX:x0,fromY:y0,toX:x0+CHUNK-1,toY:y0+CHUNK-1},
    (x,y)=>[(x+y)*24,(y-x)*12-(layout.getHeight?.(x,y)??0)],region?.terrainSeed??region?.seed);
  return {canvas,left,top};
}

function makeChunk(layout,cx,cy,spawn,region){
  const build=makeChunkJob(layout,cx,cy,spawn,region);
  let result;
  do result=build.next();while(!result.done);
  return result.value;
}

export function paintValleyGround(ctx, layout, bounds, origin, viewport, spawn) {
  if (!textures) return false;
  if (!caches.has(layout)) caches.set(layout, new Map());
  const cache = caches.get(layout);
  const [ox, oy] = origin, [w, h] = viewport;
  const { fromX, fromY, toX, toY } = bounds;
  for (let cy = Math.floor(fromY / CHUNK); cy <= Math.floor(toY / CHUNK); cy++) {
    for (let cx = Math.floor(fromX / CHUNK); cx <= Math.floor(toX / CHUNK); cx++) {
      const x = (cx + cy) * CHUNK * 24 + ox;
      const y = (cy - cx) * CHUNK * 12 + oy;
      if (x - 26 > w || x + CHUNK * 48 < 0 || y - CHUNK * 12 - 170 > h || y + CHUNK * 12 + 25 < 0) continue;
      const key = cx + ',' + cy;
      const chunk = cache.get(key) ?? makeChunk(layout, cx, cy, spawn);
      cache.delete(key);
      cache.set(key, chunk);
      if (cache.size > 56) cache.delete(cache.keys().next().value);
      ctx.drawImage(chunk.canvas, ox + chunk.left, oy + chunk.top);
    }
  }
  return true;
}

// World atlas indices are followed by the shared valley material indices.
const biomeIndex = { coast:0, forest:1, frost:2, desert:3, mountain:4,
  swamp:5, volcanic:6, ruins:7, autumn:8, jungle:9, steppe:10, marsh:11 };
const shared = id => id + 16;

function worldSamples(layout, cornerX, cornerY, region) {
  const kinds = new Uint8Array(SAMPLE_SIDE * SAMPLE_SIDE);
  const rigid = new Uint8Array(kinds.length);
  const shade=region.core?new Uint8Array(kinds.length):null;
  const paving = region.capital ? new Uint8Array(kinds.length) : null;
  const biome = biomeIndex[region.theme] ?? 1;
  for (let y = 0; y < SAMPLE_SIDE; y++) for (let x = 0; x < SAMPLE_SIDE; x++) {
    const cell = layout.getCell(cornerX + x - 2, cornerY + y - 2);
    const terrain = cell.terrain, i = x + y * SAMPLE_SIDE;
    if (paving && cell.paving) paving[i] = 1;
    if(shade)shade[i]=cell.prop&&cell.terrain!=='water'?13:0;
    let kind = region.kind === 'dungeon' ? 15 : biome;
    if (terrain === 'shallow-water'||terrain==='water'&&cell.shallow)kind=24;
    else if (terrain === 'water') kind = 13;
    else if (terrain === 'ice') kind = 12;
    else if (terrain === 'lava') kind = 14;
    else if (terrain === 'rockmass') { kind = region.kind === 'dungeon' ? 15 : 4; rigid[i] = 1; }
    else if (terrain === 'frostStone') kind = 12;
    else if (terrain === 'basalt' || terrain === 'ash') kind = 6;
    else if (terrain === 'snow') kind = 2;
    else if (terrain === 'sand') kind = region.theme === 'desert' ? 3 : 0;
    else if (terrain === 'forest') kind = region.theme === 'jungle' || region.theme === 'autumn' ? biome : 1;
    else if (terrain === 'swamp' || terrain === 'mud') kind = region.theme === 'marsh' ? 11 : 5;
    else if (terrain === 'talus') kind = 4;
    else if (terrain === 'road' || terrain === 'dirt' || terrain === 'timber') {
      if (region.theme === 'frost') kind = terrain === 'road' ? 12 : shared(DIRT);
      else if (region.theme === 'desert') kind = shared(SILT);
      else if (region.theme === 'volcanic') kind = terrain === 'road' ? 15 : 6;
      else kind = shared(DIRT);
    } else if (terrain === 'plaza') kind = region.theme === 'ruins' ? 7 : shared(PAVING);
    else if (terrain === 'ruins') kind = 7;
    else if (terrain === 'stone') kind = region.kind === 'dungeon' ? 15 : region.kind === 'field' ? 4 : 7;
    else if (terrain === 'grass' && ['coast','mountain','marsh','volcanic'].includes(region.theme)) kind = shared(GRASS);
    kinds[i] = kind;
  }
  return { world:true, kinds, rigid, paving, shade, baseX:cornerX - 2, baseY:cornerY - 2,
    offsetX:region.originX ?? 0, offsetY:region.originY ?? 0 };
}

function worldTexture(id) {
  return id===24?shallowTexture:id<16?worldTextures[id]:textures[id-16];
}

function pavingTone(x, y, grain) {
  // Stagger joints in world space so courses line up between terrain chunks.
  const v = y * 3.4 + grain * .06, row = Math.floor(v);
  const u = x * 2.6 + (row & 1) * .5 - grain * .08, column = Math.floor(u);
  const edge = Math.min(u - column, v - row, column + 1 - u, row + 1 - v);
  return 152 + (noise(column * 3.9, row * 4.1) - .5) * 42 - 39 * (1 - ease(Math.min(1, edge * 28)));
}

const waterWeight=id=>id===13||id===24?1:0;

function worldMaterialAt(pixels, destination, wx, wy, light, samples) {
  const globalX = wx + samples.offsetX, globalY = wy + samples.offsetY;
  const n1 = noise(globalX * 1.34, globalY * 1.26) - .5;
  const n2 = noise(globalX * 1.19 + 23, globalY * 1.51 + 37) - .5;
  const broad = noise(globalX * .20, globalY * .24) - .5;
  const u=wx+n1*.68,v=wy+n2*.64;
  const cellX = Math.floor(u), cellY = Math.floor(v), tx = ease(u-cellX), ty = ease(v-cellY);
  const first = (cellY-samples.baseY)*SAMPLE_SIDE + cellX-samples.baseX;
  const second = first + SAMPLE_SIDE;
  const sampleX = Math.floor(globalX*52+n2*13+broad*44)&255;
  const sampleY = Math.floor(globalY*52+n1*16-broad*37)&255;
  const pixel = (sampleX+(sampleY<<8))*4;
  const { kinds, rigid, paving,shade } = samples;
  const selected = rigid[first] || rigid[first + 1] || rigid[second] || rigid[second + 1] ?
    (ty < .5 ? first : second) + (tx < .5 ? 0 : 1) : -1;
  let contrast=(1+light+broad*.12)*(selected>=0&&rigid[selected]?.48:1);
  const ka=kinds[first],kb=kinds[first+1],kc=kinds[second],kd=kinds[second+1];
  let shallow=0,deep=0;
  if(waterWeight(ka)||waterWeight(kb)||waterWeight(kc)||waterWeight(kd)){
    shallow=bilinear(+(ka===24),+(kb===24),+(kc===24),+(kd===24),tx,ty);
    deep=bilinear(+(ka===13),+(kb===13),+(kc===13),+(kd===13),tx,ty);
  }
  if(shade){
    const shore=shallow+deep;
    contrast*=1-.22*shore*(1-shore)-.01*bilinear(shade[first],shade[first+1],shade[second],shade[second+1],tx,ty);
  }
  const bed=shallow?textures[SILT]:null;
  const a=worldTexture(ka),b=worldTexture(kb),c=worldTexture(kc),d=worldTexture(kd);
  const solid = selected >= 0 ? worldTexture(kinds[selected]) : null;
  const paved = paving ? blend(blend(paving[first], paving[first + 1], tx),
    blend(paving[second], paving[second + 1], tx), ty) * .72 : 0;
  const stone = paved ? pavingTone(globalX, globalY, n1) : 0;
  for (let i=0; i<3; i++) {
    const k = pixel + i;
    const sampled=solid?solid[k]:bilinear(a[k],b[k],c[k],d[k],tx,ty);
    const water=sampled*(1-deep*.15)+deep*(i===2?7:i===1?3:0);
    const color=bed?blend(water,bed[k]*.54+water*.40+(i===2?7:0),shallow*(.27+broad*.20)):water;
    pixels[destination+i]=blend(color,stone-i*6+(color-128)*.23,paved)*contrast;
  }
  pixels[destination+3] = 255;
}
export function paintWorldGround(ctx, layout, bounds, origin, viewport, region) {
  if (!worldTextures || !textures || !region || region.design === 'valley') return false;
  if (!worldCaches.has(layout)) worldCaches.set(layout, new Map());
  const cache = worldCaches.get(layout), [ox,oy] = origin, [w,h] = viewport;
  const {fromX,fromY,toX,toY} = bounds;
  for (let cy=Math.floor(fromY/CHUNK); cy<=Math.floor(toY/CHUNK); cy++) {
    for (let cx=Math.floor(fromX/CHUNK); cx<=Math.floor(toX/CHUNK); cx++) {
      const x=(cx+cy)*CHUNK*24+ox, y=(cy-cx)*CHUNK*12+oy;
      if (x-26>w || x+CHUNK*48<0 || y-CHUNK*12-170>h || y+CHUNK*12+25<0) continue;
      const key = [region.theme,region.kind,region.originX ?? 0,region.originY ?? 0,cx,cy].join(',');
      const chunk = cache.get(key) ?? makeChunk(layout,cx,cy,null,region);
      cache.delete(key); cache.set(key,chunk);
      if (cache.size>56) cache.delete(cache.keys().next().value);
      ctx.drawImage(chunk.canvas,ox+chunk.left,oy+chunk.top);
    }
  }
  return true;
}

const staticLayers=new Map();
let activeCoreLayer=null, idleGroundQueued=false;
const draftTiles=new Map(),draftEdges=new Map();
const draftNeighbours=[-SAMPLE_SIDE,1,SAMPLE_SIDE,-1];

function draftTile(id){
  let tile=draftTiles.get(id);
  if(tile)return tile;
  const size=32,pixels=worldTexture(id);
  const texture=offscreenSurface(size,size),c=texture.getContext('2d');
  const texels=c.createImageData(size,size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const from=(y*8*TILE+x*8)*4,to=(y*size+x)*4;
    texels.data.set(pixels.subarray(from,from+4),to);
  }
  c.putImageData(texels,0,0);
  tile=offscreenSurface(50,26);
  const raster=tile.getContext('2d');
  raster.setTransform(24.5,-12.25,24.5,12.25,.5,13);
  raster.drawImage(texture,0,0,1,1);
  draftTiles.set(id,tile);
  return tile;
}

function draftEdge(id,side){
  const key=id*4+side;
  let image=draftEdges.get(key);
  if(image)return image;
  image=offscreenSurface(50,26);
  const c=image.getContext('2d');
  c.drawImage(draftTile(id),0,0);
  const corners=[[.5,13],[25,.75],[49.5,13],[25,25.25]];
  const a=corners[side],b=corners[(side+1)%4];
  const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;
  const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
  const nx=-dy/length,ny=dx/length;
  c.globalCompositeOperation='destination-in';
  const feather=c.createLinearGradient(mx,my,mx+nx*6.3,my+ny*6.3);
  feather.addColorStop(0,'#ffffff7f');feather.addColorStop(.42,'#ffffff54');feather.addColorStop(1,'#ffffff00');
  c.fillStyle=feather;c.fillRect(0,0,50,26);
  c.globalCompositeOperation='destination-out';
  c.fillStyle='#00000040';
  for(const [part,spread] of [[.22,2.1],[.54,3.7],[.79,1.35]]){
    const x=a[0]+dx*part+nx*spread,y=a[1]+dy*part+ny*spread;
    c.beginPath();c.ellipse(x,y,3,1.25,Math.atan2(dy,dx),0,Math.PI*2);c.fill();
  }
  draftEdges.set(key,image);
  return image;
}

function makeStaticLayer(layout,region){
  const density=.58, columns=Math.ceil(region.width/CHUNK),rows=Math.ceil(region.height/CHUNK);
  const left=-18,top=Math.floor(-columns*CHUNK*12*density)-22;
  const right=Math.ceil((columns+rows)*CHUNK*24*density)+16,bottom=Math.ceil(rows*CHUNK*12*density)+14;
  const canvas=offscreenSurface(right-left,bottom-top);
  return {canvas,left,top,density,layout,region,columns,rows,ctx:canvas.getContext('2d'),
    ready:new Uint8Array(columns*rows),priority:[],preview:new Set(),completed:0,cursor:0,job:null,index:-1,
    visibleRevision:0,snapshot:null};
}

export function primeCoreGround(layout,region){
  if(!region?.core){activeCoreLayer=null;return;}
  const key=region.id+'|'+region.seed;
  let layer=staticLayers.get(key);
  if(!layer)layer=makeStaticLayer(layout,region);
  staticLayers.delete(key);staticLayers.set(key,layer);
  while(staticLayers.size>2){
    const oldest=staticLayers.keys().next().value, previous=staticLayers.get(oldest);
    previous.canvas.width=previous.canvas.height=1;
    if(previous.snapshot)previous.snapshot.canvas.width=previous.snapshot.canvas.height=1;
    staticLayers.delete(oldest);
  }
  activeCoreLayer=layer;
}

function draftChunk(layer,index){
  const {ctx,left,top,density,layout,columns}=layer;
  const u=index%columns*CHUNK,v=Math.floor(index/columns)*CHUNK;
  const samples=worldSamples(layout,u,v,layer.region).kinds;
  ctx.save();ctx.setTransform(density,0,0,density,-left,-top);
  for(let y=v;y<v+CHUNK;y++)for(let x=u;x<u+CHUNK;x++){
    const cell=layout.getCell(x,y);
    const at=(y-v+2)*SAMPLE_SIDE+x-u+2,material=samples[at];
    const px=(x+y)*24,py=(y-x)*12-(cell.height??0);
    ctx.drawImage(draftTile(material),px-25,py-13);
    for(let side=0;side<draftNeighbours.length;side++){
      const adjacent=samples[at+draftNeighbours[side]];
      if(adjacent!==material)ctx.drawImage(draftEdge(adjacent,side),px-25,py-13);
    }
  }
  ctx.restore();
  layer.preview.add(index);
  layer.visibleRevision++;
}

function scheduleCoreBake(){
  if(idleGroundQueued||!activeCoreLayer||globalThis.document?.hidden||activeCoreLayer.completed>=activeCoreLayer.ready.length)return;
  idleGroundQueued=true;
  const bake=deadline=>{
    idleGroundQueued=false;
    const layer=activeCoreLayer;
    if(!layer||globalThis.document?.hidden)return;
    const end=performance.now()+Math.min(1.35,Math.max(.55,deadline?.timeRemaining?.()??1.35));
    do{
      const priority=layer.priority.find(index=>!layer.ready[index]);
      if(layer.job&&priority!==undefined&&!layer.priority.includes(layer.index))layer.job=null;
      if(!layer.job){
        while(layer.ready[layer.cursor]&&layer.cursor<layer.ready.length)layer.cursor++;
        const index=priority??layer.cursor;
        if(index>=layer.ready.length)break;
        layer.index=index;
        layer.job=makeChunkJob(layer.layout,index%layer.columns,Math.floor(index/layer.columns),null,layer.region,layer.density);
      }
      const progress=layer.job.next();
      if(progress.done){
        const tile=progress.value;
        layer.ctx.drawImage(tile.canvas,tile.left-layer.left,tile.top-layer.top);
        layer.ready[layer.index]=1;
        if(layer.priority.includes(layer.index))layer.visibleRevision++;
        layer.completed++;layer.job=null;
      }
    }while(performance.now()<end&&layer.completed<layer.ready.length);
    scheduleCoreBake();
  };
  if(activeCoreLayer.priority.some(index=>!activeCoreLayer.ready[index])){
    if(globalThis.requestIdleCallback)requestIdleCallback(bake,{timeout:65});
    else setTimeout(()=>bake(),32);
  }else setTimeout(()=>bake(),82);
}

export function paintCoreGround(ctx,layout,bounds,[ox,oy],[width,height],region){
  if(!worldTextures||!textures)return false;
  if(activeCoreLayer?.region.id!==region.id||activeCoreLayer.region.seed!==region.seed)primeCoreGround(layout,region);
  const layer=activeCoreLayer;
  const x0=Math.max(0,Math.floor(bounds.fromX/CHUNK)),x1=Math.min(layer.columns-1,Math.floor(bounds.toX/CHUNK));
  const y0=Math.max(0,Math.floor(bounds.fromY/CHUNK)),y1=Math.min(layer.rows-1,Math.floor(bounds.toY/CHUNK));
  const priority=[];
  for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1;cx++){
    const x=(cx+cy)*CHUNK*24+ox,y=(cy-cx)*CHUNK*12+oy;
    if(x-24>width||x+CHUNK*48<0||y-CHUNK*12-14>height||y+CHUNK*12+15<0)continue;
    const index=cy*layer.columns+cx;
    if(!layer.ready[index])priority.push(index);
  }
  layer.priority=priority;
  // Paint a light-weight undercoat once for freshly exposed chunks while their texture is rasterized.
  let needsUndercoat=false;
  for(const index of priority)if(!layer.preview.has(index)){draftChunk(layer,index);needsUndercoat=true;}
  const d=layer.density,viewX=-ox*d,viewY=-oy*d;
  let snapshot=layer.snapshot;
  const now=performance.now();
  const outside=!snapshot||viewX<snapshot.left||viewY<snapshot.top||
    viewX+width*d>snapshot.left+snapshot.canvas.width||viewY+height*d>snapshot.top+snapshot.canvas.height;
  if(outside||needsUndercoat||snapshot.revision!==layer.visibleRevision&&now-snapshot.updated>100){
    const margin=48,surfaceW=Math.ceil(width*d+margin*2),surfaceH=Math.ceil(height*d+margin*2);
    const canvas=snapshot?.canvas??offscreenSurface(surfaceW,surfaceH);
    if(canvas.width!==surfaceW||canvas.height!==surfaceH){canvas.width=surfaceW;canvas.height=surfaceH;}
    const left=Math.floor(viewX-margin),top=Math.floor(viewY-margin), context=canvas.getContext('2d');
    context.clearRect(0,0,surfaceW,surfaceH);
    context.drawImage(layer.canvas,left-layer.left,top-layer.top,surfaceW,surfaceH,0,0,surfaceW,surfaceH);
    snapshot=layer.snapshot={canvas,left,top,density:d,revision:layer.visibleRevision,updated:now};
  }
  drawSurfaceCrop(ctx,snapshot,ox,oy,width,height);
  scheduleCoreBake();
  return true;
}
