import { tileFlags,ZoneFlag } from './map-isometric-tilemap.js';
import { makeCarriageStation,atCarriageCamp } from './map-carriage-stations.js';
import { placeTownPeople } from './map-town-npcs.js';
import { zoneCivilizations } from './map-civilizations.js';
import { transportFacilities,transportInfrastructure } from './map-transport-layout.js';
import { insideSanctuary,sanctuarySite } from './map-sanctuary.js';
import { frontierBlacksmith,frontierGuild,frontierResearcher,sanctuaryWarden } from './map-npc-system.js';

export const coreZoneIds=['core-harbor','core-bamboo','core-crypt','core-lava','core-abyss'];
export const mainTownId=coreZoneIds[0];

export const harborDistricts=[
  {name:'中央噴泉廣場',at:[0,0],posts:{guard:[1,-7],merchant:[-6,0],warehouse:[6,0],quest_board:[-1,7]}},
  {name:'西側鍛造與煉金工坊',at:[-11,-6],posts:{smith:[-11,-11],healer:[-15,-2]}},
  {name:'北側萬國聖殿與學術區',at:[10,-15],posts:{researcher:[3,-17],guild:[-6,-19],auction:[20,-24],confessor:[17,-16]},
    facilities:['sanctuary-priest']},
  {name:'南碼頭、東高塔與驛站',at:[-2,13],posts:{route_keeper:[3,18]},
    facilities:['transport-ship','transport-airship','carter']},
];
const harborHomes=Object.assign({},...harborDistricts.map(district=>district.posts));
const harborProps={
  '-2,-2':'core-harbor-fountain',
  '-13,-12':'core-forge','-12,-13':'core-harbor-rack','-16,-3':'core-harbor-cauldron',
  '2,-19':'core-research-lab','17,-18':'core-pantheon-altar',
  '8,17':'core-lantern','13,18':'core-lantern',
};
const profiles=[
  {name:'潮汐港鎮・萬國樞紐',kind:'settlement',theme:'coast',size:92,levels:[1,60],zone:'SAFE_ZONE',
    feature:'萬國航路廣場',terrain:'plaza',dress:'harbor'},
  {name:'青苔淺灘',kind:'field',theme:'forest',size:104,levels:[1,15],zone:'COMBAT_ZONE',
    feature:'百鬼水澤・翠霧塘',terrain:'meadow',dress:'bamboo',district:2,resources:['hemostatic_herb','basic_ore']},
  {name:'沉船墓灣',kind:'field',theme:'ruins',size:116,levels:[16,30],zone:'COMBAT_ZONE',
    feature:'夜叉鎮海祠',terrain:'ruins',dress:'crypt',district:8,elite:'crypt-ghoul'},
  {name:'黑曜火山島',kind:'field',theme:'volcanic',size:128,levels:[31,45],zone:'COMBAT_ZONE',
    feature:'蘇爾特爾赤晶礦脈',terrain:'basalt',dress:'lava',district:7,resources:['fire_crystal','tempered_sand']},
  {name:'深淵海溝・祭壇',kind:'dungeon',theme:'ruins',size:110,levels:[45,99],zone:'PVP_BOSS_ZONE',
    feature:'奧西里斯冥海祭壇',terrain:'ruins',dress:'abyss',district:8,boss:'leviathan'},
];

