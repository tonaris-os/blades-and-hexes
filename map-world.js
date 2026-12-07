// The original overworld registrations are retained as stable save IDs, but
// become a single, ordered dungeon. Five authored core regions remain intact.
import { makeCoreRegions,mainTownId } from './map-core-zones.js';

export const regions=[];
const byId=new Map();
const add=region=>{regions.push(region);byId.set(region.id,region);return region;};
const core=makeCoreRegions();
for(const region of core)add(region);
export const mainTown=byId.get(mainTownId);
export const riftFloors=[];
const themes=['ruins','frost','volcanic','forest','desert','swamp','mountain','jungle','coast','autumn','steppe','marsh'];
const legacyIds=[];
for(let district=1;district<=12;district++){
  const prefix='zone-'+String(district).padStart(2,'0');
  legacyIds.push(prefix+'-town');
  for(let field=1;field<=9;field++)legacyIds.push(prefix+'-field-'+field);
  for(let branch=1;branch<=4;branch++)for(let floor=1;floor<=8;floor++)legacyIds.push(prefix+'-dungeon-'+branch+'-'+floor);
}
for(const [index,id] of legacyIds.entries()){
  const floor=index+1, width=72, height=72;
  const region=add({id,name:'無盡裂隙・第 '+floor+' 層',area:'無盡裂隙',kind:'dungeon',
    theme:themes[Math.floor(index/10)%themes.length],width,height,seed:902311+floor*7919,
    district:1+Math.floor(index/42),floor,spawn:{x:36,y:57},portals:[],arrivals:[],
    landmarks:[{x:36,y:24,kind:floor%10===0?'boss':'chamber',label:floor%10===0?'裂隙守門者':'裂隙核心'}],
    rift:{floor,boss:floor%10===0,requiredBoss:Math.floor((floor-1)/10)*10}});
  riftFloors.push(region);
}
function link(a,b,pa,pb){
  const aLanding={x:pa.x,y:pa.y+4},bLanding={x:pb.x,y:pb.y-4};
  a.portals.push({...pa,to:b.id,toX:bLanding.x,toY:bLanding.y,label:'進入無盡裂隙・第 '+b.rift.floor+' 層',mode:'portal'});
  b.portals.push({...pb,to:a.id,toX:aLanding.x,toY:aLanding.y,label:a.rift?'返回第 '+a.rift.floor+' 層':'返回潮汐港鎮',mode:'portal'});
  a.arrivals.push(aLanding);b.arrivals.push(bLanding);
}
link(mainTown,riftFloors[0],{x:mainTown.spawn.x+8,y:mainTown.spawn.y+4},{x:36,y:61});
for(let i=1;i<riftFloors.length;i++)link(riftFloors[i-1],riftFloors[i],{x:36,y:10},{x:36,y:61});
export function riftFloor(number){return Number.isInteger(number)&&number>=1&&number<=riftFloors.length?riftFloors[number-1]:undefined;}
export function returnTownFor(){return mainTown;}
export function getRegion(id){return byId.get(id);}
export function townTravelRoutes(){return [];}
