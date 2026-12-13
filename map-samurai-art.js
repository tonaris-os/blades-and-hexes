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

// Torso twists around the planted foot. Cels 7 and 8 retain the painted grips and both weapons.
const stances={
  kesa:{wind:[-.18,-.08,.94],cut:[.20,.07,.98],rest:[.15,.04,.97]},
  gyakufu:{wind:[.18,.13,.89],cut:[-.24,-.08,1.04],rest:[-.13,-.05,1]},
  cross:{wind:[-.04,-.10,.96],cut:[.06,.11,1.01],rest:[.02,.04,.98]},
  jodan:{wind:[-.34,-.10,1.13],cut:[.36,.09,.89],rest:[.24,.06,.91]},
};
const mix=(a,b,t)=>a+(b-a)*t;

export function samuraiCombatStance(pose,beat){
  const {stage,t,prep,swing,settle}=pose, {wind,cut,rest}=stances[beat]??stances.kesa;
  const anticipation=stage==='anticipation', recovery=stage==='recovery';
  const strikeCel=beat==='cross'?(anticipation?2:t<.57&&!recovery?2:1):anticipation?(beat==='gyakufu'?2:1):2;
  const [rotation,lean,scaleY]=anticipation?wind.map((value,i)=>mix(i===2?1:0,value,prep)):
    recovery?rest.map((value,i)=>mix(mix(cut[i],value,Math.min(1,t*4)),i===2?1:0,settle)):
      wind.map((value,i)=>mix(value,cut[i],swing));
  return {rotation,lean,scaleY,frame:strikeCel};
}

// Relative to aim. The short blade stays in a tighter arc, including on the cross and the finisher.
const slashForms={
  kesa:[{angle:-.86,travel:1.75,radius:1.25,span:2.42,width:10}],
  gyakufu:[{angle:.85,travel:-1.82,radius:.96,span:2.14,width:6,purple:true}],
  cross:[{angle:-.71,travel:1.36,radius:1.14,span:1.85,width:8},{angle:.71,travel:-1.36,radius:.92,span:1.72,width:7,purple:true}],
  jodan:[{angle:-1.18,travel:2.12,radius:1.66,span:2.36,width:14},{angle:-.85,travel:2.02,radius:1.44,span:2.26,width:11,purple:true}],
};

export function paintSamuraiBasicSlash(ctx,x,y,angle,radius,beat,pose,reduced=false){
  if(!pose)return;
  const forms=slashForms[beat]??slashForms.kesa;
  const {stage,t,swing,settle}=pose;
  if(stage==='anticipation'||stage==='active'&&t===0||stage==='recovery'&&settle>.86)return;
  ctx.save();
  ctx.globalAlpha*=stage==='active'?Math.min(1,.24+t*3):(1-settle)**2*.83;
  for(const {angle:offset,travel,radius:reach,span,width,purple} of forms){
    const heading=angle+offset+travel*swing;
    const tone=purple?samuraiViolet:samuraiScarlet, edge=purple?'#efd1ff':'#ffc3a8';
    const breadth=radius*reach, hy=y+(beat==='jodan'&&purple?-9:0);
    const tip=[x+Math.cos(heading)*breadth,hy+Math.sin(heading)*breadth*.73];
    ctx.save();ctx.translate(x,hy);ctx.scale(1,.80);
    const trail=Math.min(1,swing*2.85), tail=heading-travel*.26*trail;
    crescentRibbon(ctx,0,0,tail,breadth,span*trail,'#260e23',width*1.32,false,0);
    crescentRibbon(ctx,0,0,tail,breadth,span*trail,tone,width,false,0);
    crescentRibbon(ctx,0,0,tail,breadth,span*trail,edge,1.8,false,0);
    ctx.restore();
    if(!reduced&&beat==='jodan')paintBloodSakura(ctx,tip[0]*.37+x*.63,hy,pose.t+Number(purple)*.16,6);
  }
  if(beat==='cross'&&swing>.55){
    const cx=x+Math.cos(angle)*radius*.64, cy=y+Math.sin(angle)*radius*.52;
    ctx.save();ctx.translate(cx,cy);ctx.rotate(Math.sin(angle)*.24);
    for(const [side,color] of [[1,samuraiScarlet],[-1,samuraiViolet]]){
      path(ctx,[[-18,-15*side],[19,16*side]],'#30132a',7);
      path(ctx,[[-18,-15*side],[19,16*side]],color,4);
      path(ctx,[[-12,-10*side],[12,11*side]],'#ffe4e9',1.2);
    }
    ctx.restore();
  }
  ctx.restore();
}

// Tip positions in the artwork before its transparent padding, relative to the foot pivot.
const tachiTips={
  7:[[37,-72],[25,-69],[27,-72],[-29,-74],[-38,-69],[-30,-77],[-18,-77],[30,-71]],
  8:[[61,-38],[37,-15],[-30,-6],[-49,-24],[-62,-37],[-60,-36],[-45,-32],[58,-35]],
};

export function paintSamuraiBladeGlint(ctx,column,row,size,pose,reduced){
  if(pose.stage!=='anticipation'||pose.t<.62)return;
  const tip=tachiTips[row]?.[column];
  if(!tip)return;
  const [x,y]=tip.map(value=>value*size);
  const tint=pose.beat==='gyakufu'?'#e2bbff':'#ffe5bb';
  const intensity=(pose.t-.62)/.38;
  ctx.save();ctx.translate(x,y);ctx.globalAlpha*=intensity;
  const radius=(reduced?2:3.6)*size*intensity;
  path(ctx,[[-radius,0],[radius,0]],tint,.85);
  path(ctx,[[0,-radius],[0,radius]],tint,.85);
  ctx.restore();
}

export function paintSamuraiSkillSlash(ctx,x,y,angle,radius,beat,phase,reduced=false){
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
