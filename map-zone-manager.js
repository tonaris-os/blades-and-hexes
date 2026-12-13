import { rebaseWorldPoint } from './map-camera.js';
import { coreZoneIds,mainTownId } from './map-core-zones.js';
import { eliteSpeciesIds,ZoneSpawnRegistry,pantheonWorldBosses,zoneBossSpecies } from './map-zone-spawn-registry.js';
import { coreBossType } from './map-bosses.js';
import { MonsterTier,monsterBodyGrade } from './map-monster-tiers.js';
import { monsterAttributes } from './map-monsters.js';
import { monsterBossAttributes } from './map-monster-stats.js';
import { ZoneFlag } from './map-isometric-tilemap.js';
import { canonicalWorldRegionId,worldNumber } from './map-world-regions.js';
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
      pending.push({id:gate.to,cost:cost+(gate.mode==='landbridge'?18:gate.mode==='frontier'?8:1),spent,first:first??{gate}});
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

export function seamlessBoundary(from,to,gate){
  return gate?.mode==='boundary'&&gate.to===to?.id&&from?.borders?.[gate.direction]===gate;
}

const outsideWorld=Object.freeze({terrain:'water',height:0,blocked:true,prop:null});
export const borderViewDistance=22;

export function openBorderTarget(region,gate){
  if(region.borders?.[gate.direction]!==gate)return gate;
  const dx=gate.direction==='east'?1:gate.direction==='west'?-1:0;
  const dy=gate.direction==='south'?1:gate.direction==='north'?-1:0;
  return {...gate,x:gate.x+dx,y:gate.y+dy};
}

export class WorldChunkStream {
  constructor(create,{limit=7,schedule=callback=>typeof requestIdleCallback==='function'?
    requestIdleCallback(callback,{timeout:1200}):setTimeout(callback,32)}={}){
    this.create=create;this.limit=limit;this.schedule=schedule;this.layouts=new Map();this.groundViews=new WeakMap();this.generation=0;
  }
  remember(region,layout){
    this.layouts.delete(region.id);this.layouts.set(region.id,layout);
    if(this.layouts.size>this.limit)this.layouts.delete(this.layouts.keys().next().value);
    return layout;
  }
  load(region){
    if(!Number.isFinite(region.worldX))return this.create(region);
    return this.remember(region,this.layouts.get(region.id)??this.create(region));
  }
  view(region,layout,world){
    if(!region.borders)return null;
    const edges=Object.values(region.borders);
    const neighbors=edges.map(gate=>({gate,region:world(gate.to)}));
    const offset=field=>rebaseWorldPoint({x:0,y:0},field,region);
    const layoutFor=field=>field===region?layout:this.layouts.get(field.id)??this.load(field);
    const local=(field,x,y)=>rebaseWorldPoint({x,y},region,field);
    const owner=(x,y)=>{
      if(x>=0&&y>=0&&x<region.width&&y<region.height)return region;
      const side=x<0?'west':x>=region.width?'east':y<0?'north':'south';
      const field=world(region.borders[side]?.to);
      if(!field)return null;
      const point=local(field,x,y);
      return point.x>=0&&point.y>=0&&point.x<field.width&&point.y<field.height?field:null;
    };
    const getCell=(x,y)=>{
      const field=owner(x,y);
      if(!field)return outsideWorld;
      if(field===region)return layout.getCell(x,y);
      const point=local(field,x,y);
      return layoutFor(field).getCell(point.x,point.y);
    };
    const getHeight=(x,y)=>{
      const ix=Math.floor(x),iy=Math.floor(y),dx=x-ix,dy=y-iy;
      const h=(ox,oy)=>getCell(ix+ox,iy+oy).height??0;
      return (h(0,0)*(1-dx)+h(1,0)*dx)*(1-dy)+(h(0,1)*(1-dx)+h(1,1)*dx)*dy;
    };
    const visible=at=>[region,...neighbors.filter(({gate})=>{
      const edge=gate.direction==='east'||gate.direction==='west'?at.x-gate.x:at.y-gate.y;
      return Math.abs(edge)<=borderViewDistance;
    }).map(row=>row.region)];
    return {owner,layoutFor,local,offset,getCell,getHeight,visible,
      portalAt(field,x,y){
        if(!field)return null;
        const point=local(field,x,y);
        return field.portals.find(gate=>gate.mode!=='boundary'&&gate.x===point.x&&gate.y===point.y);
      },
      getFlags(x,y){return getCell(x,y).flags??ZoneFlag.BLOCKED;}};
  }
  groundFor(region,layout,world){
    if(!region.borders)return layout;
    if(!this.groundViews.has(layout))this.groundViews.set(layout,this.view(region,layout,world));
    return this.groundViews.get(layout);
  }
  prefetch(region,world,prepare){
    const generation=++this.generation;
    const queue=region.portals.filter(gate=>seamlessBoundary(region,world(gate.to),gate));
    const warm=()=>{
      if(generation!==this.generation||!queue.length)return;
      const gate=queue.shift(),next=world(gate.to),layout=this.load(next);
      for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)layout.getCell(gate.toX+dx,gate.toY+dy);
      prepare?.(next,layout);
      if(queue.length)this.schedule(warm);
    };
    if(queue.length)this.schedule(warm);
  }
}

export class ZoneManager {
  constructor(storage){
    this.storage=storage;
    let raw;
    try{raw=JSON.parse(storage?.getItem(zoneKey)??'null');}catch{ /* Use defaults. */ }
    this.visited=new Set([mainTownId,coreZoneIds[1],...(Array.isArray(raw?.visited)?raw.visited.map(canonicalWorldRegionId).filter(id=>id===mainTownId||worldNumber(id)!==null):[])]);
    this.elites=Object.fromEntries(Object.entries(raw?.elites??{}).filter(([id,time])=>eliteIds.has(id)&&Number.isFinite(time)&&time>0));
    this.favorites=new Set(Array.isArray(raw?.favorites)?raw.favorites.map(canonicalWorldRegionId).filter(id=>id===mainTownId||worldNumber(id)!==null):[]);
  }
  save(){try{this.storage?.setItem(zoneKey,JSON.stringify({visited:[...this.visited],elites:this.elites,favorites:[...this.favorites]}));}catch{ /* Keep progress in this session. */ }}
  toggleFavorite(source){
    const id=canonicalWorldRegionId(source);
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
