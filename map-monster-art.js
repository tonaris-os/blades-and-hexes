import { loadMythicMonsterArt,paintMythicMonster,paintGuardWall,paintMythicProjectile,paintMythicField,paintStoneFall,paintSpirits } from './map-monster-myth-art.js';
import { eliteAffixes,ecologyTimings } from './map-monster-ai.js';
import { ecologySize,monsterElements } from './map-monster-ecology.js';
import { spreadRadius } from './map-combat.js';
import { MonsterTier,monsterTier,tierConfig } from './map-monster-tiers.js';
import { paintTierMarker } from './map-tier-markers.js';
import { heroHeadingOf,paintHero } from './map-hero-art.js';
import { getHeroRole } from './map-hero-roles.js';
import { facingVector } from './map-monster-facing.js';
import { attackAfflictions } from './map-hero-afflictions.js';
import { conditions } from './map-skill-conditions.js';
import { managedBasic } from './map-vfx-manager.js';
import { additive,drawSprite,glow,groundScale,TAU,crescentRibbon,useAdditiveBlend } from './map-vfx-drawing.js';
import { monsterDeathMs,monsterSpriteColumn, monsterSpriteMotion,monsterActionPose, spriteAnchor, spriteColumns, spriteDirections, spriteHeight, spriteWidth } from './map-monster-sheets.js';
import { paintSceneShadow } from './map-scene-sprites.js';
import { getPaintedMonsterFrame,hasPaintedMonster,loadPaintedMonsterArt,paintedAnchor,paintedCellSize } from './map-monster-raster.js';

const sheets = new Map(), pendingSheets = new Map(), sheetSources = new Map();

function loadSheet(key) {
  if (sheets.has(key)) return Promise.resolve(sheets.get(key));
  if (pendingSheets.has(key)) return pendingSheets.get(key);
  const image = new Image();
  image.src = sheetSources.get(key);
  const loading = image.decode().then(() => {
    if (image.naturalWidth !== spriteWidth * spriteColumns || image.naturalHeight !== spriteHeight * spriteDirections)
      throw new Error('Unexpected monster sprite dimensions: ' + key);
    if (key.startsWith('boss')) {
      const discarded = [...sheets.keys()].filter(other => other.startsWith('boss')).slice(0, -2);
      for (const other of discarded) sheets.delete(other);
    }
    sheets.set(key, image);
    return image;
  }).finally(()=>pendingSheets.delete(key));
  pendingSheets.set(key, loading);
  return loading;
}

export async function loadMonsterArt(sources,paintedSource) {
  for (const [key, url] of sources) sheetSources.set(key, url);
  await Promise.all([
    ...sources.filter(([key]) => !key.startsWith('boss')).map(([key]) => loadSheet(key)),
    loadPaintedMonsterArt(paintedSource),loadMythicMonsterArt(),
  ]);
}

export function monsterDrawSize(mob) {
  return ecologySize(mob)??(!mob.tier&&mob.rank==='normal'&&mob.type?.size<1?mob.type.size:tierConfig(mob).size);
}
const artOf=mob=>mob.trainingDummy?(mob.rank==='boss'?'armored-dummy':'dummy'):mob.art??mob.type?.art;
const legacyBodyScale=key=>key==='boss-world-leviathan'?1.42:1;
export const monsterHeadHeight=mob=>{
  const art=artOf(mob)??mob.type?.sheet;
  return (hasPaintedMonster(art)||legacyBodyScale(art)>1?82:65)*monsterDrawSize(mob);
};

function paintTierAura(c,mob,x,y,size,time){
  const tier=monsterTier(mob);
  if(tier===MonsterTier.NORMAL)return;
  const radius=24*size,phase=time*.0018,color=tierConfig(mob).aura;
  c.save();c.translate(x,y);c.scale(1,groundScale);useAdditiveBlend(c);
  c.lineWidth=1.25;c.strokeStyle=color;c.fillStyle=color;
  c.globalAlpha=.29;c.beginPath();c.arc(0,0,radius,0,Math.PI*2);c.stroke();
  if(tier===MonsterTier.ELITE){
    c.rotate(phase);c.globalAlpha=.44;
    for(let i=0;i<3;i++){c.beginPath();c.arc(0,0,radius,i*2.094,i*2.094+1.13);c.stroke();}
  }else if(tier===MonsterTier.MAP_BOSS){
    for(let i=0;i<9;i++){
      const a=i*.698+phase*.24,lift=4+5*(.5+.5*Math.sin(phase*4+i*2));
      c.globalAlpha=.42+.27*Math.sin(phase*3+i);
      const px=Math.cos(a)*radius,py=Math.sin(a)*radius;
      c.beginPath();c.moveTo(px-4,py);c.quadraticCurveTo(px-4,py-4,px+1,py-lift);
      c.quadraticCurveTo(px+6,py-2,px+3,py+1);c.fill();
    }
  }else if(tier===MonsterTier.REGION_BOSS){
    c.globalAlpha=mob.poiseBrokenUntil>time?.28:.8;
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,dx=Math.cos(a),dy=Math.sin(a);
      c.beginPath();c.moveTo(dx*radius*.56,dy*radius*.56);
      c.lineTo(dx*radius*.77-dy*5,dy*radius*.77+dx*5);
      c.lineTo(dx*radius*1.10,dy*radius*1.10);c.stroke();
    }
  }else{
    c.rotate(phase*.45);c.globalAlpha=.5+.13*Math.sin(phase*3);
    c.beginPath();c.arc(0,0,radius*.8,0,Math.PI*2);c.stroke();
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,b=a+Math.PI*.75;
      c.beginPath();c.moveTo(Math.cos(a)*radius,Math.sin(a)*radius);
      c.lineTo(Math.cos(b)*radius,Math.sin(b)*radius);c.stroke();
    }
  }
  c.restore();
}

