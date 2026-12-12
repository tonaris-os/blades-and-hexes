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


const wonderPalettes={
  torii:['#562329','#ab3837','#ff8259'],lanternCourt:['#5d3629','#975b38','#ffbe71'],
  stoneBuddha:['#303b34','#66786a','#b9cf9d'],shipBones:['#342923','#755946','#c29166'],
  megaliths:['#334046','#61717b','#9af8c8'],sunDisk:['#6e3d24','#b77d36','#ffdf7b'],
  featheredSerpent:['#28242e','#4f4358','#8dffba'],jackal:['#2d3a44','#5f6974','#96d4db'],
  obelisk:['#363047','#66597c','#bfb0ff']
};
function wonderPath(c,points,fill,stroke,width=1){
  c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
  if(fill){c.fillStyle=fill;c.fill();}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
}
function wonderDisk(c,x,y,rx,ry,fill,stroke){
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);
  if(fill){c.fillStyle=fill;c.fill();}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=1.6;c.stroke();}
}
function wonderPillar(c,x,y,w,h,p,cap=0){
  wonderPath(c,[[x,y],[x+w,y-4],[x+w,y-h],[x+cap,y-h-5]],p[1]);
  wonderPath(c,[[x+w,y-4],[x+w+8,y-9],[x+w+8,y-h-5],[x+w,y-h]],p[0]);
  wonderPath(c,[[x+cap,y-h-5],[x+w,y-h],[x+w+8,y-h-5],[x+cap+8,y-h-10]],p[2]);
}
export function paintCivilizationWonder(c,x,y,kind,time,lowPower=false){
  const p=wonderPalettes[kind];
  if(!p)return;
  c.save();c.translate(x,y);
  wonderDisk(c,5,1,58,15,'#10131b72');
  if(kind==='torii'||kind==='lanternCourt'){
    const lanterns=kind==='lanternCourt';
    for(const [u,v] of [[-46,9],[30,-8]])wonderPillar(c,u,v,10,lanterns?75:102,p);
    const height=lanterns?68:104;
    wonderPath(c,[[-63,-height],[-43,-height+3],[44,-height-15],[55,-height-26],[55,-height-14],[-49,-height+13],[-61,-height+5]],p[0]);
    wonderPath(c,[[-54,-height+4],[-28,-height+4],[51,-height-15],[48,-height-8],[-46,-height+14]],p[1]);
    if(!lanterns)wonderPath(c,[[-53,-70],[47,-91],[47,-82],[-53,-60]],p[1],p[2]);
    for(let i=0;i<(lanterns?9:3);i++){
      const u=-40+i*(lanterns?10:40),v=-height+20-i*(lanterns?1.4:4)+(lowPower?0:Math.sin(time/480+i)*1.7);
      c.strokeStyle=p[0];c.beginPath();c.moveTo(u,v-13);c.lineTo(u,v-5);c.stroke();
      wonderDisk(c,u,v,5.1,6.4,p[1],p[2]);wonderDisk(c,u,v,2.5,4,p[2]);
    }
  }else if(kind==='stoneBuddha'){
    wonderPath(c,[[-46,-1],[-27,-18],[41,-15],[50,-2],[6,8]],p[0],p[1]);
    wonderDisk(c,0,-23,34,17,p[1],p[0]);wonderDisk(c,1,-51,22,25,p[1],p[0]);
    wonderDisk(c,1,-80,14,16,p[1],p[2]);wonderDisk(c,1,-96,5,5,p[0]);
    for(const side of [-1,1]){
      wonderDisk(c,side*16,-35,10,12,p[0]);wonderDisk(c,side*6,-82,2,1,p[0]);
      wonderPath(c,[[side*17,-63],[side*11,-48],[side*22,-29]],null,p[2],1.5);
    }
  }else if(kind==='shipBones'){
    wonderPath(c,[[-88,-8],[-53,-31],[19,-40],[84,-83],[49,-19],[-61,4]],p[1],p[2],2);
    wonderPath(c,[[-88,-8],[-52,-14],[41,-31],[69,-57],[49,-19],[-61,4]],p[0],p[1],2);
    for(let i=0;i<8;i++){
      const u=-65+i*17,v=-17-i*5.1;
      c.beginPath();c.moveTo(u,v);c.quadraticCurveTo(u+8,v-14,u-4,v-33-i*2);
      c.strokeStyle=p[2];c.lineWidth=3.5;c.stroke();
      c.beginPath();c.moveTo(u-4,v-33-i*2);c.lineTo(u-10,v-29-i*2);c.strokeStyle=p[0];c.stroke();
    }
  }else if(kind==='megaliths'||kind==='obelisk'){
    const obelisk=kind==='obelisk',stones=obelisk?[[0,0,24,142]]:[[-38,1,18,61],[-12,-12,14,78],[18,-11,16,70],[39,4,18,54]];
    for(const [u,v,w,h] of stones){
      wonderPillar(c,u,v,w,h,p,obelisk?5:0);
      if(obelisk)wonderPath(c,[[5,-147],[18,-174],[32,-147],[22,-141]],p[2],p[1]);
      for(let i=0;i<(obelisk?8:3);i++){
        const v2=v-15-i*(obelisk?15:11);
        wonderPath(c,[[u+5,v2],[u+w-4,v2-4],[u+w/2,v2-8]],null,p[2],1.2);
      }
    }
    wonderDisk(c,3,0,51,11,null,p[2]);
  }else if(kind==='sunDisk'){
    for(let i=0;i<3;i++)wonderPath(c,[[-48+i*5,-i*8],[46-i*5,-i*8],[55-i*5,-10-i*8],[-39+i*5,-13-i*8]],p[i%2],p[2]);
    wonderPillar(c,-8,-12,16,41,p);
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8+(lowPower?0:time/18000);
      wonderPath(c,[[Math.cos(a-.05)*28,-77+Math.sin(a-.05)*28],[Math.cos(a)*42,-77+Math.sin(a)*42],
        [Math.cos(a+.05)*28,-77+Math.sin(a+.05)*28]],p[2]);
    }
    wonderDisk(c,0,-77,30,30,p[1],p[2]);wonderDisk(c,0,-77,20,20,p[2],p[0]);
    wonderPath(c,[[0,-93],[12,-77],[0,-61],[-12,-77]],p[1],p[0],2);
  }else if(kind==='featheredSerpent'){
    for(let i=0;i<6;i++){
      const u=-39+i*14,v=-3-i*i*1.55;
      wonderDisk(c,u,v,15,10,p[1],p[0]);
      wonderPath(c,[[u-11,v-4],[u-19,v-23],[u+2,v-11]],p[0],p[2]);
    }
    wonderPath(c,[[19,-44],[16,-64],[29,-76],[49,-79],[61,-66],[46,-55],[38,-43]],p[1],p[2]);
    wonderDisk(c,46,-67,3.5,2.5,p[2]);
  }else if(kind==='jackal'){
    wonderDisk(c,0,-1,60,11,'#397f8a64',p[2]);
    wonderPath(c,[[-31,-3],[-17,-47],[-8,-68],[19,-64],[34,-32],[38,-5]],p[1],p[0],2);
    wonderPath(c,[[-11,-70],[-9,-122],[4,-100],[21,-114],[21,-91],[41,-77],[38,-67],[13,-65],[0,-49]],p[0],p[1],2);
    wonderDisk(c,19,-88,3,2.5,p[2]);
    wonderPath(c,[[-14,-41],[3,-14],[26,-38],[12,-22]],p[2],p[0]);
    for(let i=0;i<3;i++)wonderDisk(c,(i-1)*13,2+i*3,32+i*4,3+i,null,'#77c6d28f');
  }
  c.restore();
}
