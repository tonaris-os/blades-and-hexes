import { mythicRealms } from './map-monster-myths.js';
import { monsterDeathMs,monsterActionPose } from './map-monster-sheets.js';
import { ecologyTimings } from './map-monster-ai.js';
import { monsterPulseStrike } from './map-combat.js';

const atlas=new Map(),cellSize=256;
const clamp=n=>Math.max(0,Math.min(1,n));
export const mythicAtlasFiles=Object.fromEntries(Object.keys(mythicRealms).map(id=>[id,'./world-monster-myth-'+id+'.webp']));
export async function loadMythicMonsterArt(){
  await Promise.all(Object.entries(mythicAtlasFiles).map(async ([id,file])=>{
    const image=new Image();
    image.src=document.body.getAttribute('data-monster-myth-'+id+'-art')??new URL(file,import.meta.url).href;
    await image.decode();
    if(image.naturalWidth!==768||image.naturalHeight!==512)throw Error('Invalid monster atlas: '+id);
    atlas.set(id,image);
  }));
}

const rigs={
  biped:{stance:2.7,head:2,base:1,step:2.2,lean:4.7,hinge:.64},
  brute:{stance:1.4,head:2.3,base:1.14,step:1.6,lean:3.7,hinge:.58},
  beast:{stance:2,head:1.4,base:1.12,step:3,lean:5.5,hinge:.66},
  wing:{stance:2.7,head:2.9,base:1.12,step:3.2,lean:4.3,hinge:.52,hover:5},
  serpent:{stance:1,head:3.7,base:1.08,step:2.8,lean:6.7,hinge:.66,hover:1.5},
  float:{stance:.5,head:2.1,base:.9,step:1.4,lean:2.2,hinge:.63,hover:5.5},
  wheel:{stance:.7,head:2.1,base:1.02,step:2.2,lean:3.8,hinge:.54,hover:1.8},
  crawler:{stance:1.1,head:.5,base:1.04,step:3.5,lean:2.0,hinge:.75},
};

