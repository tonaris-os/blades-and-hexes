import { localServices,serviceNpcId } from './map-transport-routes.js';
import { transportNpc } from './map-npc-system.js';
import { tileFlags } from './map-isometric-tilemap.js';

export function transportFacilities(region){
  const {x,y}=region.spawn;
  return localServices(region.id).map(kind=>{
    const harbor=region.id==='core-harbor';
    const anchor=region.transit?{x,y:y+2}:kind==='ship'?{x:x-4,y:y+(harbor?16:9)}:
      kind==='airship'?{x:x+(harbor?24:9),y:y+(harbor?0:-2)}:{x:x+14,y:y+2};
    const {x:ax,y:ay}=anchor;
    const approach={x:ax,y:ay-1}, pad={x:ax+2,y:ay+1};
    return {kind,anchor,approach,pad,npc:{id:serviceNpcId(kind),transport:kind,facing:16,
      ...transportNpc(kind,region.id),x:ax-1,y:ay-1,approach}};
  });
}

export function transportInfrastructure(facilities,spawn,x,y){
  for(const {kind,anchor} of facilities){
    const {x:ax,y:ay}=anchor;
    const onPlatform=Math.abs(x-ax)<=3&&Math.abs(y-ay)<=2;
    const viaX=kind==='airship';
    const street=viaX?(Math.abs(y-spawn.y)<=1&&x>=Math.min(ax,spawn.x)&&x<=Math.max(ax,spawn.x)||
      Math.abs(x-ax)<=1&&y>=Math.min(ay,spawn.y)&&y<=Math.max(ay,spawn.y)):
      (Math.abs(x-spawn.x)<=1&&y>=Math.min(ay,spawn.y)&&y<=Math.max(ay,spawn.y)||
      Math.abs(y-ay)<=1&&x>=Math.min(ax,spawn.x)&&x<=Math.max(ax,spawn.x));
    if(onPlatform||street)return {terrain:onPlatform&&kind!=='airship'?'timber':onPlatform?'plaza':'road',
      blocked:false,prop:null,shallow:false,height:0,bridge:null};
    if(kind==='ship'&&Math.abs(x-spawn.x)>1&&Math.abs(x-ax)<=7&&y>ay+2&&y<=ay+8){
      return {terrain:'water',blocked:true,prop:null,shallow:false,height:0,bridge:null};
    }
  }
  return null;
}

export function createTransportLayout(region){
  const {width,height,spawn,transit,core}=region;
  const facilities=transportFacilities(region);
  const npcs=facilities.map(facility=>facility.npc);
  const isSafeArea=()=>transit.layover;
  const water=transit.kind!=='airship';
  function getCell(x,y){
    x=Math.floor(x);y=Math.floor(y);
    const dx=x-spawn.x,dy=y-spawn.y;
    const deck=Math.abs(dx)<=5&&Math.abs(dy)<=3&&Math.abs(dx)*.3+Math.abs(dy)<=4.2;
    const island=transit.layover&&Math.hypot(dx*.8,dy+1)<7.5;
    const npc=npcs.find(person=>x===person.x&&y===person.y);
    const land=deck||island;
    const cell={terrain:deck?(transit.layover?(water?'timber':'plaza'):'transport-deck'):island?'sand':water?'water':'transport-sky',
      blocked:!land||Boolean(npc),height:0,npc,prop:null};
    return {...cell,flags:tileFlags(cell,core.zone,isSafeArea())};
  }
  return {width,height,getCell,getNaturalTerrain:(x,y)=>getCell(x,y).terrain,getFlags:(x,y)=>getCell(x,y).flags,
    getHeight:()=>0,isSafeArea,npcs,workers:[],station:null,facilities,walks:[],waypoints:[],bossAnchors:[],terrainOriginX:0,terrainOriginY:0};
}
