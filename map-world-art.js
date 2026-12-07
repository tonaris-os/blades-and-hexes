// Original biome-specific scenery. The atlas contains sixteen 256 px cells;
// feet and drawable bounds can be tuned here without changing map geometry.
const CELL = 256;
const variants = [.94, 1, 1.05, .98, 1.08, .91, 1.02, .96];
let atlas = null;

const anchors = [
  [84,237,218], [119,238,223], [131,238,224], [132,230,188],
  [121,219,186], [129,221,190], [110,232,218], [120,228,213],
  [121,222,199], [118,224,209], [122,215,190], [127,193,144],
  [128,216,186], [126,235,219], [128,237,214], [124,231,213],
];

const forms = {
  'world-coast-palm':  { index: 0, height: 149, frame: [300, 216, 185] },
  'world-birch':       { index: 1, height: 153, frame: [220, 206, 178] },
  'world-snow-pine':   { index: 2, height: 155, frame: [220, 206, 178] },
  'world-cactus':      { index: 3, height: 72, frame: [130, 110, 91] },
  'world-basalt':      { index: 4, height: 78, frame: [150, 120, 98] },
  'world-ruin-pillar': { index: 5, height: 112, frame: [150, 155, 132] },
  'world-maple':       { index: 6, height: 150, frame: [220, 206, 178] },
  'world-jungle-bush': { index: 7, height: 96, frame: [165, 135, 113] },
  'world-steppe-grass':{ index: 8, height: 24, frame: [90, 70, 54] },
  'world-marsh-rush':  { index: 9, height: 61, frame: [120, 96, 76] },
  'world-ice-crystal': { index: 10, height: 78, frame: [140, 115, 95] },
  'world-masonry':     { index: 11, height: 76, frame: [218, 119, 95] },
  'world-wall-x':      { index: 11, height: 33, frame: [82, 56, 44] },
  'world-wall-y':      { index: 11, height: 33, frame: [82, 56, 44], mirror: true },
  'world-fountain':   { index: 12, height: 48, frame: [106, 83, 64] },
  'world-statue':     { index: 13, height: 58, frame: [80, 93, 75] },
  'world-torch':      { index: 14, height: 61, frame: [66, 100, 79] },
  'world-stairs':     { index: 15, height: 49, frame: [98, 81, 62] },
};
const biomeProps = {
  coast: { palm:'world-coast-palm', reed:'world-marsh-rush' },
  forest: { oak:'world-birch', tree:'world-birch' },
  frost: { pine:'world-snow-pine', crystal:'world-ice-crystal' },
  desert: { rock:'world-cactus' },
  mountain: { pine:'valley-pine', mountain:'valley-ridge' },
  swamp: { reed:'world-marsh-rush', oak:'valley-alder' },
  volcanic: { rock:'world-basalt' },
  ruins: { ruin:'world-masonry', grave:'world-masonry' },
  autumn: { oak:'world-maple', tree:'world-maple' },
  jungle: { palm:'world-jungle-bush', reed:'world-marsh-rush' },
  marsh: { reed:'world-marsh-rush' },
};
const sharedProps = {
  oak:'valley-oak', pine:'valley-pine', rock:'valley-scree',
  reed:'valley-reeds', column:'world-ruin-pillar', pillar:'world-ruin-pillar',
  flowerbed:'valley-flowers', 'wall-x':'world-wall-x', 'wall-y':'world-wall-y',
  fountain:'world-fountain', statue:'world-statue', torch:'world-torch',
};

export async function loadWorldPropArt(source) {
  const image = new Image();
  image.src = source;
  await image.decode();
  if (image.naturalWidth !== 1024 || image.naturalHeight !== 1024) {
    throw new Error('Unexpected world scenery atlas dimensions');
  }
  atlas = image;
}

// Keep the authored valley placements and let the generic painter handle unknown names.
export function worldPropName(prop, owner) {
  if (!prop || !owner || owner.design === 'valley') return prop;
  const theme = owner.theme;
  if (owner.kind === 'dungeon') {
    if (prop === 'crystal' && theme === 'frost') return 'world-ice-crystal';
    if ((prop === 'crystal' || prop === 'rock') && theme === 'volcanic') return 'world-basalt';
    if (prop === 'grave' && theme === 'ruins') return 'world-masonry';
    return sharedProps[prop] ?? prop;
  }
  return biomeProps[theme]?.[prop] ?? sharedProps[prop] ?? prop;
}

export function worldPropFrame(kind) {
  return forms[kind]?.frame ?? null;
}

export function paintWorldProp(ctx, kind, footX, footY, seed) {
  const form = forms[kind];
  if (!form || !atlas) return false;
  const [rootX, rootY, sourceHeight] = anchors[form.index];
  const scale = form.height / sourceHeight * variants[(Number(seed) >>> 0) % variants.length];
  const sx = (form.index % 4) * CELL;
  const sy = Math.floor(form.index / 4) * CELL;
  ctx.save();
  ctx.translate(footX, footY);
  ctx.imageSmoothingQuality = 'high';
  // Soft contact shadow follows the world anchor, independently of atlas trim.
  ctx.save();
  ctx.scale(1, .28);
  const radius = Math.max(9, form.height * .23);
  const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
  shadow.addColorStop(0, 'rgba(17,22,17,.25)');
  shadow.addColorStop(1, 'rgba(17,22,17,0)');
  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.scale(form.mirror ? -scale : scale, scale);
  ctx.drawImage(atlas, sx, sy, CELL, CELL, -rootX, -rootY, CELL, CELL);
  ctx.restore();
  return true;
}

