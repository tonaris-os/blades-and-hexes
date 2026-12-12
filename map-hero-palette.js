import { offscreenSurface } from './map-render-viewport.js';
import { mythicLightStyle } from './map-equipment-appearance.js';
import { samuraiPaletteAnchors } from './map-samurai-art.js';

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
// Grip-to-tip sampling regions in atlas pixels. Only existing opaque pixels receive tint.
const weaponRegions={
  greatsword:[[73,46,103,10,6],[73,46,103,10,6],[76,64,139,92,7],[74,47,103,10,6],[74,47,104,10,6],[76,64,138,92,7]],
  samurai:[[68,72,90,96,3],[65,70,88,94,3],[77,58,116,69,3],[80,68,105,93,3],[80,67,101,86,3],[84,43,112,30,3]],
  knight:[[64,72,86,96,3],[61,72,73,98,3],[73,54,108,72,3],[81,57,105,82,3],[82,55,99,81,3],[86,39,112,27,3]],
  taoist:[[69,60,55,88,4],[73,52,84,72,4],[57,58,34,81,4],[83,63,97,86,4],[55,50,58,77,4],[57,59,37,85,4]],
  hexer:[[84,43,86,43,5],[85,45,89,44,5],[93,41,98,36,6],[84,40,85,40,5],[83,41,84,39,5],[92,37,97,28,6]],
  alchemist:[[59,74,59,78,4],[64,64,64,73,4],[96,41,100,41,5],[84,69,86,73,4],[84,62,85,69,4],[99,40,102,38,5]],
  mage:[[61,39,62,72,4],[61,37,62,70,4],[84,54,111,46,5],[87,34,85,62,4],[90,34,87,61,4],[87,48,113,34,5]],
  priest:[[83,55,83,69,4],[86,62,90,73,4],[58,33,56,47,4],[83,56,85,70,4],[83,60,90,72,4],[93,33,98,45,4]],
  archer:[[92,35,92,64,4],[94,38,95,66,4],[84,18,92,61,6],[86,35,86,62,4],[87,36,87,62,4],[84,18,92,60,6]],
  berserker:[[90,68,93,74,6],[88,68,94,73,6],[83,86,91,92,8],[88,65,88,75,6],[87,64,88,75,6],[93,81,98,91,8]],
  ninja:[[86,61,96,72,3],[84,61,93,72,3],[89,67,104,78,3],[84,63,92,77,3],[83,64,91,76,3],[92,78,100,82,3]],
};
const towerKnightAnchors=[[0,-75,0,-38],[1,-76,0,-38],[0,-77,0,-38],[0,-77,0,-38],
  [4,-77,4,-38],[1,-77,3,-38],[-2,-77,-1,-38],[5,-77,5,-38]];
const towerKnightWeapons=[[73,64,94,96,4],[58,64,64,98,4],[53,62,46,94,4],[55,62,43,93,4],
  [54,68,35,91,4],[88,69,87,93,4],[107,66,127,91,4],[91,62,105,91,4]];
const palettes=[
  null,{color:[131,137,125],strength:.14},{color:[172,127,83],strength:.24},
  {color:[122,162,201],strength:.31},{color:[143,122,181],strength:.39},
  {color:[219,173,107],strength:.47},
];
const archetypeHue={
  taoist:[205,185,123],hexer:[153,101,166],mage:[129,132,199],priest:[222,210,161],
  samurai:[166,97,90],ninja:[120,124,156],archer:[121,153,110],alchemist:[178,145,111],
  knight:[162,178,195],greatsword:[130,134,146],berserker:[178,135,104],
};
const taoistRobe=[null,[166,152,107],[172,121,61],[97,111,132],[89,62,149],[99,68,123]];

const atlasCache=new WeakMap();
const coloredLimit=96;
const boxWeight=(x,y,cx,cy,rx,ry)=>Math.max(0,Math.min(1,2-2*Math.hypot((x-cx)/rx,(y-cy)/ry)));
const mix=(a,b,t)=>a+(b-a)*t;
const rimPadding=11, rimWidth=width+2*rimPadding, rimHeight=height+2*rimPadding;
export function heroWeaponLight(role,column,row=role.row){
  return (role.id==='knight'&&row===0?towerKnightWeapons:weaponRegions[role.id])?.[column];
}

function echoFor(cel){
  if(!cel.echo){
    cel.echo=offscreenSurface(width,height);
    cel.echo.getContext('2d').putImageData(cel.source,0,0);
  }
  return cel.echo;
}

function originalCel(atlas,row,column,cache){
  const key=row+'/'+column;
  if(cache.original.has(key))return cache.original.get(key);
  const context=cache.reader;
  context.clearRect(0,0,width,height);
  context.drawImage(atlas,column*width,row*height,width,height,0,0,width,height);
  const source=context.getImageData(0,0,width,height);
  const entry={source};
  cache.original.set(key,entry);
  return entry;
}

