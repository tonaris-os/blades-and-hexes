import { paintSunlitSprite } from './map-post-processing.js';
import { offscreenSurface } from './map-render-viewport.js';

export const sceneCell=192;
export const sceneSpriteNames=Object.freeze([
  'bamboo','torii','megalith','pyramid','pantheon-altar','shrine','chain','crystal',
  'lantern','research-lab','forge','torch','wreck','boat','colonnade','obelisk',
  'cathedral','east-shrine','abbey','sun-temple','anubis','outcast','black-altar','portal',
  'wagon-reference','ship','airship','smuggler','dock','air-tower','signpost','chest',
  'sea-island','sky-island','summit','cloud','wagon-east','wagon-southeast','wagon-south','wagon-northeast',
  'wagon-north','wheel','deck-planks','deck-stone','mast','dark-mast','air-rail','bow-rail','wake','ocean',
]);
const frames=new Map(sceneSpriteNames.map((name,index)=>[name,index]));
const columns=8,tiles=new Map();
let atlas,loading,shadow;

export function loadSceneSprites(source='./world-scene-atlas.webp'){
  if(loading)return loading;
  const image=new Image();
  image.src=source;
  loading=image.decode().then(()=>{
    if(image.naturalWidth!==columns*sceneCell||image.naturalHeight!==Math.ceil(frames.size/columns)*sceneCell)
      throw new Error('Unexpected world scene atlas dimensions');
    atlas=image;
  });
  return loading;
}

export function sceneFrame(name){
  const index=frames.get(name);
  if(!atlas||index===undefined)return null;
  return {image:atlas,sx:index%columns*sceneCell,sy:Math.floor(index/columns)*sceneCell};
}

export function paintSceneSprite(ctx,name,x,y,width,height=width,{flip=false,smooth=false,sunlit=false}={}){
  const frame=sceneFrame(name);
  if(!frame)return false;
  ctx.save();
  ctx.translate(x,y);
  if(flip)ctx.scale(-1,1);
  ctx.imageSmoothingEnabled=smooth;
  const drawing=[frame.image,frame.sx,frame.sy,sceneCell,sceneCell,-width/2,-height*183/192,width,height];
  if(sunlit)paintSunlitSprite(ctx,...drawing,flip);
  else ctx.drawImage(...drawing);
  ctx.restore();
  return true;
}

export function paintSceneShadow(ctx,x,y,width,opacity=.75,height=width/2){
  if(!shadow){
    shadow=offscreenSurface(64,32);
    const c=shadow.getContext('2d');
    c.scale(1,.5);
    const spread=c.createRadialGradient(32,32,0,32,32,32);
    spread.addColorStop(0,'#14102176');spread.addColorStop(.58,'#14102140');spread.addColorStop(1,'#14102100');
    c.fillStyle=spread;c.fillRect(0,0,64,64);
    const contact=c.createRadialGradient(32,34,1,32,34,21);
    contact.addColorStop(0,'#09070bdc');contact.addColorStop(.35,'#09070bac');contact.addColorStop(1,'#09070b00');
    c.fillStyle=contact;c.fillRect(0,0,64,64);
  }
  ctx.save();
  ctx.globalAlpha*=opacity;
  ctx.drawImage(shadow,x-width/2,y-height/2,width,height);
  ctx.restore();
}

export function paintSceneTile(ctx,name,x,y,variant){
  const key=name+'/'+variant;
  let tile=tiles.get(key);
  if(!tile){
    const frame=sceneFrame(name);
    if(!frame)return;
    tile=offscreenSurface(50,26);
    const c=tile.getContext('2d');
    c.setTransform(24.5,-12.25,24.5,12.25,.5,13);
    const width=sceneCell/2;
    c.drawImage(frame.image,frame.sx+(variant%2)*width,frame.sy+Math.floor(variant/2)*width,width,width,0,0,1,1);
    tiles.set(key,tile);
  }
  ctx.drawImage(tile,x-25,y-13);
}
