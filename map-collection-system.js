import { MonsterTier } from './map-monster-tiers.js';
import { legacyContentBlocks,worldMapId,worldMapCount,worldNumber } from './map-world-regions.js';
import { ZoneSpawnRegistry,pantheonWorldBosses } from './map-zone-spawn-registry.js';

const {NORMAL,ELITE,MAP_BOSS,REGION_BOSS,WORLD_BOSS}=MonsterTier;
const fieldNames={
  kappa:'河童的濕潤頭皿',boar:'山魈王獠牙',jiangshi:'鎮屍硃砂符印',lantern:'幽明引路燈芯',frog:'蘭納蠱囊玉珠',scout:'巡山妖竹哨',
  tengu:'天狗的裂風黑羽','shrine-warden':'古觀雷篆木令',
  banshee:'班西的哀嚎銀梳',sailor:'浮骨水手的羅盤',kelpie:'黑湖水鬼鬃結',salamander:'沙羅曼的火舌瓶',gargoyle:'滴水獸石冠',templar:'褪誓騎士的紋章',
  dullahan:'杜拉漢斷頸銀扣','frost-giant':'霜巨人的冰霧腕鐲',
  'dart-frog':'瑪雅箭毒凝珠',jaguar:'特斯卡特利波卡黑曜面具','skull-priest':'骷髏祭司的黑煙祭匕',windigo:'寒荒行者的霜爪','inca-colossus':'印加日影石節',
  'feather-warden':'羽蛇守護者的日曜翎','andean-warden':'金階行者的繩結結繩',
  jackal:'胡狼衛兵的殮金砝碼',mummy:'木乃伊的封棺亞麻印',scarab:'聖甲蟲的青金鞘',siren:'塞壬低唱螺墜',tentacle:'深淵的無瞳眼珠',
  'high-priest':'神殿祭司的青金權印','deep-guardian':'沉金守衛的潮刻鋼片',
};
const mapNames={
  east:['引魂鬼火的渡夜燈','彘妖將的銅鼻環','東海蟹坊主的潮王螯','天狗大將的赤漆軍扇','朱門陰陽雙生籙','蘭納毒王的五色蠱珠','紅樹夜巡的樹眼銅燈','清符碎壇者的石磬鈕','蓬萊青蛟的行雨逆鱗','鎮海夜叉的分潮槍穗'],
  europe:['庫克羅普斯的獨目琥珀','白棺武僧的墓誓環','喪鐘使的銀鐘舌','黑湖水王的馬銜珀','戴維的潮蝕航海鐘','羅馬舊將的角鬥月桂扣','克里特不滅齒輪','峽灣獵王的冰骨箭簇','冥河船夫的渡魂錢','無面船葬官的鉛封臉譜'],
  america:['西帕克特利的初世鱷甲','赤蛙王的雨鳴陶珠','印加祖靈的高地日圭','曆刻祭司的星軌石盤','雙日石像的熔晶雙瞳','金砂守門人的梯田金鑰','蒙特蘇馬的黑曜權戒','赤翼守門獸的朱焰羽','太陽監誓官的日刻金匣','熔煌戰靈的金鉞刃芯'],
  abyss:['沉棺帆王的銅棺鉚','塞壬潮母的淵歌珍珠','斯芬克斯的謎語石板','聖甲王的藍釉日輪','利維坦的深潮巨鱗','薩卡拉守門人的黑曜門環','幽冥戰衛的胡狼權杖頭','星眼魁首的星潮瞳晶','雙燈獄使的引魂燈座','斷界先鋒的裂界角印'],
};
const rulerNames={
  'tide-maw':'玉藻前的九尾玉藻鈴','ghost-admiral':'薩麥迪的冥宴白骨禮帽','ash-drake':'太陽羽蛇逆鱗',cerberus:'刻耳柏洛斯的三首獄鎖',
  leviathan:'冥界秤心黃金天平',yamata:'天叢雲斷刃碎片',huitzilopochtli:'左蜂戰神的日蝕火輪',
};
export const collectionStatLabels={
  accuracy:'物理命中率',criticalDamage:'暴擊傷害',penetration:'物理穿透',resistance:'異常抗性',
  potion:'藥水回復量',carry:'負重上限',coin:'金幣掉落',
};
const statCycle=[['accuracy',.01],['criticalDamage',.02],['penetration',2],['resistance',.02],['potion',15],['carry',30],['coin',.01]];
export function formatCollectionStat(key,amount){
  const flat=['penetration','potion','carry'].includes(key);
  return collectionStatLabels[key]+' +'+(flat?amount:Math.round(amount*100)+'%');
}

