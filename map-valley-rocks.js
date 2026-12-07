// Isolated 2D rock sprites, with their foot aligned to the terrain grid.
const ridge = [
  { box: [0, 119, 663, 425], size: [231, 117], foot: 8 },
  { box: [663, 105, 615, 465], size: [224, 122], foot: 9 },
];
const scree = { box: [43, 737, 557, 410], size: [52, 33], foot: 5 };
const pebbleBoxes = [
  [837, 775, 159, 133], [1001, 787, 168, 116], [1100, 909, 125, 76],
  [693, 834, 101, 68], [719, 1046, 94, 63], [1059, 1049, 80, 56],
];
const variants = new Map([
  ['valley-ridge', ridge], ['valley-scree', [scree]],
]);
const scales = [.93, 1.02, 1.07, .98];

let atlas;

export async function loadValleyRockArt(source) {
  const image = new Image();
  image.src = source;
  await image.decode();
  if (image.naturalWidth !== 1278 || image.naturalHeight !== 1230) {
    throw new Error('Unexpected valley rock atlas dimensions');
  }
  atlas = image;
}

function contactShadow(ctx, radius) {
  ctx.save();
  ctx.translate(3, 2);
  ctx.scale(1, .23);
  const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
  shade.addColorStop(0, 'rgba(22,25,19,.30)');
  shade.addColorStop(.63, 'rgba(22,25,19,.17)');
  shade.addColorStop(1, 'rgba(22,25,19,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(-radius, -radius, 2 * radius, 2 * radius);
  ctx.restore();
}

function paintPebbles(ctx, seed) {
  let state = Math.imul(seed + 1, 0x9e3779b1);
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
  const count = 5 + seed % 3;
  for (let i = 0; i < count; i++) {
    const box = pebbleBoxes[(seed + i) % pebbleBoxes.length];
    const width = 3 + random() ** 1.5 * 5.7;
    const height = width * box[3] / box[2] * .75;
    const angle = (i * Math.PI * 2) / count + random() * .35;
    const distance = .5 + random() * .5;
    ctx.save();
    ctx.translate(Math.cos(angle) * distance * 18, Math.sin(angle) * distance * 8);
    ctx.rotate((random() - .5) * 1.2);
    ctx.drawImage(atlas, ...box, -width / 2, -height / 2, width, height);
    ctx.restore();
  }
}

export function paintValleyRock(ctx, kind, footX, footY, seed = 0) {
  const entries = variants.get(kind);
  if ((!entries && kind !== 'valley-pebbles') || !atlas) return false;
  const variant = seed & 7;
  ctx.save();
  ctx.translate(footX, footY);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  if (kind === 'valley-pebbles') paintPebbles(ctx, variant);
  else {
    const form = entries[variant % entries.length];
    const [width, height] = form.size;
    const scale = scales[variant & 3];
    contactShadow(ctx, width * scale * .47);
    ctx.scale(kind === 'valley-scree' && (variant & 4) ? -scale : scale, scale);
    ctx.drawImage(atlas, ...form.box, -width / 2, -height + form.foot, width, height);
  }
  ctx.restore();
  return true;
}
