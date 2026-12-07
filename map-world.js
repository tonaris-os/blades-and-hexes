// Original world layout. Coordinates are tile cells and each connection has
// an explicit landing point so rendering and travel share the same geography.
import { makeCoreRegions,mainTownId } from './map-core-zones.js';
import { createLayout } from './map-layout.js';

const areas = [
  {name:'星瀾海岸',town:'望潮港',theme:'coast',dungeons:['沉潮塔','浪蝕洞','鹽晶廊','舊燈堡']},
  {name:'青嵐林地',town:'林風聚落',theme:'forest',dungeons:['古橡穴','螢藤窟','石葉迴廊','樹心秘殿']},
  {name:'霜嶺雪原',town:'白爐鎮',theme:'frost',dungeons:['冰印窟','霜鐘陵','凜風塔','雪骨洞']},
  {name:'金嶼沙海',town:'砂舟驛',theme:'desert',dungeons:['逐日陵','黃銅塔','流沙窖','星砂石窟']},
  {name:'雲隙山川',town:'蒼峽村',theme:'mountain',dungeons:['石脈窟','雲峰塔','玄岩陵','山腹石殿']},
  {name:'暮水沼澤',town:'蘆舟村',theme:'swamp',dungeons:['腐木穴','幽潭窟','苔碑廊','沉舟祭所']},
  {name:'赤燼火山',town:'赤礦驛',theme:'volcanic',dungeons:['餘燼窟','熔鐵塔','黑岩道','赤脈殿']},
  {name:'斷碑荒墟',town:'碑守城',theme:'ruins',dungeons:['崩石堡','斷文陵','殘柱廊','遺王塔']},
  {name:'朱葉群山',town:'楓鈴村',theme:'autumn',dungeons:['落葉洞','赤楓閣','幽竹窟','舊鐘樓']},
  {name:'翠雨密林',town:'雨石寨',theme:'jungle',dungeons:['碧藤穴','雨紋塔','翠羽陵','雷樹殿']},
  {name:'長風草原',town:'牧雲城',theme:'steppe',dungeons:['古丘窟','風紋冢','雲馬陵','遙星臺']},
  {name:'琉影水鄉',town:'河光埠',theme:'marsh',dungeons:['碧水窖','渡月塔','蓮石洞','河影殿']},
];
const fieldNames=['西北原','北岸','東北丘','西徑','中央荒野','東徑','西南崗','南岸','東南林'];
const fieldPositions=[
  [-1,-1],[0,-1],[1,-1],[-1,0],[0,0],[1,0],[-1,1],[0,1],[1,1],
];

export const regions=[];
const byId=new Map();
function makeRegion({id,name,area,kind,theme,width,height,seed}){
  const region={
    id,name,area,kind,theme,width,height,seed,
    spawn:{x:Math.floor(width/2),y:Math.floor(height/2)},
    portals:[],
    arrivals:[],
    landmarks:[],
  };
  regions.push(region);
  byId.set(id,region);
  return region;
}

function connect(a,b,pointA,pointB,labelA=b.name,labelB=a.name,mode='road'){
  const fieldBoundary=a.kind==='field'&&b.kind==='field';
  // A shared field boundary lands in the next cell. Other connections place
  // the player clear of the entrance to prevent an immediate return.
  const offset=fieldBoundary?1:8;
  const arrival=(region,point)=>{
    const center={x:region.width/2,y:region.height/2};
    const dx=Math.sign(center.x-point.x),dy=Math.sign(center.y-point.y);
    return {x:point.x+dx*offset,y:point.y+(dy||(!dx?1:0))*offset};
  };
  const aLanding=arrival(a,pointA),bLanding=arrival(b,pointB);
  a.portals.push({...pointA,to:b.id,toX:bLanding.x,toY:bLanding.y,label:labelA,mode});
  b.portals.push({...pointB,to:a.id,toX:aLanding.x,toY:aLanding.y,label:labelB,mode});
  a.arrivals.push(aLanding);
  b.arrivals.push(bLanding);
}

function drySite(field, preferred, excluded) {
  const { getNaturalTerrain } = createLayout(field);
  const clear = (x, y) => {
    if (x < 3 || y < 3 || x >= field.width - 3 || y >= field.height - 3 ||
      (excluded && Math.hypot(x - excluded.x, y - excluded.y) < 6)) return false;
    for (const dx of [-2, 0, 2]) for (const dy of [-2, 0, 2]) {
      const terrain = getNaturalTerrain(x + dx, y + dy);
      if (terrain === 'water' || terrain === 'lava') return false;
    }
    return true;
  };
  for (let distance = 0; distance < field.width; distance++) {
    for (let offset = -distance; offset <= distance; offset++) {
      for (const [dx, dy] of [[distance, offset], [-distance, offset], [offset, distance], [offset, -distance]]) {
        const x = preferred.x + dx, y = preferred.y + dy;
        if (clear(x, y)) return { x, y };
      }
    }
  }
  return preferred;
}

