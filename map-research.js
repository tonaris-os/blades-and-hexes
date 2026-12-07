export const researchMaxLevel=10;
export const baseBagSlots=60;
export const researchHourglass='research_hourglass';
export const ResearchDomains=Object.freeze([
  {id:'forge',name:'鍛造與神兵學',material:'beast_fang'},
  {id:'occult',name:'秘術與咒印學',material:'research_bone'},
  {id:'alchemy',name:'藥劑與生態學',material:'fire_crystal'},
  {id:'logistics',name:'交通與後勤學',material:'crawler_shell'},
]);
const rows=[
  ['forge','temper','高溫淬火工藝','全攻','attack',.02,.20],
  ['forge','mithril','秘銀護甲鍛造','最大生命與雙防','defense',.02,.20],
  ['forge','runes','穩定符文刻印','+7 以上強化成功率','enchant',.01,.05],
  ['forge','refine','高效分解提純','分解產量','salvage',.10,.50],
  ['forge','load','負重結構改良','負重上限','weight',100,1000,'flat'],
  ['occult','leyline','靈脈共鳴','最大法力與回魔速度','mana',.05,.30],
  ['occult','hex','深層詛咒解析','異常命中與持續傷害','afflict',.02,.15],
  ['occult','pact','御靈契約強化','召喚物生命、攻防及速度','summon',.03,.25],
  ['occult','ward','精神屏障構築','反噬上限與異常抗性','ward',.05,.30],
  ['occult','grace','淨化聖光增幅','治療與藥水恢復','healing',.03,.20],
  ['alchemy','extract','草藥濃縮萃取','藥水恢復量','potion',.05,.35],
  ['alchemy','harvest','野外採集精通','採集量翻倍機率','harvest',.10,.50],
  ['alchemy','bestiary','獵魔弱點圖鑑','對精英及各級首領傷害','hunter',.02,.15],
  ['alchemy','compass','尋寶羅盤校準','掉寶機率與打怪金幣','loot',.03,.25],
  ['alchemy','crystal','經驗結晶提煉','打怪經驗值','xp',.03,.20],
  ['logistics','pass','驛站貴賓通行證','馬車、帆船與飛船票價折扣','fare',.05,.50],
  ['logistics','pack','隨身行囊擴容','背包格數','slots',10,50,'flat'],
  ['logistics','auction','遠程拍賣終端','野外拍賣行','remoteAuction',1,1,'switch'],
  ['logistics','salvage','自動分解過濾器','掛機拾取時分解白／綠裝','autoSalvage',1,1,'switch'],
  ['logistics','meridian','丹田秘紋擴展','第 5 個通用心法裝備槽','extraTome',10,10,'switch'],
];
export const ResearchTechRegistry=Object.freeze(Object.fromEntries(rows.map(([domain,id,name,label,effect,min,max,format='percent'])=>
  [id,Object.freeze({domain,id,name,label,effect,min,max,format})])));
export const researchQueueCapacity=levels=>(levels.pack??0)>=5?2:1;
export function researchValue(tech,rank){
  if(rank<1)return 0;
  if(tech.format==='switch')return rank>=tech.min?1:0;
  const value=tech.min+(tech.max-tech.min)*(rank-1)/(researchMaxLevel-1);
  return tech.format==='flat'?Math.round(value):Math.round(value*10000)/10000;
}
export function researchEffects(levels={}){
  return Object.fromEntries(Object.values(ResearchTechRegistry).map(tech=>[tech.effect,researchValue(tech,levels[tech.id]??0)]));
}
export const researchDamage=(research,mob)=>mob.rank==='normal'||mob.tier==='NORMAL'?1:1+(research?.hunter??0);
export const potionResearch=research=>(1+(research?.healing??0))*(1+(research?.potion??0));
export function discountedFare(fare,discount=0){
  return fare>0?Math.max(1,Math.ceil(fare*(1-discount))):0;
}

export function researchQuote(id,next){
  if(!Object.hasOwn(ResearchTechRegistry,id)||!Number.isInteger(next)||next<1||next>researchMaxLevel)return null;
  const tech=ResearchTechRegistry[id],domain=ResearchDomains.find(row=>row.id===tech.domain);
  return {id,next,coins:50+next*next*24,material:domain.material,quantity:2+next,
    dust:1+next*2,durationMs:45_000*next*next,rushCoins:30+next*next*14};
}

export function cleanAccountResearch(data={}){
  const accountResearchLevels=Object.fromEntries(Object.entries(data?.accountResearchLevels??{}).filter(([id,rank])=>
    Object.hasOwn(ResearchTechRegistry,id)&&Number.isInteger(rank)&&rank>0&&rank<=researchMaxLevel));
  const seen=new Set(),activeResearchQueue=[];
  for(const project of Array.isArray(data?.activeResearchQueue)?data.activeResearchQueue:[]){
    const {id,level,startedAt,readyAt}=project??{};
    const expected=(accountResearchLevels[id]??0)+1;
    const quote=researchQuote(id,expected);
    if(!quote||level!==expected||seen.has(id)||!Number.isSafeInteger(startedAt)||startedAt<0||
      !Number.isSafeInteger(readyAt)||readyAt!==startedAt+quote.durationMs)continue;
    activeResearchQueue.push({id,level,startedAt,readyAt});
    seen.add(id);
    if(activeResearchQueue.length>=researchQueueCapacity(accountResearchLevels))break;
  }
  return {accountResearchLevels,activeResearchQueue};
}

export class ResearchQueueManager {
  static settle(data,now){
    const account=cleanAccountResearch(data);
    const completed=account.activeResearchQueue.filter(project=>project.readyAt<=now);
    for(const project of completed)account.accountResearchLevels[project.id]=project.level;
    account.activeResearchQueue=account.activeResearchQueue.filter(project=>project.readyAt>now);
    return {account,completed};
  }

  static start(data,id,now){
    const {account}=this.settle(data,now),{accountResearchLevels,activeResearchQueue}=account;
    const quote=researchQuote(id,(accountResearchLevels[id]??0)+1);
    if(!quote)return {status:'max'};
    if(activeResearchQueue.some(project=>project.id===id))return {status:'busy'};
    if(activeResearchQueue.length>=researchQueueCapacity(accountResearchLevels))return {status:'queue'};
    activeResearchQueue.push({id,level:quote.next,startedAt:now,readyAt:now+quote.durationMs});
    return {status:'success',account,cost:{coins:quote.coins,items:[[quote.material,quote.quantity],['enchant_dust',quote.dust]]}};
  }

  static accelerate(data,id,method,now,expectedLevel){
    const {account}=this.settle(data,now);
    const project=account.activeResearchQueue.find(project=>project.id===id&&project.level===expectedLevel);
    if(!project||!['hourglass','coins'].includes(method))return {status:'stale'};
    const quote=researchQuote(id,project.level);
    account.accountResearchLevels[id]=project.level;
    account.activeResearchQueue=account.activeResearchQueue.filter(item=>item!==project);
    const cost=method==='coins'?{coins:quote.rushCoins,items:[]}:{coins:0,items:[[researchHourglass,1]]};
    return {status:'success',account,cost};
  }
}

