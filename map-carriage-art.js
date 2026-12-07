import { paintSceneShadow,paintSceneSprite,sceneCell,sceneFrame } from './map-scene-sprites.js';

const views=['east','southeast','south','northeast','north'];
const sectors=[0,1,2,1,0,3,4,3];
const mirrored=new Set([3,4,5]);
const widths=[145,129,118,124,104];
const heights=[105,124,119,128,117];
const wheelCenters={
  east:[[38,154,39],[103,163,26]],
  southeast:[[34,100,31],[86,132,26]],
  northeast:[[68,157,27]],
};

export function paintCarriagePost(c,x,y){
  paintSceneShadow(c,x,y,32);
  paintSceneSprite(c,'signpost',x,y+3,52,54);
  c.save();
  c.font='bold 10px sans-serif';c.textAlign='center';c.fillStyle='#f3deb0';
  c.fillText('驛站',x,y-52);
  c.restore();
}

function paintWheel(c,wheel,width,height,[x,y,diameter],travelled){
  c.save();
  c.translate((x-96)*width/sceneCell,(y-183)*height/sceneCell);
  c.scale(diameter*width/sceneCell,diameter*height/sceneCell);
  c.rotate(travelled*1.22);
  c.drawImage(wheel.image,wheel.sx+5,wheel.sy+5,182,182,-.5,-.5,1,1);
  c.restore();
}

export function paintCarriage(c,x,y,{facing=28,now=0,moving=false,travelled=0,alert=false,hp=1,damaged=false}={}){
  const direction=(Math.round(facing/4)%8+8)%8,view=sectors[direction],name=views[view];
  const width=widths[view],height=heights[view];
  const bob=moving&&now?Math.sin(travelled*8.4)*1.6:0;
  paintSceneShadow(c,x,y,width*.7);
  c.save();c.translate(x,y+5+bob);
  if(mirrored.has(direction))c.scale(-1,1);
  if(damaged)c.filter='saturate(.68) brightness(.77)';
  paintSceneSprite(c,'wagon-'+name,0,0,width,height);
  if(moving&&now){
    const wheel=sceneFrame('wheel');
    if(wheel)for(const center of wheelCenters[name]??[])paintWheel(c,wheel,width,height,center,travelled);
  }
  c.restore();
  if(alert){
    c.save();c.translate(x,y);
    c.fillStyle='#352123';c.fillRect(-30,-height*.83-8,60,6);
    c.fillStyle='#f47762';c.fillRect(-29,-height*.83-7,58*Math.max(0,Math.min(1,hp)),4);
    c.restore();
  }
}

