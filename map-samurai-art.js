import { circle,crescentRibbon,lowPowerEffects,path,TAU } from './map-vfx-drawing.js';

export const samuraiScarlet='#f94b67';
export const samuraiViolet='#963fb7';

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
