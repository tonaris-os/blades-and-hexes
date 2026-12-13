import { findPath } from './map-path.js';
import { booksByTier } from './map-skill-mastery.js';
import { worldMapId } from './map-world-regions.js';

export const harborServices=Object.freeze({
  guard:{name:'米拉',title:'城鎮守衛',headLabel:'[城鎮守衛]',mark:'盾',reply:'中央廣場連接四條主路。工坊在西側，教堂在北側，南碼頭搭船，東高塔搭飛船。'},
  smith:{name:'赫菲斯托斯・鋼心',title:'鐵匠',headLabel:'[鐵匠] 鋼心',culture:'greek',origin:'希臘鍛造神裔',mark:'⚒',reply:'我能鍛造 T1 至 T6 裝備，也受理鑄銀、神話覺醒、強化及修理。'},
  merchant:{name:'波卡洪塔斯・海風',title:'雜貨商',headLabel:'[雜貨] 海風',culture:'powhatan',origin:'波瓦坦草藥與貿易商',mark:'錢',reply:'出港前補好藥水與卷軸。我也有三本你的職業初階秘傳。'},
  healer:{name:'尼可・勒梅・星塵',title:'秘術煉金師',headLabel:'[煉金] 星塵',culture:'medieval',origin:'歐洲中世紀煉金術師',mark:'✦',reply:'我能重鑄裝備詞綴、調配藥水，也收換心法殘頁。'},
  warehouse:{name:'沈萬三・金庫',title:'倉庫管理員',headLabel:'[倉庫] 金庫',culture:'east',origin:'東方商幫掌櫃',mark:'箱',reply:'同一帳號的四個角色，都能在這裡存取共用倉庫。'},
  route_keeper:{name:'羽蛇祭司・魁札爾',title:'群島航路司',headLabel:'[航路] 魁札爾',culture:'mexica',origin:'中美洲航路守望者',mark:'航',reply:'南碼頭有東亞與歐洲航班。往黑曜火山或深淵前哨，請到東側高塔搭飛船。'},
  guild:{name:'公會接待員・艾莉絲',title:'冒險者公會櫃檯',headLabel:'[公會] 艾莉絲',culture:'medieval',origin:'冒險者公會',mark:'盟',reply:'接取討伐委託、辦理執照晉升，或在這裡兌換功勳。'},
  researcher:{name:'奧古斯都・亞歷山大',title:'首席研究員',headLabel:'[研究] 奧古斯都',culture:'medieval',origin:'羅馬與亞歷山大圖書館學者',mark:'研',reply:'萬國研究所提供帳號科技與職業被動研究。'},
  confessor:{name:'阿努比斯使者・瑪特',title:'萬國祭壇／贖罪祭司',headLabel:'[贖罪] 阿努比斯',culture:'egypt',origin:'古埃及秤心審判官',mark:'秤',reply:'萬國祭壇可祈禱補充活力。若你的正義為負，也可在此捐獻贖罪。'},
  auction:{name:'美第奇・金算盤',title:'拍賣行總管',headLabel:'[拍賣] 美第奇',culture:'medieval',origin:'文藝復興銀行家',mark:'秤',reply:'群島各地的貨在這裡買賣。寄售成功後，記得回來領款。'},
  quest_board:{name:'萬國懸賞告示板',title:'遠征委任',headLabel:'[懸賞告示板]',culture:'medieval',origin:'潮汐港鎮',mark:'!',reply:'每天台北時間 08:00 換榜。'},
});
export const carterProfile={name:'成吉思・老車輪',title:'驛站車伕',headLabel:'[車伕] 老車輪',culture:'steppe',origin:'歐亞草原驛站使者',mark:'車'};
export const blackMarketProfile={name:'黑鬍子・灰帆',title:'黑市走私商',culture:'atlantic',origin:'加勒比海與大西洋海盜',mark:'錢'};
const sanctuaryPriests={
  cathedral:['安布羅斯','聖殿大主教','medieval'],shrine:['白澤・澄明','渡口神官','east'],
  abbey:['伊蕾娜','修道院主祭','celtic'],'sun-temple':['奇拉・耀砂','太陽聖殿祭司','maya'],
  anubis:['納芙蕾・金秤','阿努比斯聖堂祭司','egypt'],
  outcast:['灰燼・渡魂人','流放祭壇祭司','atlantic'],'black-altar':['無面・銅燭','黑市祭壇祭司','atlantic'],
};
const frontierSmiths={
  'core-bamboo':['赤羽・千鎚','east'],'core-crypt':['布里吉德・銀火','celtic'],
  'core-lava':['帕卡爾・黑曜鎚','maya'],'core-abyss':['卜塔・冥鑄','egypt'],
};
export function frontierBlacksmith(site){
  const profile=frontierSmiths[site?.zoneId];
  if(!profile)return null;
  const [name,culture]=profile, x=site.x+2,y=site.y+2;
  return {...harborServices.smith,id:'smith',zoneId:site.zoneId,x,y,name,headLabel:null,culture,origin:site.name,facing:16,approach:{x:x-1,y}};
}
export function frontierResearcher(site,cell,sanctuaryAt,services){
  if(!frontierSmiths[site?.zoneId])return null;
  for(const [dx,dy] of [[-2,2],[-3,1],[-2,0],[2,3],[-3,3]]){
    const x=site.x+dx,y=site.y+dy,approach={x,y:y+1};
    if([ {x,y},approach ].some(p=>cell(p.x,p.y).blocked||!sanctuaryAt(p.x,p.y)||
      services.some(n=>n.x===p.x&&n.y===p.y)))continue;
    return {...harborServices.researcher,id:'researcher',name:'萬國研究所・'+site.name+'研究員',
      headLabel:'[研究] 萬國研究所',culture:frontierSmiths[site.zoneId][1],origin:site.name,x,y,approach,facing:16};
  }
  return null;
}
export function frontierGuild(site,cell,sanctuaryAt,services){
  if(!frontierSmiths[site?.zoneId])return null;
  const free=point=>sanctuaryAt(point.x,point.y)&&!cell(point.x,point.y).blocked&&
    services.every(npc=>[npc,npc.approach].every(other=>!other||other.x!==point.x||other.y!==point.y));
  for(const [dx,dy] of [[2,-1],[-2,-1],[3,1],[-3,1],[0,3],[2,3]]){
    const x=site.x+dx,y=site.y+dy,approach={x:x-1,y};
    if(free({x,y})&&free(approach))return {...harborServices.guild,id:'guild',x,y,approach,facing:16};
  }
  return null;
}
export const isEquipmentSmith=npc=>npc?.id==='smith';
export function sanctuaryWarden(site){
  const [name,title,culture]=sanctuaryPriests[site.style];
  return {...site.warden,id:'sanctuary-priest',name:site.style==='cathedral'?'聖殿大主教・'+name:name,title,culture,
    origin:site.name,headLabel:site.style==='cathedral'?'[主教] 安布羅斯':null,mark:'✚',facing:16,sanctuary:true,approach:{x:site.warden.x,y:site.warden.y+1},
    reply:'在此綁定靈魂印記，或祈禱解除復活後的靈魂虛弱。'};
}
export function transportNpc(kind,region){
  if(kind==='ship')return region==='core-crypt'?
    {name:'黑鬍子・灰帆',title:'遠洋船長',culture:'atlantic',mark:'帆'}:
    {name:'鄭和船隊領航員',title:'遠洋領航員',headLabel:'[遠洋船長]',origin:'東亞遠洋船隊',culture:'east',mark:'帆'};
  if(kind==='airship')return region==='core-harbor'?
    {name:'阿黛拉・星輪',title:'煉金機械師',headLabel:'[飛船技師]',origin:'歐洲煉金機械工坊',culture:'medieval',mark:'翼'}:
    {name:'伊希切爾・星軌',title:'瑪雅星象領航員',culture:'maya',mark:'翼'};
  return {...blackMarketProfile,title:'走私船長',mark:'帆'};
}
const startingBookPrices=[360,540,720];
export function harborSkillBooks(role){
  return booksByTier.basic.filter(book=>book.role===(role?.id??role))
    .map((item,index)=>({item,unitPrice:startingBookPrices[index]}));
}
export function harborSkillBookPrice(role,item){
  return harborSkillBooks(role).find(offer=>offer.item===item)?.unitPrice;
}
export const harborQuest={title:'淺灘草藥補給',item:'hemostatic_herb',quantity:2,gold:45,xp:80};
export const marketPeriod=600_000;
export const marketDuration=300_000;
export const scoutDuration=480_000;
export const marketOffers=Object.freeze([
  {id:'enchant_protection',price:55,quantity:2,regular:85},
  {id:'enchant_blessed',price:75,quantity:2,regular:115},
  {id:'enchant_weapon_blessed',price:115,quantity:1,regular:150},
]);

