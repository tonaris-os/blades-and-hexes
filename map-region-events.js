import { tileFlags } from './map-isometric-tilemap.js';
import { worldNumber } from './map-world-regions.js';
import { monsterAttributes } from './map-monster-stats.js';
import { MonsterTier } from './map-monster-tiers.js';

export const riftTimeMs=45_000, riftOpenMs=60_000, riftChance=.05, blessingMs=180_000;
export const regionalAnomalies=Object.freeze({
  storm:{id:'storm',icon:'ϟ',name:'雷暴磁場',color:'#b9dcff',description:'每 12 秒預警落雷。區域內暴擊率 +15 個百分點。',critical:.15},
  mist:{id:'mist',icon:'≋',name:'冥霧湧動',color:'#91e8b1',description:'地圖邊緣湧出冥霧。持續傷害與吸血效率 +20%。',dot:1.20,leech:1.20},
  magma:{id:'magma',icon:'♨',name:'地脈沸騰',color:'#ffac72',description:'熔岩熱浪會在預警後迸發。物理與技能傷害 +18%。',damage:1.18},
  stars:{id:'stars',icon:'✦',name:'星輝豐饒',color:'#ffe29a',description:'經驗值與掉寶率 +30%，潮紋秘寶獸出現率加倍。',xp:.30,loot:1.30,treasure:2},
});
export const regionalBlessings=[
  {id:'wind',name:'狂風疾走',icon:'≋',color:'#9eefff',description:'攻速與移速 +35%',speed:.35},
  {id:'spring',name:'奧術源泉',icon:'✧',color:'#c5b0ff',description:'技能耗魔 −60%，冷卻 −25%',mana:.40,cooldown:.75},
  {id:'thunder',name:'天雷護體',icon:'ϟ',color:'#ffe69c',description:'每 3 秒電擊周圍敵人'},
];
export const regionalPropKinds={
  shrine:{icon:'✧',name:'遠古神明祭壇',color:'#a8f6db'},
  chest:{icon:'◆',name:'古代封印石棺',color:'#ffd78c'},
  pylon:{icon:'✦',name:'不穩定元素晶柱',color:'#9adbff'},
};
const wonderMaps={
  4:['torii','朱紅神門'],17:['lanternCourt','萬燈列陣'],36:['stoneBuddha','竹海石佛'],
  53:['shipBones','沉船龍骨'],65:['megaliths','凱爾特結界'],
  110:['sunDisk','黃金日輪祭壇'],137:['featheredSerpent','黑曜羽蛇'],
  159:['jackal','沉水阿努比斯'],183:['obelisk','深淵方尖碑'],
};
const offsets=[[1,0],[0,1],[-1,0],[0,-1]];
const key=({x,y})=>x+','+y;
export const regionalDistance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const regionalDay=stamp=>Math.floor((stamp+8*3_600_000)/86_400_000);
export const isRegionalField=region=>!region?.trial&&!region?.secretRift&&worldNumber(region?.id)!==null&&
  ['COMBAT_ZONE','PVP_BOSS_ZONE'].includes(region?.core?.zone);

function regionalRoll(seed,salt){
  let x=Math.imul((seed|0)^Math.imul(salt|0,0x9e3779b1),0x85ebca6b);
  x=Math.imul(x^(x>>>16),0xc2b2ae35);
  return ((x^(x>>>13))>>>0)/4294967296;
}
export function anomalyFor(region,stamp){
  if(!isRegionalField(region))return null;
  const roll=regionalRoll(region.seed??worldNumber(region.id),regionalDay(stamp));
  return roll<.08?regionalAnomalies.stars:roll<.3867?regionalAnomalies.storm:roll<.6934?regionalAnomalies.mist:regionalAnomalies.magma;
}

export function cleanRegionalClaims(raw,stamp){
  const day=regionalDay(stamp);
  return {day,ids:raw?.day===day&&Array.isArray(raw.ids)?[...new Set(raw.ids.filter(id=>/^[a-z0-9-]{1,36}:[01]$/.test(id)))].slice(0,400):[]};
}

