import { MonsterTier,monsterTier,tierConfig } from './map-monster-tiers.js';
import { paintTierMarker } from './map-tier-markers.js';
import { heroHeadingOf,paintHero } from './map-hero-art.js';
import { getHeroRole } from './map-hero-roles.js';
import { facingVector } from './map-monster-facing.js';
import { monsterFamilies } from './map-monsters.js';
import { attackAfflictions } from './map-hero-afflictions.js';
import { conditions } from './map-skill-conditions.js';
import { managedBasic } from './map-vfx-manager.js';
import { additive,drawSprite,glow } from './map-vfx-drawing.js';
import { monsterSpriteColumn, monsterSpriteMotion, spriteAnchor, spriteColumns, spriteDirections, spriteHeight, spriteWidth } from './map-monster-sheets.js';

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
      const discarded = [...sheets.keys()].filter(other => other.startsWith('boss')).slice(0, -1);
      for (const other of discarded) sheets.delete(other);
    }
    sheets.set(key, image);
    pendingSheets.delete(key);
    return image;
  });
  pendingSheets.set(key, loading);
  return loading;
}

export async function loadMonsterArt(sources) {
  for (const [key, url] of sources) sheetSources.set(key, url);
  await Promise.all(sources.filter(([key]) => !key.startsWith('boss')).map(([key]) => loadSheet(key)));
}

export function monsterDrawSize(mob) {
  if(mob.tier)return tierConfig(mob).size;
  const drakeSize = mob.family === 'drake' && mob.rank !== 'boss' ? .85 : 1;
  const base = (mob.type?.size ?? monsterFamilies[mob.family].scale) * drakeSize *
    (1 + Math.min(.11, (mob.level - 1) * .002));
  return mob.rank === 'elite' ? Math.min(1.46, base * 1.20) : base;
}

