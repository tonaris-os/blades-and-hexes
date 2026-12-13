import { worldBlockFor } from './map-world-regions.js';
import { drawSurfaceCrop,offscreenSurface } from './map-render-viewport.js';
import { monsterTier,MonsterTier } from './map-monster-tiers.js';
import { paintTierMarker } from './map-tier-markers.js';
import { IsometricTilemap,ZoneFlag } from './map-isometric-tilemap.js';

const palette={grass:'#476441',meadow:'#58724e',forest:'#395946',plaza:'#827e65',stone:'#6e7580',
  water:'#244a5b','shallow-water':'#3b6371',dirt:'#655342',basalt:'#4d4750',lava:'#b44823',
  gravel:'#696151',road:'#89765b',ruins:'#665a69',rockmass:'#313039',timber:'#926845',snow:'#a3a9b2'};

const dangerLabels={
  safe:'🟢 安全區',suitable:'🟢 適合練功',challenge:'🟡 略有挑戰',danger:'🔴 極度危險',
};

export function updateRegionalIndicator(button,info,anomaly,boon,time){
  button.hidden=!anomaly&&!boon;
  if(button.hidden){if(info.matches(':popover-open'))info.hidePopover();return;}
  const content=[anomaly&&anomaly.icon+' '+anomaly.name,boon&&boon.icon+' '+boon.name].filter(Boolean).join(' · ');
  const detail=[anomaly&&anomaly.name+'｜'+anomaly.description,boon&&
    boon.name+'｜'+boon.description+'（剩餘 '+Math.max(0,Math.ceil((boon.until-time)/1000))+' 秒）'].filter(Boolean).join('\n');
  if(button.textContent!==content)button.textContent=content;
  if(info.textContent!==detail){button.title=detail;info.textContent=detail;}
  button.style.setProperty('--anomaly-color',anomaly?.color??boon.color);
}

export function updateMapDangerBadge(badge,danger){
  if(badge.dataset.danger===danger)return;
  badge.dataset.danger=danger;
  badge.textContent=dangerLabels[danger];
}

const miniMapDanger={safe:'🟢 安全區',suitable:'🟢 適合',challenge:'🟡 挑戰',danger:'🔴 危險'};
export function updateMiniMapLevel(readout,region,danger){
  const levels=danger==='safe'?null:region.core?.levels;
  const range=levels?'Lv.'+levels.join('–'):'';
  const label=region.transit?'旅途中':miniMapDanger[danger]??'';
  const text=[range,label].filter(Boolean).join(' · ');
  if(readout.textContent!==text)readout.textContent=text;
  readout.dataset.danger=danger;
  readout.title=levels?'建議等級：Lv.'+levels[0]+' ～ Lv.'+levels[1]+' · '+label:label;
}

export function paintWorldBorder(banner,region){
  const kingdom=worldBlockFor(region.number);
  if(!kingdom)return;
  banner.style.setProperty('--border-ink',kingdom.color);
  banner.textContent='【踏入：'+kingdom.title+'・'+region.name+'】';
  banner.hidden=false;
}

export function mountMiniMapNavigation(root,cancel){
  const text=root.querySelector('[role=status]');
  let previousDetail,previousDestination;
  root.querySelector('button').addEventListener('click',cancel);
  return (detail,destination)=>{
    if(detail===previousDetail&&destination===previousDestination)return;
    previousDetail=detail;previousDestination=destination;
    root.hidden=!detail;
    const short=destination?.replace(/^(\d{3}) .*・/u,'$1 ');
    const label=detail?'🧭 '+(short?'前往 '+short:detail):'';
    if(text.textContent!==label)text.textContent=label;
    text.title=detail;
    if(detail)text.setAttribute('aria-label',detail);
    else text.removeAttribute('aria-label');
  };
}

export function radarCamera(canvas,region,center,overview){
  const iso=new IsometricTilemap({width:overview?Math.min((canvas.width-25)/(region.width+region.height)*2,
    (canvas.height-25)/(region.width+region.height)*4):6});
  const camera={x:overview?region.width/2:center.x,y:overview?region.height/2:center.y,
    screenX:canvas.width/2,screenY:canvas.height/2};
  return {iso,camera};
}


