// Original natural scenery, painted at a common foot anchor for the map.
const TAU = Math.PI * 2;

function randomFor(seed) {
  let state = (Number(seed) || 1) >>> 0;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

function ellipse(ctx, x, y, width, height, color, angle = 0) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, width, height, angle, 0, TAU);
  ctx.fill();
}

function shadow(ctx, width) {
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, width);
  gradient.addColorStop(0, 'rgba(18,22,19,.50)');
  gradient.addColorStop(1, 'rgba(18,22,19,0)');
  ctx.save();
  ctx.scale(1, .3);
  ellipse(ctx, 0, 0, width, width, gradient);
  ctx.restore();
}

function trunk(ctx, height, width, curve) {
  const wood = ctx.createLinearGradient(-width, 0, width, 0);
  wood.addColorStop(0, '#332b27');
  wood.addColorStop(.36, '#57483b');
  wood.addColorStop(.7, '#76634c');
  wood.addColorStop(1, '#3b3028');
  ctx.fillStyle = wood;
  ctx.beginPath();
  ctx.moveTo(-width * .85, 0);
  ctx.bezierCurveTo(-width * .24, -height * .18, -width * .45 + curve, -height * .74, -width * .55 + curve, -height);
  ctx.lineTo(width * .34 + curve, -height);
  ctx.bezierCurveTo(width * .30 + curve, -height * .55, width * .32, -height * .16, width * .88, 0);
  ctx.quadraticCurveTo(0, -3, -width * .85, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(183,158,119,.20)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * width * .35;
    ctx.beginPath();
    ctx.moveTo(x, -2);
    ctx.bezierCurveTo(x + 2, -height * .27, x - 2 + curve, -height * .61, x + curve, -height * .89);
    ctx.stroke();
  }
}

function cluster(ctx, x, y, rx, ry, seed, tone) {
  const shades = tone === 'warm'
    ? ['#3a3828', '#55533a', '#6f6946', '#8c835a', '#ada475']
    : ['#263b32', '#334b39', '#4b6448', '#6b7f59', '#91a376'];
  const rand = randomFor(seed);
  const base = ctx.createRadialGradient(x - rx * .32, y - ry * .42, 1, x, y, rx * 1.1);
  base.addColorStop(0, shades[3]);
  base.addColorStop(.6, shades[1]);
  base.addColorStop(1, shades[0]);
  ellipse(ctx, x, y, rx, ry, base);
  for (let i = 0; i < 70; i++) {
    const angle = rand() * TAU, dist = Math.sqrt(rand());
    const px = x + Math.cos(angle) * rx * dist;
    const py = y + Math.sin(angle) * ry * dist;
    const light = (1 - dist) * .3 + Math.max(0, (y - py) / ry) * .35 + rand() * .35;
    const color = shades[Math.min(shades.length - 1, Math.floor(light * shades.length))];
    ellipse(ctx, px, py, 1.1 + rand() * 2.9, .6 + rand() * 1.55, color, rand() - .5);
  }
}

function oak(ctx, seed) {
  const rand = randomFor(seed);
  const warm = seed % 5 === 2 ? 'warm' : 'green';
  shadow(ctx, 33);
  trunk(ctx, 72, 10, -2);
  ctx.strokeStyle = '#4c4032';
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 2, -38);
    ctx.quadraticCurveTo(side * 7, -57, side * (19 + rand() * 4), -65);
    ctx.lineWidth = 5;
    ctx.stroke();
  }
  cluster(ctx, -19, -69, 20, 16, seed + 11, warm);
  cluster(ctx, 19, -69, 21, 17, seed + 23, warm);
  cluster(ctx, -13, -85, 21, 17, seed + 37, warm);
  cluster(ctx, 13, -86, 22, 18, seed + 43, warm);
  cluster(ctx, 0, -72, 24, 18, seed + 53, warm);
}

