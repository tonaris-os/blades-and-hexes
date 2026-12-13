import { paintCodexLight, seraphLift } from './map-priest-fx.js';
import { paintChakraEyes,paintChakraRun } from './map-ninja-fx.js';
import { paintAstralMotes } from './map-mage-fx.js';
import { additive,crescentRibbon,drawSprite,energyTail,lowPowerEffects } from './map-vfx-drawing.js';
import { getHeroPaletteCel,paintHeroRim } from './map-hero-palette.js';
import { paintSceneShadow } from './map-scene-sprites.js';
import { mythicLightStyle } from './map-equipment-appearance.js';
import { paintMythicAir,paintMythicGround } from './map-mythic-art.js';
import { knightMountPose,paintRageAdornment } from './map-rage-art.js';
import { paintSpiritBell } from './map-taoist-procession.js';
import { paintJesterWheel } from './map-jester-art.js';
import { gaitDirection } from './map-class-gait.js';
import { heroBodyScale,heroRoles } from './map-hero-roles.js';
import { paintAncientMantle } from './map-reforged-hero-art.js';
import { paintSamuraiBasicSlash, paintSamuraiBladeGlint } from './map-samurai-art.js';
import { paintKnightBasicMotion, paintKnightContactGlow, paintKnightSwordCel } from './map-knight-fx.js';

export const heroAtlasFiles=Object.freeze({
  greatsword:'./world-hero-greatsword.webp',samurai:'./world-hero-samurai.webp',
  knight:'./world-hero-knight.webp',taoist:'./world-hero-taoist.webp',
  hexer:'./world-hero-hexer.webp',alchemist:'./world-hero-alchemist.webp',
  mage:'./world-hero-mage.webp',priest:'./world-hero-priest-seraph.webp',
  archer:'./world-hero-archer.webp',berserker:'./world-hero-berserker.webp',
  ninja:'./world-hero-ninja.webp',jester:'./world-hero-jester.webp',
});
export const heroCelWidth=108, heroCelHeight=112, heroCelAnchor=99;
const atlasRows=11;
const baseCel=Object.freeze({width:heroCelWidth,height:heroCelHeight,anchor:heroCelAnchor});
const weaponCels=Object.freeze({
  greatsword:{width:236,height:232,anchor:159}, samurai:{width:132,height:120,anchor:103},
  knight:{width:124,height:120,anchor:103}, mage:{width:124,height:120,anchor:103},
  priest:{width:116,height:120,anchor:103}, archer:{width:116,height:120,anchor:103},
  berserker:{width:116,height:120,anchor:103},
});
export const heroCelGeometry=role=>weaponCels[role?.id??role]??baseCel;
const atlases=new Map();
let legacy, summoned, taoistJiangshi, alchemistTransmute, archerProjection;
const fullTurn=Math.PI*2;
export const heroDirections=64;

export function heroHeadingOf(dx,dy,fallback=8){
  if(Math.hypot(dx,dy)<.0001)return fallback;
  const angle=Math.atan2((dy-dx)*.5,dx+dy);
  return (Math.round(angle/fullTurn*heroDirections)+heroDirections)%heroDirections;
}

export function heroHeadingVector(facing){
  const angle=facing*fullTurn/heroDirections;
  const right=Math.cos(angle)*.5,down=Math.sin(angle);
  const x=right-down,y=right+down,length=Math.hypot(x,y);
  return {x:x/length,y:y/length};
}

async function decodeArt(source,columns,rows,width,height){
  const image=new Image();
  image.src=source;
  await image.decode();
  if(image.naturalWidth!==columns*width||image.naturalHeight!==rows*height)
    throw Error('Unexpected character atlas dimensions: '+source.slice(0,120));
  return image;
}

