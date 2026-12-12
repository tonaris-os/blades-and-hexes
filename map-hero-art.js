import { additive,crescentRibbon,drawSprite,energyTail,lowPowerEffects } from './map-vfx-drawing.js';
import { getHeroPaletteCel,heroWeaponLight,paintHeroRim } from './map-hero-palette.js';
import { paintSceneShadow } from './map-scene-sprites.js';
import { mythicLightStyle } from './map-equipment-appearance.js';
import { paintMythicAir,paintMythicGround } from './map-mythic-art.js';
import { knightMountPose,paintRageAdornment } from './map-rage-art.js';
import { paintSpiritBell } from './map-taoist-procession.js';
import { paintSamuraiCel,samuraiDirection } from './map-samurai-art.js';

import { paintTacticalGreatsword,paintTacticalPortrait } from './map-greatsword-art.js';
import { paintJester,paintJesterPortrait } from './map-jester-art.js';
import { heroBodyScale } from './map-hero-roles.js';
import { hasReforgedHero,paintAncientMantle,paintReforgedHero,paintReforgedPortrait } from './map-reforged-hero-art.js';

let original, samurai, knight, summoned, taoistJiangshi;
const fullTurn = Math.PI * 2;
export const heroDirections = 64;

export function heroHeadingOf(dx, dy, fallback = 8) {
  if (Math.hypot(dx, dy) < .0001) return fallback;
  const angle = Math.atan2((dy - dx) * .5, dx + dy);
  return (Math.round(angle / fullTurn * heroDirections) + heroDirections) % heroDirections;
}

export function heroHeadingVector(facing){
  const angle=facing*fullTurn/heroDirections;
  const right=Math.cos(angle)*.5, down=Math.sin(angle);
  const x=right-down, y=right+down, length=Math.hypot(x,y);
  return {x:x/length,y:y/length};
}

async function decodeArt(source, columns, rows, width, height) {
  const image = new Image();
  image.src = source;
  await image.decode();
  if (image.naturalWidth !== columns * width || image.naturalHeight !== rows * height) {
    throw new Error('Unexpected character atlas dimensions');
  }
  return image;
}

export async function loadHeroArt(source,roleCount,samuraiSource=document.body?.dataset.samuraiArt??'./world-samurai-sengoku.webp',
  knightSource=document.body?.dataset.knightArt??'./world-knight-tower.webp') {
  [original,samurai,knight]=await Promise.all([decodeArt(source,6,roleCount,144,112),
    decodeArt(samuraiSource,8,1,144,112),decodeArt(knightSource,8,1,144,112)]);
}

export async function loadSummonArt(source) {
  summoned = await decodeArt(source, 20, 4, 104, 96);
}

export async function loadTaoistJiangshiArt(source) {
  taoistJiangshi = await decodeArt(source, 20, 4, 104, 96);
}

export const heroAtlas=role=>role?.id==='samurai'?samurai:role?.id==='knight'?knight:original;

const cycles = { idle: 3, walk: 6, attack: 5, skill: 6 };
const summonRow = [0, 1, 2, 3];
const offsets = { idle: 0, walk: 3, attack: 9, skill: 14 };

function originalFrame(facing, action, frame) {
  const back = facing > 32;
  const mirror = facing > 16 && facing < 48;
  const swing = action === 'attack' ? frame >= 1 && frame <= 3 : action === 'skill' && frame >= 2 && frame <= 4;
  const walking = action === 'walk' && (frame === 1 || frame === 2 || frame === 4 || frame === 5);
  return { column: (back ? 3 : 0) + (swing ? 2 : walking ? 1 : 0), mirror };
}

function paintMythicTrail(ctx,role,appearance,route,facing,frame,size,scale,time){
  const angle=facing*fullTurn/heroDirections, dx=Math.cos(angle),dy=Math.sin(angle);
  ctx.save();
  ctx.globalCompositeOperation='lighter';
  const alpha=ctx.globalAlpha;
  const copies=role.id==='ninja'?4:3, drift=(time%100)/100;
  for(let step=copies;step>=1;step--){
    const eightWay=role.id==='samurai'||role.id==='knight';
    const {column,mirror}=eightWay?{column:samuraiDirection(facing),mirror:false}:originalFrame(facing,'walk',(frame+cycles.walk-step)%cycles.walk);
    const sprite=getHeroPaletteCel(heroAtlas(role),role,column,appearance,route,null,eightWay?0:role.row);
    if(!sprite)continue;
    ctx.save();
    const distance=(step+drift)*6.6*scale;
    ctx.translate(-dx*distance,-dy*distance);
    if(mirror)ctx.scale(-1,1);
    ctx.globalAlpha=alpha*.31*(1-(step+drift)/(copies+1))**1.6;
    paintHeroRim(ctx,sprite.rim,size,0,true);
    ctx.drawImage(sprite.echo,-72*size,-100*size,144*size,112*size);
    ctx.restore();
  }
  ctx.restore();
}

