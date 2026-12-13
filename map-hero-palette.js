import { offscreenSurface } from './map-render-viewport.js';

const padding=8;
const tones=[null,[151,152,143],[184,142,99],[139,171,205],[177,131,202],[228,184,108]];
const atlases=new WeakMap();

export function getHeroPaletteCel(atlas,role,{column,row},appearance,mythic,rage,{width,height,anchor}){
  const tiers=['head','body','feet'].map(slot=>appearance?.[slot]?.tier??0);
  const halo=rage?.palette?.[1]??mythic?.halo;
  const edge=rage?.palette?.[2]??mythic?.edge;
  if(!halo&&!tiers.some(tier=>tones[tier]))return null;
  let cache=atlases.get(atlas);
  if(!cache){cache=new Map();atlases.set(atlas,cache);}
  const key=[role.id,column,row,...tiers,halo,edge].join('/');
  if(cache.has(key))return cache.get(key);
  const image=offscreenSurface(width,height),ctx=image.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(atlas,column*width,row*height,width,height,0,0,width,height);
  let tinted=null,rim=null;
  if(tiers.some(tier=>tones[tier])){
    const pixels=ctx.getImageData(0,0,width,height);
    const left=(width-108)/2+20,right=left+68,top=anchor-99;
    for(let y=top;y<top+112;y++){
      const tier=tiers[y<top+32?0:y<top+76?1:2],tone=tones[tier];
      if(!tone)continue;
      for(let x=left;x<right;x++){
        const i=(y*width+x)*4;
        if(!pixels.data[i+3])continue;
        const [r,g,b]=pixels.data.subarray(i,i+3);
        // Keep facial highlights, fabric hue accents and blade glows intact.
        if(r>g*1.18&&g>b*1.16||Math.max(r,g,b)-Math.min(r,g,b)>52)continue;
        const strength=(.05+.018*tier)*Math.min(1,(x-left)/8,(right-x)/8);
        for(let channel=0;channel<3;channel++)
          pixels.data[i+channel]+=(tone[channel]-pixels.data[i+channel])*strength;
      }
    }
    ctx.putImageData(pixels,0,0);
    tinted=image;
  }
  if(halo){
    const output=offscreenSurface(width+padding*2,height+padding*2),glow=output.getContext('2d');
    const stamp=(color,blur)=>{
      glow.save();
      glow.shadowColor='rgb('+color.join(',')+')';glow.shadowBlur=blur;
      glow.drawImage(image,padding,padding);
      glow.restore();
    };
    stamp(halo,11);
    if(edge)stamp(edge,3);
    glow.globalCompositeOperation='destination-out';
    glow.drawImage(image,padding,padding);
    rim=output;
  }
  const result={image:tinted,rim};
  if(cache.size>=56)cache.delete(cache.keys().next().value);
  cache.set(key,result);
  return result;
}

export function paintHeroRim(ctx,rim,size,time,reduced,{width,height,anchor}){
  if(!rim)return;
  ctx.save();
  ctx.globalAlpha*=reduced?.8:.83+.12*Math.sin(time/270);
  ctx.drawImage(rim,-(width/2+padding)*size,-(anchor+padding)*size,
    (width+padding*2)*size,(height+padding*2)*size);
  ctx.restore();
}
