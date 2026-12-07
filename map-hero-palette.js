import { offscreenSurface } from './map-render-viewport.js';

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
const mythicColors={
  pve:{cloth:[[27,22,18],[218,194,150],[255,255,249]],weapon:[[37,27,19],[224,174,84],[255,251,218]],
    pivot:.32,edge:[255,242,195],halo:[242,154,38]},
  pvp:{cloth:[[12,9,20],[111,25,51],[242,116,146]],weapon:[[23,12,29],[139,46,151],[250,175,232]],
    pivot:.53,edge:[252,113,180],halo:[143,45,238]},
};
const atlasCache=new WeakMap();
const coloredLimit=96;
const boxWeight=(x,y,cx,cy,rx,ry)=>Math.max(0,Math.min(1,2-2*Math.hypot((x-cx)/rx,(y-cy)/ry)));
const mix=(a,b,t)=>a+(b-a)*t;
const rimPadding=6, rimWidth=width+2*rimPadding, rimHeight=height+2*rimPadding;

function originalCel(atlas,role,column,cache){
  const key=role.id+'/'+column;
  if(cache.original.has(key))return cache.original.get(key);
  const context=cache.reader;
  context.clearRect(0,0,width,height);
  context.drawImage(atlas,column*width,role.row*height,width,height,0,0,width,height);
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
  const image=offscreenSurface(rimWidth,rimHeight),context=image.getContext('2d');
  const pixels=context.createImageData(rimWidth,rimHeight);
  for(let i=0;i<mask.length;i++){
    const d=distance[i];
    if(mask[i]||d>=5.6)continue;
    const inner=Math.max(0,Math.min(1,(3.2-d)/2));
    const falloff=Math.max(0,1-d/5.6);
    for(let c=0;c<3;c++)pixels.data[i*4+c]=Math.round(mix(tone.halo[c],tone.edge[c],inner));
    pixels.data[i*4+3]=Math.round(255*(inner*.66+falloff*falloff*.38));
  }
  context.putImageData(pixels,0,0);
  return image;
}

export function getHeroPaletteCel(atlas,role,column,appearance,route,rage=null){
  if(!anchors[role.id]||!appearance||typeof document==='undefined')return null;
  const {head,body,feet,main}=appearance;
  const tiers=[head,body,feet,main].map(part=>palettes[part?.tier]?part.tier:0);
  if(!route&&!rage&&!tiers.some(Boolean))return null;
  let cache=atlasCache.get(atlas);
  if(!cache){
    cache={original:new Map(),colored:new Map(),reader:offscreenSurface(width,height).getContext('2d',{willReadFrequently:true})};
    atlasCache.set(atlas,cache);
  }
  const cacheKey=[role.id,column,route??tiers.join('.'),rage?.style??''].join('/');
  if(cache.colored.has(cacheKey)){
    const entry=cache.colored.get(cacheKey);
    cache.colored.delete(cacheKey);cache.colored.set(cacheKey,entry);
    return entry;
  }
  const cel=originalCel(atlas,role,column,cache), mythic=mythicColors[route];
  const image=offscreenSurface(width,height),context=image.getContext('2d');
  const pixels=context.createImageData(width,height);
  pixels.data.set(cel.source.data);
  const [headTone,bodyTone,feetTone,weaponTone]=tiers.map((tier,i)=>paletteFor(tier,role.id,i));
  const [hx,hy,hipX,hipY]=anchors[role.id][column];
  const shoulder=(hx+hipX)*.5;
  const blade=weaponRegions[role.id][column],stride=column%3===2?8:5;
  for(let i=0;i<pixels.data.length;i+=4){
    if(!pixels.data[i+3])continue;
    const pixel=i/4,x=pixel%width-width/2,y=Math.floor(pixel/width)-pivot;
    const r=pixels.data[i],g=pixels.data[i+1],b=pixels.data[i+2];
    // The face and hands stay unchanged, including warm, antialiased skin pixels.
    if(role.id!=='knight'&&y>=hy-3&&y<=hy+8&&Math.abs(x-hx)<5)continue;
    const steel=weaponTone||mythic?weaponWeight(x+width/2,y+pivot,blade):0;
    const skin=r>=132&&r>g*1.22&&g>b*1.2&&Math.abs(x-shoulder)>(role.id==='berserker'?6:13)&&
      y>hy+8&&y<hipY+6;
    if(skin&&steel<.55)continue;
    const luminance=(r*.2126+g*.7152+b*.0722)/255;
    if(mythic){
      const level=Math.pow(luminance,route==='pve' ? .72 : .89);
      const ramp=steel>.35?mythic.weapon:mythic.cloth;
      const band=level<mythic.pivot?0:1;
      const progress=band?(level-mythic.pivot)/(1-mythic.pivot):level/mythic.pivot;
      for(let channel=0;channel<3;channel++)
        pixels.data[i+channel]=Math.round(mix(pixels.data[i+channel],mix(ramp[band][channel],ramp[band+1][channel],progress),.94));
      continue;
    }
    const crown=headTone?boxWeight(x,y,hx,hy-4,8,8):0;
    const tunic=bodyTone?boxWeight(x,y,shoulder,hipY-1,16,28):0;
    const shoe=feetTone?Math.max(boxWeight(x,y,hipX-stride,-5,5,8),boxWeight(x,y,hipX+stride,-5,5,8)):0;
    const weight=Math.max(crown,tunic,shoe,steel);
    if(!weight)continue;
    const tone=weight===steel?weaponTone:weight===crown?headTone:weight===shoe?feetTone:bodyTone;
    const strength=tone.strength*weight*(.72+.28*luminance);
    const value=weight===steel?Math.min(1,luminance*1.06):
      luminance*mix(tone.darkFabric,1,Math.min(1,luminance*luminance*2.7));
    for(let channel=0;channel<3;channel++){
      const color=tone.color[channel];
      const tinted=value<.5?color*value*2:mix(color,255,value*2-1);
      pixels.data[i+channel]=Math.round(mix(pixels.data[i+channel],tinted,strength));
    }
  }
  if(rage?.palette){
    const ramps=rage.palette;
    for(let i=0;i<pixels.data.length;i+=4){
      if(!pixels.data[i+3])continue;
      const level=(pixels.data[i]*.2126+pixels.data[i+1]*.7152+pixels.data[i+2]*.0722)/255;
      const band=level<.46?0:1;
      const progress=band?(level-.46)/.54:level/.46;
      // Preserve the underlying gear palette while adding the class awakening colors.
      for(let channel=0;channel<3;channel++){
        const tint=mix(ramps[band][channel],ramps[band+1][channel],progress);
        pixels.data[i+channel]=Math.round(mix(pixels.data[i+channel],tint,.72));
      }
    }
  }
  context.putImageData(pixels,0,0);
  const rimTone=rage?.palette?{halo:rage.palette[1],edge:rage.palette[2]}:mythic;
  const entry={image,rim:rimTone?glowFor(cel,rimTone):null};
  cache.colored.set(cacheKey,entry);
  if(cache.colored.size>coloredLimit)cache.colored.delete(cache.colored.keys().next().value);
  return entry;
}

export function paintHeroRim(ctx,rim,size,now,reduced){
  ctx.save();ctx.globalCompositeOperation='lighter';
  ctx.globalAlpha*=reduced ? .84 : .80+Math.sin(now/330)*.19;
  ctx.drawImage(rim,-rimWidth*size/2,-(pivot+rimPadding)*size,rimWidth*size,rimHeight*size);
  ctx.restore();
}