function paletteFor(tier,role,layer){
  const palette=palettes[tier];
  if(!palette)return null;
  if(layer===1&&role==='taoist')return {color:taoistRobe[tier],strength:palette.strength+.06,
    darkFabric:tier>=4 ? .66 : 1};
  const tone=layer===3?palette.color:palette.color.map((channel,index)=>mix(channel,archetypeHue[role][index],.35));
  return {color:tone,strength:palette.strength,darkFabric:1};
}

function weaponWeight(x,y,[ax,ay,bx,by,radius]){
  const dx=bx-ax,dy=by-ay;
  const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1)));
  return Math.max(0,Math.min(1,2-2*Math.hypot(x-ax-dx*t,y-ay-dy*t)/radius));
}

function rimDistance(cel){
  const mask=new Uint8Array(rimWidth*rimHeight),distance=new Float32Array(mask.length);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)
    mask[(y+rimPadding)*rimWidth+x+rimPadding]=cel.source.data[(y*width+x)*4+3];
  for(let i=0;i<mask.length;i++)distance[i]=mask[i]>=96?(255-mask[i])/320:rimPadding+1;
  // Two passes approximate distance to the nearest authored opaque pixel.
  for(let y=1;y<rimHeight-1;y++)for(let x=1;x<rimWidth-1;x++){
    const i=y*rimWidth+x,prev=i-rimWidth;
    distance[i]=Math.min(distance[i],distance[i-1]+1,distance[prev]+1,distance[prev-1]+1.414,distance[prev+1]+1.414);
  }
  for(let y=rimHeight-2;y>0;y--)for(let x=rimWidth-2;x>0;x--){
    const i=y*rimWidth+x,next=i+rimWidth;
    distance[i]=Math.min(distance[i],distance[i+1]+1,distance[next]+1,distance[next-1]+1.414,distance[next+1]+1.414);
  }
  return {mask,distance};
}

function glowFor(cel,tone){
  const {mask,distance}=cel.edge??=rimDistance(cel);
  function layer(rgb,reach,gain,spread){
    const image=offscreenSurface(rimWidth,rimHeight),context=image.getContext('2d');
    const pixels=context.createImageData(rimWidth,rimHeight);
    for(let i=0;i<mask.length;i++){
      const d=distance[i];
      if(mask[i]||d>=reach)continue;
      const k=i*4;
      pixels.data[k]=rgb[0];pixels.data[k+1]=rgb[1];pixels.data[k+2]=rgb[2];
      pixels.data[k+3]=255*gain*(1-d/reach)**spread;
    }
    context.putImageData(pixels,0,0);
    return image;
  }
  return {inner:layer(tone.edge,2.9,.76,.88),outer:layer(tone.halo,10.4,.49,2)};
}

