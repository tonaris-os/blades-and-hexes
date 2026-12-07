export const paintedCellSize=128;
export const paintedColumns=8;
export const paintedAnchor=108;
const paintedRows=17;

// Indices refer to packed transparent cels, never to body-part drawings.
const cels={
  kappa:[0,48,49,50],boar:[1,null,null,62],jiangshi:[2,null,null,63],lantern:[3,null,null,64],frog:[4,null,null,65],
  scout:[5,null,null,66],tengu:[6,null,null,67],'shrine-warden':[7,null,null,68],
  banshee:[8,51,52,53],sailor:[9,null,null,69],kelpie:[10,null,null,70],salamander:[11,null,null,71],
  gargoyle:[12,null,null,72],templar:[13,null,null,73],dullahan:[14,null,null,74],'frost-giant':[15,null,null,75],
  'dart-frog':[16,null,null,76],jaguar:[17,54,55,56],'skull-priest':[18,null,null,77],windigo:[19,null,null,78],
  'inca-colossus':[20,null,null,79],'feather-warden':[21,null,null,80],'andean-warden':[22,null,null,81],
  jackal:[23,57,58,59],mummy:[24,null,null,82],scarab:[25,null,null,83],siren:[26,null,null,84],tentacle:[27,null,null,85],
  tamamo:[28,null,null,36],samedi:[29,null,null,37],quetzal:[30,null,null,38],cerberus:[31,null,null,39],
  yamata:[40,41,42,43],huitzilopochtli:[44,45,46,47],'high-priest':[34],'deep-guardian':[35],
  dummy:[60],'armored-dummy':[61],
};
for(const [block,first,extraStrikes] of [
  ['east',86,{0:96,3:97}],['europe',98,{6:108,9:109}],
  ['america',110,{6:120,8:121}],['abyss',122,{4:132,5:133}],
]){
  for(let i=0;i<10;i++)cels['map-'+block+'-'+i]=[first+i,null,null,extraStrikes[i]];
}
export const hasPaintedMonster=key=>Object.hasOwn(cels,key);
const frameCache=new Map();
const maxFrames=156;
let atlas, atlasPending;

export function loadPaintedMonsterArt(source){
  if(atlasPending)return atlasPending;
  const image=new Image();
  image.src=source;
  atlasPending=image.decode().then(()=>{
    if(image.naturalWidth!==paintedColumns*paintedCellSize||image.naturalHeight!==paintedRows*paintedCellSize)
      throw Error('Invalid painted creature atlas');
    atlas=image;
  });
  return atlasPending;
}

export function paintedMonsterPose(key,{action,phase}){
  const [idle,walk,windup,strike]=cels[key]??[];
  if(idle===undefined)return null;
  if(action==='idle')return {index:idle,bend:0};
  if(action==='walk'||action==='chase'){
    const stride=Math.min(5,Math.floor(phase*6));
    if(walk!=null&&stride%3!==0)return {index:walk,bend:stride>2?2:0};
    return {index:idle,bend:[0,-1,-2,0,1,2][stride]};
  }
  if(phase<.14||phase>.92)return {index:idle,bend:0};
  if(phase<.54)return {index:windup??idle,bend:windup!=null?0:phase<.3?2:5};
  if(phase<.78)return {index:strike??idle,bend:strike!=null?0:-7};
  return {index:idle,bend:-2};
}

function makeCanvas(width,height){
  if(typeof OffscreenCanvas==='function')return new OffscreenCanvas(width,height);
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  return canvas;
}

let shadow;
export function monsterContactShadow(){
  if(shadow)return shadow;
  shadow=makeCanvas(64,32);
  const ctx=shadow.getContext('2d');
  ctx.scale(1,.5);
  const gradient=ctx.createRadialGradient(32,32,4,32,32,32);
  gradient.addColorStop(0,'#080911c9');
  gradient.addColorStop(.66,'#0b1015a0');
  gradient.addColorStop(1,'#10132100');
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,64,64);
  return shadow;
}

export function getPaintedMonsterFrame(key,pose){
  if(!atlas)return null;
  const frame=paintedMonsterPose(key,pose);
  if(!frame)return null;
  const {index,bend}=frame, size=paintedCellSize;
  const sx=index%paintedColumns*size, sy=Math.floor(index/paintedColumns)*size;
  if(!bend)return {image:atlas,sx,sy};
  const cacheKey=index*32+bend;
  if(frameCache.has(cacheKey))return {image:frameCache.get(cacheKey),sx:0,sy:0};
  const canvas=makeCanvas(size,size), context=canvas.getContext('2d');
  context.imageSmoothingEnabled=false;
  // Small, whole-pixel offsets on painted scanlines keep the foot line planted.
  for(let y=0;y<size;y+=2){
    const shift=Math.round(bend*(Math.max(0,paintedAnchor-y)/paintedAnchor)**1.5);
    context.drawImage(atlas,sx,sy+y,size,2,shift,y,size,2);
  }
  if(frameCache.size>=maxFrames)frameCache.delete(frameCache.keys().next().value);
  frameCache.set(cacheKey,canvas);
  return {image:canvas,sx:0,sy:0};
}
