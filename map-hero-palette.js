// Per-cel sampling anchors in the original atlas, relative to its foot pivot.
const anchors={
  greatsword:[[-4,-69,-5,-38],[-1,-69,-6,-37],[1,-64,-11,-35],[-3,-70,-4,-38],[-5,-67,-7,-38],[0,-64,-10,-35]],
  samurai:[[1,-70,-1,-37],[4,-70,0,-36],[-4,-62,-3,-35],[0,-70,1,-38],[1,-68,0,-37],[-3,-63,-2,-35]],
  knight:[[0,-64,-2,-36],[2,-63,-3,-36],[-3,-61,-6,-35],[3,-65,-2,-37],[2,-63,-4,-38],[1,-62,-4,-35]],
  taoist:[[2,-68,-2,-36],[3,-67,-1,-36],[-1,-60,-5,-34],[1,-67,-3,-36],[2,-65,-3,-36],[-1,-62,-3,-34]],
  hexer:[[1,-68,-2,-36],[3,-65,-4,-37],[-1,-62,-6,-34],[0,-69,-3,-36],[1,-66,-5,-36],[-1,-62,-5,-35]],
  alchemist:[[2,-68,-2,-36],[3,-66,-3,-36],[-2,-61,-6,-35],[1,-68,-2,-36],[3,-65,-4,-36],[-1,-62,-5,-35]],
  mage:[[1,-68,-3,-37],[4,-68,-2,-38],[-1,-60,-8,-34],[1,-67,-3,-36],[4,-67,-4,-37],[-1,-61,-8,-35]],
  priest:[[0,-68,-2,-36],[2,-66,-3,-36],[0,-64,-5,-35],[-1,-68,-2,-37],[3,-67,-3,-35],[0,-64,-5,-35]],
  archer:[[1,-68,-5,-37],[3,-66,-4,-37],[-1,-65,-7,-37],[1,-68,-4,-36],[2,-67,-4,-37],[0,-64,-6,-37]],
  berserker:[[3,-65,-1,-35],[5,-64,-1,-35],[0,-57,-6,-32],[5,-65,-1,-35],[5,-64,-2,-34],[1,-57,-5,-34]],
  ninja:[[3,-66,-1,-36],[4,-65,-1,-36],[-1,-59,-5,-34],[4,-66,-1,-36],[4,-65,-2,-36],[1,-58,-6,-34]],
};

const width=144,height=112,pivot=100;
const palettes=[
  null,{color:[131,137,125],strength:.14},{color:[172,127,83],strength:.24},
  {color:[122,162,201],strength:.31},{color:[143,122,181],strength:.39},
  {color:[219,173,107],strength:.45},{color:[139,178,181],strength:.42},
];
const archetypeHue={
  taoist:[205,185,123],hexer:[153,101,166],mage:[129,132,199],priest:[222,210,161],
  samurai:[166,97,90],ninja:[120,124,156],archer:[121,153,110],alchemist:[178,145,111],
  knight:[162,178,195],greatsword:[130,134,146],berserker:[178,135,104],
};
const awakenTone={pve:[244,198,122],pvp:[198,101,154]};
const atlasCache=new WeakMap();
const coloredLimit=96;
const boxWeight=(x,y,cx,cy,rx,ry)=>Math.max(0,Math.min(1,2-2*Math.hypot((x-cx)/rx,(y-cy)/ry)));

function canvasForCel(){
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  return canvas;
}
function originalCel(atlas,role,column,cache){
  const key=role.id+'/'+column;
  if(cache.original.has(key))return cache.original.get(key);
  const context=cache.reader;
  context.clearRect(0,0,width,height);
  context.drawImage(atlas,column*width,role.row*height,width,height,0,0,width,height);
  const source=context.getImageData(0,0,width,height);
  const [hx,hy,hipX,hipY]=anchors[role.id][column];
  let weapon=null,cloak=null,furthest=0;
  for(let y=15;y<pivot-7;y++)for(let x=0;x<width;x++){
    const i=(y*width+x)*4;
    if(source.data[i+3]<220)continue;
    const px=x-width/2,py=y-pivot,distance=Math.abs(px-hipX);
    if(distance>=16&&distance>furthest&&Math.max(source.data[i],source.data[i+1],source.data[i+2])>=75){
      weapon=[px,py];furthest=distance;
    }
    if(!cloak&&py>hipY+8&&py<hipY+17&&distance>6&&distance<14)cloak=[px,py];
  }
  const entry={source,weapon,cloak,hx,hy,hipX,hipY};
  cache.original.set(key,entry);
  return entry;
}

