import { makeCoreRegions,mainTownId } from './map-core-zones.js';
import { canonicalWorldRegionId,explorationLevels,explorationName,legacyBlockFor,regularBossMap,worldBlocks,worldChunkSpan,worldMapId } from './map-world-regions.js';
import { getTransportStop } from './map-transport-routes.js';
import { levelSuppressionGap } from './map-monster-tiers.js';

export const regions=[];
const byId=new Map();
const add=region=>{regions.push(region);byId.set(region.id,region);return region;};
const [capital,...entries]=makeCoreRegions();
export const mainTown=add({...capital,worldX:0,worldY:0,block:"capital"});
const directions={
  north:{label:'北',opposite:'south',point:(span)=>({x:span>>1,y:2}),land:{x:0,y:3}},
  east:{label:'東',opposite:'west',point:(span)=>({x:span-3,y:span>>1}),land:{x:-3,y:0}},
  south:{label:'南',opposite:'north',point:(span)=>({x:span>>1,y:span-3}),land:{x:0,y:-3}},
  west:{label:'西',opposite:'east',point:(span)=>({x:2,y:span>>1}),land:{x:3,y:0}},
};
const terrainProfiles={
  bamboo:['bamboo','forest','meadow','翠霧水塘'],shrine:['bamboo','forest','stone','鳥居祭堂'],
  mangrove:['bamboo','swamp','shallow-water','紅樹林古沼'],crypt:['crypt','ruins','ruins','幽船棧橋'],
  megalith:['crypt','ruins','grass','凱爾特巨石陣'],arena:['crypt','ruins','stone','古羅馬鬥技場'],
  marble:['crypt','mountain','stone','希臘大理石神殿'],fjord:['crypt','frost','snow','霜羽峽灣'],
  lava:['lava','volcanic','basalt','熔岩裂谷'],pyramid:['abyss','desert','stone','階梯神殿'],
  highland:['bamboo','mountain','meadow','安地斯黃金高地'],obsidian:['lava','volcanic','basalt','黑曜祭場'],
  abyss:['abyss','ruins','ruins','深淵海溝'],sunken:['abyss','ruins','ruins','沉沒金字塔'],
  altar:['abyss','ruins','stone','萬神交鋒祭壇'],
};
function connect(a,b,side,mode){
  const back=directions[side].opposite;
  function link(from,to,facing,arrival){
    const gate=directions[facing],other=directions[arrival];
    const at=gate.point(from.width),landing=other.point(to.width);
    const road=mode==='boundary', vertical=facing==='north'||facing==='south';
    if(road){
      if(vertical){at.y=facing==='north'?0:from.height-1;landing.y=arrival==='north'?0:to.height-1;}
      else{at.x=facing==='west'?0:from.width-1;landing.x=arrival==='west'?0:to.width-1;}
    }else{
      // The old harbor approaches remain at the original interior road coordinates.
      const span=from.legacyWidth??from.width;
      Object.assign(at,gate.point(span));
      Object.assign(landing,other.point(to.legacyWidth??to.width));
    }
    const exit={...at,to:to.id,toX:landing.x+(road?0:other.land.x),toY:landing.y+(road?0:other.land.y),
      label:gate.label+(road?'境道路':'側陸橋')+' · '+to.name,mode,direction:facing};
    from.portals.push(exit);
    if(road)from.borders[facing]=exit;
    to.arrivals.push({x:exit.toX,y:exit.toY});
  }
  link(a,b,side,back);
  link(b,a,back,side);
}
const atlasColumns=7;
const chunks=new Map();
const keys=(x,y)=>x+','+y;
const harborStops=new Map(entries.map((entry,index)=>[entry.id,{seed:entry.seed,width:entry.width,direction:['north','east','south','west'][index]}]));
for(const [continent,block] of worldBlocks.entries()){
  const count=block.last-block.first+1;
  for(let number=block.first;number<=block.last;number++){
    const offset=number-block.first, id=worldMapId(number), legacy=legacyBlockFor(number), harbor=harborStops.get(id);
    // The two opening roads lead east to the reeds and south to the misty creek.
    const cell=number===3?7:number===8?2:offset;
    const row=Math.floor(cell/atlasColumns), col=cell%atlasColumns;
    const band=Math.floor(offset*block.lands.length/count);
    // The four existing docks retain their authored coast and cell dimensions.
    const biome=number===200?'altar':harbor?legacy.biomes[0]:block.biomes[band];
    const [dress,theme,terrain,feature]=terrainProfiles[biome];
    const size=harbor?.width??(number===200?110:72+(number%3)*8);
    const zone=number>=180?'PVP_BOSS_ZONE':'COMBAT_ZONE';
    const spawn={x:size>>1,y:size>>1};
    const boss=regularBossMap(number), worldX=(block.x+col)*worldChunkSpan, worldY=(block.y+row)*worldChunkSpan;
    const name=explorationName(number,block);
    const core={dress,biome,terrain,feature,resources:legacy.resources,levels:explorationLevels(number,block),zone,boss};
    const map=add({id,name,number,block:block.id,legacyBlock:legacy.id,cultures:block.cultures,area:block.name,
      kind:['abyss','altar','sunken'].includes(biome)?'dungeon':'field',width:worldChunkSpan,height:worldChunkSpan,legacyWidth:size,spawn,
      seed:harbor?.seed??129_799+number*7919,theme,core,district:continent+2,worldX,worldY,originX:worldX,originY:worldY,
      borders:{},portals:[],arrivals:[],landmarks:[{x:spawn.x+12,y:spawn.y,kind:boss?'boss':'core',label:feature}]});
    chunks.set(keys(worldX,worldY),map);
    if(harbor)connect(mainTown,map,harbor.direction,'landbridge');
  }
}
for(const map of chunks.values()){
  for(const [side,x,y] of [['east',worldChunkSpan,0],['south',0,worldChunkSpan]]){
    const neighbor=chunks.get(keys(map.worldX+x,map.worldY+y));
    if(neighbor)connect(map,neighbor,side,'boundary');
  }
}

