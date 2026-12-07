import { coreZoneIds,mainTownId,zoneRandom } from './map-core-zones.js';
import { eliteSpeciesIds } from './map-zone-spawn-registry.js';
import { ZoneFlag } from './map-isometric-tilemap.js';

export const scrollChannelMs=1500;
const zoneKey='xuanchao-zone-progress-v1';
const fees=[0,12,26,42,60];

export class ZoneManager {
  constructor(storage){
    this.storage=storage;
    let raw;
    try{raw=JSON.parse(storage?.getItem(zoneKey)??'null');}catch{ /* Use defaults. */ }
    this.visited=new Set([mainTownId,coreZoneIds[1],...(Array.isArray(raw?.visited)?raw.visited.filter(id=>coreZoneIds.includes(id)):[])]);
    this.elites=Object.fromEntries(Object.entries(raw?.elites??{}).filter(([id,time])=>eliteSpeciesIds.some(species=>id===species||species==='abyss-fiend'&&/^abyss-fiend-\d{1,2}$/.test(id))&&Number.isFinite(time)&&time>0));
    this.riftBoss=Math.max(0,Math.min(500,Number.isInteger(raw?.riftBoss)?Math.floor(raw.riftBoss/10)*10:0));
  }
  save(){try{this.storage?.setItem(zoneKey,JSON.stringify({visited:[...this.visited],elites:this.elites,riftBoss:this.riftBoss}));}catch{ /* Keep progress in this session. */ }}
  canEnterRift(region){return !region?.rift||region.rift.requiredBoss<=this.riftBoss;}
  defeatRiftBoss(region){
    const floor=region?.rift?.floor;
    if(!region?.rift?.boss||floor!==this.riftBoss+10)return false;
    this.riftBoss=floor;this.save();return true;
  }
  enter(region){
    if(!region.core||this.visited.has(region.id))return;
    this.visited.add(region.id);this.save();
  }
  unlocked(region,level){
    if(region.rift)return this.canEnterRift(region);
    return !region.core||this.visited.has(region.id)||level>=region.core.levels[0];
  }
  routes(regions,level,{includeHome=false}={}){
    return regions.filter(region=>region.core&&(includeHome||region.id!==mainTownId)).map(region=>({
      town:region,fee:fees[coreZoneIds.indexOf(region.id)],locked:!this.unlocked(region,level),
      level:region.core.levels[0],
    }));
  }
  recovery(region){return region.id===mainTownId?4:1;}
  canPvP(layout,a,b){
    return [a,b].every(point=>{
      const flags=layout.getFlags(Math.floor(point.x),Math.floor(point.y));
      return (flags&ZoneFlag.PVP_BOSS_ZONE)!==0&&(flags&ZoneFlag.WALKABLE)!==0;
    });
  }
  eliteReady(id){return this.elites[id]??0;}
  defeatElite(id,at,delay){
    this.elites[id]=at+delay;this.save();
  }
}

export class ReturnChannel {
  channel=null;
  start({key,region,damage,at}){
    if(this.channel)return false;
    this.channel={key,region,damage,at,ends:at+scrollChannelMs};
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
    this.cancel();return {result:'ready',key:cast.key};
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