export async function loadHeroArt(source,roleCount){
  const entries=heroRoles.map(async ({id})=>{
    const source=document.body?.getAttribute('data-hero-'+id+'-art')??heroAtlasFiles[id];
    const {width,height}=heroCelGeometry(id);
    return [id,await decodeArt(source,8,atlasRows,width,height)];
  });
  const alchemySource=document.body?.getAttribute('data-hero-alchemist-transmute-art')??'./world-alchemist-transmute.webp';
  const archerSource=document.body?.getAttribute('data-hero-archer-projection-art')??'./world-archer-projection.webp';
  const [old,alchemy,projection,...loaded]=await Promise.all([
    decodeArt(source,6,roleCount,144,112),decodeArt(alchemySource,8,3,heroCelWidth,heroCelHeight),
    decodeArt(archerSource,8,3,heroCelWidth,heroCelHeight),...entries,
  ]);
  legacy=old;
  alchemistTransmute=alchemy;
  archerProjection=projection;
  for(const [id,image] of loaded)atlases.set(id,image);
}

export async function loadSummonArt(source){
  summoned=await decodeArt(source,20,4,104,96);
}

export async function loadTaoistJiangshiArt(source){
  taoistJiangshi=await decodeArt(source,20,4,104,96);
}

export const heroAtlas=role=>role?atlases.get(role.id??role):legacy;

const alchemistPoseRows={clap:0,ground:1,blade:2};
const groundTransmutations=new Set(['alchemySpire','alchemyCannon','alchemyTar','alchemyWall','alchemyNova']);
export function alchemistActionPose(role,action,motion,time){
  if(role.id!=='alchemist'||!motion)return;
  if(action==='attack'&&motion.automail&&time>=motion.releaseAt)return 'blade';
  if(action!=='skill')return;
  const {style}=motion.spec;
  if(style==='alchemyBlade')return time>=motion.releaseAt?'blade':undefined;
  if(groundTransmutations.has(style))return time<motion.releaseAt?'clap':'ground';
  if(style==='alchemyCircuit')return 'clap';
}

const archerPoseRows={drawnBlades:0,crossingBlades:1,backstep:2};
export function archerActionPose(role,action,motion,time,backstep=false){
  if(role.id!=='archer')return;
  if(backstep)return 'backstep';
  if(action!=='skill'||!motion)return;
  if(motion.spec.style==='projectionTwin')return time<motion.releaseAt?'drawnBlades':'crossingBlades';
  if(motion.spec.style==='projectionEscape'&&time>=motion.releaseAt)return 'backstep';
}

export function archerVolleyFrame(motion,time){
  const spec=motion?.spec;
  if(!['projectionHound','projectionMeteor'].includes(spec?.style))return;
  const elapsed=time-motion.releaseAt, interval=motion.hitInterval??112;
  if(elapsed<0||elapsed>=interval*spec.hits)return;
  return elapsed%interval<interval*.57?4:3;
}

const cycles={idle:3,walk:6,attack:5,skill:6};
const summonOffsets={idle:0,walk:3,attack:9,skill:14};
// Eleven storage rows: idle; six footfall phases; attack windup/release; cast windup/release.
const clipRows={
  idle:[0],
  walk:[1,2,3,4,5,6],
  attack:[0,7,8,8,7],
  skill:[0,9,9,9,10,10,9,0],
};

export function heroSpriteFrame(facing,action,frame){
  const clip=clipRows[action]??clipRows.idle;
  const index=Math.max(0,Math.min(clip.length-1,Math.floor(frame)||0));
  return {column:gaitDirection(facing),row:clip[index]};
}

function legacyFrame(facing,action,frame){
  const back=facing>32,mirror=facing>16&&facing<48;
  const swing=action==='attack'?frame>=1&&frame<=3:action==='skill'&&frame>=2&&frame<=4;
  const walking=action==='walk'&&(frame===1||frame===2||frame===4||frame===5);
  return {column:(back?3:0)+(swing?2:walking?1:0),mirror};
}

function paintTrail(ctx,sheet,source,{width,height,anchor},size,facing,time,color,ninja){
  const angle=facing*fullTurn/heroDirections,dx=Math.cos(angle),dy=Math.sin(angle);
  ctx.save();
  ctx.filter='sepia(.4) saturate(1.25) hue-rotate('+color+'deg)';
  const alpha=ctx.globalAlpha,drift=(time%100)/100;
  for(let step=ninja?3:2;step>0;step--){
    const distance=(step+drift)*(ninja?8:6)*size;
    ctx.globalAlpha=alpha*.35*(1-(step+drift)/4);
    ctx.drawImage(sheet,source.column*width,source.row*height,width,height,
      -width*size/2-dx*distance,-anchor*size-dy*distance,width*size,height*size);
  }
  ctx.restore();
}