function paintNinjaDoubles(ctx,sprite,size,action,frame,time,opacity,reduced){
  const cut=!reduced&&(action==='attack'||action==='skill')&&frame>0;
  const phase=cut?Math.min(1,frame/4):0;
  const drift=reduced?0:Math.sin(time/206)*3;
  for(const side of [-1,1]){
    const lateral=side*(31+drift)*(cut?Math.cos(phase*Math.PI):1);
    const height=cut?Math.sin(phase*Math.PI)*12*side:side*4;
    ctx.save();ctx.translate(lateral*size,height*size);
    ctx.globalAlpha*=opacity*(cut?.31:.41);
    paintHeroRim(ctx,sprite.rim,size,time,reduced);
    ctx.filter=side<0?'hue-rotate(145deg) saturate(.72)':'hue-rotate(223deg) saturate(.8)';
    ctx.drawImage(sprite.echo,-72*size,-100*size,144*size,112*size);
    ctx.filter='none';
    if(!reduced)additive(ctx,c=>{
      const angle=side<0?-.45:Math.PI+.35;
      energyTail(c,0,-34*size,angle,(cut?36:15)*size,3*size,side<0?'#69d2ff':'#ad71ff',phase);
      if(cut)crescentRibbon(c,0,-29*size,angle,24*size,1.9,'#b78aff',6*size,true,phase);
    });
    ctx.restore();
  }
}

// Tower shield silhouettes in the front and shield-side three-quarter cels.
const knightShields={
  1:[[82,43],[91,36],[95,36],[95,65],[90,85],[84,74]],
  2:[[87,44],[117,34],[127,38],[127,67],[118,89],[101,76]],
  3:[[72,43],[86,36],[94,38],[93,68],[86,83],[78,75]],
  4:[[59,47],[68,38],[84,43],[80,68],[72,87],[64,76]],
};

function clipKnightShield(ctx,column,size){
  ctx.beginPath();
  for(const [index,[x,y]] of knightShields[column].entries()){
    const dx=(x-72)*size,dy=(y-100)*size;
    if(index===0)ctx.moveTo(dx,dy);else ctx.lineTo(dx,dy);
  }
  ctx.closePath();ctx.clip();
}

