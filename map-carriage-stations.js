import { findPath } from './map-path.js';

export const carriageStationIds=['core-harbor','core-bamboo','core-crypt','core-lava','core-abyss'];
export const stationId=id=>carriageStationIds.includes(id);
export function stationFare(from,to){
  if(!stationId(from)||!stationId(to)||from===to)return 0;
  return 1+Math.abs(carriageStationIds.indexOf(to)-carriageStationIds.indexOf(from));
}
export const cleanStations=ids=>Array.isArray(ids)?carriageStationIds.filter(id=>ids.includes(id)):[];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const same=(a,b)=>Boolean(a&&b&&a.x===b.x&&a.y===b.y);

export function makeCarriageStation(region,cellAt,people){
  if(!stationId(region.id))return null;
  const entrance=region.portals.find(edge=>edge.to===carriageStationIds[carriageStationIds.indexOf(region.id)-1]);
  const anchor=entrance?{x:entrance.x+12,y:region.spawn.y}:{x:region.spawn.x+6,y:region.spawn.y};
  const offsets=[[0,-3],[0,3],[2,-3],[2,3],[-2,-3],[-2,3],[4,3],[-4,3]];
  for(const [dx,dy] of offsets){
    const pad={x:anchor.x+dx,y:anchor.y+dy},sign=Math.sign(dy);
    const post={x:pad.x-1,y:pad.y},approach={x:pad.x,y:pad.y-sign};
    const carter={x:pad.x+1,y:pad.y,bearing:16,id:'carter',name:'老車輪',title:'驛站車伕',mark:'車',approach};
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
    if(!part)return null;
    path.push(...part);
  }
  return path;
}

