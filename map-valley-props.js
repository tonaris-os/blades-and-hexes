// Original painted 2D valley details. The caller caches rendered sprites.
import { paintValleyFlora } from './map-valley-flora.js';

const kinds = new Set(['valley-woodpile', 'valley-barrels', 'valley-fence', 'valley-garden']);

function polygon(c, points, fill, stroke = '#403b30', width = .7) {
  c.beginPath();
  points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
  c.closePath(); c.fillStyle = fill; c.fill();
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
}
function line(c, points, color, width = 1) {
  c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
  c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.stroke();
}
function shadow(c, x, y, w, h) {
  c.save(); c.translate(x, y); c.scale(w, h);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, 'rgba(20,27,22,.38)'); g.addColorStop(1, 'rgba(20,27,22,0)');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, Math.PI * 2); c.fill(); c.restore();
}
function draw(c, kind) {
  if (kind === 'valley-woodpile') {
    shadow(c, 0, 4, 28, 9);
    for (let row = 0; row < 3; row++) for (let i = 0; i < 4-row; i++) {
      const x = -17+i*9+row*4, y = 1-row*5;
      polygon(c, [[x-4,y-3],[x+8,y-9],[x+12,y-6],[x,y]], '#77553b', '#403a2d');
      c.beginPath(); c.ellipse(x,y-1,3.5,2.8,0,0,Math.PI*2); c.fillStyle='#b28d60'; c.fill();
      c.strokeStyle='#574631'; c.stroke(); c.beginPath(); c.arc(x,y-1,1.4,0,Math.PI*2); c.stroke();
      line(c, [[x+2,y-3],[x+10,y-7]], '#ab855a', .5);
    }
  } else if (kind === 'valley-barrels') {
    shadow(c,0,4,24,8);
    for (const [x,y,s] of [[-10,0,1],[5,-3,.84],[15,3,.64]]) {
      c.save(); c.translate(x,y); c.scale(s,s);
      polygon(c,[[-6,-14],[-7,-10],[-6,-2],[0,1],[6,-2],[7,-10],[6,-14]],'#80603c','#443827',1);
      c.beginPath(); c.ellipse(0,-14,6,2.6,0,0,Math.PI*2); c.fillStyle='#ad8d5d'; c.fill(); c.strokeStyle='#52412f'; c.stroke();
      for (const yy of [-10,-3]) line(c,[[-6.5,yy],[0,yy+2],[6.5,yy]],'#3c3d34',1.6);
      for (const xx of [-3,1,4]) line(c,[[xx,-12],[xx+1,-2]],'rgba(45,34,23,.38)',.6);
      c.restore();
    }
  } else if (kind === 'valley-fence') {
    c.scale(-1, 1);
    shadow(c,0,3,27,7);
    for (const [x,y] of [[-22,-11],[0,0],[22,11]]) {
      line(c,[[x,y+1],[x,y-13]],'#3c3024',3.6); line(c,[[x-.5,y],[x-.5,y-13]],'#9f8057',1.5);
    }
    for (const h of [5,10]) {
      line(c,[[-22,-11-h],[22,11-h]],'#473629',3); line(c,[[-22,-12-h],[22,10-h]],'#b39060',1);
    }
  } else if (kind === 'valley-garden') {
    shadow(c,0,4,28,10); polygon(c,[[0,-12],[24,0],[0,12],[-24,0]],'#6e5038','#4c4332',1);
    const crops = [];
    for (let i=-1; i<=1; i++) {
      const x = i * 7;
      line(c, [[x - 12, -5], [x + 9, 6]], '#9a7852', 1.4);
      for (let j=0; j<3; j++) {
        crops.push([x - 7 + j * 7, -2 + j * 3.5 - i * 2.8, (i + 1) * 3 + j]);
      }
    }
    crops.sort((a, b) => a[1] - b[1]);
    for (const [x, y, seed] of crops) paintValleyFlora(c, 'valley-crop', x, y, seed);
  }
}
// Coordinates are ground contact. No internal canvas or sprite cache is allocated.
export function paintValleyDetail(ctx, kind, footX, footY) {
  if (!kinds.has(kind)) return false;
  ctx.save(); ctx.translate(footX, footY); ctx.lineJoin = 'round';
  draw(ctx, kind);
  ctx.restore(); return true;
}
