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

export function paintSceneSprite(ctx,name,x,y,width,height=width,{flip=false,smooth=false}={}){
  const frame=sceneFrame(name);
  if(!frame)return false;
  ctx.save();
  ctx.translate(x,y);
  if(flip)ctx.scale(-1,1);
  ctx.imageSmoothingEnabled=smooth;
  ctx.drawImage(frame.image,frame.sx,frame.sy,sceneCell,sceneCell,-width/2,-height*183/192,width,height);
  ctx.restore();
  return true;
}

export function paintSceneShadow(ctx,x,y,width,opacity=.75){
  if(!shadow){
    shadow=offscreenSurface(64,32);
    const c=shadow.getContext('2d');
    c.scale(1,.5);
    const gradient=c.createRadialGradient(32,32,2,32,32,32);
    gradient.addColorStop(0,'#090813df');
    gradient.addColorStop(.5,'#15111baa');
    gradient.addColorStop(1,'#15111b00');
    c.fillStyle=gradient;
    c.fillRect(0,0,64,64);
  }
  ctx.save();
  ctx.globalAlpha*=opacity;
  ctx.drawImage(shadow,x-width/2,y-width/4,width,width/2);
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
