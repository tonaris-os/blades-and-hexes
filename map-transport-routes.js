import { capitalId,worldBlockId,worldMapId,worldNumber } from './map-world-regions.js';

export const departureInterval=120_000;
export const transportModes=Object.freeze({
  carriage:{name:'歐亞草原馬車',station:'陸路驛站',leave:'跳下馬車',encounter:'商隊伏擊',chance:.20},
  ship:{name:'遠洋三桅帆船',station:'港口碼頭',leave:'預約下船',encounter:'幽靈海盜登船',chance:.15,duration:20_000},
  airship:{name:'煉金秘術飛船',station:'飛船塔',leave:'預約離船',encounter:'飛行魔物空襲',chance:.15,duration:16_000},
  smuggler:{name:'黑市走私船',station:'隱蔽走私灣',leave:'預約下船',encounter:'深海海怪攔截',chance:.15,duration:22_000},
});
export const branchEntries=[1,51,101,151].map(worldMapId);
const coves=[2,52,102,152].map(worldMapId);
const harborLocations=[[0,-92],[99,-12],[16,108],[-112,5]];
const lanes=branchEntries.map((id,index)=>({
  kind:index<2?'ship':'airship',ends:[capitalId,id],stop:'transport-stop-'+index,
  rest:['白礁補給島','霧鐘岩泊地','晨星浮空棧台','玄羽觀測台'][index],fare:[50,90,120,230][index],
}));
export const transportStops=Object.freeze(lanes.map(({kind,stop,rest},i)=>({
  id:stop,name:rest,kind:'settlement',transit:{kind,layover:true},seed:920+i,
  width:27,height:27,spawn:{x:13,y:13},theme:kind==='ship'?'coast':'mountain',
  core:{dress:kind==='ship'?'bamboo':'abyss',levels:[1,60],zone:'SAFE_ZONE'},landmarks:[],portals:[],arrivals:[],
})));
export const getTransportStop=id=>transportStops.find(stop=>stop.id===id);
export function localServices(id){
  if(id===capitalId)return ['ship','airship'];
  if(coves.includes(id))return ['smuggler'];
  return [...new Set(lanes.filter(lane=>lane.ends.includes(id)||lane.stop===id).map(lane=>lane.kind))];
}
export const serviceNpcId=kind=>'transport-'+kind;

function seaLanePoint(id){
  if(id===capitalId)return [0,0];
  const entry=branchEntries.indexOf(id),cove=coves.indexOf(id);
  if(entry!==-1)return harborLocations[entry];
  if(cove!==-1)return harborLocations[cove].map((value,index)=>value*1.12+(index===0?9:-8));
  const relay=lanes.findIndex(lane=>lane.stop===id);
  return harborLocations[relay].map((value,index)=>value*.5+(index===0?12:-9));
}

export function transportRoutePosition(route,progress){
  const path=[route.from,route.stop,route.to].filter(Boolean).map(seaLanePoint);
  const segment=Math.min(path.length-2,Math.floor(progress*(path.length-1)));
  const fraction=progress*(path.length-1)-segment;
  return path[segment].map((value,index)=>value+(path[segment+1][index]-value)*fraction);
}

export function vehicleRoutes(from,kind){
  if(kind==='smuggler')return coves.includes(from)?coves.filter(id=>id!==from).map(to=>({kind,from,to,
    fare:280+40*Math.abs(coves.indexOf(to)-coves.indexOf(from))})): [];
  return lanes.filter(lane=>lane.kind===kind&&(lane.ends.includes(from)||lane.stop===from)).flatMap(lane=>{
    const midway=lane.stop===from;
    const ends=lane.ends.filter(id=>id!==from);
    return ends.map(to=>({kind,from,to,stop:midway?null:lane.stop,endsAtCrypt:lane.ends.includes('core-crypt'),
      fare:midway?Math.max(kind==='ship'?50:120,Math.ceil(lane.fare*.65)):lane.fare}));
  });
}

export function boardingRule(kind,to,{alignment=0,level=1,pass=false}={}){
  if((kind==='ship'||kind==='airship')&&alignment<0)return 'red';
  if(kind==='airship'&&to!==capitalId&&level<25&&!pass)return 'permit';
  return '';
}

export function questBoardingRule(from,to,traveler){
  if(worldNumber(from)!==null&&worldNumber(to)!==null&&worldBlockId(from)===worldBlockId(to))return '';
  const departure=transportDirection(from,to);
  if(!departure)return '';
  // A direct task transfer must pass both legs of a cross-civilization journey.
  const inbound=transportDirection(capitalId,to);
  return boardingRule(departure.kind,departure.to,traveler)||
    (inbound?boardingRule(inbound.kind,inbound.to,traveler):'');
}

export function departureAt(now){
  return Math.ceil(now/departureInterval)*departureInterval;
}

export function transportDirection(source,target){
  const entry=id=>{
    const relay=lanes.find(lane=>lane.stop===id);
    const number=worldNumber(relay?.ends[1]??id);
    return number?branchEntries[Math.floor((number-1)/50)]:null;
  };
  const sourceEntry=entry(source),targetEntry=entry(target);
  const stop=getTransportStop(source), kindFor=id=>branchEntries.indexOf(id)<2?'ship':'airship';
  if(stop)return {from:source,to:targetEntry===sourceEntry?sourceEntry:capitalId,kind:stop.transit.kind};
  if(sourceEntry===targetEntry)return null;
  const physicalSource=sourceEntry??capitalId;
  const kind=kindFor(sourceEntry??targetEntry);
  return {from:physicalSource,to:sourceEntry?capitalId:targetEntry,kind};
}

export function travelDeck(kind){
  return {id:'transport-deck-'+kind,name:transportModes[kind].name,kind:'dungeon',transit:{kind,layover:false},seed:1931,
    width:25,height:25,spawn:{x:12,y:12},theme:kind==='airship'?'mountain':'coast',
    core:{dress:kind==='airship'?'abyss':'bamboo',levels:[1,60],zone:'COMBAT_ZONE'},portals:[],landmarks:[],arrivals:[]};
}
