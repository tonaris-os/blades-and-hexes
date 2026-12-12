import { paintSunlitSprite } from './map-post-processing.js';

const sheetFiles={
  structures:'./village-structures-art.webp',
  field:'./village-field-art.webp',
  units:'./village-units-art.webp',
  ground:'./village-ground-art.webp',
};
const sheetNames={
  structures:['center0','center1','center2','center3','house','lumber','mill','mine',
    'barracks','range','stable','workshop','mint','academy','blacksmith','market'],
  field:['tower','wall','gate','farm','scaffold','oak','cedar','gold','stone','berries','deer','boar',
    'cart','armillary','hammerDown','walkStep','hammerUp','brazier','flowers','pennant'],
  units:['villager','axeUp','axeDown','pickUp','pickDown','forage','carry','hammer',
    'soldier','spear','bow','crossbow','horse','ram','onager','trebuchet'],
};
const cell=160;
const sprites=new Map(),surfaces=[],variants=new Map();
const loading=new Map();
export function villageArtCanvas(w,h){
  if(typeof OffscreenCanvas==='function')return new OffscreenCanvas(w,h);
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;return canvas;
}
function loadSheet(kind,source){
  if(loading.has(kind))return loading.get(kind);
  const promise=(async()=>{
    const image=new Image();
    image.src=source??new URL(sheetFiles[kind],import.meta.url);
    await image.decode();
    if(kind==='ground'){
      const size=image.naturalWidth/2;
      if(!Number.isInteger(size)||image.naturalHeight!==size*2)throw new Error('Invalid village ground atlas');
      for(let i=0;i<4;i++){
        const tex=villageArtCanvas(size,size);
        tex.getContext('2d').drawImage(image,(i%2)*size,Math.floor(i/2)*size,size,size,0,0,size,size);
        surfaces.push(tex);
      }
    }else{
      const names=sheetNames[kind];
      if(image.naturalWidth!==4*cell||image.naturalHeight!==Math.ceil(names.length/4)*cell)
        throw new Error('Invalid village '+kind+' atlas');
      for(const [i,name] of names.entries())sprites.set(name,{image,x:(i%4)*cell,y:Math.floor(i/4)*cell});
    }
  })();
  loading.set(kind,promise);
  return promise;
}
export const loadVillageUnitArt=(source,field)=>Promise.all([loadSheet('units',source),loadSheet('field',field)]);
export const loadVillageArt=()=>Promise.all(Object.keys(sheetFiles).map(kind=>
  loadSheet(kind,document.body.getAttribute('data-village-'+kind+'-art')??undefined)));
export const villageSurfaces=()=>surfaces;
export function paintVillageSprite(ctx,name,x,y,size,{flip=false,shade='',sunlit=false}={}){
  const art=sprites.get(name);
  if(!art)return false;
  let {image,x:sx,y:sy}=art;
  if(shade){
    const key=name+':'+shade;
    let filtered=variants.get(key);
    if(!filtered){
      filtered=villageArtCanvas(cell,cell);
      const pixel=filtered.getContext('2d');
      pixel.filter=shade;
      pixel.drawImage(image,sx,sy,cell,cell,0,0,cell,cell);
      variants.set(key,filtered);
    }
    image=filtered;sx=sy=0;
  }
  const top=y-size*155/cell;
  if(flip){ctx.save();ctx.translate(x,0);ctx.scale(-1,1);}
  const drawing=[image,sx,sy,cell,cell,(flip?0:x)-size/2,top,size,size];
  if(sunlit)paintSunlitSprite(ctx,...drawing,flip);
  else ctx.drawImage(...drawing);
  if(flip)ctx.restore();
  return true;
}
export function villageWorkerPortrait(canvas){
  loadVillageArt().then(()=>{
    const art=sprites.get('villager'),ctx=canvas.getContext('2d');
    if(art)ctx.drawImage(art.image,art.x+48,art.y+23,64,64,0,0,canvas.width,canvas.height);
  },()=>{});
}
export function villageBuildingPortrait(canvas,kind){
  loadVillageArt().then(()=>{
    const art=sprites.get(kind),ctx=canvas.getContext('2d');
    if(art)ctx.drawImage(art.image,art.x,art.y,cell,cell,0,0,canvas.width,canvas.height);
  },()=>{});
}