function paletteFor(part,role,polymorph){
  const palette=palettes[part?.tier];
  if(!palette)return null;
  const base=archetypeHue[role];
  const active=awakenTone[polymorph?.route];
  const color=palette.color.map((channel,index)=>{
    const tint=channel*.65+base[index]*.35;
    return active?tint*.54+active[index]*.46:tint;
  });
  return {color,strength:palette.strength+(active ? .08 : 0)};
}

export function getHeroPaletteCel(atlas,role,column,appearance){
  if(!anchors[role.id]||!appearance||typeof document==='undefined')return null;
  const {head,body,feet,main,shimmer,polymorph}=appearance;
  if(!head?.tier&&!body?.tier&&!feet?.tier&&!main?.glow&&!shimmer)return null;
  let cache=atlasCache.get(atlas);
  if(!cache){
    cache={original:new Map(),colored:new Map(),reader:canvasForCel().getContext('2d',{willReadFrequently:true})};
    atlasCache.set(atlas,cache);
  }
  const cel=originalCel(atlas,role,column,cache);
  if(!head?.tier&&!body?.tier&&!feet?.tier)return {weapon:cel.weapon,cloak:cel.cloak};
  const cacheKey=[role.id,column,head?.tier,body?.tier,feet?.tier,polymorph?.route].join('/');
  if(cache.colored.has(cacheKey)){
    const entry=cache.colored.get(cacheKey);
    cache.colored.delete(cacheKey);cache.colored.set(cacheKey,entry);
    return entry;
  }
  const image=canvasForCel(),context=image.getContext('2d');
  const pixels=context.createImageData(width,height);
  pixels.data.set(cel.source.data);
  const headTone=paletteFor(head,role.id,polymorph),bodyTone=paletteFor(body,role.id,polymorph),feetTone=paletteFor(feet,role.id,polymorph);
  const {hx,hy,hipX,hipY}=cel;
  const shoulder=(hx+hipX)*.5;
  for(let i=0;i<pixels.data.length;i+=4){
    if(!pixels.data[i+3])continue;
    const pixel=i/4,x=pixel%width-width/2,y=Math.floor(pixel/width)-pivot;
    const r=pixels.data[i],g=pixels.data[i+1],b=pixels.data[i+2];
    // The face and hands stay unchanged, including warm, antialiased skin pixels.
    if(y>=hy-3&&y<=hy+9&&Math.abs(x-hx)<5)continue;
    if(r>=83&&r>g*1.19&&g>b*1.18&&Math.abs(x-shoulder)>7&&y<hipY+3)continue;
    const crown=headTone?boxWeight(x,y,hx,hy-4,8,8):0;
    const tunic=bodyTone?boxWeight(x,y,shoulder,hipY-1,15,27):0;
    const stride=column%3===2?8:5;
    const shoe=feetTone?Math.max(boxWeight(x,y,hipX-stride,-5,5,8),boxWeight(x,y,hipX+stride,-5,5,8)):0;
    const weight=Math.max(crown,tunic,shoe);
    if(!weight)continue;
    const tone=weight===crown?headTone:weight===shoe?feetTone:bodyTone;
    const luminance=(r*.2126+g*.7152+b*.0722)/255;
    const mix=tone.strength*weight*(.62+.38*luminance);
    for(let channel=0;channel<3;channel++){
      const color=tone.color[channel];
      const tinted=luminance<.5?color*luminance*2:color+(255-color)*(luminance*2-1);
      pixels.data[i+channel]=Math.round(pixels.data[i+channel]*(1-mix)+tinted*mix);
    }
  }
  context.putImageData(pixels,0,0);
  const entry={image,weapon:cel.weapon,cloak:cel.cloak};
  cache.colored.set(cacheKey,entry);
  if(cache.colored.size>coloredLimit)cache.colored.delete(cache.colored.keys().next().value);
  return entry;
}

export function paintHeroGlints(ctx,sample,appearance,size,now){
  const light=appearance.main?.glow;
  const mantle=appearance.shimmer||appearance.body?.tier>=5;
  if(!light&&!mantle)return;
  const opacity=ctx.globalAlpha;
  ctx.save();ctx.globalCompositeOperation='lighter';
  const emit=(point,ink,gain,phase)=>{
    if(!point)return;
    for(let i=0;i<3;i++){
      const age=(now/1170+i*.31+phase)%1;
      const x=(point[0]+(i-1)*2+Math.sin(age*5+i)*1.6)*size;
      const y=(point[1]-age*6)*size;
      ctx.fillStyle=ink;ctx.globalAlpha=(1-age)*gain*opacity;
      ctx.beginPath();ctx.arc(x,y,(1-age*.55)*size,0,Math.PI*2);ctx.fill();
    }
  };
  if(light)emit(sample.weapon,light.highlight,Math.min(.70,light.gain),.12);
  if(mantle)emit(sample.cloak,appearance.polymorph?.route==='pvp'?'#d492df':'#ffe4aa',.34,.61);
  ctx.restore();
}
