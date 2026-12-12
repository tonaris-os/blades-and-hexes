import { additive,circle,crescentRibbon,drawSprite,glow,lowPowerEffects,path,TAU } from './map-vfx-drawing.js';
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


export function paintShuraSigil(ctx,x,y,time,reduced=false,size=1){
  const quiet=reduced||lowPowerEffects(ctx);
  ctx.save();ctx.translate(x,y);ctx.scale(size,size*.46);
  ctx.globalAlpha*=.78;ctx.rotate(quiet?0:time/3400);
  circle(ctx,0,0,43,'#a64e40',1.2);
  circle(ctx,0,0,36,'#e0a86c',1);
  circle(ctx,0,0,25,'#8f3c58',1.1);
  for(let i=0;i<8;i++){
    const a=i*TAU/8;
    ctx.save();ctx.rotate(a);
    path(ctx,[[0,-41],[-4,-36],[0,-28],[4,-36]],'#d19e62',.95,i%2?'#5f182a':'#401c4e');
    path(ctx,[[-6,-33],[-2,-31],[-5,-28]],i%2?'#fa645f':'#bb79df',1.1);
    ctx.restore();
  }
  ctx.rotate(quiet?Math.PI*.2:-time/4100);
  for(const side of [-1,1])path(ctx,[[-14*side,-13],[-7*side,-8],[11*side,12],[3*side,1]],
    side>0?'#f47772':'#b678de',1.25);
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

function paintBladeEmbers(ctx,x,y,time,awakened,reduced,color){
  const count=reduced?1:awakened?5:3;
  const scale=.88;
  for(let i=0;i<count;i++){
    const t=(time/620+i/count)%1, direction=i*2.4;
    const px=x+Math.sin(direction+t*4)*(2+t*5)*scale, py=y-t*(17+i%3*3)*scale;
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

function paintShuraEyes(c,column,intensity,low){
  if(column>=5)return;
  const [,,x,y]=poses[column];
  const both=column===1||column===2||column===3;
  c.save();c.globalAlpha*=intensity;
  if(!low)glow(c,x,y,6.5,'#f02d51',.47);
  path(c,both?[[x-3.4,y-.2],[x-.8,y+.4]]:[[x-1.2,y],[x+1.3,y-.4]],'#ff3b5c',1.1);
  if(both)path(c,[[x+.9,y+.4],[x+3.6,y-.3]],'#ff8190',1.1);
  c.restore();
}

const hakamaSeams=[-3,-3,-1,4,5,3,0,2];
const footAnchors=[[-9,8],[-16,10],[-16,14],[-14,16],[-12,13],[-13,13],[-14,15],[-7,11]];

export function samuraiFootPose(column,phase,amp){
  const angle=column*TAU/8, dx=Math.cos(angle), dy=Math.sin(angle);
  return [-1,1].map((side,index)=>{
    const stride=Math.sin(phase)*side*amp;
    const lift=Math.max(0,Math.cos(phase)*side)*amp;
    const x=dx*stride*8.3+side*stride*dy*1.4;
    const y=dy*stride*5.6-lift*6.2;
    return {side,x,y,lift,contactX:footAnchors[column][index]+x,contactY:(index?-4:0)+y};
  });
}

function drawHakamaStride(ctx,sheet,sourceX,column,phase,amp,flash,size){
  const split=72+hakamaSeams[column], hip=72, knee=87, ankle=95;
  // Keep the original armor and deform only the three cloth/boot segments below the hip.
  const feet=samuraiFootPose(column,phase,amp).sort((a,b)=>a.contactY-b.contactY);
  for(const {side,x,y} of feet){
    const left=side<0?0:split, width=side<0?split:144-split;
    const joints=[[hip,0,0],[knee,x*.46,y*.36],[ankle,x*.88,y*.78],[112,x,y]];
    for(let i=1;i<joints.length;i++){
      const [start,x0,y0]=joints[i-1], [end,x1,y1]=joints[i];
      const h=end-start;
      ctx.save();
      ctx.translate(0,(start-100)*size);
      ctx.transform(1,0,(x1-x0)/h,1+(y1-y0)/h,x0*size,y0*size);
      drawSprite(ctx,sheet,flash,sourceX+left,start,width,h,(left-72)*size,0,width*size,h*size);
      ctx.restore();
    }
  }
  drawSprite(ctx,sheet,flash,sourceX,0,144,hip+1,-72*size,-100*size,144*size,(hip+1)*size);
}

const wakizashiHands=[[-9,-47],[-10,-46],[-10,-44],[-9,-46],[8,-47],[9,-47],[9,-46],[-8,-45]];
const nearHand=['right','right','right','left','left','right','left','left'];

export function samuraiBladePose(column,action,frame,phase,amp=0,basicBeat='right',intensity=0){
  const heading=column*TAU/8, [x,y]=poses[column];
  const [leftX,leftY]=wakizashiHands[column];
  const front=nearHand[column];
  const swing=Math.max(0,Math.min(1,frame/(action==='attack'?4:5)));
  const attack=action==='attack'||action==='skill', cross=action==='skill'||basicBeat==='cross';
  const xFacing=Math.cos(heading), yFacing=Math.sin(heading);
  const activeAngle=Math.atan2(yFacing*.72-.13,xFacing);
  return ['right','left'].map(handed=>{
    const longsword=handed==='right', side=longsword?1:-1, active=attack&&(cross||basicBeat===handed);
    const handX=longsword?x:leftX, handY=longsword?y:leftY;
    const reach=active?Math.sin(swing*Math.PI)*(cross?9:12):0;
    const armSwing=action==='walk'?Math.sin(phase)*amp*side:0;
    const grip={x:handX+xFacing*(reach+armSwing*3.1),y:handY+yFacing*reach*.38-armSwing*1.8};
    const guard=longsword?Math.atan2(yFacing*.40-.57,xFacing*.85):
      Math.atan2(yFacing*.38-.25,-xFacing*.72+(handX<0?-.12:.12));
    const turn=side*(swing-.47)*(cross?2.8:2.42);
    const angle=active?activeAngle+turn+side*.16:guard+armSwing*.18;
    const length=(longsword?49:30)*(1+intensity*.43);
    const tip={x:grip.x+Math.cos(angle)*length,y:grip.y+Math.sin(angle)*length};
    return {handed,grip,tip,active,front:front===handed,join:{x:handX,y:handY-4.4},
      edge:longsword?'#ff3b5c':'#9d4edd'};
  });
}

function paintHeldSamuraiBlade(ctx,blade,finish,mirage){
  const {grip,tip,edge,handed,join,active}=blade;
  if(active){
    ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
    path(ctx,[[join.x,join.y],[grip.x,grip.y]],'#201922',8.3);
    path(ctx,[[join.x,join.y],[grip.x,grip.y]],'#4c3940',6);
    path(ctx,[[join.x,join.y-2.1],[grip.x,grip.y-2.1]],'#97715c',.85);
    ctx.restore();
  }
  const trim=finish?.trim??edge;
  if(mirage)path(ctx,[[grip.x,grip.y],[tip.x,tip.y]],trim+'5c',7);
  paintDemonKatana(ctx,grip,tip,{metal:finish?.metal??(handed==='right'?'#70243d':'#523475'),trim});
  if(mirage){
    const dx=tip.x-grip.x,dy=tip.y-grip.y;
    path(ctx,[[grip.x+dx*.16,grip.y+dy*.16],[tip.x,tip.y]],finish?.light??'#fff1df',.76);
  }
  ctx.beginPath();ctx.ellipse(grip.x,grip.y,2.9,2.4,0,0,TAU);
  ctx.fillStyle='#312429';ctx.fill();
  ctx.lineWidth=.77;ctx.strokeStyle='#8f6860';ctx.stroke();
}

export function paintSamuraiBasicSlash(ctx,x,y,angle,radius,beat,phase,reduced=false){
  const cross=beat==='cross', colors=cross?['#ff3b5c','#9d4edd']:[beat==='left'?'#9d4edd':'#ff3b5c'];
  for(const [index,color] of colors.entries()){
    const purple=color==='#9d4edd', side=purple?-1:1;
    const heading=angle+(cross?side*.48:side*.34);
    const height=y+side*(cross?4:2), breadth=(purple?.87:1)*radius;
    crescentRibbon(ctx,x,height,heading,breadth,1.93,'#271027',cross?15:11,false,phase);
    crescentRibbon(ctx,x,height,heading,breadth,1.86,color,cross?10:7,false,phase);
    crescentRibbon(ctx,x,height,heading,breadth,1.80,purple?'#e0a9ff':'#ffad9b',2.2,false,phase);
    if(cross){
      const center=x+Math.cos(angle)*radius*.49;
      const cy=y+Math.sin(angle)*radius*.39;
      const from=[center-19,cy-side*17],to=[center+19,cy+side*17];
      path(ctx,[from,to],'#271027',6.8);
      path(ctx,[from,to],color,3.2);
      path(ctx,[from,to],purple?'#e0a9ff':'#ffad9b',1.05);
    }
    if(!reduced)paintBloodSakura(ctx,x+Math.cos(heading)*breadth*.65,height,phase+index*.06,cross?3:4);
  }
}

export function paintSamuraiCel(ctx,{sheet,column,sourceX,size,action,frame,gait,flash,time,reduced,intensity,finish,offhandFinish,dualMythic=false,effects,embers,bladeBeat,weapons=true}){
  const low=reduced||lowPowerEffects(ctx), clock=time||frame*94;
  const phase=gait?.phase??frame*Math.PI/3, walking=action==='walk';
  const amp=walking?(gait?.amp??.90):0;
  const blades=effects&&weapons?samuraiBladePose(column,action,frame,phase,amp,bladeBeat,Math.max(intensity,dualMythic?.31:0)):[];
  if(embers&&!low){
    ctx.save();ctx.scale(size,size);paintScarf(ctx,column,clock/175+phase,action);ctx.restore();
  }
  function bladeLayer(front){
    ctx.save();ctx.scale(size,size);
    for(const blade of blades){
      if(blade.front!==front)continue;
      paintHeldSamuraiBlade(ctx,blade,blade.handed==='left'?offhandFinish:finish,dualMythic);
      if(embers)paintBladeEmbers(ctx,blade.tip.x,blade.tip.y,clock+(blade.handed==='left'?175:0),intensity>0,low,blade.edge);
    }
    ctx.restore();
  }
  bladeLayer(false);
  if(walking&&amp>.015&&!reduced)drawHakamaStride(ctx,sheet,sourceX,column,phase,amp,flash,size);
  else drawSprite(ctx,sheet,flash,sourceX,0,144,112,-72*size,-100*size,144*size,112*size);
  if(intensity&&effects){
    ctx.save();ctx.scale(size,size);paintShuraEyes(ctx,column,intensity,low);ctx.restore();
  }
  bladeLayer(true);
}