function paintNinjaMirages(ctx,sheet,source,size,time,reduced){
  const drift=reduced?0:Math.sin(time/206)*3;
  for(const side of reduced?[-1]:[-1,1]){
    ctx.save();
    ctx.translate(side*(29+drift)*size,side*3*size);
    ctx.globalAlpha*=.33;
    if(!reduced)ctx.filter='hue-rotate('+(side<0?145:223)+'deg) saturate(.74)';
    ctx.drawImage(sheet,source.column*heroCelWidth,source.row*heroCelHeight,heroCelWidth,heroCelHeight,
      -heroCelWidth*size/2,-heroCelAnchor*size,heroCelWidth*size,heroCelHeight*size);
    ctx.filter='none';
    if(!reduced)additive(ctx,c=>{
      const angle=side<0?-.45:Math.PI+.35;
      const phase=(time%600)/600;
      energyTail(c,0,-34*size,angle,18*size,3*size,side<0?'#69d2ff':'#ad71ff',phase);
      if(source.row>=7)crescentRibbon(c,0,-29*size,angle,24*size,1.9,'#b78aff',6*size,true,phase);
    });
    ctx.restore();
  }
}

export function paintHero(ctx,role,x,y,{facing=8,action='idle',frame=0,scale=1,fallen=false,marker=true,shadow=true,
  pose,hit,emerge=1,gait,opacity=1,appearance,rage=null,rageStrength=1,rageFrame=frame,time=0,reduced=false,
  mythicEffects=true,mythicGround=true,rageEffects=true,legacySamurai=false,spiritBellAt,ancient=false,
  detailEffects=true,releasePose,chargeStride,roulette,alchemistPose,archerPose,castClip,combatPose}={}){
  const taoistGuard=role.id==='taoist-jiangshi';
  const pet=taoistGuard||role.id==='jiangshi';
  const standard=!pet&&!legacySamurai;
  const alchemyRow=role.id==='alchemist'&&!fallen?alchemistPoseRows[alchemistPose]:undefined;
  const transmuting=alchemyRow!==undefined&&alchemistTransmute;
  const archerRow=role.id==='archer'&&!fallen?archerPoseRows[archerPose]:undefined;
  const projecting=archerRow!==undefined&&archerProjection;
  const sheet=projecting?archerProjection:transmuting?alchemistTransmute:taoistGuard?taoistJiangshi:pet?summoned:legacySamurai?legacy:heroAtlas(role);
  if(!sheet)return;
  const lowPower=lowPowerEffects(ctx);
  scale*=legacySamurai?1:heroBodyScale(taoistGuard?'taoist':role);
  if(fallen){action='idle';frame=0;combatPose=null;}
  else if(action==='idle'&&gait?.moving)action='walk';
  if(action==='walk'){
    const walk=chargeStride!=null?Math.floor(chargeStride*6)%6:gait?.walkFrame??(gait?.phase==null?frame:Math.floor(gait.phase/fullTurn*6));
    frame=walk;
  }else if(action==='skill'&&releasePose!=null)frame=releasePose;
  else if(combatPose)frame=combatPose.frame;
  const reading=role.id==='priest'&&action==='skill'&&['prayer','rally'].includes(castClip);
  const source=reading?{column:gaitDirection(facing),row:9}:projecting?{column:gaitDirection(facing),row:archerRow}:transmuting?{column:gaitDirection(facing),row:alchemyRow}:standard?heroSpriteFrame(facing,action,frame):pet?
    {column:summonOffsets[action]+Math.min(cycles[action]-1,frame),row:Math.floor(facing/16),mirror:false}:
    {...legacyFrame(facing,action,frame),row:role.row};
  const cel=!standard?(pet?{width:104,height:96,anchor:81}:{width:144,height:112,anchor:100}):
    projecting||transmuting?baseCel:heroCelGeometry(role);
  const {width,height,anchor}=cel;
  const route=standard&&!fallen?appearance?.polymorph?.route:null;
  const mythic=route?(appearance.mythicLight??mythicLightStyle(role,route)):null;
  const size=(pet&&!taoistGuard?1.44:.93)*scale;
  const intensity=standard&&!fallen&&rage?Math.max(0,Math.min(1,rageStrength)):0;
  const mount=intensity&&rageEffects&&role.id==='knight'?knightMountPose(facing,action,time,reduced):null;
  const mountRender=mount?{facing,reduced,action,frame:rageFrame,scale,mount}:null;
  ctx.save();
  ctx.translate(x,y);
  if(mythic&&mythicEffects&&mythicGround)paintMythicGround(ctx,0,0,mythic,time,scale,reduced||lowPower);
  if(shadow)paintSceneShadow(ctx,0,1,(mount?61:38)*scale,.83,(mount?23:13)*scale);
  if(marker&&!fallen){
    const angle=facing*fullTurn/heroDirections,dx=Math.cos(angle),dy=Math.sin(angle);
    const radius=13*scale;
    ctx.beginPath();
    ctx.moveTo(dx*(radius+5*scale),dy*(radius+5*scale));
    ctx.lineTo(dx*radius-dy*2.5*scale,dy*radius+dx*2.5*scale);
    ctx.lineTo(dx*radius+dy*2.5*scale,dy*radius-dx*2.5*scale);
    ctx.closePath();
    ctx.fillStyle=(role.color??'#eed888')+'b5';
    ctx.fill();
  }
  if(fallen){ctx.translate(0,-9);ctx.globalAlpha*=.64;}
  if(emerge<1){
    ctx.beginPath();ctx.rect(-100,-120,200,122);ctx.clip();
    ctx.translate(0,Math.max(0,1-emerge)*61*scale);
  }
  if(mount){
    ctx.save();ctx.globalAlpha*=intensity;
    paintRageAdornment(ctx,rage,0,0,time,{...mountRender,layer:'back'});
    ctx.restore();
    ctx.save();
  }
  const bob=fallen||mount||action==='attack'||action==='skill'?0:(gait?.bob??0)*scale*.48;
  ctx.translate((pose?.offsetX??0)+(hit?.x??0)+(mount?.riderX??0)*scale,
    mount?mount.riderY*scale:(pose?.offsetY??0)+(hit?.y??0)-bob);
  if(intensity&&rageEffects&&role.id==='priest')ctx.translate(0,-seraphLift(time,reduced||lowPower)*scale*intensity);
  if(intensity&&rageEffects&&role.id==='mage')ctx.translate(0,-(3+(reduced?0:Math.sin(time/450)*1.5))*scale*intensity);
  ctx.globalAlpha*=opacity;
  if(combatPose&&detailEffects&&combatPose.samurai){
    const tilt=reduced?0:combatPose.rotation;
    ctx.save();ctx.scale(size,size);
    paintSamuraiBasicSlash(ctx,Math.sin(tilt)*37,-37,combatPose.aim,32,combatPose.beat,combatPose,reduced||lowPower);
    ctx.restore();
  }
  if(combatPose?.knight&&detailEffects){
    ctx.save();ctx.scale(size,size);
    paintKnightBasicMotion(ctx,combatPose,{simple:reduced||lowPower,articulated:!reduced});
    ctx.restore();
  }
  if(combatPose&&!reduced){
    ctx.rotate(combatPose.rotation);
    ctx.transform(1,0,combatPose.lean,combatPose.scaleY,0,0);
  }
  if(source.mirror)ctx.scale(-1,1);
  if(mount){ctx.beginPath();ctx.rect(-width*size/2,-height*size,width*size,(height-28)*size);ctx.clip();}
  ctx.imageSmoothingEnabled=true;
  if(ancient)paintAncientMantle(ctx,facing,size,time,reduced||lowPower);
  if(standard&&!lowPower&&!reduced&&action==='walk'&&(mythic&&mythicEffects||role.id==='ninja'&&detailEffects))
    paintTrail(ctx,sheet,source,cel,size,facing,time,role.id==='ninja'?226:206,role.id==='ninja');
  if(role.id==='ninja'&&action==='walk'&&detailEffects&&!reduced&&!lowPower)paintChakraRun(ctx,facing,time,size);
  const palette=standard?getHeroPaletteCel(sheet,role,source,appearance,
    mythicEffects?mythic:null,rageEffects&&intensity?rage:null,cel):null;
  if(mythic&&mythicEffects)paintMythicAir(ctx,mythic,null,size,time,reduced||lowPower);
  if(intensity&&rageEffects&&role.id==='ninja')paintNinjaMirages(ctx,sheet,source,size,time,reduced||lowPower);
  if(palette?.rim){
    ctx.save();
    ctx.globalAlpha*=intensity&&rageEffects?intensity:1;
    paintHeroRim(ctx,palette.rim,size,time,reduced||lowPower,cel);
    ctx.restore();
  }
  if(legacySamurai&&!hit?.flash)ctx.filter='sepia(.4) saturate(.8)';
  const paintCel=(frame,paint)=>{
    drawSprite(ctx,paint?.image??sheet,hit?.flash,paint?.image?0:frame.column*width,paint?.image?0:frame.row*height,width,height,
      -width*size/2,-anchor*size,width*size,height*size);
  };
  const rest=standard&&!projecting&&!transmuting&&!reduced?combatPose?.rest??0:0;
  if(rest){
    const idle={column:source.column,row:0};
    const idlePalette=getHeroPaletteCel(sheet,role,idle,appearance,mythicEffects?mythic:null,rageEffects&&intensity?rage:null,cel);
    ctx.save();ctx.globalAlpha*=rest;paintCel(idle,idlePalette);ctx.restore();
  }
  ctx.save();ctx.globalAlpha*=1-rest;
  if(combatPose?.knight&&!reduced)paintKnightSwordCel(ctx,source,cel,size,combatPose,()=>paintCel(source,palette));
  else paintCel(source,palette);
  ctx.restore();
  if(combatPose?.samurai&&detailEffects)paintSamuraiBladeGlint(ctx,source.column,source.row,size,combatPose,reduced||lowPower);
  if(combatPose?.knight&&detailEffects)paintKnightContactGlow(ctx,source.column,source.row,size,combatPose,reduced||lowPower);
  if(detailEffects&&!fallen&&role.id==='ninja'&&intensity&&rageEffects)paintChakraEyes(ctx,source.column,source.row,size,time,intensity);
  if(detailEffects&&!fallen&&role.id==='priest'&&!reduced&&!lowPower)paintCodexLight(ctx,source.column,size,time,reading);
  if(detailEffects&&!fallen&&role.id==='mage'&&!reduced&&!lowPower)paintAstralMotes(ctx,time,size);
  if(detailEffects&&!fallen&&role.id==='jester'){
    const side=source.column>=3&&source.column<=5?1:-1;
    const hover=(reduced||lowPower?0:Math.sin(time/370)*2);
    paintJesterWheel(ctx,side*31*scale,(-48+hover)*scale,.54*scale,time,reduced||lowPower,roulette);
  }
  if(role.id==='taoist'&&action==='walk'&&!fallen&&spiritBellAt!==undefined)
    paintSpiritBell(ctx,size,time,spiritBellAt,{rear:source.column>=5,reduced:reduced||lowPower});
  if(mount){
    ctx.restore();
    ctx.save();ctx.globalAlpha*=intensity;
    paintRageAdornment(ctx,rage,0,0,time,{...mountRender,layer:'front'});
    ctx.restore();
  }
  ctx.restore();
}

export function paintHeroPortrait(canvas,role){
  const sheet=heroAtlas(role);
  if(!sheet)return;
  const ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.imageSmoothingEnabled=true;
  const size=Math.min(canvas.width,canvas.height);
  const x=(canvas.width-size)/2,y=(canvas.height-size)/2;
  const {width,anchor}=heroCelGeometry(role);
  ctx.drawImage(sheet,2*width+(width-heroCelWidth)/2+35,anchor-heroCelAnchor+12,38,38,x,y,size,size);
}

export function heroActionFrame(now,start,release,end){
  if(now<release)return Math.min(3,Math.floor(Math.max(0,now-start)/Math.max(1,release-start)*4));
  return 4+Math.min(3,Math.floor((now-release)/Math.max(1,end-release)*4));
}

export function heroMotionFrame(action,elapsed,duration){
  const count=cycles[action];
  const phase=Math.max(0,elapsed)/duration;
  if(action==='idle'||action==='walk')return Math.floor((phase%1)*count);
  return Math.min(count-1,Math.floor(phase*count));
}