function pine(ctx, seed) {
  const rand = randomFor(seed + 31);
  const treeHeight = 88 + rand() * 12;
  shadow(ctx, 25);
  trunk(ctx, treeHeight * .76, 6, 0);
  for (let layer = 0; layer < 5; layer++) {
    const y = -treeHeight + layer * 13;
    const spread = 7 + layer * 5.2;
    const gradient = ctx.createLinearGradient(-spread, y, spread, y + 17);
    gradient.addColorStop(0, '#263a31');
    gradient.addColorStop(.48, '#526a4d');
    gradient.addColorStop(1, '#2a4035');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(0, y - 9);
    ctx.quadraticCurveTo(-spread * .34, y + 5, -spread, y + 18);
    ctx.quadraticCurveTo(0, y + 13, spread, y + 18);
    ctx.quadraticCurveTo(spread * .29, y + 2, 0, y - 9);
    ctx.fill();
    for (let i = 0; i < 25; i++) {
      const x = (rand() * 2 - 1) * spread * .8;
      const yy = y + 8 + rand() * 8;
      ctx.strokeStyle = i % 3 ? 'rgba(149,169,123,.28)' : 'rgba(16,38,27,.42)';
      ctx.lineWidth = .7;
      ctx.beginPath();
      ctx.moveTo(x, yy);
      ctx.lineTo(x + (x < 0 ? -1 : 1) * (2 + rand() * 3), yy + 2);
      ctx.stroke();
    }
  }
}