function paintContactShadow(c,x,y,size,selected,opacity){
  const radius=21*size;
  c.save();
  c.globalAlpha*=opacity;
  paintSceneShadow(c,x,y+1,46*size,.86,17*size);
  if(selected){c.beginPath();c.ellipse(x,y,radius,radius*groundScale,0,0,TAU);c.lineWidth=1.25;c.strokeStyle='#d4ae75b0';c.stroke();}
  c.restore();
}

function paintCastSigil(c,mob,x,y,size,time){
  const cast=mob.cast;
  if(!cast||cast.cancelled||cast.kind==='melee'||time>=cast.hitAt||mob.rank!=='boss')return;
  const radius=30*size,charge=Math.max(0,(time-cast.starts)/Math.max(1,cast.hitAt-cast.starts));
  c.save();c.translate(x,y);c.scale(1,groundScale);
  c.fillStyle='#211229c9';c.beginPath();c.arc(0,0,radius,0,TAU);c.fill();
  useAdditiveBlend(c);c.rotate(time*.0009);
  c.strokeStyle=mob.phase===3?'#ca6130':tierConfig(mob).aura;
  c.globalAlpha=.24+.50*charge;c.lineWidth=1.4;
  c.beginPath();c.arc(0,0,radius,0,TAU);c.stroke();
  c.beginPath();c.arc(0,0,radius*.78,0,TAU*charge);c.stroke();
  for(let i=0;i<12;i++){
    const angle=i*TAU/12;
    c.save();c.rotate(angle);c.beginPath();c.moveTo(-2,-radius*.91);
    c.lineTo(1,-radius*.83);c.lineTo(4,-radius*.92);c.stroke();c.restore();
  }
  c.restore();
}

function paintMonsterBody(ctx,mob,x,y,size,time,feedback,reduced){
  if(paintMythicMonster(ctx,mob,x,y,size,time,feedback,reduced))return;
  const art=artOf(mob),painted=hasPaintedMonster(art),facing=((mob.facing??0)%spriteDirections+spriteDirections)%spriteDirections;
  const key=painted?(mob.type?.sheet??mob.family):(art??mob.type?.sheet??(mob.family==='drake'&&mob.rank==='boss'?'boss':mob.family));
  const robe=art==='jiangshi-original';
  const robber=mob.escortBandit&&mob.element!=='亡靈';
  const sheet=sheets.get(key);
  const sinceHit=time-(mob.lastHit??-Infinity),hold=mob.recoil?.hold??0;
  const pose=monsterActionPose(mob,feedback?.time??(sinceHit>=0&&sinceHit<hold?mob.lastHit:time),reduced);
  const raster=painted?getPaintedMonsterFrame(art,pose):null;
  if(!raster&&!sheet&&!robe&&!robber){
    if(sheetSources.has(key)&&!pendingSheets.has(key))void loadSheet(key).catch(error=>console.error(error));
    return;
  }
  const flash=feedback?.flash??(sinceHit>=0&&sinceHit<50);
  const death=mob.deathAt==null?0:Math.max(0,time-mob.deathAt);
  const explosion=mob.ecologyBrain==='exploder'&&mob.deathAt!=null;
  const stone=mob.race==='construct',spirit=mob.race==='spirit'||mob.race==='undead';
  const fall=death&&!explosion&&!stone&&!spirit?Math.min(1,death/285):0;
  const fade=death>220&&!explosion?Math.max(0,(monsterDeathMs-death)/(monsterDeathMs-220)):1;
  ctx.save();ctx.translate(x+(feedback?.x??0),y+(feedback?.y??0));ctx.imageSmoothingEnabled=false;
  if(explosion){
    const build=Math.min(1,death/1100),bulge=1+.32*build+Math.sin(death*.031)*.04*build;
    ctx.scale(bulge,bulge);
    ctx.fillStyle="#ff864256";ctx.beginPath();ctx.ellipse(0,-32*size,22*size*build,28*size*build,0,TAU);ctx.fill();
  }else if(death){
    const progress=Math.min(1,death/monsterDeathMs);
    if(stone)paintStoneFall(ctx,73*size,progress,reduced);
    if(spirit){paintSpirits(ctx,73*size,progress,reduced);ctx.translate(0,-progress*10*size);}
  }
  ctx.globalAlpha*=fade*(mob.bossMechanic==='illusion'?.65:1);
  if(!death&&!reduced){
    const lift=pose.style==='flight'?2*Math.sin(pose.beat):pose.style==='quadruped'&&pose.moving?-Math.abs(pose.weight)*2:0;
    ctx.translate((pose.vector.x+pose.vector.y)*pose.release*2*size,lift*size);
    ctx.scale(1+pose.release*.045,1+pose.breath-pose.windUp*.025);
  }
  if(mob.visual?.hue&&!reduced&&!flash&&raster)ctx.filter='hue-rotate('+mob.visual.hue+'deg)';
  if(fall>.04){
    const side=facing>=8&&facing<24?-1:1;
    ctx.rotate(side*(reduced?1.37:1.37*(1-(1-fall)**2)));
  }
  if(robe||robber){
    const aim=facingVector(facing),action=pose.action==='idle'?'idle':pose.action==='walk'||pose.action==='chase'?'walk':pose.action==='melee'?'attack':'skill';
    const cap=action==='idle'?3:action==='attack'?5:6;
    paintHero(ctx,robe?{id:'jiangshi'}:getHeroRole('samurai'),0,0,{facing:heroHeadingOf(aim.x,aim.y),action,
      frame:Math.min(cap-1,Math.floor(pose.phase*cap)),scale:size*(robe?.72:.75),marker:false,shadow:false,hit:{flash},
      legacySamurai:robber,appearance:robe?null:{body:{metal:'#877256',cloth:'#543922',trim:'#a27e4d'}}});
  }else if(raster){
    if(!mob.trainingDummy&&(facing<8||facing>=24))ctx.scale(-1,1);
    const unit=.83*size, dy=pose.action==='idle'&&!death&&!reduced?Math.round(Math.sin(time*.004+(facing*.21)))*size:0;
    drawSprite(ctx,raster.image,flash,raster.sx,raster.sy,paintedCellSize,paintedCellSize,
      -paintedCellSize*unit/2,-paintedAnchor*unit+dy,paintedCellSize*unit,paintedCellSize*unit);
  }else{
    const hue=(mob.hue??0)+(monsterTier(mob)===MonsterTier.WORLD_BOSS?([0,0,23,-34][mob.phase??1]??0):0);
    if(hue&&!flash)ctx.filter='hue-rotate('+hue+'deg)';
    const frame=monsterSpriteColumn(pose.action,pose.phase);
    const unit=size*legacyBodyScale(key);
    const dy=pose.action==='idle'&&!death&&!reduced?Math.round(Math.sin(time*.0035+facing*.12))*size:0;
    drawSprite(ctx,sheet,flash,frame*spriteWidth,facing*spriteHeight,spriteWidth,spriteHeight,
      -spriteWidth*unit/2,-spriteAnchor*unit+dy,spriteWidth*unit,spriteHeight*unit);
  }
  ctx.restore();
}