const districts=areas.map((area,district)=>{
  const prefix='zone-'+String(district+1).padStart(2,'0');
  const seed=(district+1)*10_000;
  const town=makeRegion({id:prefix+'-town',name:area.town,area:area.name,kind:'settlement',
    theme:area.theme,width:192,height:192,seed});
  town.district=district+1;
  if (district === 0) town.capital = true;
  town.landmarks.push({x:96,y:96,kind:'square',label:area.town+'廣場'});
  // Neighbouring fields share dimensions and one terrain coordinate space.
  const fieldDimension=512+(district%3)*128;
  const terrainSeed=seed+71;
  const fields=fieldPositions.map(([x,y],index)=>{
    const dimension=fieldDimension;
    const authoredValley=area.theme==='mountain'&&index===4;
    const field=makeRegion({id:prefix+'-field-'+(index+1),name:authoredValley?'稜水谷':area.name+'・'+fieldNames[index],
      area:area.name,kind:'field',theme:area.theme,width:dimension,height:dimension,seed:seed+100+index});
    field.grid={x,y};
    field.district=district+1;
    field.originX=x*dimension;
    field.originY=y*dimension;
    field.terrainSeed=terrainSeed;
    if(authoredValley) field.design='valley';
    else {
      field.spawn = drySite(field, field.spawn);
      field.landmarks.push({x:dimension/2+32,y:dimension/2-32,kind:'landmark',label:'巡遊石'});
    }
    return field;
  });

  for(let row=0;row<3;row++)for(let col=0;col<3;col++){
    const current=fields[row*3+col];
    if(col<2){
      const next=fields[row*3+col+1];
      connect(current,next,{x:current.width-1,y:current.height/2},{x:0,y:next.height/2});
    }
    if(row<2){
      const next=fields[(row+1)*3+col];
      connect(current,next,{x:current.width/2,y:current.height-1},{x:next.width/2,y:0});
    }
  }
  const center=fields[4];
  connect(town,center,{x:town.width/2,y:8},{x:center.width/2,y:center.height/2+48},
    '出城前往'+(center.design==='valley'?center.name:'中央荒野'),'前往'+town.name);

  const entrances=[1,3,5,7];
  const dungeons=area.dungeons.map((name,branch)=>{
    let previous=fields[entrances[branch]];
    return Array.from({length:8},(_,index)=>{
      const dimension=index>=5?256:192;
      const floor=makeRegion({id:prefix+'-dungeon-'+(branch+1)+'-'+(index+1),
        name:area.name+'・'+name+' '+(index+1)+'層',area:area.name,kind:'dungeon',
        theme:area.theme,width:dimension,height:dimension,seed:seed+1000+branch*100+index});
      floor.floor=index+1;
      floor.district=district+1;
      floor.landmarks.push({x:dimension/2,y:dimension/2,kind:index===7?'boss':'chamber',
        label:index===7?'深層石室':'石室'});
      const from=previous.kind==='field'
        ?drySite(previous, { x: previous.spawn.x + 7, y: previous.spawn.y - 5 }, previous.spawn)
        :{x:previous.width/2,y:12};
      const entry={x:floor.width/2,y:floor.height-12};
      connect(previous,floor,from,entry,index===0?'進入'+name:'前往第 '+(index+1)+' 層',
        previous.kind==='field'?'返回野外':'返回第 '+index+' 層','stairs');
      floor.spawn={x:entry.x,y:entry.y-8};
      previous=floor;
      return floor;
    });
  });
  return {town,fields,dungeons};
});

// Neighbouring settlements connect by road, with a ferry across the water
// between the last district and the first coastal district.
for(let index=0;index<districts.length;index++){
  const current=districts[index].town,next=districts[(index+1)%districts.length].town;
  const ferry=index===districts.length-1;
  const verb=ferry?'航往':'前往';
  connect(current,next,{x:current.width-8,y:current.height/2},{x:8,y:next.height/2},
    verb+next.name,verb+current.name,ferry?'ferry':'road');
}

// Towns are ordered by their existing overland and ferry connections.
export function townTravelRoutes(from) {
  const origin = districts.findIndex(({ town }) => town.id === from?.id);
  if (origin < 0) return [];
  return districts.flatMap(({ town }, index) => {
    if (index === origin) return [];
    const difference = Math.abs(index - origin);
    const distance = Math.min(difference, districts.length - difference);
    return [{ town, fee: 30 + 5 * distance }];
  }).sort((a, b) => a.fee - b.fee);
}

const coreWorld=makeCoreRegions();
for(const region of coreWorld){regions.push(region);byId.set(region.id,region);}
export const mainTown=byId.get(mainTownId);
const oldHarbor=districts[0].town;
connect(mainTown,oldHarbor,{x:mainTown.spawn.x,y:mainTown.height-3},{x:oldHarbor.spawn.x,y:oldHarbor.height-12},
  '航往望潮港','航往潮汐港鎮','portal');

export function returnTownFor() {return mainTown;}

export function getRegion(id){
  return byId.get(id);
}
