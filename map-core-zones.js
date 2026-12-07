import { tileFlags,ZoneFlag } from './map-isometric-tilemap.js';
import { carriageStationIds,makeCarriageStation,atCarriageCamp } from './map-carriage-stations.js';
import { placeTownPeople } from './map-town-npcs.js';

export const coreZoneIds=carriageStationIds;
export const mainTownId=coreZoneIds[0];
const profiles=[
  {name:'潮汐港鎮',kind:'settlement',theme:'coast',size:92,levels:[1,99],zone:'SAFE_ZONE',
    feature:'玄潮傳送陣',terrain:'plaza',dress:'harbor'},
  {name:'青苔淺灘',kind:'field',theme:'forest',size:104,levels:[1,15],zone:'COMBAT_ZONE',
    feature:'翠霧水塘',terrain:'meadow',dress:'bamboo',district:2,resources:['hemostatic_herb','basic_ore']},
  {name:'沉船墓灣',kind:'field',theme:'ruins',size:116,levels:[16,30],zone:'COMBAT_ZONE',
    feature:'無名祠堂',terrain:'ruins',dress:'crypt',district:8,elite:'crypt-ghoul'},
  {name:'黑曜火山島',kind:'field',theme:'volcanic',size:128,levels:[31,45],zone:'COMBAT_ZONE',
    feature:'赤晶礦脈',terrain:'basalt',dress:'lava',district:7,resources:['fire_crystal','tempered_sand']},
  {name:'深淵海溝・祭壇',kind:'dungeon',theme:'ruins',size:110,levels:[45,99],zone:'PVP_BOSS_ZONE',
    feature:'骸骨龍王祭壇',terrain:'ruins',dress:'abyss',district:8,boss:'leviathan'},
];

export function makeCoreRegions(){
  const maps=profiles.map((config,index)=>{
    const {size,name,kind,theme,feature,district=1}=config;
    const middle=Math.floor(size/2),spawn={x:middle,y:middle};
    const landmark=index===0?spawn:{x:middle+12,y:middle};
    return {id:coreZoneIds[index],name,area:'玄潮五境',kind,theme,district,width:size,height:size,
      seed:78271+index*9001,spawn,originX:0,originY:0,core:config,portals:[],arrivals:[],
      landmarks:[{...landmark,kind:'core',label:feature}]};
  });
  for(let i=0;i<maps.length-1;i++){
    const from=maps[i],to=maps[i+1];
    const east={x:from.width-3,y:from.spawn.y},west={x:2,y:to.spawn.y};
    const eastLand={...east,x:east.x-3},westLand={...west,x:west.x+3};
    from.portals.push({...east,to:to.id,toX:westLand.x,toY:westLand.y,label:'前往 '+to.name,mode:'portal'});
    to.portals.push({...west,to:from.id,toX:eastLand.x,toY:eastLand.y,label:'返回 '+from.name,mode:'portal'});
    from.arrivals.push(eastLand);to.arrivals.push(westLand);
  }
  return maps;
}

export function zoneRandom(x,y,seed){
  let mixed=Math.imul(x+7193,0x9e3779b1)^Math.imul(y+3171,0x85ebca77)^seed;
  mixed=Math.imul(mixed^(mixed>>>16),0x7feb352d);
  return ((mixed^(mixed>>>15))>>>0)/4294967296;
}

const border=Object.freeze({terrain:'water',height:0,blocked:true,solid:true,prop:null,flags:ZoneFlag.BLOCKED});
const oval=(x,y,cx,cy,rx,ry)=>((x-cx)/rx)**2+((y-cy)/ry)**2;
const inside=(...args)=>oval(...args)<1;

