import { adventureDay } from './map-academy.js';
import { MonsterTier } from './map-monster-tiers.js';
import { legacyContentBlocks,worldMapId } from './map-world-regions.js';
import { ZoneSpawnRegistry } from './map-zone-spawn-registry.js';

const {ELITE,MAP_BOSS,REGION_BOSS,WORLD_BOSS}=MonsterTier;
export const guildRanks=Object.freeze([
  {id:'F',name:'見習新人',points:0,stats:0},
  {id:'E',name:'銅牌冒險者',points:500,stats:.02,board:.10,boss:12},
  {id:'D',name:'鐵牌冒險者',points:2000,stats:.04,bag:5,tower:15},
  {id:'C',name:'銀牌冒險者',points:6000,stats:.07,drop:.05,pass:true,boss:50},
  {id:'B',name:'金牌冒險者',points:15000,stats:.10,board:.25,boss:100,tower:40},
  {id:'A',name:'白金精銳',points:35000,stats:.14,shards:.10,auction:.025,boss:150,tower:70},
  {id:'S',name:'傳奇英雄',points:75000,stats:.18,xp:.15,drop:.15,boss:195,world:true},
  {id:'SS',name:'深淵破界者',hidden:true,stats:.24,critical:.20,tower:100,power:65000},
  {id:'SSS',name:'萬神終焉主宰',hidden:true,stats:.32,damage:.15,poise:.15,chests:1},
]);
const index=id=>Math.max(0,guildRanks.findIndex(item=>item.id===id));
const bossMaps=[12,50,100,150,195];
const worldRelics=['collection_leviathan','collection_yamata','collection_huitzilopochtli'];
const kinds=['hunt','materials','boss'];
const limit=(n,max)=>Number.isSafeInteger(n)?Math.max(0,Math.min(max,n)):0;
export const guildDay=now=>adventureDay(now/1000);
export function cleanGuild(raw,now=Date.now()){
  const rankIndex=index(raw?.rank),points=limit(raw?.points,1e9),stamp=guildDay(now);
  const board=raw?.board?.day===stamp?raw.board:null;
  const orders=Object.fromEntries(kinds.flatMap(id=>{
    const row=board?.orders?.[id];
    return row&&guildRanks.some(rank=>rank.id===row.rank)&&index(row.rank)<=rankIndex?
      [[id,{rank:row.rank,count:limit(row.count,50),claimed:row.claimed===true}]]:[];
  }));
  return {rank:guildRanks[rankIndex].id,points,spent:limit(raw?.spent,points),
    unlockedHidden:guildRanks.slice(7,rankIndex+1).map(row=>row.id),
    bosses:bossMaps.filter(number=>Array.isArray(raw?.bosses)&&raw.bosses.includes(number)),
    world:raw?.world===true,bagGranted:raw?.bagGranted===true,
    board:{day:stamp,orders,tracked:Object.hasOwn(orders,board?.tracked)&&!orders[board.tracked].claimed?board.tracked:null}};
}

export function guildEffects(rank){
  const current=index(rank),base={rank:guildRanks[current].id};
  for(const row of guildRanks.slice(0,current+1))
    for(const key of ['stats','board','bag','drop','pass','shards','auction','xp','critical','damage','poise','chests'])
      if(row[key]!==undefined)base[key]=row[key];
  return base;
}

export function guildPromotion(guild,{tower=0,completedMap=0,worldReceipts=[],verifiedBosses=[],collection=[],alignment=0,power=0}={}){
  const next=guildRanks[index(guild.rank)+1];
  if(!next)return null;
  const needs=[];
  if(next.points)needs.push({label:'累積功勳 '+next.points,met:guild.points>=next.points});
  if(next.boss){
    const boss=ZoneSpawnRegistry[worldMapId(next.boss)][next.boss===12?MAP_BOSS:REGION_BOSS];
    needs.push({label:'討伐 '+String(next.boss).padStart(3,'0')+' '+boss.name,met:guild.bosses.includes(next.boss)||verifiedBosses.includes(next.boss)||completedMap>=next.boss});
  }
  if(next.tower)needs.push({label:'試煉塔通關第 '+next.tower+' 層',met:tower>=next.tower});
  if(next.world)needs.push({label:'參與一次世界首領討伐',met:guild.world||worldReceipts.length>0||verifiedBosses.includes(200)||completedMap>=200});
  if(next.power)needs.push({label:'角色戰力達 '+next.power+' CP',met:power>=next.power});
  if(next.id==='SSS')needs.push(
    {label:'完成 200 張地圖遠征主線',met:completedMap>=200},
    {label:'集齊三大世界神明的收藏信物',met:worldRelics.every(id=>collection.includes(id))},
    {label:'正義值 ≥ 0',met:alignment>=0});
  return {next,needs,ready:needs.every(row=>row.met)};
}

