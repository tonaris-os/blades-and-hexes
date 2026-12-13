import { worldBlockId,worldBlocks } from './map-world-regions.js';

export const civilizations=Object.freeze({
  east:{group:'亞洲',name:'東亞妖怪與幽冥',lore:'群島的東方航路由水澤、山野和湘西傳說交會，百鬼會在古戰場中映出另一副身形。'},
  southeast:{group:'亞洲',name:'南洋蘭納與高棉',lore:'南洋使節在群島抄錄蘭納貝葉經。星門一道刻著高棉那伽的蛇影，與遠方的羽蛇圖案遙相呼應。'},
  steppe:{group:'亞洲',name:'歐亞草原驛路',lore:'草原車伕以換馬驛站串連海港和火山大道，傳遞各文明的書信。'},
  norse:{group:'歐洲',name:'北歐諸神黃昏',lore:'火巨人的鍛爐和霜巨人的斷橋在古戰場重疊，女武神的幻影巡視古戰場。'},
  greek:{group:'歐洲',name:'希臘神話',lore:'青銅巨人、塞壬和冥界守門獸的傳說，沿海路流入群島。'},
  celtic:{group:'歐洲',name:'凱爾特航海傳說',lore:'墓灣水手以班西的哭聲辨認幽靈船何時靠岸。'},
  medieval:{group:'歐洲',name:'中世紀與文藝復興',lore:'煉金術師的抄本、商會帳簿與地中海學院的藏書一同登陸港鎮。'},
  maya:{group:'美洲',name:'瑪雅太陽神殿',lore:'古戰場把日輪、羽蛇與玉石凝成神殿幻境。原本散落各地的晶材在這裡聚集。'},
  mexica:{group:'美洲',name:'阿茲特克黑曜石傳說',lore:'黑曜石映出羽蛇飛行與捷豹武士巡狩的身影，形成火山島獨有的生態。'},
  andes:{group:'美洲',name:'印加與安地斯山路',lore:'來自安地斯的旅人把太陽聖所、石階與高山驛路的故事留在萬國祭壇。'},
  atlantic:{group:'美洲',name:'加勒比海與大西洋',lore:'走私者、海盜和幽靈水手沿島鏈交錯。墓灣的巫毒男爵源自海地傳說的奇幻改寫。'},
  algonquian:{group:'美洲',name:'北美原民・阿爾岡昆語族',lore:'深淵魔取材於包括奧吉布瓦在內的阿爾岡昆語族口傳。群島故事把飢餓與寒冷化為海溝幻影。'},
  powhatan:{group:'美洲',name:'北美原民・波瓦坦',lore:'港口草藥貿易商借用波瓦坦歷史人物的名字，職務和冒險皆為遊戲原創。'},
  egypt:{group:'非洲',name:'古埃及冥界與秤心',lore:'萬國祭壇的秤心意象連接金字塔古戰場。瑪特掌理贖罪，深海冥王在另一端守候。'},
});

export const zoneCivilizations=Object.freeze({
  'core-harbor':{name:'萬國會港',cultures:['east','southeast','andes','medieval','powhatan','egypt']},
  'core-bamboo':{name:'百鬼與雨林水路',cultures:['east','southeast','andes','atlantic','egypt']},
  'core-crypt':{name:'幽冥與大西洋航路',cultures:['east','celtic','atlantic']},
  'core-lava':{name:'黑曜神話與火巨人鍛爐',cultures:['mexica','greek','norse','east']},
  'core-abyss':{name:'冥海諸神祭域',cultures:['east','greek','algonquian','egypt','norse']},
});

export const reputationRanks=Object.freeze([
  {name:'中立',threshold:0,fare:0,forge:0,drop:0},
  {name:'友善',threshold:100,fare:.05,forge:.04,drop:.03},
  {name:'尊敬',threshold:400,fare:.10,forge:.08,drop:.06},
  {name:'崇敬',threshold:1200,fare:.15,forge:.12,drop:.09},
  {name:'傳奇',threshold:3000,fare:.20,forge:.16,drop:.12},
]);
const maximumReputation=1_000_000;
const realmIds=new Set(worldBlocks.map(block=>block.id));
export function cleanCivilizationReputation(raw){
  return Object.fromEntries(worldBlocks.flatMap(({id})=>{
    const points=raw?.[id];
    return Number.isSafeInteger(points)&&points>0?[[id,Math.min(maximumReputation,points)]]:[];
  }));
}
export function addCivilizationReputation(record,regionId,amount){
  const id=worldBlockId(regionId);
  if(!realmIds.has(id)||!Number.isSafeInteger(amount)||amount<=0)return record;
  return {...record,[id]:Math.min(maximumReputation,(record[id]??0)+amount)};
}
export function civilizationStanding(record,id){
  const points=record?.[id]??0;
  const rank=reputationRanks.findLast(row=>points>=row.threshold)??reputationRanks[0];
  return {...rank,points,next:reputationRanks.find(row=>row.threshold>points)?.threshold??null};
}
export const civilizationKillReputation={NORMAL:1,ELITE:5,MAP_BOSS:25,REGION_BOSS:70,WORLD_BOSS:150};

export function civilizationForgeRealm(recipe){
  if(!recipe)return null;
  const tier=recipe.item.setTier;
  if(tier===3)return ['weapon','offhand'].includes(recipe.item.slot)?'lanna':'nordic';
  return ({1:'fuso',2:'huaxia',4:'greco_roman',5:'mesoamerica',6:'egypt_abyss'})[tier]??null;
}

export function civilizationForgeQuote(recipe,record){
  if(!recipe)return null;
  const nation=civilizationForgeRealm(recipe),standing=civilizationStanding(record,nation);
  return {...recipe,nation,discount:standing.forge,fee:Math.max(1,Math.ceil(recipe.fee*(1-standing.forge)-1e-9))};
}
