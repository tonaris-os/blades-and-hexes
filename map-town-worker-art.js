import { workerJobs } from './map-town-workers.js';
import { paintVillageSprite } from './map-village-art-assets.js';
import { paintSceneSprite } from './map-scene-sprites.js';

const CELL_W = 192, CELL_H = 216, FOOT_X = 72, FOOT_Y = 180;
let atlas;

export async function loadTownWorkerArt(source) {
  const image = new Image();
  image.src = source;
  await image.decode();
  if (image.naturalWidth !== CELL_W * 4 || image.naturalHeight !== CELL_H * workerJobs.length) {
    throw new Error('Unexpected worker sprite atlas dimensions');
  }
  atlas = image;
}

const stationArt={
  wood:['cart',35,0],mine:['stone',39,0],farm:['farm',38,0],
  forage:['berries',29,0],hunt:['boar',28,0],build:['scaffold',38,0],haul:['chest',32,1],
};

export function paintTownWorker(ctx, worker, x, y, now, { scale = 1, stage = true } = {}) {
  const row = workerJobs.indexOf(worker.job);
  const duration = worker.job.period;
  const elapsed = now ? (now + (worker.x * 41 + worker.y * 19) % duration) % duration : 0;
  const frame = Math.floor(elapsed * 4 / duration);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (stage) {
    const station=stationArt[worker.id];
    if(station){
      const [name,size,scene]=station;
      if(scene)paintSceneSprite(ctx,name,18,4,size,24);
      else paintVillageSprite(ctx,name,18,4,size);
    }
  }
  ctx.fillStyle = 'rgba(30,26,19,.31)';
  ctx.beginPath();
  ctx.ellipse(0, 1, 8, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.drawImage(atlas, frame * CELL_W, row * CELL_H, CELL_W, CELL_H,
    -FOOT_X / 3, -FOOT_Y / 3, CELL_W / 3, CELL_H / 3);
  if (stage && frame === 2 && ['wood', 'mine', 'build'].includes(worker.id)) {
    ctx.fillStyle = '#c0a782';
    for (const [dx, dy] of [[12, -12], [18, -7], [21, -11]]) ctx.fillRect(dx, dy, 1.2, 1);
  }
  ctx.restore();
}
