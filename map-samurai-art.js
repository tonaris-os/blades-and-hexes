import { additive,crescentRibbon,drawSprite,glow,lowPowerEffects,path,TAU } from './map-vfx-drawing.js';
import { paintDemonKatana } from './map-gait-weapons.js';

export const samuraiScarlet='#f94b67';
export const samuraiViolet='#963fb7';

// Hand and Hannya face positions, relative to the foot pivot, clockwise from screen east.
const poses=[
  [8,-44,8,-69],[7,-43,6,-69],[5,-42,0,-68],[7,-42,-3,-69],
  [-5,-43,-5,-69],[-9,-41,-6,-69],[-11,-41,0,-69],[7,-46,13,-70],
];
export const samuraiPaletteAnchors=poses.map(([, , x,y])=>[x,y,0,-39]);
const scarfTips=[[-10,-51,-1],[-14,-54,-1],[-15,-56,-1],null,[15,-52,1],[16,-54,1],[15,-56,1],[-11,-54,-1]];
export const samuraiDirection=facing=>Math.round(facing/8+8)%8;

export function paintBloodSakura(ctx,x,y,phase,count){
  ctx.save();
  for(let i=0;i<count;i++){
    const t=(phase+i/count)%1, drift=Math.sin(i*2.4+t*5);
    ctx.save();ctx.translate(x+drift*(5+t*22),y-12*Math.sin(t*Math.PI)+t*26);
    ctx.rotate(t*5+i);ctx.globalAlpha*=.78*(1-t);
    ctx.fillStyle=i%2?'#f06d90':'#ab2249';
    ctx.beginPath();ctx.moveTo(-2.8,0);
    ctx.bezierCurveTo(-2,-2.5,1.6,-2.2,2.6,-.55);
    ctx.lineTo(1.3,0);ctx.lineTo(2.6,.65);
    ctx.bezierCurveTo(.7,2.1,-1.9,1.8,-2.8,0);ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

export function paintDemonSlash(ctx,x,y,angle,radius,sweep,width,phase,reduced=false){
  crescentRibbon(ctx,x,y,angle,radius,sweep,'#260c2b',width*1.36,false,phase);
  crescentRibbon(ctx,x,y,angle+.16,radius*.90,sweep,samuraiViolet,width*.94,false,phase);
  crescentRibbon(ctx,x,y,angle,radius,sweep,samuraiScarlet,width*.58,false,phase);
  ctx.save();ctx.globalAlpha*=.8;
  crescentRibbon(ctx,x,y,angle,radius,sweep,'#ff7896',width*.25,false,phase);
  ctx.restore();
  if(!reduced)paintBloodSakura(ctx,x+Math.cos(angle)*radius*.69,y+Math.sin(angle)*radius*.5,phase,4);
}

function paintBladeEmbers(ctx,x,y,time,awakened,reduced,scale=1){
  const count=reduced?2:awakened?8:5;
  for(let i=0;i<count;i++){
    const t=(time/620+i/count)%1, direction=i*2.4;
    const px=x+Math.sin(direction+t*4)*(2+t*5)*scale, py=y-t*(17+i%3*3)*scale;
    const color=i%2===0?samuraiScarlet:samuraiViolet;
    ctx.save();ctx.globalAlpha*=(1-t)*.76;
    if(!reduced)additive(ctx,c=>glow(c,px,py,4.4*scale,color,.40));
    path(ctx,[[px-1.2*scale,py+2*scale],[px+.5*scale,py-3.4*scale],[px+1.4*scale,py+.3*scale]],null,0,color);
    ctx.restore();
  }
}

function paintScarf(ctx,heading,phase,action){
  const tip=scarfTips[heading];
  if(!tip)return;
  const [x,y,side]=tip;
  const lift=Math.sin(phase)*(action==='idle'?1.9:4.2);
  ctx.save();ctx.translate(x,y);
  ctx.beginPath();ctx.moveTo(-2*side,-4);
  ctx.bezierCurveTo(side*1,-2,side*4,lift-3,side*9,lift+1);
  ctx.lineTo(side*6,lift+2.6);ctx.lineTo(side*7,lift+5);
  ctx.quadraticCurveTo(side*1,3,-2*side,-.2);ctx.closePath();
  ctx.fillStyle='#4c222b';ctx.fill();
  ctx.beginPath();ctx.moveTo(-2*side,-3);ctx.quadraticCurveTo(side*5,lift-2,side*9,lift+1);
  ctx.strokeStyle='#8c4550';ctx.lineWidth=.65;ctx.stroke();
  ctx.restore();
}

function paintAwakenedMask(ctx,heading,intensity){
  const [,,x,y]=poses[heading];
  const rear=heading===6, away=heading===5||heading===7, profile=heading===0||heading===4;
  const flip=heading>=3&&heading<=5?-1:1;
  ctx.save();ctx.translate(x,y);ctx.scale(flip,1);ctx.globalAlpha*=intensity;
  for(const side of [-1,1]){
    if((profile||away)&&side<0)continue;
    ctx.beginPath();ctx.moveTo(side*2.5,-5);
    ctx.quadraticCurveTo(side*8.5,-7,side*8,-14);
    ctx.quadraticCurveTo(side*5.5,-10,side*1,-8);
    ctx.closePath();ctx.fillStyle='#a82744';ctx.fill();ctx.strokeStyle='#f16f65';ctx.lineWidth=.65;ctx.stroke();
  }
  if(!rear){
    const width=profile?3:4.3;
    path(ctx,[[-width,-4],[0,-5],[width,-3],[width-1,2],[1,5],[-width+1,3],[-width,-4]],'#d65b59',.72,'#741128');
    path(ctx,[[-width+1,-1],[-.6,.2]],'#ffbd6c',.85);
    if(!profile&&!away)path(ctx,[[.9,.1],[width-1,-1]],'#ffbd6c',.85);
    path(ctx,[[-2,2],[-.6,3.8],[1.5,2]],'#ffe1aa',.72);
  }
  ctx.restore();
}

export function paintSamuraiCel(ctx,{sheet,column,sourceX,size,action,frame,gait,flash,time,reduced,intensity,finish,effects,embers}){
  const low=reduced||lowPowerEffects(ctx);
  const [handX,handY]=poses[column], clock=time||frame*94;
  const phase=gait?.phase??frame*Math.PI/3;
  const walking=action==='walk';
  const stride=walking?Math.sin(phase)*(gait?.amp??.85):0;
  const draw=action==='attack'||action==='skill';
  const swing=Math.min(1,frame/(action==='attack'?4:5));
  const heading=column*TAU/8;
  const side=column>=3&&column<=5?-1:1;
  const hand={x:handX+Math.cos(heading)*Math.sin(swing*Math.PI)*7,
    y:handY+(draw?-Math.sin(swing*Math.PI)*7:stride*1.4)};
  const angle=heading+(draw?(swing-.52)*2.65*side:0);
  const length=47;
  const tip={x:hand.x+Math.cos(angle)*length,y:hand.y+Math.sin(angle)*length};
  const rear=column>=5;
  const seam={x:handX+Math.cos(heading)*3,y:handY+1};
  function bladeLayer(){
    if(!draw)return;
    ctx.save();ctx.scale(size,size);paintDemonKatana(ctx,hand,tip,finish);ctx.restore();
  }
  if(embers){
    ctx.save();ctx.scale(size,size);
    if(!low)paintScarf(ctx,column,clock/175+phase,action);
    paintBladeEmbers(ctx,draw?tip.x:seam.x,draw?tip.y:seam.y,clock,intensity>0,low);
    ctx.restore();
  }
  if(rear)bladeLayer();
  if(walking&&Math.abs(stride)>.04&&!reduced){
    // Offset each visible shin under the stationary pleated hakama hem.
    const split=72, upper=83;
    for(const leg of [-1,1]){
      const dx=leg<0?0:split, lift=Math.max(0,leg*stride)*2;
      drawSprite(ctx,sheet,flash,sourceX+dx,upper,split,112-upper,
        (dx-split+stride*leg*1.45)*size,(upper-100-lift)*size,split*size,(112-upper)*size);
    }
    drawSprite(ctx,sheet,flash,sourceX,0,144,upper+1,-split*size,-100*size,144*size,(upper+1)*size);
  }else drawSprite(ctx,sheet,flash,sourceX,0,144,112,-72*size,-100*size,144*size,112*size);
  if(!draw&&embers){
    const glint=.65+Math.sin(clock/220)*.19;
    ctx.save();ctx.scale(size,size);ctx.globalAlpha*=glint;
    path(ctx,[[seam.x-2,seam.y-.5],[seam.x+1.3,seam.y+1.25]],samuraiViolet,1.65);
    path(ctx,[[seam.x-2,seam.y-.6],[seam.x+.45,seam.y+.54]],samuraiScarlet,.78);
    ctx.restore();
  }
  if(intensity&&effects){
    ctx.save();ctx.scale(size,size);paintAwakenedMask(ctx,column,intensity);ctx.restore();
  }
  if(!rear)bladeLayer();
}