function paintTierAura(c,mob,x,y,size,time){
  const tier=monsterTier(mob);
  if(tier===MonsterTier.NORMAL)return;
  const radius=24*size,phase=time*.0018,color=tierConfig(mob).color;
  c.save();c.translate(x,y);c.scale(1,.5);c.globalCompositeOperation='lighter';
  c.lineWidth=1.25;c.strokeStyle=color;c.fillStyle=color;
  c.globalAlpha=.29;c.beginPath();c.arc(0,0,radius,0,Math.PI*2);c.stroke();
  if(tier===MonsterTier.ELITE){
    c.rotate(phase);c.globalAlpha=.84;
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

function paintDragonPhase(c,mob,x,y,size,time){
  if(!mob.behavior||mob.phase<2)return;
  const rage=mob.phase===3,color=rage?'#ff7750':'#b67dfa';
  const sides=Math.sin(time*(rage?.007:.0032))*(rage?5:3),height=rage?53:44;
  c.save();c.translate(x,y-26*size);c.scale(size,size);
  c.globalAlpha=.62;c.fillStyle=rage?'#741d30':'#36234f';c.strokeStyle=color;c.lineWidth=1.2;
  for(const facing of [-1,1]){
    c.save();c.scale(facing,1);c.beginPath();c.moveTo(5,5);
    c.quadraticCurveTo(23,-height,43,-height+sides);
    c.quadraticCurveTo(34,-height*.51,48,-5+sides);
    c.quadraticCurveTo(31,-13,26,1);c.quadraticCurveTo(21,-7,5,5);c.fill();c.stroke();
    c.globalCompositeOperation='lighter';c.globalAlpha=.52;
    c.beginPath();c.moveTo(7,1);c.quadraticCurveTo(26,-31,43,-height+sides);
    c.moveTo(11,0);c.quadraticCurveTo(26,-16,44,-7+sides);c.stroke();c.restore();
  }
  c.restore();
}

export function paintMonster(ctx, mob, x, y, time, selected, showOverlay = true, feedback, hudZoom=0) {
  if(mob.trainingDummy){
    const armored=mob.rank==='boss', scale=armored?1.18:1;
    ctx.save();ctx.translate(x+(feedback?.x??0),y+(feedback?.y??0));ctx.scale(scale,scale);
    ctx.fillStyle='#0d1113a0';ctx.beginPath();ctx.ellipse(0,0,22,6,0,0,Math.PI*2);ctx.fill();
    if(selected){ctx.strokeStyle='#edbf74';ctx.lineWidth=1.5;ctx.stroke();}
    if(feedback?.flash)ctx.filter='brightness(0) invert(1)';
    ctx.fillStyle='#795336';ctx.fillRect(-6,-48,12,48);
    ctx.fillStyle='#ba8454';ctx.fillRect(-21,-36,42,6);
    ctx.fillStyle=armored?'#7b9296':'#c89a62';ctx.beginPath();ctx.ellipse(0,-30,15,19,0,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle=armored?'#afc3c4':'#62422c';ctx.lineWidth=3;ctx.stroke();
    ctx.fillStyle='#713729';ctx.beginPath();ctx.arc(0,-30,7,0,Math.PI*2);ctx.fill();
    ctx.filter='none';ctx.fillStyle='#f7cf8d';ctx.textAlign='center';ctx.font='600 11px sans-serif';ctx.fillText(mob.name,0,-57);
    ctx.restore();return;
  }
  const robber=mob.escortBandit&&mob.element!=='亡靈';
  const key = mob.type?.sheet ?? (mob.family === 'drake' && mob.rank === 'boss' ? 'boss' : mob.family);
  const sheet = sheets.get(key);
  if (!sheet&&!robber) {
    if (sheetSources.has(key) && !pendingSheets.has(key)) void loadSheet(key).catch(error => console.error(error));
    return;
  }

  const size = monsterDrawSize(mob);
  const tier=monsterTier(mob),elite=tier===MonsterTier.ELITE;
  if(mob.enraged)paintEnrage(ctx,x,y,size,time);
  if(tier===MonsterTier.WORLD_BOSS)paintDragonPhase(ctx,mob,x,y,size,time);
  if(mob.solarShield)additive(ctx,layer=>{
    glow(layer,x,y-45*size,27*size,'#ffb964',.30);
    layer.beginPath();layer.ellipse(x,y-21*size,28*size,31*size,0,Math.PI,TAU);
    layer.strokeStyle='#ffda8b';layer.lineWidth=1.8;layer.stroke();
  });
  const sinceHit=time-mob.lastHit;
  const hold=mob.recoil?.hold??0;
  const motionTime=feedback===undefined&&sinceHit>=0&&sinceHit<hold?mob.lastHit:feedback?.time??time;
  const { action, phase } = monsterSpriteMotion(mob, motionTime);
  const frame = monsterSpriteColumn(action, phase);
  const facing = mob.facing ?? 0;
  ctx.save();
  ctx.fillStyle = '#131715a8';
  ctx.beginPath();
  ctx.ellipse(x, y, 24 * size, 7.4 * size, 0, 0, Math.PI * 2);
  ctx.fill();
  if (selected || (showOverlay && elite)) {
    ctx.strokeStyle = selected ? '#efc37b' : '#bfac70b8';
    ctx.lineWidth = selected ? 1.45 : 1;
    ctx.stroke();
  }
  paintTierAura(ctx,mob,x,y,size,time);
  if(robber){
    const aim=facingVector(facing);
    const motion=mob.cast?'attack':mob.step?'walk':'idle';
    const index=motion==='attack'?Math.min(4,Math.floor(phase*5)):motion==='walk'?Math.floor(phase*4):0;
    paintHero(ctx,getHeroRole('samurai'),x,y,{facing:heroHeadingOf(aim.x,aim.y),action:motion,frame:index,scale:.83,marker:false,shadow:false,hit:feedback,
      appearance:{body:{metal:'#877256',cloth:'#543922',trim:'#a27e4d'}}});
  }else{
  ctx.save();
  const phaseHue=tier===MonsterTier.WORLD_BOSS?[0,0,47,-34][mob.phase??1]:0;
  const hue=(mob.hue??0)+phaseHue;
  const tint=hue?'hue-rotate('+hue+'deg)':'';
  if(feedback)ctx.translate(feedback.x,feedback.y);
  else if(feedback===undefined&&mob.recoil&&sinceHit>=0&&sinceHit<175){
    const impact=mob.recoil.intensity??.75, recoil=(mob.rank==='boss'?2.8:6.5)*impact*(1-sinceHit/175)**2;
    ctx.translate(mob.recoil.x*recoil,mob.recoil.y*recoil-recoil*.21);
  }
  if (feedback===undefined&&sinceHit >= 0 && sinceHit < 94) ctx.filter = 'brightness('+(1+.56*(1-sinceHit/94))+') saturate(0.78) ' + tint;
  else if (tint) ctx.filter = tint;
  drawSprite(ctx,sheet,feedback?.flash,frame*spriteWidth,facing*spriteHeight,spriteWidth,spriteHeight,
    x - spriteWidth * size / 2, y - spriteAnchor * size, spriteWidth * size, spriteHeight * size);
  ctx.restore();
  }

  if(showOverlay){
    const bar=hudZoom?36/hudZoom:38*size+3, top=y-65*size-2;
    const border=hudZoom ? .65/hudZoom : 1, barHeight=hudZoom?4/hudZoom-border*2:3;
    const frame=elite?'#c3d3eb':tier===MonsterTier.MAP_BOSS?'#ecc266':'#211b20';
    const track=hudZoom?bar-border*2:bar;
    ctx.fillStyle=frame;ctx.fillRect(x-track/2-border,top-border,track+border*2,hudZoom?4/hudZoom:elite||tier===MonsterTier.MAP_BOSS?6:5);
    ctx.fillStyle='#331819';ctx.fillRect(x-track/2,top,track,barHeight);
    ctx.fillStyle='#dc564e';ctx.fillRect(x-track/2,top,track*mob.hp/mob.attrs.hp,barHeight);
    if(tier===MonsterTier.NORMAL&&(!selected||hudZoom)){ctx.restore();return;}
    if(tier===MonsterTier.MAP_BOSS)paintTierMarker(ctx,tier,x-bar/2-8,top+1,time,11);
    ctx.textAlign = 'center';
    ctx.font = 'bold 11px "Microsoft JhengHei", sans-serif';
    ctx.fillStyle = mob.rank === 'normal' ? '#ffe8c4' : '#ffcf83';
    ctx.strokeStyle = '#1e201a';
    ctx.lineWidth = 3;
    const rank=tier===MonsterTier.NORMAL?'':elite?' [精英]':' · '+tierConfig(mob).label;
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
export function paintMonsterWarnings(ctx,casts,project,time,hazards=[]) {
  for(const zone of hazards){
    ctx.save();
    trace(ctx,outline(zone),project);
    ctx.clip();
    ctx.fillStyle='#232c1497';
    ctx.fill();
    for(let i=0;i<12;i++){
      const angle=i*2.4, radius=zone.move.size*(.22+(i%4)*.2);
      const [px,py]=project(zone.target.x+Math.cos(angle)*radius,zone.target.y+Math.sin(angle)*radius);
      const pulse=(time/950+i*.29)%1;
      glow(ctx,px,py-pulse*13,5+i%4,'#91c24d',.35*(1-pulse));
    }
    ctx.restore();
    ctx.save();
    trace(ctx,outline(zone),project);
    ctx.strokeStyle='#a0c857a6';ctx.lineWidth=1.3;ctx.stroke();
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
    const elapsed=pulsing?.78:(time-cast.starts)/(cast.hitAt-cast.starts);
    const visible=cast.bar&&cast.mob.rank!=='normal';
    const center=cast.move.shape==='pool'?cast.target:cast.origin;
    const outer=outline(cast);
    ctx.save();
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
  const width=Math.max(56,54*monsterDrawSize(mob)), top=y-65*monsterDrawSize(mob)-49;
  const progress=Math.max(0,(time-cast.starts)/(cast.hitAt-cast.starts));
  ctx.save();
  ctx.textAlign='center';
  ctx.font='bold 11px "Microsoft JhengHei", sans-serif';
  ctx.lineWidth=3;ctx.strokeStyle='#170e20';ctx.fillStyle='#fff1dc';
  ctx.strokeText(cast.move.name,x,top-4,175);ctx.fillText(cast.move.name,x,top-4,175);
  ctx.fillStyle='#181423';ctx.fillRect(x-width/2-1,top-1,width+2,7);
  ctx.fillStyle=cast.bar==='spell'?'#66388b':'#27436d';ctx.fillRect(x-width/2,top,width,5);
  ctx.fillStyle=cast.bar==='spell'?'#d286ff':'#58caff';ctx.fillRect(x-width/2,top,width*progress,5);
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
  for (const cast of combat.casts) {
    if(cast.cancelled||time>=cast.ends)continue;
    if(time<cast.hitAt){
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
    if (cast.mob.type && cast.kind !== 'melee') paintBossBurst(ctx, cast, project, t);
    ctx.fillStyle = cast.kind==='renew'?'#a0ebba':cast.mob.color;
    ctx.strokeStyle = ctx.fillStyle;
    ctx.globalAlpha = .87 * (1 - t);
    if (shape === 'ring' || shape === 'pool') {
      const center = shape === 'pool' ? cast.target : cast.origin;
      trace(ctx, around(center, size * (.22 + t * .76)), project);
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