function hash(text){
  let value=2166136261;
  for(let i=0;i<text.length;i++)value=Math.imul(value^text.charCodeAt(i),16777619);
  value^=value>>>16;
  return value>>>0;
}
function eventLocation(region,layout,id){
  const search=Object.assign(Object.create(layout),{width:region.width,height:region.height});
  const occupied=point=>region.portals.some(portal=>Math.hypot(portal.x-point.x,portal.y-point.y)<4);
  for(let index=0;index<32;index++){
    const seed=hash(id+':'+index), span=Math.min(27,Math.floor(region.width/3));
    const point={x:region.spawn.x+(seed%((span*2)+1))-span,
      y:region.spawn.y+((seed>>>13)%43)-21};
    const cell=layout.getCell(point.x,point.y);
    if(cell.blocked||cell.prop||occupied(point)||Math.hypot(region.spawn.x-point.x,region.spawn.y-point.y)<5)continue;
    const approach=adjacentNpcTiles(point,search).find(tile=>findPath(search,region.spawn,tile,()=>true,1400));
    if(approach)return {...point,approach};
  }
  return null;
}
export function roamingMarket(time){
  const cycle=Math.floor(time/marketPeriod),started=cycle*marketPeriod;
  const seed=hash('island-market:'+cycle);
  if(time>=started+marketDuration||seed%100>=40)return null;
  const regionId=worldMapId(1+(seed>>>12)%150);
  return {id:'blackmarket:'+regionId+':'+cycle,kind:'blackmarket',regionId,started,expires:started+marketDuration};
}
export function fieldEventSchedule(region,time){
  if(region?.kind!=='field')return [];
  const cycle=Math.floor(time/marketPeriod), started=cycle*marketPeriod;
  const market=roamingMarket(time), scoutId='scout:'+region.id+':'+cycle;
  const events=market?.regionId===region.id?[market]:[];
  if(time<started+scoutDuration&&hash(scoutId)%100<36)
    events.push({id:scoutId,kind:'scout',expires:started+scoutDuration,started});
  return events;
}
export function createFieldNPC(region,layout,event){
  const point=eventLocation(region,layout,event.id);
  if(!point)return null;
  const scout=event.kind==='scout';
  const profile=scout?{name:'受傷的遠征軍',title:'遠征軍',mark:'?'}:blackMarketProfile;
  return {...event,...point,...profile,facing:16};
}
export function adjacentNpcTiles(npc,layout){
  return [[0,1],[1,0],[0,-1],[-1,0],[1,1],[-1,1],[1,-1],[-1,-1]]
    .map(([dx,dy])=>({x:npc.x+dx,y:npc.y+dy}))
    .filter(point=>!layout.getCell(point.x,point.y).blocked);
}
export const withinNpcReach=(a,b,distance=1.5)=>Math.hypot(a.x-b.x,a.y-b.y)<=distance;
export function npcApproaches(npc,layout,start){
  const candidates=adjacentNpcTiles(npc,layout);
  return candidates.sort((a,b)=>Math.hypot(a.x-start.x,a.y-start.y)-Math.hypot(b.x-start.x,b.y-start.y));
}

