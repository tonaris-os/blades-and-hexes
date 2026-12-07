import { coreZoneIds,mainTownId,zoneRandom } from './map-core-zones.js';
import { eliteSpeciesIds } from './map-zone-spawn-registry.js';
import { ZoneFlag } from './map-isometric-tilemap.js';
import { worldNumber } from './map-world-regions.js';
import { linkedCarriageStations,stationId } from './map-carriage-stations.js';
import { boardingRule,serviceNpcId,transportDirection } from './map-transport-routes.js';
import { sanctuaryRecovery } from './map-sanctuary.js';

export const scrollChannelMs=1500;
const zoneKey='xuanchao-zone-progress-v1';
const eliteIds=new Set(eliteSpeciesIds);

export function routeThroughPortals(from,to,world,canUse=()=>true){
  if(from===to)return [];
  if(!world(from)||!world(to))return null;
  const cameVia=new Map([[from,null]]),pending=[from];
  for(let i=0;i<pending.length;i++)for(const gate of world(pending[i]).portals){
    if(cameVia.has(gate.to)||!world(gate.to)||!canUse(gate))continue;
    cameVia.set(gate.to,{from:pending[i],gate});
    if(gate.to===to){
      const path=[];
      for(let cursor=to;cursor!==from;){
        const leg=cameVia.get(cursor);
        path.push(leg);cursor=leg.from;
      }
      return path.reverse();
    }
    pending.push(gate.to);
  }
  return null;
}

export function transportNavigation(from,to,world,traveler,known=[],walk=false){
  const direct=routeThroughPortals(from,to,world);
  const crossing=transportDirection(from,to);
  if(crossing&&(!walk&&!boardingRule(crossing.kind,crossing.to,traveler)||!direct))
    return {...crossing,npcId:serviceNpcId(crossing.kind)};
  if(walk||!direct||direct.length<5||world(from)?.block!==world(to)?.block)return null;
  const knownStations=new Set(known), candidates=[...new Set([...known,from])].filter(stationId);
  const away=gate=>gate.mode!=='landbridge';
  const approach=new Map([[from,0]]), queue=[from];
  for(let i=0;i<queue.length;i++){
    if(approach.get(queue[i])===2)continue;
    for(const gate of world(queue[i]).portals.filter(away))if(!approach.has(gate.to)){
      approach.set(gate.to,approach.get(queue[i])+1);queue.push(gate.to);
    }
  }
  let best=null,cost=direct.length;
  for(const station of candidates.filter(id=>approach.has(id))){
    for(const arrival of linkedCarriageStations(station).filter(id=>knownStations.has(id))){
      const remaining=routeThroughPortals(arrival,to,world,away)?.length??Infinity;
      const estimate=approach.get(station)+remaining+2;
      if(estimate>=cost)continue;
      cost=estimate;best={from:station,to:arrival,kind:'carriage',npcId:'carter'};
    }
  }
  return best;
}

export class ZoneManager {
  constructor(storage){
    this.storage=storage;
    let raw;
    try{raw=JSON.parse(storage?.getItem(zoneKey)??'null');}catch{ /* Use defaults. */ }
    this.visited=new Set([mainTownId,coreZoneIds[1],...(Array.isArray(raw?.visited)?raw.visited.filter(id=>id===mainTownId||worldNumber(id)!==null):[])]);
    this.elites=Object.fromEntries(Object.entries(raw?.elites??{}).filter(([id,time])=>eliteIds.has(id)&&Number.isFinite(time)&&time>0));
  }
  save(){try{this.storage?.setItem(zoneKey,JSON.stringify({visited:[...this.visited],elites:this.elites}));}catch{ /* Keep progress in this session. */ }}
  enter(region){
    if(!region.core||this.visited.has(region.id))return;
    this.visited.add(region.id);this.save();
  }
  recovery(region,layout,point){
    if(point&&layout?.sanctuaryAt?.(point.x,point.y))return sanctuaryRecovery;
    return region.id===mainTownId?4:1;
  }
  permitsSanctuaryEntry(layout,point,alignment){
    const site=layout.sanctuaryAt?.(point.x,point.y);
    return !site||site.outlaw||alignment>=0;
  }
  canPvP(layout,a,b){
    return [a,b].every(point=>{
      if(layout.sanctuaryAt?.(point.x,point.y))return false;
      const flags=layout.getFlags(Math.floor(point.x),Math.floor(point.y));
      return (flags&ZoneFlag.SAFE_ZONE)===0&&(flags&ZoneFlag.PVP_BOSS_ZONE)!==0&&(flags&ZoneFlag.WALKABLE)!==0;
    });
  }
  eliteReady(id){return this.elites[id]??0;}
  defeatElite(id,at,delay){
    this.elites[id]=at+delay;this.save();
  }
}

export class ReturnChannel {
  channel=null;
  start({key,itemId,region,damage,at}){
    if(this.channel)return false;
    this.channel={key,itemId,region,damage,at,ends:at+scrollChannelMs};
    return true;
  }
  cancel(){this.channel=null;}
  progress(now){const cast=this.channel;return cast?Math.max(0,Math.min(1,(now-cast.at)/scrollChannelMs)):0;}
  poll({time,region,damage,living}){
    const cast=this.channel;
    if(!cast)return null;
    if(!living||region!==cast.region||damage!==cast.damage){
      this.cancel();return {result:'interrupted'};
    }
    if(time<cast.ends)return null;
    this.cancel();return {result:'ready',key:cast.key,...(cast.itemId?{itemId:cast.itemId}:{})};
  }
}

export function gatherNodes(region,layout,loot,time){
  if(!region.core?.resources)return [];
  const result=[], seed=region.seed, mid=region.spawn.x;
  for(let i=0;i<20;i++){
    const id=region.id+'-gather-'+i;
    const {cycle,readyAt}=loot.gatherState(id);
    if(time<readyAt)continue;
    const col=i%5,row=Math.floor(i/5);
    const baseX=Math.round(12+col*(region.width-24)/4);
    const side=row<2?-1:1;
    const baseY=mid+side*[8,19][row%2];
    for(let attempt=0;attempt<25;attempt++){
      const x=baseX+Math.floor(zoneRandom(i,attempt,seed+cycle)*11)-5;
      const y=baseY+Math.floor(zoneRandom(attempt,i,seed+cycle+63)*9)-4;
      const cell=layout.getCell(x,y);
      if(cell.blocked||cell.bridge||cell.prop||result.some(node=>node.x===x&&node.y===y))continue;
      result.push({x,y,id,cycle,item:region.core.resources[i%region.core.resources.length],
        quantity:1+Number(zoneRandom(i,cycle,seed+183)>.72),cooldown:mapGatherCooldown(region)});
      break;
    }
  }
  return result;
}

const mapGatherCooldown=region=>region.id==='core-lava'?75000:50000;

