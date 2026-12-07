// Original valley vegetation. The anchor (0, 0) is the base of each plant.
const TAU = Math.PI * 2;

function shadow(c, width) {
  c.save();
  c.scale(1, .22);
  const g = c.createRadialGradient(0, 0, 1, 0, 0, width);
  g.addColorStop(0, 'rgba(13,19,15,.55)');
  g.addColorStop(1, 'rgba(13,19,15,0)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, width, 0, TAU);
  c.fill();
  c.restore();
}

function treeShadow(c, width) {
  c.save();
  c.translate(width * .46, width * .15);
  c.rotate(.22);
  shadow(c, width * 1.06);
  c.restore();
  shadow(c, width * .44);
}

// Artwork boundaries follow the transparent gutters, including where
// two asymmetric crowns have overlapping rectangular bounding boxes.
const borders = [
  [[0, 0], [0, 887]],
  [[407, 0], [407, 511], [350, 566], [353, 887]],
  [[607, 0], [607, 887]],
  [[978, 0], [978, 391], [948, 411], [925, 424], [914, 473], [898, 530], [898, 887]],
  [[1549, 0], [1549, 450], [1560, 491], [1556, 553], [1542, 730], [1542, 887]],
  [[1774, 0], [1774, 887]],
];
const forms = [
  { kind: 'valley-pine', box: [0, 0, 408, 847], root: [167, 824], height: 171 },
  { kind: 'valley-pine-young', box: [368, 330, 243, 517], root: [468, 823], height: 91 },
  { kind: 'valley-alder', box: [601, 121, 399, 726], root: [675, 822], height: 149 },
  { kind: 'valley-oak', box: [895, 149, 666, 698], root: [1205, 822], height: 151 },
  { kind: 'valley-snag', box: [1538, 231, 236, 616], root: [1603, 823], height: 121 },
];
const sprites = new Map();

export async function loadValleyTreeArt(source) {
  const atlas = new Image();
  atlas.src = source;
  await atlas.decode();
  if (atlas.naturalWidth !== 1774 || atlas.naturalHeight !== 887) {
    throw new Error('Unexpected valley tree atlas dimensions');
  }
  for (const [i, { kind, box, root, height }] of forms.entries()) {
    const [x, y, width, depth] = box;
    const bitmap = document.createElement('canvas');
    bitmap.width = width;
    bitmap.height = depth;
    const paint = bitmap.getContext('2d');
    paint.translate(-x, -y);
    const boundary = [...borders[i], ...borders[i + 1].slice().reverse()];
    paint.beginPath();
    paint.moveTo(...boundary[0]);
    for (const point of boundary.slice(1)) paint.lineTo(...point);
    paint.closePath();
    paint.clip();
    paint.drawImage(atlas, 0, 0);
    sprites.set(kind, {
      bitmap, rootX: root[0] - x, rootY: root[1] - y,
      scale: height / (root[1] - y),
    });
  }
}

const heightVariants = [.96, 1.05, .91, 1.01];

function paintTree(ctx, sprite, seed) {
  const scale = sprite.scale * heightVariants[seed & 3];
  treeShadow(ctx, sprite.bitmap.width * scale * .43);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.scale((seed & 1) ? -scale : scale, scale);
  ctx.drawImage(sprite.bitmap, -sprite.rootX, -sprite.rootY);
}

// Tile index, root in the 256 px cell, artwork height above the root, game height.
const plants = [
  [122, 210, 168, 13], [117, 237, 219, 18],
  [131, 205, 157, 27], [130, 217, 183, 19],
  [124, 234, 221, 39], [93, 214, 174, 29],
  [122, 232, 211, 17], [131, 233, 211, 15], [134, 207, 161, 7.5],
];
const plantKinds = new Map([
  ['valley-grass', [0]], ['valley-seedgrass', [1]], ['valley-fern', [2, 3]],
  ['valley-reeds', [4]], ['valley-sedge', [5]], ['valley-flowers', [6, 7]], ['valley-crop', [8]],
]);
const plantScale = [.78, .93, 1.13, 1.03];
let lowPlantAtlas;

export async function loadValleyPlantArt(source) {
  const atlas = new Image();
  atlas.src = source;
  await atlas.decode();
  if (atlas.naturalWidth !== 768 || atlas.naturalHeight !== 768) {
    throw new Error('Unexpected valley plant atlas dimensions');
  }
  lowPlantAtlas = atlas;
}

function paintPlant(ctx, entries, seed) {
  const index = entries[(seed >>> 1) % entries.length];
  const [rootX, rootY, artworkHeight, gameHeight] = plants[index];
  const factor = gameHeight / artworkHeight * plantScale[(seed ^ (seed >>> 2)) & 3];
  ctx.save();
  ctx.globalAlpha *= .41;
  shadow(ctx, gameHeight * (index === 4 || index === 5 ? .32 : .85));
  ctx.restore();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.scale(seed & 1 ? -factor : factor, factor);
  ctx.drawImage(lowPlantAtlas, index % 3 * 256, Math.floor(index / 3) * 256, 256, 256,
    -rootX, -rootY, 256, 256);
}

export function paintValleyFlora(ctx, kind, footX, footY, seed = 0) {
  const sprite = sprites.get(kind);
  const forms = plantKinds.get(kind);
  if (!sprite && (!forms || !lowPlantAtlas)) return false;
  ctx.save();
  ctx.translate(footX, footY);
  if (sprite) paintTree(ctx, sprite, seed);
  else paintPlant(ctx, forms, seed);
  ctx.restore();
  return true;
}