export function makeCoreRegions(){
  const maps=profiles.map((config,index)=>{
    const {size,name,kind,theme,feature,district=1}=config;
    const middle=Math.floor(size/2),spawn={x:middle,y:middle};
    const landmark=index===0?spawn:{x:middle+12,y:middle};
    return {id:coreZoneIds[index],name,area:zoneCivilizations[coreZoneIds[index]].name,kind,theme,district,width:size,height:size,
      seed:78271+index*9001,spawn,originX:0,originY:0,core:config,portals:[],arrivals:[],
      landmarks:[{...landmark,kind:'core',label:feature},
        ...(index===0?[{x:middle+16,y:middle-17,kind:'core',label:'萬國祭壇'}]:[])]};
  });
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

export function createCoreLayout(region,openBorder=null){
  const {width,height,spawn,seed,core}=region, map=core.dress, mid=spawn.x;
  const safe=map==='harbor',biome=core.biome;
  const fordX=map==='crypt'?mid-9:mid+15;
  const key=(x,y)=>x+','+y;
  const cached=new Map(), layoutNpcs=new Map(), roads=[];
  const facilities=transportFacilities(region);
  const sanctuary=sanctuarySite(region);
  const sanctuaryAt=(x,y)=>insideSanctuary(sanctuary,x,y)?sanctuary:null;
  const districtWays=safe?harborDistricts.slice(1).map(({name,at:[dx,dy]})=>({x:spawn.x+dx,y:spawn.y+dy,label:name})):[];
  for(const portal of region.portals)roads.push(portal);
  function onRoad(x,y){
    const dx=x-mid,dy=y-mid;
    return Math.abs(dy)<=1||(Math.abs(dx)<=1&&Math.abs(dy)<=mid-2)||
      (Math.abs(dx)>=11&&Math.abs(dx)<=mid-9&&Math.abs(Math.abs(dy)-12)<=1)||
      (safe&&((Math.abs(dx-3)<=1&&dy>=-17&&dy<=0)||
        (Math.abs(dy+15)<=1&&dx>=0&&dx<=13)||(Math.abs(dx-11)<=1&&dy>=0&&dy<=20)));
  }

  function ground(x,y){
    const dx=x-mid,dy=y-mid,n=zoneRandom(x,y,seed);
    const road=onRoad(x,y), landmark=region.landmarks[0];
    let terrain=core.terrain,prop=null,blocked=false,bridge=null,shallow=false;
    const opening=openBorder?.(x,y);
    if(opening)return {...opening,flags:tileFlags(opening,core.zone)};
    if(x<1||y<1||x>=width-1||y>=height-1)return border;
    if(sanctuaryAt(x,y)){
      const building=x===sanctuary.building.x&&y===sanctuary.building.y;
      const furnishing=safe?harborProps[key(dx,dy)]:null;
      const cell={terrain:'plaza',height:0,blocked:building||Boolean(furnishing),
        prop:building?'core-sanctuary-'+sanctuary.style:furnishing};
      return {...cell,flags:tileFlags(cell,core.zone,true)};
    }
    if(sanctuary&&Math.abs(x-sanctuary.x)<=1&&y>=Math.min(sanctuary.y,mid)&&y<=Math.max(sanctuary.y,mid)){
      const cell={terrain:'road',height:0,blocked:false,prop:null};
      return {...cell,flags:tileFlags(cell,core.zone)};
    }
    const infrastructure=transportInfrastructure(facilities,spawn,x,y);
    if(infrastructure)return {...infrastructure,flags:tileFlags(infrastructure,core.zone)};
    if(map==='harbor'){
      const shore=x<mid-12+Math.round(Math.sin(y*.12)*2);
      const quay=Math.abs(dy)<=1||x>=mid-27&&Math.abs(dy)<=3||x>=mid-23&&Math.abs(dy-10)<=1;
      const square=Math.abs(dx)<=8&&Math.abs(dy)<=9;
      const workshop=dx>=-18&&dx<=-8&&dy>=-15&&dy<=0;
      const stationSquare=Math.abs(dx-11)<=4&&Math.abs(dy-19)<=3;
      if(square)terrain=Math.abs(dx)===8||Math.abs(dy)===9?'stone':'plaza';
      else if(workshop||stationSquare)terrain='stone';
      else if(shore&&!quay){terrain='water';blocked=true;}
      else if(shore){terrain='timber';bridge='x';}
      else if(Math.abs(dx)>10||Math.abs(dy)>12)terrain=road?'road':n>.65?'meadow':'grass';
      if(!square&&!workshop&&!stationSquare&&!road&&!blocked&&!bridge&&Math.abs(dy)>4&&Math.abs(dx)>5&&dx%7===0&&dy%5===0){
        prop='building';blocked=true;
      }
      if(!blocked&&!bridge&&!prop&&Math.abs(dx)>4&&dx%9===0&&Math.abs(dy)===3)prop='core-lantern';
      const furnishing=harborProps[key(dx,dy)];
      if(furnishing){
        prop=furnishing;blocked=furnishing!=='core-lantern';terrain='plaza';
      }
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
      if(!road&&!blocked&&biome==='mangrove'&&Math.abs(dy-8*Math.sin(dx*.1))<2.2){
        prop=null;terrain='shallow-water';shallow=true;
      }
      if(!road&&!blocked&&!shallow&&biome==='shrine'&&Math.abs(dx-13)<2&&Math.abs(dy+7)<2){
        prop='core-torii';terrain='stone';blocked=true;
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
      if(!road&&!shallow){
        if(biome==='fjord'&&!blocked){terrain=n>.12?'snow':'stone';if(n>.95)prop='rock';}
        if(biome==='megalith'&&Math.abs(Math.hypot(dx-11,dy+9)-6)<.65){prop='core-megalith';blocked=true;}
        if((biome==='arena'||biome==='marble')&&Math.abs(dx-12)<10&&Math.abs(dy)<7&&!blocked){
          terrain='plaza';if(Math.abs(dy)===5&&dx%5===0){prop='core-colonnade';blocked=true;}
        }
      }
    }else if(map==='lava'){
      const rift=Math.abs(dy-10-3*Math.sin(dx*.13))<1.9||
        Math.abs(dy+14-4*Math.sin(dx*.108+2))<2.2;
      if(rift&&!road){terrain='lava';blocked=true;}
      else if(road)terrain='stone';
      else if(n>.73)terrain='gravel';
      if(!road&&!blocked&&n>.95){
        prop=biome==='pyramid'&&n>.99?'core-pyramid':biome==='obsidian'&&n>.99?'core-pantheon-altar':n>.98?'core-crystal':'rock';
        blocked=true;
      }
    }else {
      const plaza=Math.abs(x-landmark.x)<=12&&Math.abs(dy)<=10;
      terrain=plaza||road?'stone':'ruins';
      if(!plaza&&!road&&n<.15){terrain='rockmass';blocked=true;}
      if(!road&&!blocked&&(Math.abs(dy)===8&&dx%6===0||!plaza&&n>.98)){prop=(biome==='pyramid'||biome==='sunken')&&dx%12===0?'core-obelisk':'core-chain';blocked=true;}
      if(plaza&&!road&&!prop&&Math.abs(dy)===4&&(x-landmark.x)%6===0)prop='core-torch';
      if((biome==='pyramid'||biome==='sunken'||biome==='altar')&&!road&&Math.abs(x-landmark.x)<2&&dy===-5){
        prop=x===landmark.x?'core-pyramid':'core-torch';blocked=true;
      }
      if(biome==='sunken'&&!road&&!plaza&&!blocked&&Math.abs(dy-11)<3){terrain='shallow-water';shallow=true;}
    }
    if(x===landmark.x&&y===landmark.y){prop=null;blocked=false;terrain='stone';}
    const causeway=roads.find(portal=>portal.mode==='landbridge'&&Math.abs(x-portal.x)+Math.abs(y-portal.y)<=2&&
      (['north','south'].includes(portal.direction)?x===portal.x:y===portal.y));
    if(causeway){
      prop=null;blocked=false;terrain='timber';
      bridge=['north','south'].includes(causeway.direction)?'y':'x';
    }else if(roads.some(portal=>portal.x===x&&portal.y===y)){
      prop=null;blocked=false;terrain='stone';
    }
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
  const services=facilities.map(facility=>facility.npc);
  if(sanctuary)services.push(sanctuaryWarden(sanctuary));
  const smith=frontierBlacksmith(sanctuary);
  if(smith)services.push(smith);
  const researcher=frontierResearcher(sanctuary,raw,sanctuaryAt,services);
  if(researcher)services.push(researcher);
  const guild=frontierGuild(sanctuary,raw,sanctuaryAt,services);
  if(guild)services.push(guild);
  const station=makeCarriageStation(region,raw,services);
  if(station)services.push(station.carter);
  const {npcs,workers}=safe?placeTownPeople(region,raw,(x,y)=>onRoad(x,y)||raw(x,y).bridge||
    sanctuaryAt(x,y)||atCarriageCamp(station,x,y),{homes:harborHomes,reserved:services}):{npcs:[],workers:[]};
  npcs.push(...services);
  for(const npc of [...npcs,...workers])layoutNpcs.set(key(npc.x,npc.y),npc);
  const isSafeArea=(x,y)=>safe||Boolean(sanctuaryAt(x,y))||
    atCarriageCamp(station,x,y)||facilities.some(({kind,anchor})=>
    kind!=='smuggler'&&Math.abs(anchor.x-x)<=3&&Math.abs(anchor.y-y)<=2);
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
    getNaturalTerrain:(x,y)=>getCell(x,y).terrain,isSafeArea,sanctuaryAt,sanctuary,npcs,workers,station,facilities,
    walks:safe?[[{x:mid-13,y:mid-7},{x:mid-8,y:mid-7}],
      [{x:mid+8,y:mid+1},{x:mid+15,y:mid+1}],
      [{x:mid-3,y:mid+12},{x:mid-3,y:mid+17}]]:
      ['bamboo','crypt'].includes(map)?[[{x:fordX-3,y:mid},{x:fordX+3,y:mid}]]:[],
    waypoints:[...region.landmarks,...districtWays],bossAnchors:region.landmarks,
    terrainOriginX:0,terrainOriginY:0};
}