export function paintMonsterReflection(ctx,mob,time){
  if(mob.hp)paintMonsterBody(ctx,mob,0,0,monsterDrawSize(mob),time,null,true);
}

function paintEcologyGear(ctx,mob,x,y,size,time,reduced){
  const look=mob.visual;
  if(look){
    const side=mob.facing<8||mob.facing>=24?1:-1;
    const stone=look.mineral??monsterElements[mob.elementId]?.color??mob.color;
    ctx.save();
    ctx.translate(x,y-36*size);ctx.scale(size*side,size);
    ctx.fillStyle=stone;ctx.strokeStyle='#141319';ctx.lineWidth=1.15;
    ctx.globalAlpha=.88;
    switch(look.accessory){
      case 'crest':
      case 'plume':{
        ctx.beginPath();ctx.moveTo(-7,-15);ctx.quadraticCurveTo(-1,-25,8,-21);
        ctx.lineTo(3,-12);ctx.closePath();ctx.fill();ctx.stroke();break;
      }
      case 'bands':
      case 'ridges':
        for(let i=0;i<3;i++){ctx.fillRect(-10+i*5,8-i*2,4,2);}
        break;
      case 'beads':
      case 'studs':
        for(let i=0;i<4;i++){ctx.beginPath();ctx.arc(i*4-5,3+Math.sin(i)*2,1.8,0,TAU);ctx.fill();ctx.stroke();}
        break;
      case 'spines':
        for(let i=0;i<3;i++){
          ctx.beginPath();ctx.moveTo(-13+i*3,5-i*5);ctx.lineTo(-18+i*3,1-i*5);ctx.lineTo(-12+i*3,-1-i*5);ctx.fill();ctx.stroke();
        }
        break;
      default:
        ctx.rotate(Math.PI*.25);
        ctx.fillRect(-3,-3,6,6);ctx.strokeRect(-3,-3,6,6);
    }
    ctx.restore();
  }
  const aura=eliteAffixes[mob.affix];
  if(!aura&&!(mob.guardUntil>time||mob.supportGlowUntil>time))return;
  ctx.save();
  ctx.translate(x,y);ctx.scale(1,.49);
  ctx.lineWidth=2;ctx.strokeStyle=aura?.color??(mob.guardUntil>time?'#b6e7ff':'#a4f4c1');
  ctx.globalAlpha=reduced?.48:.55+Math.sin(time*.006)*.18;
  ctx.setLineDash([6,4]);ctx.lineDashOffset=reduced?0:-time*.03;
  ctx.beginPath();ctx.arc(0,0,25*size,0,TAU);ctx.stroke();
  ctx.restore();
}

function paintObsidianTotem(ctx,x,y,lowPower){
  ctx.save();ctx.translate(x,y);
  ctx.shadowColor='#ffc557';ctx.shadowBlur=lowPower?0:5;
  ctx.fillStyle='#351c32';ctx.strokeStyle='#e6a952';ctx.lineWidth=1.6;
  ctx.beginPath();ctx.moveTo(-12,-2);ctx.lineTo(-10,-33);ctx.lineTo(0,-49);
  ctx.lineTo(10,-33);ctx.lineTo(12,-2);ctx.lineTo(0,3);ctx.closePath();ctx.fill();ctx.stroke();
  ctx.fillStyle='#ffc862';ctx.beginPath();ctx.arc(0,-30,4.2,0,TAU);ctx.fill();
  ctx.beginPath();ctx.moveTo(0,-25);ctx.lineTo(0,-10);ctx.stroke();
  ctx.restore();
}