export function attachRegionalSites(region,layout){
  if(!isRegionalField(region))return layout;
  let cached;
  Object.defineProperty(layout,'regionalSites',{get(){
    if(cached)return cached;
    const spawn=region.spawn,edges=[...region.portals,...(region.arrivals??[])],seed=region.seed??worldNumber(region.id);
    const queue=[spawn],seen=new Set([key(spawn)]),open=[];
    for(let i=0;i<queue.length&&i<750;i++){
      const from=queue[i];
      for(const [dx,dy] of offsets){
        const point={x:from.x+dx,y:from.y+dy},id=key(point),span=regionalDistance(point,spawn);
        if(span>19||seen.has(id)||!regionalWalkable(region,layout,point))continue;
        const climb=Math.abs((layout.getCell(from.x,from.y).height??0)-(layout.getCell(point.x,point.y).height??0));
        if(climb>18)continue;
        seen.add(id);queue.push(point);
        if(span>=5&&!layout.isSafeArea(point.x,point.y)&&edges.every(edge=>regionalDistance(edge,point)>3))
          open.push(point);
      }
    }
    const wonder=wonderMaps[worldNumber(region.id)];
    const used=[];
    if(wonder){
      const point=open.filter(at=>regionalDistance(at,spawn)>=9&&Math.abs(at.x+at.y-spawn.x-spawn.y)<=9)
        .sort((a,b)=>Math.abs(regionalDistance(a,spawn)-11)-Math.abs(regionalDistance(b,spawn)-11))[0];
      if(point)used.push(Object.freeze({...point,id:region.id+':wonder',kind:wonder[0],name:wonder[1],wonder:true}));
    }
    const kinds=Object.keys(regionalPropKinds),first=Math.floor(regionalRoll(seed,97)*kinds.length);
    const count=regionalRoll(seed,71)<.73?2:1;
    for(let i=0;i<count;i++){
      const choices=open.filter(at=>regionalDistance(at,spawn)>=6&&used.every(p=>regionalDistance(at,p)>=5));
      if(!choices.length)break;
      const at=choices[Math.floor(regionalRoll(seed,43+i)*choices.length)];
      const kind=kinds[(first+i)%kinds.length];
      used.push(Object.freeze({...at,id:region.id+':'+i,kind,...regionalPropKinds[kind],
        element:regionalRoll(seed,125+i)<.5?'frost':'ember'}));
    }
    return cached=Object.freeze(used);
  }});
  return layout;
}

function regionalWalkable(region,layout,{x,y}){
  return x>1&&y>1&&x<region.width-2&&y<region.height-2&&!layout.getCell(x,y).blocked;
}
export function regionalPoint(region,layout,origin,min,max,random){
  const angle=random()*Math.PI*2,start=random();
  for(let i=0;i<16;i++){
    const radius=min+(max-min)*Math.sqrt((start+i*.381966)%1),a=angle+i*2.39996;
    const p={x:Math.round(origin.x+Math.cos(a)*radius),y:Math.round(origin.y+Math.sin(a)*radius)};
    if(regionalWalkable(region,layout,p)&&!layout.isSafeArea(p.x,p.y)&&
      !region.portals.some(g=>regionalDistance(g,p)<1.7))return p;
  }
  return null;
}

export const canOpenRift=(mob,random)=>!mob.regionEvent&&!mob.localRival&&!mob.master&&!mob.trainingDummy&&
  [MonsterTier.ELITE,MonsterTier.MAP_BOSS].includes(mob.tier)&&random()<riftChance;

export function regionalMonster(point,level,variant,id){
  const guardian=variant==='guardian',book=variant==='book';
  const family=guardian?'sentinel':book?'wisp':'crawler';
  const tier=guardian?MonsterTier.ELITE:MonsterTier.NORMAL;
  const attrs=monsterAttributes(family,level,tier,{fieldTuning:false});
  if(!guardian){attrs.hp=Math.max(18,Math.round(attrs.hp*.28));attrs.alert=Math.min(attrs.alert??5,4);}
  return {...point,id,level,tier,rank:guardian?'elite':'normal',family,attrs,
    name:guardian?'封印守護靈':book?'秘傳書靈':'潮紋金幣妖',
    element:guardian?'土':book?'靈':'物理',color:guardian?'#88dbc9':book?'#c0a5ff':'#ffd17a',
    regionEvent:variant,aggro:guardian};
}

export function secretRiftArena(source,level,layoutFor){
  const id='golden-rift',spawn={x:16,y:16};
  const region={...source,id,name:'黃金秘境裂隙',area:'限時秘境',secretRift:true,kind:'dungeon',
    theme:'ruins',width:32,height:32,spawn,portals:[],arrivals:[],landmarks:[],
    core:{...source.core,zone:'COMBAT_ZONE',levels:[level,level],boss:null,station:false}};
  const layout=layoutFor(region),targets=[];
  for(let row=-2;row<=2;row++)for(let column=-2;column<=2;column++){
    if(!row&&!column)continue;
    const at={x:spawn.x+column*3,y:spawn.y+row*3};
    if(layout.getCell(at.x,at.y).blocked)continue;
    targets.push(regionalMonster(at,level,(row+column)%3===0?'book':'coin','rift-'+targets.length));
  }
  return {region,layout,targets};
}

export function createSecretRiftLayout(region){
  const {width,height}=region;
  const inside=Object.freeze({terrain:'ruins',height:0,blocked:false,prop:null});
  const wall=Object.freeze({terrain:'rockmass',height:0,blocked:true,solid:true,prop:null});
  const getCell=(x,y)=>x>=2&&y>=2&&x<width-2&&y<height-2?inside:wall;
  return {width,height,getCell,getHeight:()=>0,getNaturalTerrain:(x,y)=>getCell(x,y).terrain,
    getFlags:(x,y)=>tileFlags(getCell(x,y),'COMBAT_ZONE'),isSafeArea:()=>false,
    npcs:[],workers:[],bossAnchors:[],waypoints:[],regionalSites:[]};
}
