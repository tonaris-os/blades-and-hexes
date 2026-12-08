import { makeCoreRegions,mainTownId } from './map-core-zones.js';
import { explorationLevels,explorationName,regularBossMap,worldBlocks,worldMapId } from './map-world-regions.js';
import { getTransportStop } from './map-transport-routes.js';
import { levelSuppressionGap } from './map-monster-tiers.js';

export const regions=[];
const byId=new Map();
const add=region=>{regions.push(region);byId.set(region.id,region);return region;};
const [capital,...entries]=makeCoreRegions();
export const mainTown=add(capital);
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
function connect(a,b,side,mode='portal'){
  const back=directions[side].opposite;
  function link(from,to,facing,arrival){
    const gate=directions[facing], at=gate.point(from.width), other=directions[arrival], landing=other.point(to.width);
    const exit={...at,to:to.id,toX:landing.x+other.land.x,toY:landing.y+other.land.y,
      label:gate.label+(mode==='landbridge'?'側陸橋':'門')+' · '+to.name,mode,direction:facing};
    from.portals.push(exit);
    to.arrivals.push({x:exit.toX,y:exit.toY});
  }
  link(a,b,side,back);
  link(b,a,back,side);
}
for(const [blockIndex,block] of worldBlocks.entries()){
  const entry=entries[blockIndex], grid=[];
  for(let row=0;row<5;row++)for(let column=0;column<10;column++){
    const offset=row*10+column,number=block.first+offset;
    const id=worldMapId(number),name=explorationName(number,block,row,column);
    const biome=number===200?'altar':block.biomes[row];
    const [dress,theme,terrain,feature]=terrainProfiles[biome];
    const size=offset===0?entry.width:number===200?110:72+(number%3)*8;
    const zone=number>=180?'PVP_BOSS_ZONE':'COMBAT_ZONE';
    const spawn={x:size>>1,y:size>>1};
    const boss=regularBossMap(number);
    const core={dress,biome,terrain,feature,resources:block.resources,levels:explorationLevels(number,block),zone,boss};
    const map={id,name,number,block:block.id,cultures:block.cultures,area:block.name,kind:biome==='abyss'||biome==='altar'?'dungeon':'field',
      width:size,height:size,spawn,seed:offset===0?entry.seed:129_799+number*7919,theme,core,
      district:blockIndex+2,originX:0,originY:0,portals:[],arrivals:[],
      landmarks:[{x:spawn.x+12,y:spawn.y,kind:boss?'boss':'core',label:feature}]};
    grid.push(add(map));
    if(column)connect(grid[offset-1],map,block.direction==='west'?'west':'east');
    if(row)connect(grid[offset-10],map,block.direction==='north'?'north':'south');
  }
  connect(mainTown,grid[0],block.direction,'landbridge');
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
  const from=current?.block===map.block?(current.number-1)%50:0;
  const to=(map.number-1)%50;
  return Math.abs(from%10-to%10)+Math.abs(Math.floor(from/10)-Math.floor(to/10));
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
export const getRegion=id=>byId.get(id)??getTransportStop(id);
export const returnTownFor=()=>mainTown;
export const townTravelRoutes=()=>[];
// Archived scroll item IDs are retained in inventory; their maps are no longer reachable.
export const riftFloor=()=>undefined;
export const riftFloors=[];
