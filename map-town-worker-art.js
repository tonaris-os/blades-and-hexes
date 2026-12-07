import { workerJobs } from './map-town-workers.js';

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

function shape(ctx, points, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = .7;
    ctx.stroke();
  }
}

function seedbed(ctx) {
  shape(ctx, [[-8, 4], [1, 10], [16, 2], [7, -4]], '#755845', '#4c4936');
  for (let row = 0; row < 3; row++) for (let stem = 0; stem < 3; stem++) {
    const x = -4 + 3 * row + 4 * stem, y = 5 + 1.5 * row - 2 * stem;
    shape(ctx, [[x, y], [x - 2, y - 3], [x, y - 2], [x + 1, y - 5], [x + 2, y - 3]], '#879052');
  }
}

const stations = {
  wood(ctx) {
    for (const [x, y] of [[-2, 4], [8, 1]])
      shape(ctx, [[x - 2, y], [x + 2, y], [x + 1, y - 11], [x - 2, y - 9]], '#66503a', '#4a3b2c');
    for (const [dx, dy] of [[-2, -9], [3, -6]]) {
      ctx.save();
      ctx.translate(dx, dy);
      shape(ctx, [[-3, 3], [8, -3], [8, 1], [-3, 7]], '#624632', '#4a3626');
      shape(ctx, [[-5, 1], [6, -5], [9, -3], [-2, 3]], '#8d6b45');
      shape(ctx, [[-5, 1], [-2, 3], [-2, 7], [-5, 5]], '#c29a65');
      ctx.restore();
    }
  },
  mine(ctx) {
    shape(ctx, [[-5, 5], [-5, -3], [1, -11], [10, -6], [15, 4], [5, 8]], '#665e52', '#534a40');
    shape(ctx, [[-5, -3], [1, -11], [10, -6], [7, -1], [0, 1]], '#90867c');
    shape(ctx, [[0, -1], [3, -5], [7, -6], [5, -2]], '#bb9862');
    shape(ctx, [[10, 4], [13, 1], [15, 4], [13, 7]], '#a9a293');
  },
  farm: seedbed,
  forage(ctx) {
    for (const [x, y] of [[1, 2], [5, 6], [10, 1]]) {
      shape(ctx, [[x - 4, y + 2], [x, y - 6], [x + 4, y + 1]], '#647949');
      ctx.fillStyle = '#aa5050';
      ctx.fillRect(x - 2, y - 1, 2, 2);
      ctx.fillRect(x + 1, y, 2, 2);
    }
  },
  hunt(ctx) {
    ctx.fillStyle = '#4e4739';
    for (const [x, y] of [[0, 2], [6, 5], [8, -1], [13, 2]]) {
      ctx.beginPath();
      ctx.ellipse(x, y, 1.3, 2.1, -.8, 0, Math.PI * 2);
      ctx.ellipse(x + 2.5, y + 1, 1.2, 1.7, -.8, 0, Math.PI * 2);
      ctx.fill();
    }
  },
  build(ctx) {
    for (const [x, y] of [[-2, 3], [10, 2]])
      shape(ctx, [[x, y], [x + 2, y], [x + 2, y - 18], [x, y - 17]], '#725239', '#4e3e2e');
    shape(ctx, [[-5, -18], [0, -22], [15, -15], [11, -12]], '#b28a5c', '#746147');
    shape(ctx, [[-5, -18], [11, -12], [11, -10], [-5, -16]], '#72563e');
  },
  haul(ctx) {
    for (const [x, y] of [[-2, 1], [7, 5]]) {
      shape(ctx, [[x, y], [x + 6, y + 3], [x + 6, y - 3], [x, y - 6]], '#805d40', '#4d4031');
      shape(ctx, [[x + 6, y + 3], [x + 11, y], [x + 11, y - 6], [x + 6, y - 3]], '#604831', '#4d4031');
      shape(ctx, [[x, y - 6], [x + 5, y - 9], [x + 11, y - 6], [x + 6, y - 3]], '#b38c61', '#756144');
    }
  },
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
    ctx.save();
    const benchOffset = worker.id === 'build' || worker.id === 'farm' || worker.id === 'mine';
    ctx.translate(benchOffset ? 17 : 12, 1);
    stations[worker.id](ctx);
    ctx.restore();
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
