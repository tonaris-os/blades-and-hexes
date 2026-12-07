import { findPath } from './map-path.js';
import { booksByTier } from './map-skill-mastery.js';

export const harborServices=Object.freeze({
  smith:{name:'鋼心',title:'鐵匠',mark:'⚒',reply:'強化、轉移，或把用不到的裝備熔成粉末與鐵砂。'},
  merchant:{name:'海風',title:'雜貨商',mark:'錢',reply:'出港前補好藥水與卷軸。我也有三本你的職業初階秘傳。'},
  healer:{name:'星塵',title:'秘術煉金師',mark:'✦',reply:'我能重鑄裝備詞綴、調配藥水，也收換心法殘頁。'},
  warehouse:{name:'金庫',title:'倉庫管理員',mark:'箱',reply:'同一帳號的四個角色，都能在這裡存取共用倉庫。'},
  teleporter:{name:'海螺',title:'潮汐傳送師',mark:'門',reply:'選擇已解鎖的區域，我會開啟潮汐傳送陣。'},
  researcher:{name:'奧古斯都',title:'首席研究員',mark:'研',reply:'帶回群島各地的素材，替帳號角色解鎖永久研究成果。'},
  confessor:{name:'慈舟',title:'祝禱祭司',mark:'✦',reply:'擊退群島的妖物能恢復正義；若要贖罪，也可在此捐獻。'},
  auction:{name:'金算盤',title:'拍賣行總管',mark:'秤',reply:'群島各地的貨在這裡買賣。寄售成功後，記得回來領款。'},
});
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
  const regionId=['core-bamboo','core-crypt','core-lava'][(seed>>>12)%3];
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
  return {...event,...point,name:scout?'受傷的遠征軍':'灰帆',title:scout?'遠征軍':'黑市走私商',
    facing:16,mark:scout?'?':'錢'};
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

