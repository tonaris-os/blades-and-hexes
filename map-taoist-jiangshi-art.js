import { heroDirections,heroHeadingOf,heroMotionFrame,paintHero } from './map-hero-art.js';
import { heroBodyScale,heroLabelHeight } from './map-hero-roles.js';
import { paintSceneShadow } from './map-scene-sprites.js';
import { taoistHopHeight,taoistHopProgress } from './map-taoist-followers.js';

const role={id:'taoist-jiangshi'};
const fullTurn=Math.PI*2;
const trigrams=[7,6,5,4,3,2,1,0];
const gold='#ffe393';
const jade='#9fffe1';
const bodyScale=heroBodyScale('taoist');

export const taoistGuardLabelWidth=32*bodyScale;

function guardLift(pet,time,reduced,scale=1){
  return reduced?0:taoistHopHeight(pet,time)*bodyScale*scale;
}

export function taoistGuardLabelHeight(pet,time,reduced=false){
  return heroLabelHeight('taoist')+4*bodyScale+guardLift(pet,time,reduced);
}

function paintBagua(ctx,x,y,time,edict,reduced,scale){
  ctx.save();
  ctx.translate(x,y+2);
  ctx.scale(scale,scale*.43);
  ctx.rotate(reduced?0:time*.00061);
  ctx.globalAlpha*=edict ? .76 : .6;
  ctx.strokeStyle=edict?jade:gold;
  ctx.lineWidth=1.6;
  ctx.beginPath();
  for(let i=0;i<=8;i++){
    const angle=i*Math.PI/4+Math.PI/8;
    const x=Math.cos(angle)*25,y=Math.sin(angle)*25;
    if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.lineWidth=1.2;
  ctx.beginPath();ctx.arc(0,0,13.3,0,fullTurn);ctx.stroke();
  ctx.fillStyle='#26163b';
  ctx.beginPath();ctx.arc(0,0,10.7,0,fullTurn);ctx.fill();
  ctx.fillStyle=edict?jade:gold;
  ctx.beginPath();
  ctx.arc(0,0,10.7,-Math.PI/2,Math.PI/2);
  ctx.arc(0,5.35,5.35,Math.PI/2,-Math.PI/2);
  ctx.arc(0,-5.35,5.35,Math.PI/2,-Math.PI/2,true);
  ctx.closePath();ctx.fill();
  ctx.beginPath();ctx.arc(0,5.35,1.4,0,fullTurn);ctx.fill();
  ctx.fillStyle='#26163b';
  ctx.beginPath();ctx.arc(0,-5.35,1.4,0,fullTurn);ctx.fill();
  ctx.strokeStyle=edict?jade:gold;
  ctx.lineWidth=1.6;
  ctx.beginPath();
  for(const index of trigrams){
    ctx.save();ctx.rotate(index*Math.PI/4);
    for(let bit=0;bit<3;bit++){
      const y=16+bit*2.4;
      if(index&(1<<bit)){ctx.moveTo(-4.5,y);ctx.lineTo(4.5,y);}
      else {ctx.moveTo(-4.5,y);ctx.lineTo(-1,y);ctx.moveTo(1,y);ctx.lineTo(4.5,y);}
    }
    ctx.restore();
  }
  ctx.stroke();ctx.restore();
}

function paintLanding(ctx,x,y,age,seed){
  if(age<0||age>=270)return;
  const progress=age/270;
  ctx.save();ctx.fillStyle=gold;
  for(let index=0;index<7;index++){
    const angle=index*fullTurn/7+seed;
    const spread=7+progress*(18+index%3*3);
    const lift=Math.sin(progress*Math.PI)*(3+index%4);
    ctx.globalAlpha=(1-progress)*(.37+index%3*.12);
    ctx.beginPath();
    ctx.ellipse(x+Math.cos(angle)*spread,y+Math.sin(angle)*spread*.43-lift,
      1.8+progress*1.2,1+progress*.45,angle,0,fullTurn);
    ctx.fill();
  }
  ctx.restore();
}

function paintClaws(ctx,x,y,heading,age,lowPower,scale){
  if(age<0||age>=275)return;
  const phase=age/275;
  ctx.save();
  ctx.translate(x+Math.cos(heading)*23*scale,y+(-30+Math.sin(heading)*16)*scale);
  ctx.scale(scale,scale);
  ctx.rotate(heading);
  if(!lowPower)ctx.globalCompositeOperation='lighter';
  for(const side of [-1,1]){
    ctx.save();
    ctx.translate(phase*12,side*4);
    ctx.rotate(side*(.42-phase*.31));
    for(const [width,color,opacity] of [[12,'#8060ee',.38],[7,side>0?'#f4b84a':'#ba71ff',.88],[2.4,'#fff0bc',.95]]){
      ctx.fillStyle=color;ctx.globalAlpha=(1-phase)*opacity;
      ctx.beginPath();
      ctx.moveTo(-25,side*9);
      ctx.quadraticCurveTo(1,-side*(13+width),31+phase*10,-side*13);
      ctx.quadraticCurveTo(8,-side*(12-width*.25),-25,side*9);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

function paintEdict(ctx,x,y,time,reduced,lowPower,scale){
  const phase=reduced?0:time*.004;
  ctx.save();ctx.translate(x,y-23*scale);ctx.scale(scale,scale);
  if(!lowPower)ctx.globalCompositeOperation='lighter';
  ctx.globalAlpha=.42+.16*Math.cos(phase);
  ctx.strokeStyle=jade;ctx.lineWidth=1.2;
  ctx.beginPath();
  for(const side of [-1,1]){
    const swing=Math.sin(phase+(side+1))*4;
    ctx.moveTo(side*(18+swing),-24);
    ctx.lineTo(side*(25+swing),-14);
    ctx.lineTo(side*(20+swing),-9);
    ctx.lineTo(side*(27+swing),1);
    ctx.lineTo(side*(15+swing),13);
    ctx.moveTo(side*(20+swing),-9);
    ctx.lineTo(side*(12+swing),-4);
    ctx.lineTo(side*(16+swing),4);
  }
  ctx.stroke();
  ctx.scale(1,.67);ctx.rotate(phase*.27);
  ctx.globalAlpha*=.7;ctx.strokeStyle=gold;
  ctx.beginPath();
  for(let i=0;i<=8;i++){
    const angle=i*Math.PI/4;
    if(i)ctx.lineTo(Math.cos(angle)*28,Math.sin(angle)*28);
    else ctx.moveTo(28,0);
  }
  ctx.closePath();ctx.stroke();ctx.restore();
}

export function paintTaoistJiangshi(ctx,pet,x,y,time,{boon,project,scale=1,lowPower=false,reduced=false}={}){
  const age=time-pet.attackAt;
  const striking=!pet.hop&&age>=0&&age<370;
  const aim=(striking?pet.strikeAim:null)??pet.aim;
  const facing=heroHeadingOf(aim.x,aim.y);
  const action=striking?'attack':pet.hop?'walk':'idle';
  const frame=pet.hop?Math.min(5,Math.floor(taoistHopProgress(pet,time)*6)):
    heroMotionFrame(action,striking?age:time-pet.born,striking?370:840);
  const lift=guardLift(pet,time,reduced,scale);
  const size=scale*bodyScale;
  const edict=boon?.until>time;
  const landingAge=time-(pet.landedAt??-Infinity);
  if(!reduced&&project&&landingAge<270){
    const [dx,dy]=project(pet.landedX,pet.landedY);
    paintLanding(ctx,dx,dy,landingAge,pet.slot);
  }
  paintSceneShadow(ctx,x,y+1,38*size,.56,13*size);
  paintBagua(ctx,x,y,time,edict,reduced,1.1*size);
  paintHero(ctx,role,x,y-lift,{action,scale,marker:false,shadow:false,frame,facing,
    emerge:Math.min(1,(time-pet.born)/430),reduced});
  if(edict)paintEdict(ctx,x,y-lift,time,reduced,lowPower,size);
  if(striking)paintClaws(ctx,x,y-lift,facing*fullTurn/heroDirections,age,lowPower,size);
}