export function paintHero(ctx, role, x, y, { facing = 8, action = 'idle', frame = 0, scale = 1, fallen = false, marker = true, shadow = true, pose, hit, emerge=1, gait, opacity=1, appearance, rage=null, rageStrength=1, rageFrame=frame, time=0, reduced=false, mythicEffects=true, mythicGround=true, rageEffects=true, samuraiEffects=true, legacySamurai=false, spiritBellAt, ancient=false, detailEffects=true, bladeBeat, castClip, releasePose, readyStance, chargeStride, roulette, samuraiWeapons=true } = {}) {
  const taoistGuard=role.id==='taoist-jiangshi';
  const pet=taoistGuard||role.id==='jiangshi';
  const demon=role.id==='samurai'&&!legacySamurai;
  const eightWay=demon||role.id==='knight';
  const jester=role.id==='jester';
  const reforged=jester||hasReforgedHero(role.id);
  const lowPower=lowPowerEffects(ctx);
  scale*=legacySamurai?1:heroBodyScale(role);
  const sheet=taoistGuard?taoistJiangshi:pet?summoned:eightWay?heroAtlas(role):original;
  if(!sheet&&!reforged)return;
  if((reforged||demon)&&action==='idle'&&gait?.moving)action='walk';
  if(action==='walk'&&gait?.walkFrame!==undefined)frame=gait.walkFrame;
  // Keep the authored head, body and equipment together as one cel.
  const source=pet?{column:offsets[action]+frame,mirror:false}:
    eightWay?{column:samuraiDirection(facing),mirror:false}:originalFrame(facing,action,frame);
  const row=pet?summonRow[Math.floor(facing/16)]:eightWay?0:role.row;
  const width=pet?104:144, height=pet?96:112;
  const anchor=pet?81:100;
  const route=!pet&&!fallen?appearance?.polymorph?.route:null;
  const mythic=route?(appearance.mythicLight??mythicLightStyle(role,route)):null;
  const size=(pet?1.44:.93)*scale;
  const intensity=!pet&&!fallen&&rage?Math.max(0,Math.min(1,rageStrength)):0;
  const mount=intensity&&rageEffects&&role.id==='knight'?knightMountPose(facing,action,time,reduced):null;
  const mountRender=mount?{facing,reduced,action,frame:rageFrame,scale,mount}:null;
  ctx.save();
  ctx.translate(x, y);
  if(mythic&&mythicEffects&&mythicGround)paintMythicGround(ctx,0,0,mythic,time,scale,reduced);
  if(shadow)paintSceneShadow(ctx,0,1,(mount?61:38)*scale,.83,(mount?23:13)*scale);
  if (marker && !fallen) {
    const angle = facing * fullTurn / heroDirections, dx = Math.cos(angle), dy = Math.sin(angle);
    const radius = 13 * scale;
    ctx.beginPath();
    ctx.moveTo(dx * (radius + 5 * scale), dy * (radius + 5 * scale));
    ctx.lineTo(dx * radius - dy * 2.5 * scale, dy * radius + dx * 2.5 * scale);
    ctx.lineTo(dx * radius + dy * 2.5 * scale, dy * radius - dx * 2.5 * scale);
    ctx.closePath();
    ctx.fillStyle = (role.color ?? '#eed888') + 'b5';
    ctx.fill();
  }
  if (fallen) {
    ctx.translate(0, -9);
    ctx.globalAlpha *= .64;
  }
  if(emerge<1){
    ctx.beginPath();ctx.rect(-100,-120,200,122);ctx.clip();
    ctx.translate(0,Math.max(0,1-emerge)*61*scale);
  }
  if(mount){
    ctx.save();ctx.globalAlpha*=intensity;
    paintRageAdornment(ctx,rage,0,0,time,{...mountRender,layer:'back'});
    ctx.restore();
  }
  const bob=fallen||mount?0:(gait?.bob??0)*scale;
  const actorX=(pose?.offsetX??0)+(hit?.x??0)+(mount?.riderX??0)*scale;
  const actorY=mount?mount.riderY*scale:(pose?.offsetY??0)+(hit?.y??0)-bob;
  if(mount)ctx.save();
  ctx.translate(actorX,actorY);
  if(intensity&&rageEffects&&role.id==='mage')ctx.translate(0,-(3+(reduced?0:Math.sin(time/450)*1.5))*scale*intensity);
  ctx.globalAlpha*=opacity;
  if(ancient)paintAncientMantle(ctx,facing,size,time,reduced||lowPower);
  if(!reforged&&!lowPower&&!reduced&&mythic&&mythicEffects&&action==='walk')
    paintMythicTrail(ctx,role,appearance,route,facing,frame,size,scale,time);
  if(source.mirror&&!reforged)ctx.scale(-1,1);
  if(mount){
    // Mask the boots and only the bottom of the greaves; the cel remains undistorted.
    ctx.beginPath();ctx.rect(-82*size,-110*size,164*size,194*size);ctx.clip();
  }
  ctx.imageSmoothingEnabled=true;
  const palette=pet||reforged?null:getHeroPaletteCel(sheet,role,source.column,appearance,route,null,row);
  const awakened=intensity&&!reforged?getHeroPaletteCel(sheet,role,source.column,appearance,route,rage,row):null;
  if(mythic&&mythicEffects){
    // The entire aura stack sits beneath the authored cel, including the weapon glow.
    paintHeroRim(ctx,palette?.rim,size,time,reduced);
    paintMythicAir(ctx,mythic,demon||reforged?null:heroWeaponLight(role,source.column,row),size,time,reduced);
  }
  if(awakened?.rim&&rageEffects){
    if(role.id==='ninja')paintNinjaDoubles(ctx,awakened,size,action,rageFrame,time,intensity,reduced);
    ctx.save();ctx.globalAlpha*=intensity*(mythic?.55:1);paintHeroRim(ctx,awakened.rim,size,time,reduced);ctx.restore();
  }
  const gearTint=awakened?null:palette?.image;
  if(demon)paintSamuraiCel(ctx,{sheet:gearTint??sheet,column:source.column,sourceX:gearTint?0:source.column*width,
    size,action:fallen?'idle':action,frame,gait,flash:hit?.flash,time,reduced,
    intensity:rageEffects?intensity:0,finish:appearance?.main?.blade,offhandFinish:appearance?.offhand?.blade,
    dualMythic:!fallen&&mythicEffects&&appearance?.dualBlades,
    effects:!fallen,embers:!fallen&&samuraiEffects,bladeBeat,weapons:samuraiWeapons});
  else if(role.id==='greatsword')paintTacticalGreatsword(ctx,{facing,action:fallen?'idle':action,frame,size,time,reduced,appearance,
    rage:rageEffects&&intensity?rage:null,flash:hit?.flash,effects:detailEffects&&!fallen,gait,bladeBeat,castClip,releasePose,readyStance,chargeStride});
  else if(jester)paintJester(ctx,{facing,action:fallen?'idle':action,frame:releasePose??frame,size,time,reduced:reduced||lowPower,
    gait,appearance,roulette,effects:detailEffects&&!fallen,readyStance});
  else if(reforged)paintReforgedHero(ctx,role.id,{facing,action:fallen?'idle':action,frame,size,time,reduced,
    appearance,rage:rageEffects&&intensity?rage:null,flash:hit?.flash,effects:detailEffects&&!fallen,bladeBeat,castClip,releasePose});
  else drawSprite(ctx,gearTint??sheet,hit?.flash,gearTint?0:source.column*width,gearTint?0:row*height,
    width,height,-width*size/2,-anchor*size,width*size,height*size);
  if(role.id==='taoist'&&action==='walk'&&!fallen&&spiritBellAt!==undefined)
    paintSpiritBell(ctx,size,time,spiritBellAt,{rear:source.column>=3,reduced});
  if(mount){
    ctx.restore();
    ctx.save();ctx.globalAlpha*=intensity;
    paintRageAdornment(ctx,rage,0,0,time,{...mountRender,layer:'front'});
    ctx.restore();
    if(knightShields[source.column]){
      // The near-side tower shield overlaps the saddle trim.
      ctx.save();ctx.translate(actorX,actorY);
      if(source.mirror)ctx.scale(-1,1);
      ctx.globalAlpha*=opacity;
      clipKnightShield(ctx,source.column,size);
      drawSprite(ctx,sheet,hit?.flash,source.column*width,row*height,width,height,
        -width*size/2,-anchor*size,width*size,height*size);
      ctx.restore();
    }
  }
  ctx.restore();
}

