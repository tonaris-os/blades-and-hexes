import { coreZoneIds,mainTownId } from './map-core-zones.js';
import { eliteSpeciesIds,ZoneSpawnRegistry,pantheonWorldBosses,zoneBossSpecies } from './map-zone-spawn-registry.js';
import { coreBossType } from './map-bosses.js';
import { MonsterTier,monsterBodyGrade } from './map-monster-tiers.js';
import { monsterAttributes } from './map-monsters.js';
import { monsterBossAttributes } from './map-monster-stats.js';
import { ZoneFlag } from './map-isometric-tilemap.js';
import { worldNumber } from './map-world-regions.js';
import { linkedCarriageStations,stationFare,stationId } from './map-carriage-stations.js';
import { boardingRule,localServices,serviceNpcId,transportDirection,vehicleRoutes } from './map-transport-routes.js';
import { sanctuaryRecovery,sanctuarySite } from './map-sanctuary.js';

export const scrollChannelMs=1500;
const zoneKey='xuanchao-zone-progress-v1';
const eliteIds=new Set(eliteSpeciesIds);

const recommendedPowers=new WeakMap();
export function zoneCombatPower(region){
  if(!region||!ZoneSpawnRegistry[region.id])return null;
  if(recommendedPowers.has(region))return recommendedPowers.get(region);
  const round=value=>Math.ceil(value/50)*50;
  const ecology=ZoneSpawnRegistry[region.id], level=region.core.levels[1];
  const threat=({hp,attack,focus,armor,magicArmor,evasion})=>hp*.4+(attack+focus)*3.5+(armor+magicArmor)*2+evasion*100;
  const normal=Math.max(...ecology.normal.map(species=>threat(monsterAttributes(species.family,level,'normal',{...species,mapNumber:region.number}))));
  const elite=Math.max(...ecology.elites.map(species=>threat(monsterAttributes(species.family,species.level,'elite',{...species,mapNumber:region.number}))));
  const field=round(850+level*68+normal+elite*.65);
  const bosses={};
  for(const tier of [MonsterTier.MAP_BOSS,MonsterTier.REGION_BOSS,MonsterTier.WORLD_BOSS]){
    if(!zoneBossSpecies(region.id,tier))continue;
    const variants=tier===MonsterTier.WORLD_BOSS?pantheonWorldBosses.length:1;
    const ratings=Array.from({length:variants},(_,index)=>{
      const boss=coreBossType(region.id,tier,index+1);
      const stats=monsterBossAttributes(boss,boss.level,monsterBodyGrade(tier,boss.worldOrder));
      return threat(stats)+stats.poise*2.5;
    });
    bosses[tier]=round(field+Math.max(...ratings)*(tier===MonsterTier.WORLD_BOSS?1.65:1.25));
  }
  const result={field,bosses};
  recommendedPowers.set(region,result);
  return result;
}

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

// Estimate walking, riding and fares across the whole portal graph. The budget is
// part of each route label so a faster but expensive leg cannot strand the player.
export function planAutoNavigation(from,to,world,{known=[],rule=()=>'',fare=route=>route.fare,wallet=0,failed=new Set()}={}){
  if(from===to||!world(from)||!world(to))return null;
  const knownStations=new Set(known),pending=[{id:from,cost:0,spent:0,first:null}], labels=new Map();
  while(pending.length){
    pending.sort((a,b)=>b.cost-a.cost||b.spent-a.spent);
    const current=pending.pop();
    const {id,cost,spent,first}=current;
    const previous=labels.get(id)??[];
    if(previous.some(label=>label.cost<=cost&&label.spent<=spent))continue;
    labels.set(id,[...previous.filter(label=>label.spent<spent),{cost,spent}]);
    if(id===to)return first;
    for(const gate of world(id).portals){
      if(!world(gate.to)||failed.has('gate/'+id+'/'+gate.to))continue;
      pending.push({id:gate.to,cost:cost+(gate.mode==='landbridge'?18:1),spent,first:first??{gate}});
    }
    const rides=localServices(id).flatMap(kind=>vehicleRoutes(id,kind));
    for(const arrival of linkedCarriageStations(id)){
      if(knownStations.has(arrival))rides.push({kind:'carriage',from:id,to:arrival,fare:stationFare(id,arrival)});
    }
    for(const ride of rides){
      const price=fare(ride),key=ride.kind+'/'+id+'/'+ride.to;
      if(failed.has(key)||rule(ride)||spent+price>wallet||!world(ride.to))continue;
      const distance=Math.abs((worldNumber(ride.to)??1)-(worldNumber(id)??1));
      const costEstimate=ride.kind==='carriage'?1.35+distance*.27:ride.kind==='smuggler'?6:3.25;
      pending.push({id:ride.to,cost:cost+costEstimate,spent:spent+price,first:first??{ride}});
    }
  }
  return null;
}

export function nearestQuestLanding(region,layout,objective,permits){
  const candidates=[sanctuarySite(region)?.respawnPoint,...(region.arrivals??[]),...(region.portals??[]),region.spawn];
  const objectives=Array.isArray(objective)?objective:[objective];
  let nearest=null, distance=Infinity;
  for(const at of candidates){
    if(!at||!Number.isFinite(at.x)||!Number.isFinite(at.y)||at.x<0||at.y<0||at.x>=region.width||at.y>=region.height||
      layout.getCell(at.x,at.y).blocked||!permits(at))continue;
    const gap=Math.min(...objectives.map(goal=>Math.hypot(at.x-goal.x,at.y-goal.y)));
    if(gap<distance){nearest=at;distance=gap;}
  }
  return nearest?{x:nearest.x,y:nearest.y}:null;
}

export class ZoneManager {
  constructor(storage){
    this.storage=storage;
    let raw;
    try{raw=JSON.parse(storage?.getItem(zoneKey)??'null');}catch{ /* Use defaults. */ }
    this.visited=new Set([mainTownId,coreZoneIds[1],...(Array.isArray(raw?.visited)?raw.visited.filter(id=>id===mainTownId||worldNumber(id)!==null):[])]);
    this.elites=Object.fromEntries(Object.entries(raw?.elites??{}).filter(([id,time])=>eliteIds.has(id)&&Number.isFinite(time)&&time>0));
    this.favorites=new Set(Array.isArray(raw?.favorites)?raw.favorites.filter(id=>id===mainTownId||worldNumber(id)!==null):[]);
  }
  save(){try{this.storage?.setItem(zoneKey,JSON.stringify({visited:[...this.visited],elites:this.elites,favorites:[...this.favorites]}));}catch{ /* Keep progress in this session. */ }}
  toggleFavorite(id){
    if(id!==mainTownId&&worldNumber(id)===null)return false;
    if(!this.favorites.delete(id))this.favorites.add(id);
    this.save();
    return this.favorites.has(id);
  }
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
  start({key,itemId,region,damage,at,sanctuary=false}){
    if(this.channel)return false;
    this.channel={key,itemId,region,damage,at,sanctuary,ends:at+scrollChannelMs};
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
    this.cancel();return {result:'ready',key:cast.key,...(cast.itemId?{itemId:cast.itemId}:{}),...(cast.sanctuary?{sanctuary:true}:{})};
  }
}