export function toWorldPoint(region,point){
  if(!Number.isFinite(region?.worldX))return null;
  return {x:region.worldX+point.x*worldChunkSpan/region.width,y:region.worldY+point.y*worldChunkSpan/region.height};
}

export function fromWorldPoint(x,y){
  if(!Number.isFinite(x)||!Number.isFinite(y))return null;
  const left=Math.floor(x/worldChunkSpan)*worldChunkSpan,top=Math.floor(y/worldChunkSpan)*worldChunkSpan;
  const region=left===0&&top===0?mainTown:chunks.get(keys(left,top));
  if(!region)return null;
  return {region,x:(x-left)*region.width/worldChunkSpan,y:(y-top)*region.height/worldChunkSpan};
}
export const explorationMaps=regions.slice(1);

export function mapDanger(map,{level,power},recommendedPower){
  if(map.core?.zone==='SAFE_ZONE')return 'safe';
  const levelGap=(map.core?.levels?.[0]??level)-level;
  const topGap=(map.core?.levels?.[1]??level)-level;
  if(map.core?.zone==='PVP_BOSS_ZONE'||levelGap>=levelSuppressionGap||power<recommendedPower*.75)return 'danger';
  return power>=recommendedPower&&topGap<levelSuppressionGap?'suitable':'challenge';
}

function grindingTravelSteps(current,map){
  if(current?.block!==map.block)return 7;
  return (Math.abs(current.worldX-map.worldX)+Math.abs(current.worldY-map.worldY))/worldChunkSpan;
}

export function recommendedGrindingSpots({level,power,blocks,current,powerFor,experienceFor}){
  const candidates=[];
  for(const map of explorationMaps){
    if(!blocks.has(map.block))continue;
    const targetPower=powerFor(map);
    const danger=mapDanger(map,{level,power},targetPower);
    if(danger==='danger')continue;
    const middleLevel=Math.round((map.core.levels[0]+map.core.levels[1])/2);
    if(middleLevel-level>=levelSuppressionGap)continue;
    const xp=experienceFor(middleLevel,map.number);
    if(!xp)continue;
    const pressure=Math.min(1,targetPower/Math.max(1,power));
    const levelFit=1+Math.abs(level-middleLevel)*.07+Math.max(0,middleLevel-level)*.06;
    const travel=1+grindingTravelSteps(current,map)*.09;
    const score=xp/(levelFit*travel*(1+pressure*.30))*(map.block===current?.block?1.06:1)*(danger==='suitable'?1:.72);
    candidates.push({map,score,danger});
  }
  return candidates.sort((a,b)=>b.score-a.score||a.map.number-b.map.number).slice(0,2).map(({map})=>map);
}
export const getRegion=id=>byId.get(canonicalWorldRegionId(id))??getTransportStop(id);
export const returnTownFor=()=>mainTown;
export const townTravelRoutes=()=>[];
// Archived scroll item IDs are retained in inventory; their maps are no longer reachable.
export const riftFloor=()=>undefined;
export const riftFloors=[];