export function paintHeroPortrait(canvas,role) {
  if(!original)return;
  const ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.imageSmoothingEnabled=true;
  const size=Math.min(canvas.width,canvas.height);
  const x=(canvas.width-size)/2,y=(canvas.height-size)/2;
  if(role.id==='jester')paintJesterPortrait(ctx,x,y,size);
  else if(role.id==='greatsword')paintTacticalPortrait(ctx,x,y,size);
  else if(hasReforgedHero(role.id))paintReforgedPortrait(ctx,role.id,x,y,size);
  else if(role.id==='samurai')ctx.drawImage(samurai,2*144+49,14,46,46,x,y,size,size);
  else if(role.id==='knight')ctx.drawImage(knight,2*144+54,8,50,50,x,y,size,size);
  else ctx.drawImage(original,49,role.row*112+17,49,49,x,y,size,size);
}

export function heroActionFrame(now,start,release,end) {
  if(now<release) return Math.min(3,Math.floor(Math.max(0,now-start)/Math.max(1,release-start)*4));
  return 4+Math.min(3,Math.floor((now-release)/Math.max(1,end-release)*4));
}

export function heroMotionFrame(action, elapsed, duration) {
  const count = cycles[action];
  const phase = Math.max(0, elapsed) / duration;
  if (action === 'idle' || action === 'walk') return Math.floor((phase % 1) * count);
  return Math.min(count - 1, Math.floor(phase * count));
}