const radarTerrain=new WeakMap();
function paintRadarTile(c,layout,localLayout,x,y,px,py,sx,sy){
  const cell=layout.getCell(x,y);
  const flags=cell.flags??localLayout.getFlags?.(x,y)??0;
  c.beginPath();c.moveTo(px-sx-.4,py);c.lineTo(px,py-sy-.2);c.lineTo(px+sx+.4,py);c.lineTo(px,py+sy+.2);c.closePath();
  c.fillStyle=palette[cell.bridge?'timber':cell.terrain]??'#454e3d';c.fill();
  if(flags&ZoneFlag.SAFE_ZONE||flags&ZoneFlag.PVP_BOSS_ZONE||cell.blocked){
    c.fillStyle=flags&ZoneFlag.SAFE_ZONE?'#7dfa963d':flags&ZoneFlag.PVP_BOSS_ZONE?'#ee446b48':'#070d0f55';c.fill();
  }
}

function coreRadarBackground(layout,region){
  let cached=radarTerrain.get(layout);
  if(cached)return cached;
  const left=-5,top=-region.width*1.5-4;
  const canvas=offscreenSurface(Math.ceil((region.width+region.height)*3)+10,Math.ceil((region.width+region.height)*1.5)+9);
  const c=canvas.getContext('2d');
  cached={canvas,left,top,ready:false};radarTerrain.set(layout,cached);
  let cursor=0;
  const end=region.width*region.height;
  function schedule(){
    if(globalThis.requestIdleCallback)requestIdleCallback(bake,{timeout:90});
    else setTimeout(bake,16);
  }
  function bake(deadline){
    const stop=performance.now()+Math.min(2,Math.max(.5,deadline?.timeRemaining?.()??2));
    do {
      const x=cursor%region.width,y=Math.floor(cursor/region.width);
      paintRadarTile(c,layout,layout,x,y,(x+y)*3-left,(y-x)*1.5-top,3,1.5);
      cursor++;
    }while(cursor<end&&performance.now()<stop);
    if(cursor<end)schedule();
    else cached.ready=true;
  }
  schedule();
  return cached;
}