const entries={},groups=[];
const titles={
  east:['東亞百鬼夜行錄','南洋水澤奇聞','天狗與朱門守使','潮島封印卷','蓬萊鎮魔卷'],
  europe:['歐陸冥霧遠征錄','中世紀魔物手記','凱爾特與北境守望','沉船冥鐘誌','地中海古王遺錄'],
  america:['瑪雅太陽神殿志','安地斯金階秘聞','黑曜聖所守護錄','日曆之塔碑誌','羽蛇帝國戰記'],
  abyss:['埃及冥界渡卷','深淵海神異聞','亡者祭殿守衛錄','沉金海溝戰錄','萬神禁區封魔錄'],
};
function addGroup(id,name,reward=null){
  const group={id,name,reward,ids:[]};groups.push(group);return group;
}
function add(group,species,tier,zone,name){
  const key=species.collectionKey??species.id;
  const id='collection_'+key;
  if(!entries[id]){
    const statIndex=Array.from(key).reduce((hash,letter)=>(Math.imul(hash,31)+letter.charCodeAt(0))>>>0,0)%statCycle.length;
    const [stat,amount]=statCycle[statIndex];
    const rarity=tier===WORLD_BOSS||tier===REGION_BOSS?'legendary':tier===MAP_BOSS?'epic':'rare';
    const icon=tier===NORMAL?17:tier===ELITE?21:22;
    entries[id]={id,key,name,monster:species.name,tier,maps:[],stat,amount,rarity,icon};
    group.ids.push(id);
  }
  if(!entries[id].maps.includes(zone))entries[id].maps.push(zone);
}
const regional=addGroup('regional-pantheon','四域霸主聖印','cap65');
const world=addGroup('world-pantheon','三大世界神明印記','cap70');
for(const block of legacyContentBlocks){
  const chapter=titles[block.id].map((title,i)=>addGroup(block.id+'-'+i,title,
    block.id==='east'&&i===0?'mastery':block.id==='europe'&&i===0?'bag':block.id==='america'&&i===2?'criticalDamage':null));
  const seenNormal=new Map();
  for(let offset=0;offset<50;offset++){
    const zone=worldMapId(block.first+offset),spawn=ZoneSpawnRegistry[zone];
    for(const species of spawn.normal){
      const index=seenNormal.size;
      if(!seenNormal.has(species.collectionKey))seenNormal.set(species.collectionKey,Number(index>=3));
      add(chapter[seenNormal.get(species.collectionKey)],species,NORMAL,zone,fieldNames[species.collectionKey]);
    }
    for(const species of spawn.elites)add(chapter[2],species,ELITE,zone,fieldNames[species.collectionKey]);
    if(spawn.campaignBoss){
      const boss=spawn[MAP_BOSS],map=Number(boss.id.slice('exp-map-boss-'.length));
      const index=(map-block.first+1)/5-1;
      add(chapter[index<5?3:4],boss,MAP_BOSS,zone,mapNames[block.id][index]);
    }
    if(spawn[REGION_BOSS]){
      const boss=spawn[REGION_BOSS];add(regional,boss,REGION_BOSS,zone,rulerNames[boss.id]);
    }
  }
}
for(const [zone,spawn] of Object.entries(ZoneSpawnRegistry)){
  const boss=spawn.localBoss;
  if(boss)entries['collection_'+boss.collectionKey].maps.push(zone);
}
for(const boss of pantheonWorldBosses)add(world,boss,WORLD_BOSS,worldMapId(worldMapCount),rulerNames[boss.id]);

export const collectionGroups=Object.freeze([...groups.slice(2),regional,world].map(group=>Object.freeze({...group,ids:Object.freeze(group.ids)})));
export const monsterTrophies=Object.freeze(Object.fromEntries(Object.values(entries).map(row=>[
  row.id,Object.freeze({...row,maps:Object.freeze(row.maps.sort((a,b)=>worldNumber(a)-worldNumber(b)))}),
])));
export const trophyItems=Object.freeze(Object.fromEntries(Object.values(monsterTrophies).map(trophy=>[trophy.id,{
  id:trophy.id,name:trophy.name,kind:'collection',icon:trophy.icon,weight:.08,rarity:trophy.rarity,level:1,
  tradeValue:{[NORMAL]:360,[ELITE]:620,[MAP_BOSS]:1600,[REGION_BOSS]:4400,[WORLD_BOSS]:9600}[trophy.tier],
  description:'由 '+trophy.monster+' 掉落。消耗一件登錄萬國收藏冊，全帳號獲得 '+formatCollectionStat(trophy.stat,trophy.amount)+'。',
}])));

export function cleanCollection(raw){
  return Array.isArray(raw)?[...new Set(raw.filter(id=>typeof id==='string'&&Object.hasOwn(monsterTrophies,id)))].sort():[];
}
export const collectionRewardLabels={mastery:'技能熟練度獲取 +15%',bag:'全帳號角色背包免費擴充 +5 格',criticalDamage:'全帳號物理與法術暴擊傷害 +12%',
  cap65:'神格破界 · 等級上限 Lv.65',cap70:'神格破界 · 集齊四域霸主後，等級上限 Lv.70'};
export function collectionBenefits(raw){
  const ids=cleanCollection(raw),owned=new Set(ids),stats={};
  for(const id of ids){const {stat,amount}=monsterTrophies[id];stats[stat]=(stats[stat]??0)+amount;}
  const completed=collectionGroups.filter(group=>group.ids.every(id=>owned.has(id)));
  const rewards=new Set(completed.map(group=>group.reward));
  if(rewards.has('criticalDamage'))stats.criticalDamage=(stats.criticalDamage??0)+.12;
  return {ids,stats,completed:completed.map(group=>group.id),mastery:rewards.has('mastery')?.15:0,
    bagBonus:rewards.has('bag')?5:0,
    levelCap:rewards.has('cap65')?(rewards.has('cap70')?70:65):60};
}
export function trophyForMonster(mob,zone){
  if(!mob||mob.trainingDummy||mob.escortBandit||mob.localRival||mob.master)return null;
  const key=mob.collectionKey??mob.type?.id??mob.id;
  const trophy=monsterTrophies['collection_'+key];
  return trophy?.maps.includes(zone)?trophy:null;
}
