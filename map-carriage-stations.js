import { findPath } from './map-path.js';
import { carterProfile } from './map-npc-system.js';
import { capitalId,worldNumber,worldStationIds,worldMapId } from './map-world-regions.js';
import { branchEntries } from './map-transport-routes.js';

export const carriageStationIds=[...branchEntries,...worldStationIds.filter(id=>id!==capitalId)];
export const stationId=id=>carriageStationIds.includes(id);
const migratedStations=Object.fromEntries([1,51,101,151].map(number=>[worldMapId(number),worldMapId(number+9)]));
const block=id=>Math.floor(((worldNumber(id)??0)-1)/50);
export const sharedCarriageBlock=(from,to)=>stationId(from)&&stationId(to)&&block(from)===block(to);
export const linkedCarriageStations=from=>carriageStationIds.filter(id=>id!==from&&sharedCarriageBlock(from,id));
export function stationFare(from,to){
  if(!sharedCarriageBlock(from,to)||from===to)return 0;
  return 15+Math.floor(Math.max(0,Math.abs(worldNumber(from)-worldNumber(to))-10)*25/39);
}
export const cleanStations=ids=>Array.isArray(ids)?carriageStationIds.filter(id=>ids.includes(id)||
  ids.some(old=>migratedStations[old]===id)):[];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const same=(a,b)=>Boolean(a&&b&&a.x===b.x&&a.y===b.y);

export function makeCarriageStation(region,cellAt,people){
  const capital=region.id===capitalId;
  if(!capital&&!stationId(region.id))return null;
  const anchor={x:region.spawn.x+(capital?11:-7),y:region.spawn.y+(capital?19:0)};
  const offsets=capital?[[0,0]]:[[0,-3],[0,3],[2,-3],[2,3],[-2,-3],[-2,3],[4,3],[-4,3]];
  for(const [dx,dy] of offsets){
    const pad={x:anchor.x+dx,y:anchor.y+dy},sign=Math.sign(dy)||1;
    const post={x:pad.x-1,y:pad.y},approach={x:pad.x,y:pad.y-sign};
    const carter={x:pad.x+1,y:pad.y,facing:16,id:'carter',...carterProfile,approach};
    if([pad,post,approach,carter].some(at=>{
      const cell=cellAt(at.x,at.y);
      return cell.blocked||cell.prop||people.some(npc=>same(npc,at)||same(npc.approach,at));
    }))continue;
    return {id:region.id,pad,post,carter,approach,road:{x:pad.x,y:region.spawn.y}};
  }
  return null;
}

export function atCarriageCamp(station,x,y){
  return Boolean(station&&distance(station.pad,{x,y})<=3.8);
}

export function walkableRoad(region,layout,start,end){
  const from={x:start.x,y:region.spawn.y}, to={x:end.x,y:region.spawn.y};
  const way=[start,from,to,end].filter((point,i,all)=>!i||!same(point,all[i-1]));
  const closed=region.portals.filter(portal=>!same(portal,end));
  const permits=(x,y)=>!closed.some(portal=>portal.x===x&&portal.y===y);
  const path=[];
  for(let i=1;i<way.length;i++){
    const a=way[i-1],b=way[i];
    const corridor=(x,y)=>permits(x,y)&&
      x>=Math.min(a.x,b.x)-3&&x<=Math.max(a.x,b.x)+3&&y>=Math.min(a.y,b.y)-2&&y<=Math.max(a.y,b.y)+2;
    const part=findPath(layout,a,b,corridor,1600);
    if(!part)return region.borders?findPath(layout,start,end,permits):null;
    path.push(...part);
  }
  return path;
}