function polygon(ctx,points){
  ctx.beginPath();
  for(const [index,[x,y]] of points.entries())if(index===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
  ctx.closePath();
}

// Gear is drawn at a moving torso socket. The atlas supplies the base body and its authored arms.
function paintKit(ctx,look,x,y,size,pose){
  const realm=mythicRealms[look.nation],width=look.rig==='brute'?1.2:1;
  ctx.save();ctx.translate(x,y);ctx.scale(size*width,size);
  ctx.fillStyle='#2a2524';ctx.strokeStyle=realm.color;ctx.lineWidth=.85;
  if(look.brain==='shield_bearer'){
    const round=look.nation==='nordic'||look.nation==='mesoamerica';
    ctx.rotate(pose.action==='skill'?-.34:-.12);
    if(round){ctx.beginPath();ctx.ellipse(0,0,8,10,0,0,Math.PI*2);}
    else polygon(ctx,[[-8,-10],[8,-10],[9,7],[0,13],[-9,7]]);
    ctx.fill();ctx.stroke();
    ctx.fillStyle=realm.color;polygon(ctx,[[0,-6],[2,-1],[6,0],[2,2],[0,7],[-2,2],[-6,0],[-2,-1]]);ctx.fill();
  }else if(look.kit<4){
    const loop=look.rig==='serpent'||look.rig==='crawler';
    ctx.beginPath();ctx.ellipse(-1,0,loop?5:3,loop?2:5,look.kit*.32,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.beginPath();ctx.moveTo(2,3);ctx.quadraticCurveTo(3,6,-1,10);ctx.stroke();
  }else{
    ctx.beginPath();ctx.moveTo(-4,-4);ctx.lineTo(4,-2);ctx.lineTo(2,5);ctx.lineTo(-3,7);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle=realm.color;ctx.fillRect(-2,0,4,1.2);
    if(look.weapon==='talisman'||look.weapon==='sunStaff'||look.weapon==='gourd')ctx.fillRect(-1,2,2,5);
  }
  ctx.restore();
}

function fragments(ctx,image,sx,sy,width,fraction,lowPower){
  const pieces=lowPower?3:4,unit=width/cellSize,part=cellSize/pieces,progress=clamp(fraction);
  ctx.globalAlpha*=1-progress;
  for(let row=0;row<pieces;row++)for(let col=0;col<pieces;col++){
    const seed=(row*13+col*19)%11, cx=(col+.5-pieces/2)*part*unit, cy=(row+.5)*part*unit-width*244/256;
    ctx.save();ctx.translate(cx+(col-pieces/2+.5)*progress*7,cy+progress*(seed-8)+progress**2*24);
    ctx.rotate((seed-5)*progress*.20);
    ctx.drawImage(image,sx+col*part,sy+row*part,part,part,-part*unit/2,-part*unit/2,part*unit,part*unit);ctx.restore();
  }
}

export function paintSpirits(ctx,width,progress,lowPower){
  ctx.save();ctx.globalAlpha*=.37*(1-progress);
  for(let i=0;i<(lowPower?3:7);i++){
    const drift=Math.sin(i*2.4+progress*3),radius=(3+(i%4)*2+progress*8)*width/72;
    ctx.fillStyle=i%2?'#513752':'#21162e';ctx.beginPath();
    ctx.ellipse(drift*(width*.14+progress*13),-width*.14-(i%5)*5-progress*(12+i*3),radius,radius*.61,0,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
}

export function paintStoneFall(ctx,width,progress,lowPower){
  ctx.save();ctx.globalAlpha*=Math.sin(progress*Math.PI)*.92;
  for(let i=0;i<(lowPower?4:9);i++){
    const drift=Math.sin(i*2.4+1),size=(3+i%4)*width/70;
    ctx.save();ctx.translate(drift*width*(.12+progress*.4),-width*(.20+i%4*.1)+progress*progress*35);
    ctx.rotate(drift*(i%3+1)*progress);
    polygon(ctx,[[-size,-size*.25],[0,-size],[size,-size*.52],[size*.62,size],[-size*.7,size*.55]]);
    ctx.fillStyle=i%2?'#8d8373':'#544c45';ctx.fill();
    ctx.strokeStyle='#b3a691';ctx.lineWidth=.7;ctx.stroke();ctx.restore();
  }
  ctx.restore();
}

export function paintMythicMonster(ctx,mob,x,y,size,time,feedback,reduced){
  const look=mob.myth,image=atlas.get(look?.nation);
  if(!image||look.legacyArt)return false;
  const rig=rigs[look.rig],pose=monsterActionPose(mob,feedback?.time??time,reduced);
  const side=pose.vector.x+pose.vector.y<0?-1:1,walking=pose.moving;
  const swing=Math.sin(pose.beat),step=pose.weight*rig.step;
  const strike=(pose.release-pose.windUp*.37)*rig.lean;
  const width=73*size*rig.base,ratio=width/cellSize;
  const age=mob.deathAt==null?0:Math.max(0,time-mob.deathAt),explosion=mob.ecologyBrain==='exploder'&&mob.deathAt!=null;
  const death=clamp(age/monsterDeathMs),sx=(look.cell%3)*cellSize,sy=Math.floor(look.cell/3)*cellSize;
  ctx.save();ctx.translate(x+(feedback?.x??0),y+(feedback?.y??0));
  ctx.scale(side*(1-Math.abs(pose.front)*.12),1+pose.breath);ctx.imageSmoothingEnabled=true;
  if(feedback?.flash)ctx.globalAlpha*=.87;
  if(explosion){
    const pulse=clamp(age/ecologyTimings.burst),bulge=1+.32*pulse+Math.sin(age*.031)*.04*pulse;
    ctx.scale(bulge,bulge);ctx.globalAlpha*=1-.4*Math.max(0,(age-ecologyTimings.burst)/120);
    ctx.fillStyle='#ff864256';ctx.beginPath();ctx.ellipse(0,-width*.42,width*.32*pulse,width*.38*pulse,0,0,Math.PI*2);ctx.fill();
  }else if(age>0){
    if(mob.race==='construct'){fragments(ctx,image,sx,sy,width,death,reduced);ctx.restore();return true;}
    if(mob.race==='spirit'||mob.race==='undead'){paintSpirits(ctx,width,death,reduced);ctx.translate(0,-death*10);}
    else ctx.rotate(Math.min(1,age/320)*1.35);
    ctx.globalAlpha*=1-death;
  }
  const hover=rig.hover??0;
  const lift=reduced?0:(hover?hover*(.62+.38*swing):walking?Math.abs(step)*.62:swing*.72)*size;
  const offset=[step*.27+strike,step*.16+strike*.57,-step*.37+strike*.12];
  const lines=[0,Math.round(rig.hinge*cellSize)-46,Math.round(rig.hinge*cellSize),cellSize];
  const airborne=pose.style==='flight',manyLegs=pose.style==='crawl';
  const drawBand=(left,top,span,height,dx,dy=0)=>ctx.drawImage(image,sx+left,sy+top,span,height,
    (left-128)*ratio+dx*size,(top-244)*ratio-lift+dy*size,span*ratio+.28,height*ratio+.32);
  for(let i=0;i<3;i++){
    const top=lines[i],height=lines[i+1]-top;
    if(!age&&i===2&&walking&&!airborne){
      const spread=pose.style==='heavy'?.68:pose.style==='quadruped'?1.25:1;
      drawBand(0,top,129,height,offset[i]+step*spread,-Math.max(0,step)*.55);
      drawBand(128,top,128,height,offset[i]-step*spread,-Math.max(0,-step)*.55);
    }else if(!age&&i===0&&airborne&&!reduced){
      const flap=swing*(mob.cast?3.5:2.8)+pose.windUp*2.6;
      drawBand(0,top,70,height,offset[i]-flap*.25,flap);
      drawBand(69,top,119,height,offset[i],0);
      drawBand(187,top,69,height,offset[i]+flap*.25,flap);
    }else drawBand(0,top,cellSize,height,offset[i],manyLegs&&i===0?pose.release*-3:0);
  }
  if(!age&&mob.hp){
    const socket=rig.stance+step*.16+strike*.57;
    paintKit(ctx,look,socket*size,-width*(1-rig.hinge)*1.35-lift,size*.9,pose);
  }
  ctx.restore();return true;
}

export function paintGuardWall(ctx,mob,x,y,size,time){
  if(!mob.guardAim||mob.guardUntil<=time)return;
  const {x:dx,y:dy}=mob.guardAim,angle=Math.atan2((dy-dx)*.5,dx+dy);
  const px=x+Math.cos(angle)*17*size,py=y+Math.sin(angle)*8*size,energy=clamp((mob.guardUntil-time)/220);
  ctx.save();ctx.translate(px,py);ctx.scale(size,size);ctx.globalAlpha*=energy;
  polygon(ctx,[[-11,-24],[0,-29],[11,-24],[12,-8],[0,2],[-12,-8]]);
  ctx.fillStyle='#6cb9e644';ctx.fill();ctx.strokeStyle='#9be2ff';ctx.lineWidth=1.5;ctx.stroke();
  ctx.beginPath();ctx.moveTo(-8,-16);ctx.lineTo(8,-16);ctx.moveTo(0,-24);ctx.lineTo(0,-4);ctx.stroke();
  ctx.restore();
}

export function paintMythicProjectile(ctx,cast,project,time){
  const {move}=cast;
  const firstLaunch=cast.starts+(move.launchAfter??(cast.hitAt-cast.starts)*.52);
  for(let index=0;index<(move.pulses??1);index++){
    const offset=index*(move.pulseInterval??0),launch=firstLaunch+offset,impact=cast.hitAt+offset;
    if(time>=launch&&time<impact){
      const direction=move.pulses>1?monsterPulseStrike(cast,index):cast;
      paintProjectileTrace(ctx,direction,project,(time-launch)/(impact-launch));
    }
  }
}

function paintProjectileTrace(ctx,cast,project,t){
  const {move,origin,dx,dy}=cast;
  const length=move.size*t;
  const [x,y]=project(origin.x+dx*length,origin.y+dy*length),[ox,oy]=project(origin.x,origin.y);
  const angle=Math.atan2(y-oy,x-ox),color=move.color??mythicRealms[cast.mob.myth?.nation]?.color??'#e8c087';
  ctx.save();ctx.translate(x,y-17-Math.sin(Math.PI*t)*(move.projectile==='talisman'?8:3));
  ctx.rotate(angle);ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=1.25;
  ctx.beginPath();ctx.moveTo(-23,0);ctx.lineTo(-4,0);ctx.stroke();
  if(move.projectile==='orb'){
    ctx.beginPath();ctx.ellipse(0,0,7,5,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#fff1c8';ctx.beginPath();ctx.arc(0,0,2.8,0,Math.PI*2);ctx.fill();
  }else if(move.projectile==='talisman'){
    ctx.rotate(Math.sin(t*9)*.43);polygon(ctx,[[-7,-4],[6,-4],[8,3],[-8,5]]);ctx.fill();
    ctx.strokeStyle='#8f322e';ctx.beginPath();ctx.moveTo(-3,-2);ctx.lineTo(3,1);ctx.lineTo(-2,2);ctx.stroke();
  }else{
    const spear=['boneSpear','javelin'].includes(move.projectile),blade=move.projectile==='kunai';
    ctx.beginPath();ctx.moveTo(spear?-17:-11,0);ctx.lineTo(7,0);ctx.stroke();
    polygon(ctx,[[-2,blade?4:2],[9,0],[-2,blade?-4:-2],[0,0]]);ctx.fill();
    ctx.fillStyle=move.projectile==='frostArrow'?'#e3f9ff':move.projectile==='boneSpear'?'#f0e3c5':'#f8c685';
    polygon(ctx,[[-9,0],[-15,-3],[-13,0],[-15,3]]);ctx.fill();
  }
  ctx.restore();
}

const fieldMarks={fusoThunder:[5,18],qinSigil:[5,16],venomPool:[9,14],frostRift:[6,18],gorgonEye:[3,22],solarVent:[8,16],abyssInk:[7,12]};
export function paintMythicField(ctx,cast,project,elapsed,lowPower){
  if(!cast.move.field)return;
  const [count,lift]=fieldMarks[cast.move.field]??[5,14],progress=clamp(elapsed);
  const center=cast.move.shape==='ring'?cast.origin:cast.target;
  const tint=cast.move.color??mythicRealms[cast.mob.myth?.nation]?.color??'#e8c087';
  const [sx,sy]=project(center.x,center.y);
  ctx.save();ctx.strokeStyle=tint;ctx.fillStyle=tint;ctx.lineWidth=1.35;ctx.globalAlpha*=.5+progress*.45;
  const marks=lowPower?Math.ceil(count/2):count;
  for(let i=0;i<marks;i++){
    const angle=i*Math.PI*2/marks+progress*.5,rad=cast.move.size*(.56+.23*(i%2));
    const [x,y]=project(center.x+Math.cos(angle)*rad,center.y+Math.sin(angle)*rad);
    if(cast.move.field==='venomPool'||cast.move.field==='abyssInk'){
      ctx.beginPath();ctx.ellipse(x,y-4*progress,3+3*progress,2+progress,0,0,Math.PI*2);ctx.stroke();
    }else if(cast.move.field==='fusoThunder'||cast.move.field==='frostRift'){
      ctx.beginPath();ctx.moveTo(x,y-lift*progress);ctx.lineTo(x-3,y-lift*.52*progress);ctx.lineTo(x+2,y-3);ctx.lineTo(x,y);ctx.stroke();
    }else{
      polygon(ctx,[[x,y-7],[x+3,y-2],[x,y+2],[x-3,y-2]]);ctx.stroke();
    }
  }
  if(cast.kind==='ecologyBurst'){ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.fillStyle='#ffe1c5';
    ctx.fillText((Math.max(0,1-progress)*1.1).toFixed(1),sx,sy-8);}
  ctx.restore();
}