export function paintRadar(c,{region,layout,localLayout=layout,hero,units=[],allies=[],fieldNpcs=[],bossRoster=[],regionalSites=localLayout.regionalSites??[],regionalRift=null,soulAnchor,now,overview=false,positionAt=unit=>unit}){
  const {canvas}=c,{iso,camera}=radarCamera(canvas,region,hero,overview),w=canvas.width,h=canvas.height;
  const background=region.core?coreRadarBackground(localLayout,region):null;
  const size=overview?Math.max(background&&!background.ready?4:1,Math.floor(Math.max(region.width,region.height)/115)):1;
  const lowX=overview?0:Math.floor(hero.x)-20,highX=overview?region.width-1:Math.floor(hero.x)+20;
  const lowY=overview?0:Math.floor(hero.y)-20,highY=overview?region.height-1:Math.floor(hero.y)+20;
  const sx=iso.halfWidth*size,sy=iso.halfHeight*size;
  c.fillStyle='#182321';c.fillRect(0,0,w,h);
  const nearOpenBorder=!overview&&layout!==localLayout&&Object.values(region.borders??{}).some(edge=>{
    const distance=edge.direction==='east'||edge.direction==='west'?hero.x-edge.x:hero.y-edge.y;
    return Math.abs(distance)<=22;
  });
  if(background?.ready&&!nearOpenBorder){
    const [ox,oy]=iso.worldToScreen(0,0,camera);
    drawSurfaceCrop(c,{...background,density:3/iso.halfWidth},ox,oy,w,h);
  }else for(let y=lowY;y<=highY;y+=size)for(let x=lowX;x<=highX;x+=size){
    const [px,py]=iso.worldToScreen(x,y,camera);
    if(px< -sx||px>w+sx||py< -sy||py>h+sy)continue;
    paintRadarTile(c,layout,localLayout,x,y,px,py,sx,sy);
  }
  function marker(point,color,r=2){
    const [x,y]=iso.worldToScreen(point.x,point.y,camera);
    if(x<0||x>w||y<0||y>h)return;
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  }
  for(const portal of region.portals){
    if(portal.mode!=='boundary'){marker(portal,'#ffd58a',3);continue;}
    const [x,y]=iso.worldToScreen(portal.x,portal.y,camera);
    const vertical=portal.direction==='north'||portal.direction==='south';
    c.strokeStyle='#aeead3';c.lineWidth=2;c.beginPath();
    c.moveTo(x-5,y+(vertical?2:-2));c.lineTo(x+5,y+(vertical?-2:2));c.stroke();
  }
  for(const facility of localLayout.facilities??[])marker(facility.anchor,facility.kind==='airship'?'#cab4ff':'#78e4ff',3.3);
  if(localLayout.station)marker(localLayout.station.post,'#e7a86d',3);
  for(const npc of localLayout.npcs??[])marker(npc,'#93f19a',2.4);
  for(const npc of fieldNpcs)marker(npc,'#f4c678',3);
  for(const prop of [...regionalSites,...(regionalRift?[regionalRift]:[])]){
    const [x,y]=iso.worldToScreen(prop.x,prop.y,camera);
    if(x<1||x>w-1||y<1||y>h-1)continue;
    c.save();c.translate(x,y);
    c.fillStyle='#292846';c.strokeStyle=prop.color??'#ffe59a';
    c.globalAlpha=prop.kind==='rift'?.63+.37*Math.abs(Math.sin(now/240)):1;
    if(prop.kind==='rift'){
      c.lineWidth=2;c.beginPath();c.moveTo(-4,4);c.lineTo(-4,-2);c.quadraticCurveTo(0,-8,4,-2);c.lineTo(4,4);c.stroke();
    }else{
      c.beginPath();c.moveTo(0,-4.5);c.lineTo(4,0);c.lineTo(0,4.5);c.lineTo(-4,0);c.closePath();c.fill();c.stroke();
      if(prop.kind==='shrine'||prop.wonder){c.fillStyle=c.strokeStyle;c.fillRect(-1,-2,2,4);}
      if(prop.kind==='pylon'){c.fillStyle=c.strokeStyle;c.fillRect(-2,-.5,4,1);}
    }
    c.restore();
  }
  const unitsVisible=units.filter(unit=>unit.hp&&!unit.ai?.returning);
  function enemy(point,tier,dim=false){
    const [x,y]=iso.worldToScreen(point.x,point.y,camera);
    if(x<0||x>w||y<0||y>h)return;
    c.save();if(dim)c.globalAlpha=.38;
    paintTierMarker(c,tier,x,y,now);c.restore();
  }
  for(const unit of unitsVisible)if(monsterTier(unit)===MonsterTier.NORMAL)enemy(positionAt(unit,now),MonsterTier.NORMAL);
  for(const unit of unitsVisible){const tier=monsterTier(unit);if(tier!==MonsterTier.NORMAL)enemy(positionAt(unit,now),tier);}
  if(overview)for(const row of bossRoster)if(row.point&&row.seconds>0)enemy(row.point,row.tier,true);
  for(const ally of allies)if(ally.hp!==0)marker(ally.position??ally,'#6bd6ff',2.5);
  if(hero)marker(hero,'#fff8cb',3);
  if(soulAnchor?.zoneId===region.id){
    const [x,y]=iso.worldToScreen(soulAnchor.x,soulAnchor.y,camera);
    if(x>=0&&x<=w&&y>=0&&y<=h){
      c.save();c.translate(x,y);c.beginPath();c.arc(0,0,7,0,Math.PI*2);
      c.fillStyle='#2d251a';c.fill();c.strokeStyle='#d39c4e';c.stroke();
      c.beginPath();c.moveTo(0,-5);c.lineTo(0,5);c.moveTo(-4,-1);c.lineTo(4,-1);
      c.strokeStyle='#ffde8c';c.lineWidth=2;c.stroke();c.restore();
    }
  }
  return {iso,camera};
}