export function createCoreLayout(region){
  const {width,height,spawn,seed,core}=region, map=core.dress, mid=spawn.x;
  const safe=map==='harbor';
  const fordX=map==='crypt'?mid-9:mid+15;
  const key=(x,y)=>x+','+y;
  const cached=new Map(), layoutNpcs=new Map(), roads=[];
  for(const portal of region.portals)roads.push(portal);
  function onRoad(x,y){
    const dx=x-mid,dy=y-mid;
    return Math.abs(dy)<=1||(Math.abs(dx)<=1&&Math.abs(dy)<=mid-2)||
      (Math.abs(dx)>=11&&Math.abs(dx)<=mid-9&&Math.abs(Math.abs(dy)-12)<=1);
  }

  function ground(x,y){
    const dx=x-mid,dy=y-mid,n=zoneRandom(x,y,seed);
    const road=onRoad(x,y), landmark=region.landmarks[0];
    let terrain=core.terrain,prop=null,blocked=false,bridge=null,shallow=false;
    if(x<1||y<1||x>=width-1||y>=height-1)return border;
    if(map==='harbor'){
      const shore=x<mid-12+Math.round(Math.sin(y*.12)*2);
      const quay=x>=mid-27&&Math.abs(dy)<=3||x>=mid-23&&Math.abs(dy-10)<=1;
      if(shore&&!quay){terrain='water';blocked=true;}
      else if(shore){terrain='timber';bridge='x';}
      else if(Math.abs(dx)>10||Math.abs(dy)>12)terrain=road?'road':n>.65?'meadow':'grass';
      if(!blocked&&!bridge&&Math.abs(dy)>4&&Math.abs(dx)>5&&dx%7===0&&dy%5===0){prop='building';blocked=true;}
      if(!blocked&&!bridge&&!prop&&Math.abs(dx)>4&&dx%9===0&&Math.abs(dy)===3)prop='core-lantern';
      if(dx===7&&dy===-6){prop='core-research-lab';blocked=true;terrain='plaza';}
      if(shore&&!quay&&[[-23,-8],[-20,7],[-29,3]].some(([a,b])=>dx===a&&dy===b))prop='core-boat';
    }else if(map==='bamboo'){
      const depth=Math.min(oval(dx,dy,12,9,7,5),oval(dx,dy,-12,-15,8,5));
      if(depth<.69&&!road){terrain='water';blocked=true;}
      else if(depth<1.03||Math.abs(x-fordX)<=2&&Math.abs(dy)<=1){terrain='shallow-water';shallow=true;}
      else if(road)terrain='road';
      else if(n<.22)terrain='grass';
      if(!road&&!blocked&&!shallow&&Math.abs(dx)+Math.abs(dy)>3){
        if(zoneRandom(Math.floor(x/3),Math.floor(y/3),seed^91)>.67&&n<.29){prop='core-bamboo';blocked=true;}
        else if(n>.978){prop='shrub';}
      }
    }else if(map==='crypt'){
      terrain=road?'stone':n<.27?'dirt':'ruins';
      if(inside(x,y,fordX,mid,4.6,2.8)||inside(dx,dy,12,9,5,3.5)){terrain='shallow-water';shallow=true;}
      if(!road&&!shallow){
        if(n<.055)prop='grave';
        if(n>.98)prop='core-wisp';
        if(n>.94&&n<=.962){prop='column';blocked=true;}
      }
      if((x===fordX-2&&dy===4)||(dx===15&&dy===8)){prop='core-wreck';blocked=true;}
      if(Math.abs(x-landmark.x)<3&&dy>=-8&&dy<=-5){
        blocked=true;
        if(x===landmark.x&&dy===-5)prop='core-shrine';
      }
    }else if(map==='lava'){
      const rift=Math.abs(dy-10-3*Math.sin(dx*.13))<1.9||
        Math.abs(dy+14-4*Math.sin(dx*.108+2))<2.2;
      if(rift&&!road){terrain='lava';blocked=true;}
      else if(road)terrain='stone';
      else if(n>.73)terrain='gravel';
      if(!road&&!blocked&&n>.95){prop=n>.98?'core-crystal':'rock';blocked=true;}
    }else {
      const plaza=Math.abs(x-landmark.x)<=12&&Math.abs(dy)<=10;
      terrain=plaza||road?'stone':'ruins';
      if(!plaza&&!road&&n<.15){terrain='rockmass';blocked=true;}
      if(!road&&!blocked&&(Math.abs(dy)===8&&dx%6===0||!plaza&&n>.98)){prop='core-chain';blocked=true;}
      if(plaza&&!road&&!prop&&Math.abs(dy)===4&&(x-landmark.x)%6===0)prop='core-torch';
    }
    if(x===landmark.x&&y===landmark.y){prop=null;blocked=false;terrain='stone';}
    if(roads.some(portal=>portal.x===x&&portal.y===y)){prop=null;blocked=false;terrain='stone';}
    const elevation=road||safe||blocked||shallow?0:Math.max(0,Math.min(5,Math.hypot(dx,dy)*.13-2));
    const cell={terrain,prop,blocked,height:elevation,bridge,shallow};
    return {...cell,flags:tileFlags(cell,core.zone)};
  }

  function raw(x,y){
    if(x<0||y<0||x>=width||y>=height)return border;
    const id=key(x,y);
    if(!cached.has(id))cached.set(id,ground(x,y));
    return cached.get(id);
  }
  const {npcs,workers}=safe?placeTownPeople(region,raw,(x,y)=>onRoad(x,y)||raw(x,y).bridge):{npcs:[],workers:[]};
  const station=makeCarriageStation(region,raw,[...npcs,...workers]);
  if(station)npcs.push(station.carter);
  for(const npc of [...npcs,...workers])layoutNpcs.set(key(npc.x,npc.y),npc);
  const isSafeArea=(x,y)=>safe||atCarriageCamp(station,x,y);
  const flagsAt=(cell,x,y)=>tileFlags(cell,core.zone,isSafeArea(x,y));
  function getCell(x,y){
    x=Math.floor(x);y=Math.floor(y);
    const cell=raw(x,y),npc=layoutNpcs.get(key(x,y));
    if(npc)return {...cell,npc,blocked:true,flags:flagsAt({blocked:true},x,y)};
    return !safe&&isSafeArea(x,y)?{...cell,flags:flagsAt(cell,x,y)}:cell;
  }
  const getHeight=(x,y)=>{
    const lx=Math.floor(x),ly=Math.floor(y),xf=x-lx,yf=y-ly;
    return raw(lx,ly).height*(1-xf)*(1-yf)+raw(lx+1,ly).height*xf*(1-yf)+
      raw(lx,ly+1).height*(1-xf)*yf+raw(lx+1,ly+1).height*xf*yf;
  };
  return {width,height,getCell,getHeight,getFlags:(x,y)=>flagsAt(getCell(x,y),x,y),
    getNaturalTerrain:(x,y)=>getCell(x,y).terrain,isSafeArea,npcs,workers,station,
    walks:['bamboo','crypt'].includes(map)?[[{x:fordX-3,y:mid},{x:fordX+3,y:mid}]]:[],
    waypoints:region.landmarks,bossAnchors:region.landmarks,
    terrainOriginX:0,terrainOriginY:0};
}