export function paintMonster(ctx, mob, x, y, time, selected, showOverlay = true, feedback, hudZoom=0, reduced=false, lowPower=false) {
  if(mob.trainingDummy){
    const scale=mob.rank==='boss'?1.18:1;
    paintContactShadow(ctx,x,y,scale,selected,1);
    paintMonsterBody(ctx,mob,x,y,scale,time,feedback,true);
    if(showOverlay)paintMonsterOverlay(ctx,mob,x,y,time,selected,feedback,hudZoom);
    return;
  }
  const size=monsterDrawSize(mob);
  const death=mob.deathAt==null?0:time-mob.deathAt;
  if(death>=(mob.ecologyBrain==='exploder'?ecologyTimings.burst+120:monsterDeathMs))return;
  ctx.save();
  paintContactShadow(ctx,x,y,size,selected&&mob.hp>0,Math.max(0,1-death/monsterDeathMs));
  if(mob.hp>0){
    const tracked=mob.threatTarget?.point;
    if(tracked&&monsterTier(mob)!==MonsterTier.NORMAL){
      const dx=tracked.x-mob.x,dy=tracked.y-mob.y;
      const angle=Math.atan2((dy-dx)*.5,dx+dy);
      ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.fillStyle='#ee666cba';
      ctx.beginPath();ctx.moveTo(24*size,0);ctx.lineTo(13*size,-3.5*size);ctx.lineTo(15*size,0);ctx.lineTo(13*size,3.5*size);ctx.closePath();ctx.fill();ctx.restore();
    }
    paintTierAura(ctx,mob,x,y,size,reduced?0:time);
    if(mob.supportShield>0&&mob.supportShieldUntil>time){ctx.strokeStyle='#93e5b98c';ctx.lineWidth=1.3;ctx.beginPath();ctx.ellipse(x,y-24*size,24*size,28*size,0,0,TAU);ctx.stroke();}
    paintCastSigil(ctx,mob,x,y,size,reduced?mob.cast?.starts??time:time);
    if(mob.enraged||mob.frenzyAt)paintEnrage(ctx,x,y,size,time);
    if(mob.behavior&&mob.phase===2)additive(ctx,layer=>glow(layer,x,y-28*size,37*size,'#613caf',.22));
    if(mob.solarShield)additive(ctx,layer=>{
      glow(layer,x,y-45*size,27*size,'#ffb964',.30);
      layer.beginPath();layer.ellipse(x,y-21*size,28*size,31*size,0,Math.PI,TAU);
      layer.strokeStyle='#ffda8b';layer.lineWidth=1.8;layer.stroke();
    });
  }
  if(mob.bossMechanic==='totem')paintObsidianTotem(ctx,x,y,lowPower);
  else paintMonsterBody(ctx,mob,x,y,size,time,feedback,reduced||lowPower);
  if(mob.hp){
    paintEcologyGear(ctx,mob,x,y,size,time,reduced||lowPower);
    paintGuardWall(ctx,mob,x,y,size,time);
  }
  if(mob.hp&&mob.threatSwitchUntil>time){
    ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.strokeStyle='#30161b';ctx.lineWidth=3;ctx.fillStyle='#ff7d83';
    const top=y-monsterHeadHeight(mob)-17;
    ctx.strokeText('！轉火',x,top);ctx.fillText('！轉火',x,top);
  }
  if(mob.hp&&mob.rank==='boss'&&mob.poiseBrokenUntil>time){
    ctx.font='bold 10px system-ui';ctx.textAlign='center';ctx.strokeStyle='#21150d';ctx.lineWidth=3;ctx.fillStyle='#ffe394';
    const label='破韌 +35% · '+Math.ceil((mob.poiseBrokenUntil-time)/1000)+'s';
    ctx.strokeText(label,x,y+14);ctx.fillText(label,x,y+14);
  }

  ctx.restore();
  if(showOverlay)paintMonsterOverlay(ctx,mob,x,y,time,selected,feedback,hudZoom);
}

export function paintMonsterOverlay(ctx,mob,x,y,time,selected,feedback,hudZoom=0){
  if(!mob.hp)return;
  const size=monsterDrawSize(mob),tier=monsterTier(mob),elite=tier===MonsterTier.ELITE;
  ctx.save();
  if(mob.trainingDummy){
    const scale=mob.rank==='boss'?1.18:1;
    ctx.fillStyle='#f7cf8d';ctx.textAlign='center';ctx.font='600 11px sans-serif';ctx.fillText(mob.name,x,y-82*scale);
  }else{
    if(elite){x+=feedback?.x??0;y+=feedback?.y??0;}
    const bar=hudZoom?36/hudZoom:38*size+3, top=y-monsterHeadHeight(mob)-2;
    const border=hudZoom ? .65/hudZoom : 1, barHeight=hudZoom?4/hudZoom-border*2:3;
    const frame=elite?'#c3d3eb':tier===MonsterTier.MAP_BOSS?'#ecc266':'#211b20';
    const track=hudZoom?bar-border*2:bar;
    ctx.fillStyle=frame;ctx.fillRect(x-track/2-border,top-border,track+border*2,hudZoom?4/hudZoom:elite||tier===MonsterTier.MAP_BOSS?6:5);
    ctx.fillStyle='#331819';ctx.fillRect(x-track/2,top,track,barHeight);
    ctx.fillStyle='#dc564e';ctx.fillRect(x-track/2,top,track*mob.hp/mob.attrs.hp,barHeight);
    if(tier===MonsterTier.NORMAL&&!mob.bossMechanic&&(!selected||hudZoom)){ctx.restore();return;}
    if(tier===MonsterTier.MAP_BOSS)paintTierMarker(ctx,tier,x-bar/2-8,top+1,time,11);
    ctx.textAlign = 'center';
    if(elite){
      const fontSize=hudZoom?11/hudZoom:11;
      ctx.font='700 '+fontSize+'px "Microsoft JhengHei", sans-serif';
      ctx.lineJoin='round';ctx.lineWidth=fontSize*.28;
      ctx.fillStyle='#ffe4a3';ctx.strokeStyle='#39224f';
      const affix=eliteAffixes[mob.affix];
      if(affix)ctx.fillStyle='#ffe08c';
      const title='★ '+(affix?'【'+affix.label+'】':'')+mob.name;
      if(mob.nemesis){ctx.save();ctx.fillStyle='#ff756c';ctx.fillText('◆ 宿敵',x,top-17,160);ctx.restore();}
      ctx.strokeText(title,x,top-5,160);
      ctx.fillText(title,x,top-5,160);
      ctx.restore();return;
    }
    ctx.font = 'bold 11px "Microsoft JhengHei", sans-serif';
    ctx.fillStyle = mob.rank === 'normal' ? '#ffe8c4' : '#ffcf83';
    ctx.strokeStyle = '#1e201a';
    ctx.lineWidth = 3;
    const rank=tier===MonsterTier.NORMAL?'':' · '+tierConfig(mob).label;
    if(mob.nemesis){ctx.save();ctx.fillStyle='#ff756c';ctx.fillText('◆ 宿敵',x,top-17,200);ctx.restore();}
    const title='Lv.'+mob.level+' '+mob.name+rank+(mob.behavior&&mob.active?' · '+['','I','II','III'][mob.phase]:'');
    ctx.strokeText(title, x, top - 5, 220);
    ctx.fillText(title, x, top - 5, 220);
  }
  ctx.restore();
}

function around(center, radius, steps = 36) {
  return Array.from({ length: steps }, (_, i) => {
    const angle = i / steps * Math.PI * 2;
    return { x: center.x + Math.cos(angle) * radius, y: center.y + Math.sin(angle) * radius };
  });
}

