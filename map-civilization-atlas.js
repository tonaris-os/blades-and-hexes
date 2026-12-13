import { fromWorldPoint, toWorldPoint } from './map-world.js';
import { worldBlocks,worldChunkSpan } from './map-world-regions.js';
import { localServices,vehicleRoutes } from './map-transport-routes.js';
import { bossMapIds,pantheonWorldBosses,ZoneSpawnRegistry } from './map-zone-spawn-registry.js';
import { MonsterTier,MonsterTierConfig } from './map-monster-tiers.js';
import { lootItems } from './map-loot-catalog.js';

const {MAP_BOSS,REGION_BOSS,WORLD_BOSS}=MonsterTier;
const bounds={min:.25,max:2};
const races={spirit:'妖靈',undead:'不死',beast:'野獸',construct:'傀儡機關',insect:'蟲豸',demon:'惡魔',humanoid:'墮落人形',dragon:'龍族'};
const byRealm=new Map(worldBlocks.map(block=>[block.id,block]));
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const cellKey=(x,y)=>x+':'+y;
const el=(tag,copy)=>{const node=document.createElement(tag);node.textContent=copy;return node;};

export function mountCivilizationAtlas(panel,{regions,current,canTravel,bossState,standing,navigate,inspect}){
  const canvas=panel.querySelector('canvas'),context=canvas.getContext('2d');
  const country=panel.querySelector('#atlas-culture'),picker=panel.querySelector('#mega-atlas-region');
  const details=panel.querySelector('#atlas-culture-entries'),scaleLabel=panel.querySelector('output');
  const realmMaps=new Map(worldBlocks.map(block=>[block.id,regions.filter(region=>region.block===block.id)]));
  const cellMap=new Map(regions.map(region=>[cellKey(region.worldX,region.worldY),region]));
  const byId=new Map(regions.map(region=>[region.id,region]));
  const bossRegions=new Set([...bossMapIds,...regions.filter(region=>ZoneSpawnRegistry[region.id]?.[REGION_BOSS]||ZoneSpawnRegistry[region.id]?.[WORLD_BOSS]).map(region=>region.id)]);
  const routes=[];
  for(const region of regions)for(const kind of localServices(region.id))for(const route of vehicleRoutes(region.id,kind)){
    if(region.id.localeCompare(route.to)>=0||!byId.has(route.to))continue;
    routes.push([region,byId.get(route.to),kind]);
  }
  const left=Math.min(...regions.map(region=>region.worldX)),right=Math.max(...regions.map(region=>region.worldX))+worldChunkSpan;
  const top=Math.min(...regions.map(region=>region.worldY)),bottom=Math.max(...regions.map(region=>region.worldY))+worldChunkSpan;
  let zoom=bounds.min,pan={x:0,y:0},view=null,selected=null,selectedTier=null,markers=[],live=new Map();
  const pointers=new Map();let moved=false,lastPoint=null;
  country.replaceChildren(new Option('七國全景',''),...worldBlocks.map(block=>new Option(block.title,block.id)));
  picker.replaceChildren(...regions.map(region=>new Option(region.name,region.id)));

  function withinPan(){
    pan.x=clamp(pan.x,-view.w*(zoom/bounds.min+.5),view.w*(zoom/bounds.min+.5));
    pan.y=clamp(pan.y,-view.h*(zoom/bounds.min+.5),view.h*(zoom/bounds.min+.5));
  }
  function project(x,y){return {x:view.w/2+pan.x+(x-(left+right)/2)*view.unit*zoom,
    y:view.h/2+pan.y+(y-(top+bottom)/2)*view.unit*zoom};}
  function unproject(point){return {x:(point.x-view.w/2-pan.x)/(zoom*view.unit)+(left+right)/2,
    y:(point.y-view.h/2-pan.y)/(zoom*view.unit)+(top+bottom)/2};}
  function zoomAt(next,point){
    const old=zoom;zoom=clamp(next,bounds.min,bounds.max);
    pan.x=point.x-view.w/2+(pan.x+view.w/2-point.x)*zoom/old;
    pan.y=point.y-view.h/2+(pan.y+view.h/2-point.y)*zoom/old;
    withinPan();draw();
  }
  function draw(){
    if(!panel.open||!canvas.clientWidth)return;
    const w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(1.5,globalThis.devicePixelRatio||1);
    const width=Math.round(w*ratio),height=Math.round(h*ratio);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    view={w,h,unit:Math.min((w-20)/(right-left),(h-22)/(bottom-top))/bounds.min};
    const size=worldChunkSpan*view.unit*zoom,c=context;
    canvas.dataset.zoom=zoom.toFixed(2);scaleLabel.textContent=zoom.toFixed(2)+'×';
    c.setTransform(ratio,0,0,ratio,0,0);
    c.fillStyle='#102733';c.fillRect(0,0,w,h);
    c.strokeStyle='#a6c2ca16';c.lineWidth=.8;
    for(let row=14;row<h;row+=19)for(let x=8+(row%9);x<w;x+=32){
      c.beginPath();c.moveTo(x,row);c.quadraticCurveTo(x+4,row-3,x+9,row);c.stroke();
    }
    for(const region of regions){
      const {x,y}=project(region.worldX,region.worldY), kingdom=byRealm.get(region.block);
      if(x+size<0||y+size<0||x>w||y>h)continue;
      c.fillStyle=kingdom?.color??'#ccaa68';c.fillRect(x,y,size+.25,size+.25);
      if(region.core.zone==='PVP_BOSS_ZONE'){c.fillStyle='#781d4860';c.fillRect(x,y,size,size);}
      if(region.number%4===1&&size>8){
        c.beginPath();c.moveTo(x+size*.11,y+size*.78);c.lineTo(x+size*.39,y+size*.27);
        c.lineTo(x+size*.55,y+size*.55);c.lineTo(x+size*.7,y+size*.34);c.lineTo(x+size*.94,y+size*.79);
        c.closePath();c.fillStyle='#14212a60';c.fill();
        c.beginPath();c.moveTo(x+size*.31,y+size*.42);c.lineTo(x+size*.39,y+size*.27);c.lineTo(x+size*.49,y+size*.44);
        c.strokeStyle='#fff1ca75';c.stroke();
      }
      for(const [dx,dy,ax,ay,bx,by] of [[0,-1,0,0,1,0],[1,0,1,0,1,1],[0,1,0,1,1,1],[-1,0,0,0,0,1]]){
        const other=cellMap.get(cellKey(region.worldX+dx*worldChunkSpan,region.worldY+dy*worldChunkSpan));
        c.strokeStyle=other?.block===region.block?'#f1dfb122':'#f4d8a6';c.lineWidth=other?.block===region.block ? .45 : 1.35;
        c.beginPath();c.moveTo(x+size*ax,y+size*ay);c.lineTo(x+size*bx,y+size*by);c.stroke();
      }
      if(zoom>=.65&&region.number){
        c.font='700 '+Math.min(12,size*.28)+'px sans-serif';c.textAlign='center';c.fillStyle='#fff3c9';
        c.fillText(String(region.number).padStart(3,'0'),x+size*.5,y+size*.78);
      }
      if(region===selected){c.strokeStyle='#fff4c0';c.lineWidth=2.5;c.strokeRect(x+1,y+1,size-2,size-2);}
    }
    for(const [from,to,kind] of routes){
      const half=worldChunkSpan/2,a=project(from.worldX+half,from.worldY+half),b=project(to.worldX+half,to.worldY+half);
      c.strokeStyle=kind==='airship'?'#d8caffc4':kind==='smuggler'?'#a2989caa':'#96e4edd0';
      c.setLineDash(kind==='smuggler'?[2,4]:[5,4]);c.lineWidth=1.3;c.beginPath();c.moveTo(a.x,a.y);
      c.quadraticCurveTo((a.x+b.x)/2+8,(a.y+b.y)/2-15,b.x,b.y);c.stroke();
    }
    c.setLineDash([]);markers=[];
    for(const id of bossRegions){
      const map=byId.get(id),records=live.get(id)??[];
      const choices=records.flatMap(row=>row.tier===WORLD_BOSS?pantheonWorldBosses.map(boss=>({
        tier:row.tier,name:boss.name,ready:row.name===boss.name&&row.seconds===0})): [{...row,ready:row.seconds===0}]);
      choices.forEach((boss,i)=>{
        const at=project(map.worldX+worldChunkSpan*(.5+(i-(choices.length-1)/2)*.19),map.worldY+worldChunkSpan*.28);
        const radius=boss.tier===WORLD_BOSS?Math.max(2.3,size*.10):Math.max(1.9,size*.075);
        c.fillStyle=boss.ready?(boss.tier===WORLD_BOSS?'#ffed87':boss.tier===REGION_BOSS?'#fdb6fd':'#ffc88a'):'#343640';
        c.strokeStyle='#201a26';c.lineWidth=.9;c.beginPath();c.moveTo(at.x,at.y-radius);c.lineTo(at.x+radius,at.y);
        c.lineTo(at.x,at.y+radius);c.lineTo(at.x-radius,at.y);c.closePath();c.fill();c.stroke();
        markers.push({...at,map,tier:boss.tier,range:Math.max(4,radius+1)});
      });
    }
    if(zoom<.65)for(const block of worldBlocks){
      const at=project((block.x+2.9)*worldChunkSpan,(block.y+2)*worldChunkSpan);
      c.textAlign='center';c.font='700 '+(w<430?9:12)+'px sans-serif';c.lineWidth=2.5;c.strokeStyle='#1b232e';
      const label=block.mark+' '+(w<430?block.title.replace('與亞特蘭提斯',''):block.title);
      c.strokeText(label,at.x,at.y);c.fillStyle='#fff1d4';c.fillText(label,at.x,at.y);
    }
    const player=current(),point=toWorldPoint(player.region,player.point);
    if(point){
      const at=project(point.x,point.y);
      c.strokeStyle='#aaf9ed';c.fillStyle='#e8ffff';c.lineWidth=1.4;c.beginPath();
      c.arc(at.x,at.y,Date.now()%2000<1000?7:5,0,Math.PI*2);c.stroke();
      c.beginPath();c.arc(at.x,at.y,2.8,0,Math.PI*2);c.fill();
    }
  }

  function showDetails(){
    if(!selected)return;
    const kingdom=byRealm.get(selected.block),status=standing(selected.block);
    const heading=el('strong',selected.name),info=el('p',
      (kingdom?.name??'七國交匯樞紐')+' · Lv.'+selected.core.levels.join('–')+(selected.core.zone==='PVP_BOSS_ZONE'?' · 自由 PvP':''));
    details.replaceChildren(heading,info);
    if(kingdom)details.append(el('p','聲望：'+status.name+' · '+status.points+(status.next?' / '+status.next:'')+
      ' · 車船 −'+Math.round(status.fare*100)+'% · 國別配方 −'+Math.round(status.forge*100)+'% · 掉寶 +'+Math.round(status.drop*100)+'%'));
    const ecology=ZoneSpawnRegistry[selected.id];
    if(ecology){
      const labels=[...new Set([...ecology.normal,...ecology.elites].map(mob=>races[mob.race]??mob.race).filter(Boolean))];
      details.append(el('p','種族：'+labels.join('、')),el('p','材料：'+selected.core.resources.map(id=>lootItems[id]?.name??id).join('、')));
    }
    const controls=el('div','');controls.className='mega-atlas-controls';
    const go=el('button','導航至區域');go.type='button';go.disabled=!canTravel(selected);
    go.addEventListener('click',()=>navigate(selected));
    const map=el('button','查看地形與生態');map.type='button';map.addEventListener('click',()=>inspect(selected));
    controls.append(go,map);details.append(controls);
    for(const boss of live.get(selected.id)??[]){
      const label=boss.tier===WORLD_BOSS?pantheonWorldBosses.map(row=>row.name+(row.name===boss.name?(boss.seconds?'（'+boss.seconds+' 秒）':'（存活）'):'（輪替候補）')).join('／'):
        boss.name+' · '+(boss.seconds?'重生 '+boss.seconds+' 秒':'存活');
      const button=el('button',MonsterTierConfig[boss.tier].label+' · '+label);
      button.type='button';button.disabled=!canTravel(selected);button.setAttribute('aria-pressed',String(selectedTier===boss.tier));
      button.addEventListener('click',()=>navigate(selected,boss.tier));details.append(button);
    }
  }

  function select(region,tier=null){selected=region;selectedTier=tier;picker.value=region.id;showDetails();draw();}
  function refresh(){
    if(!panel.open||!canvas.clientWidth)return;
    live=new Map();
    for(const row of bossState([...bossRegions])){
      if(!bossRegions.has(row.mapId)||row.tier===MAP_BOSS&&!bossMapIds.includes(row.mapId))continue;
      if(!live.has(row.mapId))live.set(row.mapId,[]);
      live.get(row.mapId).push(row);
    }
    if(!selected){select(current().region??regions[0]);return;}
    // Preserve focus on live controls while the countdown ticks.
    if(!details.contains(document.activeElement))showDetails();
    draw();
  }
  function reset(){zoom=bounds.min;pan={x:0,y:0};draw();}
  const local=event=>{const box=canvas.getBoundingClientRect();return {x:event.clientX-box.left,y:event.clientY-box.top};};
  const center=()=>({x:view.w/2,y:view.h/2});
  canvas.addEventListener('wheel',event=>{event.preventDefault();if(view)zoomAt(zoom*Math.exp(-event.deltaY*.0015),local(event));},{passive:false});
  canvas.addEventListener('pointerdown',event=>{
    if(event.button!==0&&event.pointerType==='mouse')return;
    const point=local(event);if(!pointers.size){moved=false;lastPoint=point;}else moved=true;
    pointers.set(event.pointerId,point);canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove',event=>{
    if(!pointers.has(event.pointerId)||!view)return;
    const before=pointers.get(event.pointerId),point=local(event);
    const peer=[...pointers].find(([id])=>id!==event.pointerId)?.[1];
    pointers.set(event.pointerId,point);
    if(peer){
      const midpoint={x:(point.x+peer.x)/2,y:(point.y+peer.y)/2};
      pan.x+=(point.x-before.x)/2;pan.y+=(point.y-before.y)/2;
      zoomAt(zoom*distance(point,peer)/Math.max(1,distance(before,peer)),midpoint);return;
    }
    if(!moved&&distance(point,lastPoint)<4)return;
    moved=true;pan.x+=point.x-before.x;pan.y+=point.y-before.y;withinPan();draw();
  });
  canvas.addEventListener('pointerup',event=>{
    pointers.delete(event.pointerId);if(moved||!view)return;
    const at=local(event),hit=markers.filter(mark=>distance(mark,at)<=mark.range).sort((a,b)=>distance(a,at)-distance(b,at))[0];
    const point=unproject(at),map=hit?.map??fromWorldPoint(point.x,point.y)?.region;
    if(map)select(map,hit?.tier);
  });
  canvas.addEventListener('pointercancel',event=>{pointers.delete(event.pointerId);moved=true;});
  panel.querySelector('[data-atlas-zoom=in]').addEventListener('click',()=>{if(view)zoomAt(zoom*1.4,center());});
  panel.querySelector('[data-atlas-zoom=out]').addEventListener('click',()=>{if(view)zoomAt(zoom/1.4,center());});
  panel.querySelector('[data-atlas-zoom=reset]').addEventListener('click',reset);
  picker.addEventListener('change',()=>{const map=byId.get(picker.value);if(map)select(map);});
  country.addEventListener('change',()=>{
    const maps=realmMaps.get(country.value);if(!maps){reset();return;}
    const map=maps[Math.floor(maps.length/2)];if(!view)return;
    const half=worldChunkSpan/2;zoom=.75;pan={x:0,y:0};
    const at=project(map.worldX+half,map.worldY+half);pan={x:view.w/2-at.x,y:view.h/2-at.y};
    select(map);
  });
  panel.addEventListener('toggle',refresh);
  new ResizeObserver(draw).observe(canvas);
  return {refresh};
}