function palm(ctx, seed) {
  const rand = randomFor(seed + 5);
  const sway = 8 + rand() * 7;
  shadow(ctx, 29);
  trunk(ctx, 74, 6, sway);
  ctx.save();
  ctx.translate(sway, -72);
  for (let i = 0; i < 8; i++) {
    const spread = -1 + i * 2 / 7;
    const length = 25 + rand() * 12;
    const endX = spread * length;
    const endY = 6 + Math.abs(spread) * 12;
    const controlX = spread * length * .58;
    ctx.strokeStyle = i % 2 ? '#495f3d' : '#72865a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(controlX, -19, endX, endY);
    ctx.stroke();
    for (let j = 2; j < 11; j++) {
      const t = j / 11;
      const x = 2 * (1 - t) * t * controlX + t * t * endX;
      const y = -38 * (1 - t) * t + t * t * endY;
      const reach = (1 - t) * 8 + 1;
      ctx.strokeStyle = j % 3 ? '#425c3e' : '#819164';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + spread * reach, y + 2, x + spread * reach * .75, y + reach);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function rock(ctx, seed) {
  const rand = randomFor(seed + 13);
  const width = 19 + rand() * 5;
  shadow(ctx, width + 6);
  const stone = ctx.createLinearGradient(-width, -24, width, 1);
  stone.addColorStop(0, '#878779');
  stone.addColorStop(.42, '#62665d');
  stone.addColorStop(1, '#343c38');
  ctx.fillStyle = stone;
  ctx.beginPath();
  ctx.moveTo(-width, -2);
  ctx.quadraticCurveTo(-width * .84, -18, -width * .38, -24);
  ctx.quadraticCurveTo(width * .12, -31, width * .62, -20);
  ctx.lineTo(width, -5);
  ctx.quadraticCurveTo(width * .65, 4, -width, -2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(29,39,34,.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 8; i++) {
    const x = (rand() * 2 - 1) * width * .65, y = -4 - rand() * 14;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 2 + rand() * 4, y + 1 + rand() * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 15; i++) {
    const x = (rand() * 2 - 1) * width * .7;
    ellipse(ctx, x, -5 - rand() * 6, 1 + rand() * 3, .7 + rand(), 'rgba(99,121,77,.55)');
  }
}

function reeds(ctx, seed, flowers = false) {
  const rand = randomFor(seed + 97);
  shadow(ctx, flowers ? 20 : 16);
  for (let i = 0; i < (flowers ? 28 : 19); i++) {
    const x = (rand() * 2 - 1) * (flowers ? 17 : 12), y = -rand() * 5;
    const height = (flowers ? 7 : 12) + rand() * (flowers ? 8 : 15);
    const lean = (rand() * 2 - 1) * 6;
    ctx.strokeStyle = i % 3 ? '#668059' : '#9b9c69';
    ctx.lineWidth = .8 + rand() * .7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + lean * .35, y - height * .6, x + lean, y - height);
    ctx.stroke();
    if (flowers) {
      const color = ['#e6d1a1','#c99782','#d9bd70','#bdc8aa'][i % 4];
      ellipse(ctx, x + lean, y - height, 1.4, 1.1, color);
    } else if (i % 3 === 0) {
      ellipse(ctx, x + lean, y - height + 1, 1.3, 3.6, '#746653', -.12);
    }
  }
}

function crystal(ctx, seed) {
  const rand = randomFor(seed + 51);
  shadow(ctx, 21);
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 5 + (rand() - .5) * 3;
    const height = 17 + rand() * 17;
    const width = 3 + rand() * 2.5;
    const gradient = ctx.createLinearGradient(x - width, -height, x + width, -2);
    gradient.addColorStop(0, '#d1daca');
    gradient.addColorStop(.35, '#91aeb0');
    gradient.addColorStop(1, '#445f64');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(x - width, -2);
    ctx.lineTo(x - width * .8, -height * .65);
    ctx.lineTo(x, -height);
    ctx.lineTo(x + width, -height * .58);
    ctx.lineTo(x + width * .7, -2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(235,246,222,.6)';
    ctx.lineWidth = .7;
    ctx.beginPath();
    ctx.moveTo(x, -height + 2);
    ctx.lineTo(x - width * .1, -5);
    ctx.stroke();
  }
}

function grassTuft(ctx, seed, dry = false) {
  const rand = randomFor(seed + (dry ? 283 : 181));
  const shades = dry
    ? ['#796743', '#a28a57', '#c0aa72', '#d0ba84']
    : ['#395344', '#51704b', '#75915d', '#a0ad79'];
  const width = 7 + rand() * 9;
  const count = 10 + Math.floor(rand() * 7);
  ctx.lineCap = 'round';
  // Blades grow from several nearby roots and taper at their tips.
  for (let i = 0; i < count; i++) {
    const x = (rand() * 2 - 1) * width * .58;
    const y = -rand() * 2.6;
    const lean = (rand() * 2 - 1) * width;
    const height = 6 + rand() * 11;
    const thickness = .6 + rand() * .65;
    const gradient = ctx.createLinearGradient(x, y, x + lean, y - height);
    gradient.addColorStop(0, shades[0]);
    gradient.addColorStop(.65, shades[1 + i % 2]);
    gradient.addColorStop(1, shades[2 + i % 2]);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(x - thickness, y);
    ctx.quadraticCurveTo(x + lean * .18 - thickness, y - height * .6, x + lean, y - height);
    ctx.quadraticCurveTo(x + lean * .32 + thickness, y - height * .36, x + thickness, y);
    ctx.closePath();
    ctx.fill();
  }
}

function mountain(ctx, seed) {
  const rand = randomFor(seed + 397);
  const width = 59 + rand() * 17;
  const height = 114 + rand() * 34;
  const peakX = -width * .22 + rand() * width * .18;
  const pale = seed % 3 === 0;
  shadow(ctx, width + 7);

  // A low, broad footprint keeps the rock grounded on the isometric plane.
  const ground = ctx.createLinearGradient(0, -18, 0, 8);
  ground.addColorStop(0, '#5a6259');
  ground.addColorStop(1, '#303d37');
  ellipse(ctx, 0, -2, width, 12, ground);

  // The central ridge and two shoulders have separate planes of light.
  const silhouette = new Path2D();
  silhouette.moveTo(-width * .98, -4);
  silhouette.lineTo(-width * .78, -height * .25);
  silhouette.lineTo(-width * .61, -height * .33);
  silhouette.lineTo(-width * .45, -height * .55);
  silhouette.lineTo(-width * .29, -height * .62);
  silhouette.lineTo(peakX - width * .13, -height * .84);
  silhouette.lineTo(peakX, -height);
  silhouette.lineTo(peakX + width * .18, -height * .81);
  silhouette.lineTo(width * .26, -height * .68);
  silhouette.lineTo(width * .37, -height * .53);
  silhouette.lineTo(width * .53, -height * .44);
  silhouette.lineTo(width * .73, -height * .24);
  silhouette.lineTo(width * .98, -5);
  silhouette.quadraticCurveTo(width * .35, 13, 0, 8);
  silhouette.quadraticCurveTo(-width * .55, 9, -width * .98, -4);
  silhouette.closePath();
  const base = ctx.createLinearGradient(-width, -height, width, 0);
  base.addColorStop(0, pale ? '#c2c8bf' : '#a7a397');
  base.addColorStop(.30, pale ? '#969f9a' : '#858a7e');
  base.addColorStop(.62, '#606b64');
  base.addColorStop(1, '#394940');
  ctx.fillStyle = base;
  ctx.fill(silhouette);

  ctx.save();
  ctx.clip(silhouette);
  const shade = ctx.createLinearGradient(peakX, -height, width, -8);
  shade.addColorStop(0, 'rgba(69,79,75,.30)');
  shade.addColorStop(1, 'rgba(26,39,35,.78)');
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(peakX, -height);
  ctx.lineTo(peakX + width * .07, -height * .62);
  ctx.lineTo(width * .05, -height * .37);
  ctx.lineTo(width * .25, 2);
  ctx.lineTo(width + 4, 8);
  ctx.lineTo(width + 4, -height - 5);
  ctx.closePath();
  ctx.fill();

  // Strata and narrow ridges follow the rock planes rather than forming spots.
  for (let i = 0; i < 34; i++) {
    const y = -height * (.12 + rand() * .69);
    const x = (rand() * 2 - 1) * width * .68;
    const length = 8 + rand() * 21;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(223,218,196,.18)' : 'rgba(32,44,39,.24)';
    ctx.lineWidth = .6 + rand() * .8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + length * .33, y + length * .29);
    ctx.lineTo(x + length, y + length * .42);
    ctx.stroke();
  }

  if (pale) {
    const snow = ctx.createLinearGradient(0, -height, 0, -height * .55);
    snow.addColorStop(0, '#e4e7df');
    snow.addColorStop(1, '#9eada8');
    ctx.fillStyle = snow;
    ctx.beginPath();
    ctx.moveTo(peakX, -height);
    ctx.lineTo(peakX + width * .18, -height * .81);
    ctx.lineTo(width * .26, -height * .68);
    ctx.lineTo(width * .08, -height * .71);
    ctx.lineTo(width * .01, -height * .61);
    ctx.lineTo(peakX - width * .07, -height * .72);
    ctx.lineTo(peakX - width * .16, -height * .66);
    ctx.lineTo(peakX - width * .13, -height * .84);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Small outcrops overlap the base to break up the horizon silhouette.
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * width * .32 + (rand() - .5) * 5;
    const y = -4 + rand() * 8;
    const w = 6 + rand() * 8;
    ctx.fillStyle = i % 2 ? '#505b50' : '#667061';
    ctx.beginPath();
    ctx.moveTo(x - w, y);
    ctx.lineTo(x - w * .35, y - 7 - rand() * 5);
    ctx.lineTo(x + w * .32, y - 6);
    ctx.lineTo(x + w, y);
    ctx.quadraticCurveTo(x, y + 4, x - w, y);
    ctx.fill();
  }
}

export function paintNature(ctx, prop, footX, footY, seed = 0) {
  const painters = {
    oak, tree: oak, pine, palm, rock,
    reed: reeds, reeds,
    flowerbed: (context, value) => reeds(context, value, true),
    crystal,
    'meadow-grass': grassTuft,
    'dry-grass': (context, value) => grassTuft(context, value, true),
    mountain,
  };
  const painter = painters[prop];
  if (!painter) return false;
  ctx.save();
  ctx.translate(footX, footY);
  painter(ctx, seed);
  ctx.restore();
  return true;
}