export function npcQuestStatus(npc,{quest,count,claimed}){
  if(npc.kind==='scout')return claimed?null:count?'?':'!';
  if(npc.id!=='healer'||!npc.harbor)return null;
  if(!quest)return '!';
  if(quest==='active'&&count>=harborQuest.quantity)return '?';
  return null;
}
export function cleanNpcProgress(raw,now){
  const valid=(id,entry)=>/^(blackmarket|scout):[a-z0-9-]+:\d+$/.test(id)&&
    Number.isSafeInteger(entry?.expires)&&entry.expires>now&&entry.expires<=now+marketPeriod;
  const markets=Object.fromEntries(Object.entries(raw?.markets??{}).filter(([id,entry])=>valid(id,entry)&&id.startsWith('blackmarket:'))
    .map(([id,entry])=>[id,{expires:entry.expires,spent:Object.fromEntries(marketOffers.map(offer=>[offer.id,
      Math.max(0,Math.min(offer.quantity,Number.isSafeInteger(entry.spent?.[offer.id])?entry.spent[offer.id]:0))]))}]));
  const rescued=Object.fromEntries(Object.entries(raw?.rescued??{}).filter(([id,expires])=>id.startsWith('scout:')&&valid(id,{expires})));
  return {markets,rescued,quest:['active','done'].includes(raw?.quest)?raw.quest:null,
    xp:Number.isSafeInteger(raw?.xp)&&raw.xp>0?raw.xp:0};
}