export function getHeroPaletteCel(atlas,role,column,appearance,route,rage=null,row=role.row){
  const demon=role.id==='samurai'&&row!==role.row;
  const tower=role.id==='knight'&&row===0;
  if(!anchors[role.id]||typeof document==='undefined')return null;
  const {head,body,feet,main}=appearance??{};
  const tiers=[head,body,feet,main].map(part=>palettes[part?.tier]?part.tier:0);
  if(!route&&!rage&&!tiers.some(Boolean))return null;
  let cache=atlasCache.get(atlas);
  if(!cache){
    cache={original:new Map(),colored:new Map(),reader:offscreenSurface(width,height).getContext('2d',{willReadFrequently:true})};
    atlasCache.set(atlas,cache);
  }
  const cacheKey=[role.id,row,column,route??(rage?'rage':tiers.join('.')),rage?.style??''].join('/');
  if(cache.colored.has(cacheKey)){
    const entry=cache.colored.get(cacheKey);
    cache.colored.delete(cacheKey);cache.colored.set(cacheKey,entry);
    return entry;
  }
  const cel=originalCel(atlas,row,column,cache);
  const mythic=route?(appearance?.mythicLight??mythicLightStyle(role,route)):null;
  const glowTone=rage?.palette?{halo:rage.palette[1],edge:rage.palette[2]}:mythic;
  if(glowTone){
    // Transformation color belongs to the emitted light. Keep the body on the original atlas.
    const entry={image:null,echo:echoFor(cel),rim:glowFor(cel,glowTone)};
    rememberPalette(cache,cacheKey,entry);
    return entry;
  }
  const image=offscreenSurface(width,height),context=image.getContext('2d');
  const pixels=context.createImageData(width,height);
  pixels.data.set(cel.source.data);
  const [headTone,bodyTone,feetTone,weaponTone]=tiers.map((tier,i)=>paletteFor(tier,role.id,i));
  const [hx,hy,hipX,hipY]=(demon?samuraiPaletteAnchors:tower?towerKnightAnchors:anchors[role.id])[column];
  const shoulder=(hx+hipX)*.5;
  const blade=demon?null:heroWeaponLight(role,column,row),stride=(demon||tower)?10:column%3===2?8:5;
  for(let i=0;i<pixels.data.length;i+=4){
    if(!pixels.data[i+3])continue;
    const pixel=i/4,x=pixel%width-width/2,y=Math.floor(pixel/width)-pivot;
    const r=pixels.data[i],g=pixels.data[i+1],b=pixels.data[i+2];
    // Preserve the Hannya mask, hair and topknot when changing armor tier.
    if(demon&&y<-63||tower&&y<-64||role.id!=='knight'&&y>=hy-3&&y<=hy+8&&Math.abs(x-hx)<5)continue;
    const steel=weaponTone&&blade?weaponWeight(x+width/2,y+pivot,blade):0;
    const skin=r>=132&&r>g*1.22&&g>b*1.2&&Math.abs(x-shoulder)>(role.id==='berserker'?6:13)&&
      y>hy+8&&y<hipY+6;
    if(skin&&steel<.55)continue;
    const valueAt=(r*.2126+g*.7152+b*.0722)/255;
    const crown=headTone?boxWeight(x,y,hx,hy-4,8,8):0;
    const tunic=bodyTone?boxWeight(x,y,shoulder,hipY-1,16,28):0;
    const shoe=feetTone?Math.max(boxWeight(x,y,hipX-stride,-5,5,8),boxWeight(x,y,hipX+stride,-5,5,8)):0;
    const weight=Math.max(crown,tunic,shoe,steel);
    if(!weight)continue;
    const tone=weight===steel?weaponTone:weight===crown?headTone:weight===shoe?feetTone:bodyTone;
    const strength=tone.strength*weight*(.72+.28*valueAt);
    const value=weight===steel?Math.min(1,valueAt*1.06):
      valueAt*mix(tone.darkFabric,1,Math.min(1,valueAt*valueAt*2.7));
    for(let channel=0;channel<3;channel++){
      const color=tone.color[channel];
      const tinted=value<.5?color*value*2:mix(color,255,value*2-1);
      pixels.data[i+channel]=Math.round(mix(pixels.data[i+channel],tinted,strength));
    }
  }
  context.putImageData(pixels,0,0);
  const entry={image};
  rememberPalette(cache,cacheKey,entry);
  return entry;
}

function rememberPalette(cache,key,entry){
  cache.colored.set(key,entry);
  if(cache.colored.size>coloredLimit)cache.colored.delete(cache.colored.keys().next().value);
}

export function paintHeroRim(ctx,rim,size,now,reduced){
  if(!rim)return;
  const x=-rimWidth*size/2,y=-(pivot+rimPadding)*size,w=rimWidth*size,h=rimHeight*size;
  ctx.save();ctx.globalCompositeOperation='lighter';
  const alpha=ctx.globalAlpha;
  ctx.globalAlpha=alpha*(reduced?.55:.59+Math.sin(now/470)*.25);
  ctx.drawImage(rim.outer,x,y,w,h);
  ctx.globalAlpha=alpha*(reduced?.82:.79+Math.sin(now/310+.65)*.20);
  ctx.drawImage(rim.inner,x,y,w,h);
  ctx.restore();
}

const forgedFinishes={
  greatsword:['#18202a','#4a5965','#9db0bc','#202a36','#273441','#526673','#a5f0dd'],
  berserker:['#19191f','#3f4048','#a6a7ad','#593734','#98836f','#e1bb82','#ff8853'],
  mage:['#10182f','#2a416c','#6a8fb8','#162751','#294c89','#8299d1','#8edfff'],
  priest:['#776b62','#b8b0a3','#fff0d7','#81776d','#c2b7a4','#f4ebd9','#f6cb75'],
  archer:['#272820','#634b36','#a48253','#132c27','#30604b','#82a474','#9beca8'],
  ninja:['#161521','#373144','#71627e','#222031','#37314b','#765787','#b59af3'],
  alchemist:['#342623','#745337','#c09560','#382d26','#6b4836','#b28361','#f1c668'],
};

export function reforgedHeroPalette(id,appearance,rage){
  const colors=forgedFinishes[id];
  if(!colors)return null;
  const [dark,metal,edge,shade,cloth,thread,emission]=colors;
  const tier=Math.min(6,Math.max(0,appearance?.body?.tier??0,appearance?.head?.tier??0,appearance?.feet?.tier??0));
  const route=appearance?.polymorph?.route;
  const trim=appearance?.body?.trim??(route==='pvp'?'#d089f4':tier>=5?'#f8d293':tier>=3?'#cadde4':edge);
  return {dark,metal:appearance?.body?.metal??metal,edge,shade,cloth:appearance?.body?.cloth??cloth,thread,trim,
    glow:rage?.color??appearance?.main?.glow?.color??emission};
}