function along(cast, forward, side = 0) {
  return { x: cast.origin.x + cast.dx * forward - cast.dy * side,
    y: cast.origin.y + cast.dy * forward + cast.dx * side };
}

function outline(cast) {
  const { move, origin, target } = cast;
  if (move.shape === 'ring' || move.shape === 'pool')
    return around(move.shape === 'pool' ? target : origin, move.size);
  if (move.shape === 'arc') {
    return [origin, ...Array.from({ length: 19 }, (_, index) => {
      const angle = -1.71 + index / 18 * 3.42;
      return along(cast, Math.cos(angle) * move.size, Math.sin(angle) * move.size);
    })];
  }
  if(move.shape==='cone'){
    const angle=move.angle??Math.PI/4;
    return [origin,...Array.from({length:25},(_,index)=>{
      const direction=(index/12-1)*angle;
      return along(cast,Math.cos(direction)*move.size,Math.sin(direction)*move.size);
    })];
  }
  const start = move.shape === 'line' ? move.width : .24;
  const end = move.shape === 'line' ? move.width : .24 + move.size * move.width;
  return [along(cast, 0, -start), along(cast, move.size, -end), along(cast, move.size, end), along(cast, 0, start)];
}

function trace(ctx, points, project) {
  ctx.beginPath();
  for (const [index, point] of points.entries()) {
    const [x, y] = project(point.x, point.y);
    if (!index) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

// The map project function scales ground Y by 12/24; reusing it keeps coverage and previews aligned.
export function paintMonsterWarnings(ctx,casts,project,time,hazards=[],lowPower=false) {
  for(let zone of hazards){
    if(zone.afterDeath)continue;
    if(zone.move.spread)zone={...zone,target:zone.origin,move:{...zone.move,size:spreadRadius(zone,time),color:'#8edfff'}};
    const tint=zone.move.color;
    ctx.save();
    trace(ctx,outline(zone),project);
    ctx.clip();
    ctx.fillStyle=tint?tint+'46':'#232c1497';
    ctx.fill();
    for(let i=0;i<(lowPower?4:12);i++){
      const angle=i*2.4, radius=zone.move.size*(.22+(i%4)*.2);
      const [px,py]=project(zone.target.x+Math.cos(angle)*radius,zone.target.y+Math.sin(angle)*radius);
      const pulse=(time/950+i*.29)%1;
      glow(ctx,px,py-pulse*13,5+i%4,tint??'#91c24d',.35*(1-pulse));
    }
    ctx.restore();
    ctx.save();
    trace(ctx,outline(zone),project);
    ctx.strokeStyle=tint??'#a0c857a6';ctx.lineWidth=1.3;ctx.stroke();
    ctx.restore();
  }
  for(let cast of casts){
    if(cast.cancelled||time<cast.starts)continue;
    const pulsing=cast.move.pulses&&time>=cast.hitAt&&cast.pulsesDone<cast.move.pulses;
    if(time>=cast.hitAt&&!pulsing)continue;
    if(pulsing){
      const angle=Math.atan2(cast.dy,cast.dx)+(cast.pulsesDone/(cast.move.pulses-1)-.5)*1.6;
      cast={...cast,dx:Math.cos(angle),dy:Math.sin(angle)};
    }
    const elapsed=pulsing?.78:(time-cast.starts)/((cast.chargeAt??cast.hitAt)-cast.starts);
    const visible=Boolean(cast.bar&&(cast.mob.rank!=='normal'||cast.afterDeath||cast.kind.startsWith('ecology')));
    if(cast.chargeAt!==undefined&&time>=cast.chargeAt)continue;
    const center=cast.move.shape==='pool'?cast.target:cast.origin;
    const outer=outline(cast);
    ctx.save();
    if(cast.move.inner){
      const inner=around(center,cast.move.inner);
      trace(ctx,[...outer,outer[0],...inner.reverse(),inner[0]],project);
      ctx.fillStyle='#83121d9c';ctx.fill('evenodd');
      trace(ctx,outer,project);ctx.strokeStyle='#ff6557';ctx.lineWidth=2;ctx.stroke();
      trace(ctx,inner,project);ctx.strokeStyle=cast.move.color??'#d6c78b';ctx.stroke();
      ctx.restore();continue;
    }
    trace(ctx,outer,project);
    ctx.fillStyle=cast.kind==='renew'&&!visible?'#71cc9a42':visible?'#640c17a8':'#d251292e';
    ctx.fill();
    ctx.strokeStyle=visible?'#ff534dce':'#f4a563ae';
    ctx.lineWidth=visible?1.65:1.1;
    ctx.stroke();
    if(visible&&elapsed>0){
      const progress=outer.map(point=>({x:center.x+(point.x-center.x)*elapsed,y:center.y+(point.y-center.y)*elapsed}));
      trace(ctx,progress,project);
      ctx.fillStyle='#f93535a1';ctx.fill();
      ctx.strokeStyle='#ff534bd4';ctx.lineWidth=1.3;ctx.stroke();
    }
    paintMythicField(ctx,cast,project,elapsed,lowPower);
    for(const spot of cast.shelters??[]){
      const rim=Array.from({length:24},(_,i)=>({x:spot.x+Math.cos(i*TAU/24)*cast.move.shelter,
        y:spot.y+Math.sin(i*TAU/24)*cast.move.shelter}));
      trace(ctx,rim,project);
      ctx.fillStyle='#ffe28065';ctx.fill();ctx.strokeStyle='#fff0a2';ctx.lineWidth=2;ctx.stroke();
      const [x,y]=project(spot.x,spot.y);
      glow(ctx,x,y-25,22,'#ffd665',.5);
    }
    ctx.restore();
  }
}

export function paintMonsterCastBar(ctx,mob,x,y,time) {
  const cast=mob.cast;
  if(mob.rank==='normal'||!cast?.bar||cast.hit||cast.cancelled||time>=cast.hitAt)return;
  const width=Math.max(56,54*monsterDrawSize(mob)), top=y-monsterHeadHeight(mob)-49;
  const progress=Math.max(0,(time-cast.starts)/(cast.hitAt-cast.starts));
  ctx.save();
  ctx.textAlign='center';
  ctx.font='bold 11px "Microsoft JhengHei", sans-serif';
  ctx.lineWidth=3;ctx.strokeStyle='#170e20';ctx.fillStyle='#fff1dc';
  ctx.strokeText(cast.move.name,x,top-4,175);ctx.fillText(cast.move.name,x,top-4,175);
  ctx.fillStyle='#181423';ctx.fillRect(x-width/2-1,top-1,width+2,7);
  ctx.fillStyle=cast.bar==='red'?'#7d2932':cast.bar==='spell'?'#66388b':'#27436d';ctx.fillRect(x-width/2,top,width,5);
  ctx.fillStyle=cast.bar==='red'?'#ff7b6c':cast.bar==='spell'?'#d286ff':'#58caff';ctx.fillRect(x-width/2,top,width*progress,5);
  ctx.restore();
}

function paintEnrage(ctx,x,y,size,time){
  const height=51*size;
  additive(ctx,layer=>{
    glow(layer,x,y-height*.45,26*size,'#8c251a',.38);
    for(let i=0;i<9;i++){
      const phase=(time/650+i*.137)%1, angle=i*2.4+time*.001;
      const px=x+Math.cos(angle)*(12+9*phase)*size, py=y-(phase*42+5)*size;
      glow(layer,px,py,(4+3*(1-phase))*size,i%3?'#dd3d26':'#ff7851',.28*(1-phase));
    }
  });
}

function spark(ctx, x, y, w, h) {
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x, y + h * .65);
  ctx.lineTo(x - w, y);
  ctx.fill();
}

function paintBossBurst(ctx, cast, project, t) {
  const { kind, origin, target, move, mob } = cast;
  ctx.save();
  ctx.strokeStyle = mob.color;
  ctx.fillStyle = mob.color;
  ctx.globalAlpha = .95 * (1 - t);
  if(kind==='solarEclipse'){
    additive(ctx,layer=>{
      for(let i=0;i<14;i++){
        const phase=t*2.5-i*.095;
        if(phase<0||phase>=1)continue;
        const r=i?move.size*(.28+(i%4)*.20):0,a=i*2.4;
        const [x,y]=project(origin.x+Math.cos(a)*r,origin.y+Math.sin(a)*r);
        const fade=Math.sin(phase*Math.PI);
        const beam=layer.createLinearGradient(x,y-225,x,y);
        beam.addColorStop(0,'#ff6c0f00');beam.addColorStop(1,'#fff2a9');
        layer.globalAlpha=fade*.75;
        layer.fillStyle=beam;layer.fillRect(x-5-i%4,y-225,10+(i%4)*2,225);
        glow(layer,x,y,27+i%5*6,'#ff8f38',fade*.58);
      }
    });
  }else if(kind==='serpentVolley'){
    const index=Math.max(0,(cast.pulsesDone??1)-1),heading=Math.atan2(cast.dy,cast.dx)+(index/7-.5)*1.6;
    additive(ctx,layer=>{
      for(let lane=-2;lane<=2;lane++){
        const a=heading+lane*.13, points=[];
        for(let i=0;i<=7;i++){
          const r=move.size*i/7;
          points.push({x:origin.x+Math.cos(a)*r,y:origin.y+Math.sin(a)*r});
        }
        trace(layer,points,project);
        layer.strokeStyle=lane%2?'#ff9475':'#ceacff';
        layer.lineWidth=2+(1-t)*6;layer.stroke();
      }
    });
  }else if(kind==='worldRoar'||kind==='thunderfireField'){
    additive(ctx,layer=>{
      for(let wave=0;wave<3;wave++){
        const expansion=Math.max(.04,t*1.45-wave*.18);
        if(expansion>1)continue;
        trace(layer,around(origin,move.size*expansion,64),project);
        layer.strokeStyle=wave%2?'#e35cc5':'#ffa9d8';
        layer.lineWidth=5*(1-t)+1;layer.stroke();
      }
    });
  }else if(kind==='corrosiveBreath'){
    additive(ctx,layer=>{
      const [sx,sy]=project(origin.x,origin.y), [tx,ty]=project(target.x,target.y);
      for(let i=0;i<16;i++){
        const f=Math.min(1,(i+1)/16*(.6+t*.65));
        glow(layer,sx+(tx-sx)*f+Math.sin(i*2.4+t*5)*f*23,
          sy+(ty-sy)*f-(1-f)*58+Math.sin(i*1.9)*f*12,6+f*9,'#b1ed59',.4*(1-t));
      }
    });
  }else if(kind==='dragonClaw'){
    additive(ctx,layer=>{
      for(let claw=0;claw<3;claw++){
        const radius=move.size*(.50+claw*.17)*(.52+t*.48);
        layer.beginPath();
        for(let i=0;i<=15;i++){
          const angle=(-.78+i*.102)+claw*.06;
          const point=along(cast,Math.cos(angle)*radius,Math.sin(angle)*radius);
          const [x,y]=project(point.x,point.y);
          if(i)layer.lineTo(x,y-16-claw*4);else layer.moveTo(x,y-16-claw*4);
        }
        layer.strokeStyle=claw===1?'#ffebd4':'#dc9bbb';
        layer.lineWidth=4*(1-t)+1;layer.stroke();
      }
    });
  }else if (kind === 'hammerfall') {
    for (let i = 0; i < 11; i++) {
      const a = i * Math.PI * 2 / 11;
      const ray = f => ({ x: origin.x + Math.cos(a + f * .09) * move.size * f,
        y: origin.y + Math.sin(a + f * .09) * move.size * f });
      const points = [.10, .25, .48, .64, .94].map(f => {
        const p = ray(f * (.62 + t * .38));
        return project(p.x, p.y);
      });
      ctx.beginPath();
      ctx.moveTo(...points[0]);
      for (const pt of points.slice(1)) ctx.lineTo(...pt);
      ctx.lineWidth = 1.7;
      ctx.stroke();
      const [x, y] = points[3];
      spark(ctx, x, y - Math.sin(t * Math.PI) * (15 + i % 4 * 9), 3 + i % 3, 7 + i % 4 * 2);
    }
  } else if (kind === 'dirge') {
    ctx.lineWidth = 2;
    trace(ctx, around(target, move.size * (.7 + t * .28)), project);
    ctx.stroke();
    trace(ctx, around(target, move.size * .66, 6), project);
    ctx.stroke();
    for (const [i, p] of around(target, move.size * .82, 8).entries()) {
      const [x, y] = project(p.x, p.y);
      const lift = Math.sin(t * Math.PI * .85) * 48 + i % 3 * 7;
      const flame = ctx.createRadialGradient(x, y - lift, 1, x, y - lift, 14 + t * 6);
      flame.addColorStop(0, '#fff6d9');
      flame.addColorStop(.27, mob.color);
      flame.addColorStop(1, mob.color + '00');
      ctx.fillStyle = flame;
      ctx.fillRect(x - 20, y - lift - 20, 40, 40);
      ctx.fillStyle = '#f6dbff';
      spark(ctx, x, y - lift, 2.6, 9);
    }
  } else if (kind === 'crownThorns') {
    for (let i = 0; i < 14; i++) {
      const f = (i + 1) / 14;
      if (f > .18 + t * 2.5) continue;
      const p = along(cast, f * move.size, (i % 2 ? 1 : -1) * (.32 + .22 * Math.sin(i * 3.7)));
      const [x, y] = project(p.x, p.y);
      const lift = (12 + Math.sin(i * 2) * 9) * Math.sin(Math.PI * Math.min(1, .21 + t * .78));
      ctx.beginPath();
      ctx.moveTo(x - 9, y);
      ctx.lineTo(x - 4, y - lift * .60);
      ctx.lineTo(x + 7 * cast.dx, y - 8 - lift * 1.52);
      ctx.lineTo(x + 7, y - lift * .34);
      ctx.lineTo(x + 9, y + 2);
      ctx.closePath();
      ctx.fillStyle = i % 2 ? '#4c8e92' : mob.color;
      ctx.fill();
      ctx.strokeStyle = '#c9fff2';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  } else if (kind === 'cinderRush') {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      for (let i = 0; i <= 16; i++) {
        const f = i / 16;
        const p = along(cast, f * move.size * (.33 + t * .67), side * (.32 + .40 * Math.sin(f * 7 - t * 3)));
        const [x, y] = project(p.x, p.y);
        if (!i) ctx.moveTo(x,y - 4);
        else ctx.lineTo(x,y - 5 - Math.sin(f * Math.PI) * 18);
      }
      ctx.strokeStyle = '#ed551b';
      ctx.lineWidth = 11 * (1 - t) + 2;
      ctx.stroke();
      ctx.strokeStyle = '#ffe0a0';
      ctx.lineWidth = 3.2 * (1 - t);
      ctx.stroke();
    }
  } else if (kind === 'frostBreath') {
    ctx.fillStyle = '#e1faff';
    for (let i = 0; i < 23; i++) {
      const span = .65 + i / 24 * move.size * (.40 + t * .6);
      const point = along(cast, span, Math.sin(i * 3.17 + 1) * span * .39);
      const [x, y] = project(point.x, point.y);
      spark(ctx, x, y - 8 - (i % 6) * 5 * Math.sin(t * Math.PI), 2.2, 6 + i % 5);
    }
  }
  ctx.restore();
}

import { paintHeroStrike } from './map-hero-fx.js';

export function paintMonsterBursts(ctx, combat, project, time, drawNumbers=true) {
  ctx.save();
  for(const unit of combat.units??[]){
    const link=unit.supportLink;
    if(!unit.hp||!link?.peer.hp||link.until<=time)continue;
    const [x,y]=project(unit.x,unit.y),[tx,ty]=project(link.peer.x,link.peer.y);
    ctx.beginPath();ctx.moveTo(x,y-28);ctx.quadraticCurveTo((x+tx)/2,Math.min(y,ty)-45,tx,ty-22);
    ctx.strokeStyle='#9bffd2b8';ctx.lineWidth=2.4;ctx.stroke();
    ctx.fillStyle='#e5ffca';ctx.fillRect(tx-2,ty-24,4,4);
  }
  for (const cast of combat.casts) {
    if(cast.cancelled||time>=cast.ends)continue;
    if(cast.move.projectile)paintMythicProjectile(ctx,cast,project,time);
    if(time<cast.hitAt){
      if(!cast.move.projectile&&cast.kind==='rangedShot'){
        const progress=(time-cast.starts)/(cast.hitAt-cast.starts);
        if(progress>.54){
          const t=(progress-.54)/.46;
          const [x,y]=project(cast.origin.x+cast.dx*cast.move.size*t,cast.origin.y+cast.dy*cast.move.size*t);
          const tint=monsterElements[cast.mob.elementId]?.color??cast.mob.color??'#eac389';
          ctx.save();
          ctx.globalAlpha=1;
          ctx.fillStyle=tint;
          ctx.beginPath();ctx.ellipse(x,y-19,6.5,4.2,0,0,TAU);ctx.fill();
          ctx.fillStyle='#fff4cd';
          ctx.beginPath();ctx.ellipse(x,y-19,3.5,2,0,0,TAU);ctx.fill();
          ctx.restore();
        }
      }
      if(cast.kind!=='melee'&&cast.mob.rank==='normal'){
        const [x, y] = project(cast.origin.x, cast.origin.y);
        const height = 65 * monsterDrawSize(cast.mob);
        ctx.globalAlpha = .88;
        ctx.lineWidth = 3;
        ctx.font = 'bold 11px "Microsoft JhengHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#271b16';
        ctx.fillStyle = cast.kind==='renew'?'#a0ebba':'#ffe0a1';
        const afflictions=(cast.move.afflictions??attackAfflictions(cast.kind)).map(({type})=>conditions[type].name);
        const label=[cast.move.name,...afflictions].join(' · ');
        ctx.strokeText(label,x,y-height-22,210);
        ctx.fillText(label,x,y-height-22,210);
      }
      continue;
    }
    const t=(time-cast.hitAt)/Math.max(1,cast.ends-cast.hitAt);
    const { shape, size } = cast.move;
    if(cast.kind==='melee'){
      const [sx,sy]=project(cast.origin.x,cast.origin.y);
      const [ex,ey]=project(cast.origin.x+cast.dx,cast.origin.y+cast.dy);
      const scale=monsterDrawSize(cast.mob),tint=cast.mob.color??'#c9ae8b';
      additive(ctx,layer=>{
        layer.globalAlpha*=Math.max(0,1-t*1.3)*.68;
        crescentRibbon(layer,sx,sy-20*scale,Math.atan2(ey-sy,ex-sx),26*scale,Math.PI*.66,tint,5*scale,true,t);
      });
    }
    if(cast.move.field)paintMythicField(ctx,cast,project,1-t,false);
    if (cast.mob.type && cast.kind !== 'melee') paintBossBurst(ctx, cast, project, t);
    ctx.fillStyle = cast.kind==='renew'?'#a0ebba':cast.move.color??cast.mob.color;
    ctx.strokeStyle = ctx.fillStyle;
    ctx.globalAlpha = .87 * (1 - t);
    if (shape === 'ring' || shape === 'pool') {
      const center = shape === 'pool' ? cast.target : cast.origin;
      trace(ctx, around(center, cast.move.inner?cast.move.inner+(size-cast.move.inner)*t:size*(.22+t*.76)), project);
      ctx.lineWidth = 3.8 * (1 - t) + 1;
      ctx.stroke();
      for (const [i, point] of around(center, size * (.38 + t * .52), 13).entries()) {
        const [x, y] = project(point.x, point.y);
        const arc = Math.sin(Math.PI * t) * (9 + i % 4 * 5);
        spark(ctx, x, y - arc, 1.6 + i % 3, 4 + i % 4 * 2);
      }
    } else {
      const count = shape === 'cone' ? 32 : shape === 'line' ? 13 : 8;
      for (let i = 0; i < count; i++) {
        const fraction = (i + 1) / count;
        const forward = (shape === 'cone' ? Math.min(1, fraction * .6 + t * .65) : fraction) * size;
        const width = shape === 'cone' ? forward * .53 : shape === 'arc' ? .85 : .52;
        const side = Math.sin(i * 5.71 + t * 4) * width;
        const point = along(cast, forward, side);
        const [x, y] = project(point.x, point.y);
        const air = shape === 'cone' ? 13 + (1 - fraction) * 21 : Math.sin(Math.PI * t) * (7 + i % 5 * 5);
        if (shape === 'cone') {
          const radius = 10 + 17 * t + 7 * fraction;
          const plume = ctx.createRadialGradient(x, y - air, 1, x, y - air, radius);
          plume.addColorStop(0, i % 3 === 0 ? '#fff3bcf0' : cast.mob.color + 'dd');
          plume.addColorStop(.4, cast.mob.color + '99');
          plume.addColorStop(1, cast.mob.color + '00');
          ctx.fillStyle = plume;
          ctx.fillRect(x - radius, y - air - radius, radius * 2, radius * 2);
          if (i % 4 !== 0) continue;
          ctx.fillStyle = '#fff1be';
          spark(ctx, x, y - air, 1.5, 4 + i % 5);
          ctx.fillStyle = cast.mob.color;
        } else spark(ctx, x, y - air, 1.6 + i % 4, 5 + i % 5 * 2);
      }
    }
  }
  const strike = combat.heroStrike;
  if(managedBasic(strike?.role)) {
    // The VFX manager draws the two registered spell projectiles.
  }else if (strike?.strikeType && strike.strikeType!=='point') {
    // The physical swing layer owns melee arcs.
  } else if (strike?.fx) {
    paintHeroStrike(ctx, strike, project, time);
  } else if (strike && time - strike.time < 210) {
    const t = (time - strike.time) / 210;
    const [startX, startY] = project(strike.origin.x, strike.origin.y);
    const [endX, endY] = project(strike.target.x, strike.target.y);
    ctx.save();
    ctx.translate(startX, startY - 20);
    ctx.rotate(Math.atan2(endY - startY, endX - startX));
    ctx.globalAlpha = .86 * (1 - t);
    ctx.strokeStyle = '#ffdf9e';
    ctx.lineWidth = 4.8 * (1 - t) + 1;
    ctx.beginPath();
    ctx.ellipse(9, 0, 31, 14, 0, -.98, -.98 + Math.PI * (.63 + t * .24));
    ctx.stroke();
    ctx.restore();
  }
  if(drawNumbers)for (const hit of combat.impacts) {
    const t = (time - hit.time) / 820;
    const [x, y] = project(hit.x, hit.y);
    ctx.fillStyle = hit.color;
    ctx.globalAlpha = 1 - t;
    if (t < .26 && !hit.presentation) {
      for (let i = 0; i < 6; i++)
        spark(ctx, x + Math.cos(i * 1.05) * (3 + t * 34), y - 22 + Math.sin(i * 1.05) * (4 + t * 44), 2, 5);
    }
    ctx.textAlign = 'center';
    const amount=typeof hit.amount==='number'?(hit.critical?'爆擊 ':'')+'−'+hit.amount:String(hit.amount);
    const size=hit.critical?18+Math.max(0,1-t*5)*3:15;
    const drift=hit.presentation?(hit.presentation.index%3-1)*6:0;
    const labelY=y-Math.max(36,(hit.height??20)+9)-t*28;
    ctx.font='bold '+size+'px sans-serif';
    ctx.strokeStyle='#291916';ctx.lineWidth=3;
    ctx.strokeText(amount,x+drift,labelY);
    ctx.fillText(amount,x+drift,labelY);
  }
  ctx.restore();
}