export const guildKillPoints={ [ELITE]:5,[MAP_BOSS]:25,[REGION_BOSS]:80,[WORLD_BOSS]:200 };
export function creditGuildPoints(guild,points){
  return {...guild,points:Math.min(1e9,guild.points+points)};
}

const bands=[[2,10],[12,30],[30,55],[55,90],[95,130],[130,160],[165,190],[180,195],[190,200]];
export function guildContract(id,rank,day){
  if(!kinds.includes(id))return null;
  const difficulty=index(rank),[first,last]=bands[difficulty];
  const dates=day+difficulty*7;
  const maps=Array.from({length:last-first+1},(_,i)=>first+i);
  const candidates=id==='boss'?maps.filter(number=>ZoneSpawnRegistry[worldMapId(number)][MAP_BOSS]):maps;
  const number=candidates[((dates%candidates.length)+candidates.length)%candidates.length];
  const zone=worldMapId(number),block=legacyContentBlocks[Math.floor((number-1)/50)];
  const materials=id==='materials';
  const item=materials?block.resources[((dates%block.resources.length)+block.resources.length)%block.resources.length]:null;
  const species=id==='boss'?ZoneSpawnRegistry[zone][MAP_BOSS]:ZoneSpawnRegistry[zone].elite;
  const tier=id==='boss'?MAP_BOSS:materials?null:ELITE;
  const count=materials?4+difficulty*2:id==='boss'?1:1+Math.floor(difficulty/2);
  return {id,rank,number,zone,item,species:species.id,tier,count,
    title:materials?'公會素材徵集':(id==='boss'?'首領討伐・':'精英追獵・')+species.name,
    points:Math.min(150,30+difficulty*12+(id==='boss'?24:0)),
    reward:{gold:160+difficulty*260,items:{enchant_dust:5+difficulty*3,quest_ward_fragment:1+Math.floor(difficulty/3),tome_page_swift_art:1+Math.floor(difficulty/4)}}};
}

export function guildOrders(guild,countItem){
  return kinds.map(id=>{
    const row=guild.board.orders[id], contract=guildContract(id,row?.rank??guild.rank,guild.board.day);
    const done=Math.min(contract.count,contract.item?countItem(contract.item):row?.count??0);
    return {...contract,done,accepted:Boolean(row),claimed:row?.claimed===true,tracked:guild.board.tracked===id,ready:Boolean(row&&!row.claimed&&done>=contract.count)};
  });
}

export function recordGuildKill(guild,event){
  if(!guildKillPoints[event.tier])return guild;
  const next=creditGuildPoints(guild,guildKillPoints[event.tier]);
  const number=bossMaps.find(map=>event.zone===worldMapId(map)&&event.tier===(map===12?MAP_BOSS:REGION_BOSS)&&
    ZoneSpawnRegistry[event.zone][event.tier]?.id===event.species);
  if(number&&!next.bosses.includes(number))next.bosses=[...next.bosses,number];
  return progressGuildOrders(next,event);
}

export function progressGuildOrders(guild,event){
  let orders=guild.board.orders;
  for(const [id,row] of Object.entries(orders)){
    const order=guildContract(id,row.rank,guild.board.day);
    if(row.claimed||row.count>=order.count||event.zone!==order.zone||event.tier!==order.tier||event.species!==order.species)continue;
    orders={...orders,[id]:{...row,count:row.count+1}};
  }
  return orders===guild.board.orders?guild:{...guild,board:{...guild.board,orders}};
}

export const guildExchange=Object.freeze([
  {id:'powder',name:'強化粉末 ×20',rank:'F',cost:80,items:{enchant_dust:20}},
  {id:'ward',name:'防爆符碎片 ×5',rank:'E',cost:180,items:{quest_ward_fragment:5}},
  {id:'pages',name:'萬國典籍・疾風殘頁 ×4',rank:'D',cost:280,items:{tome_page_swift_art:4}},
  {id:'hourglass',name:'秘術沙漏 ×2',rank:'C',cost:420,items:{research_hourglass:2}},
  {id:'shards',name:'神話覺醒碎片 ×5',rank:'A',cost:1000,items:{mythic_shard:5}},
]);
export const guildRankAtLeast=(rank,required)=>index(rank)>=index(required);
