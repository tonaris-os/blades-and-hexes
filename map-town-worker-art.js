import { workerJobs } from './map-town-workers.js';
import { paintVillageSprite } from './map-village-art-assets.js';
import { paintSceneShadow,paintSceneSprite } from './map-scene-sprites.js';

const CELL_W = 192, CELL_H = 216, FOOT_X = 72, FOOT_Y = 180;
const WORLD_SPRITE_SCALE=1/3;
let atlas, worldAtlas;

export async function loadTownWorkerArt(source) {
  const image = new Image();
  image.src = source;
  await image.decode();
  if (image.naturalWidth !== CELL_W * 4 || image.naturalHeight !== CELL_H * workerJobs.length) {
    throw new Error('Unexpected worker sprite atlas dimensions');
  }
  atlas = image;
  const width=CELL_W*4*WORLD_SPRITE_SCALE,height=CELL_H*workerJobs.length*WORLD_SPRITE_SCALE;
  if(globalThis.createImageBitmap){
    try{
      worldAtlas=await createImageBitmap(image,{resizeWidth:width,resizeHeight:height,resizeQuality:'high'});
      return;
    }catch{ /* Older browsers may not support bitmap resizing. */ }
  }
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  canvas.getContext('2d').drawImage(image,0,0,width,height);
  worldAtlas=canvas;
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
  paintSceneShadow(ctx,0,1,25,.78,9);
  const detail=scale>1?1:WORLD_SPRITE_SCALE;
  const frameWidth=CELL_W*detail,frameHeight=CELL_H*detail;
  ctx.drawImage(detail===1?atlas:worldAtlas,frame*frameWidth,row*frameHeight,frameWidth,frameHeight,
    -FOOT_X * WORLD_SPRITE_SCALE,-FOOT_Y * WORLD_SPRITE_SCALE,CELL_W * WORLD_SPRITE_SCALE,CELL_H * WORLD_SPRITE_SCALE);
  if (stage && frame === 2 && ['wood', 'mine', 'build'].includes(worker.id)) {
    ctx.fillStyle = '#c0a782';
    for (const [dx, dy] of [[12, -12], [18, -7], [21, -11]]) ctx.fillRect(dx, dy, 1.2, 1);
  }
  ctx.restore();
}
