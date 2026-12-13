import { MonsterTier } from './map-monster-tiers.js';
import { capitalId,firstCampaignBossMap,worldMapId,worldMapCount,worldNumber,legacyContentBlocks } from './map-world-regions.js';
import { adventureDay } from './map-academy.js';
import { ZoneSpawnRegistry } from './map-zone-spawn-registry.js';
import { universalTomes } from './map-universal-tomes.js';
import { numberedCampaign } from './map-campaign.js';

const {NORMAL,ELITE,MAP_BOSS,REGION_BOSS,WORLD_BOSS}=MonsterTier;
const dayMs=86400000;
const npc=(npcId,zone=capitalId)=>({zone,npcId});
const field=(zone=worldMapId(1))=>({zone});
const goal=(label,event,route={},match={},count=1)=>({label,event,route,match,count});
const kill=(label,zone,tier,count=1,species)=>goal(label,'kill',{zone,tier,species},
  {...(zone?{zone}:{}),tier,...(species?{species}:{})},count);
const spoils=(xp,gold,items={},extra={})=>({xp,gold,items,...extra});
const page=index=>universalTomes[index%universalTomes.length].page;
const voyage=(label,vehicle,zone)=>goal(label,'arrival',{zone,vehicle}, {zone,vehicle});
const visitAbyss=worldMapId(151);
const chapter=(id,min,title,story,steps,reward)=>({id,min,title,story,steps,reward,group:'main'});

export const mainQuests=[
  chapter('awakening',1,'序章・潮汐初醒','循著失落航圖從淺灘出發。先備妥行囊、秘傳與靈魂印記，再迎擊礁甲巨獸。',[
    goal('自動拾取一次野外戰利品','pickup',{...field(),tier:NORMAL}),
    goal('擴充背包 5 格','bag',{...npc('warehouse'),openBag:true},{},5),
    goal('向波卡洪塔斯・海風購買初階職業技能書','book',npc('merchant')),
    goal('向教堂神官儲存靈魂印記','sanctuary',npc('sanctuary-priest')),
    kill('擊敗 012 東海蟹坊主',worldMapId(firstCampaignBossMap),MAP_BOSS),
  ],spoils(1400,500,{enchant_dust:4})),
  chapter('homestead',10,'第一章・萬國研究與英靈召喚','回到潮汐港鎮整備裝備，研究職業絕學並召喚隨行英靈。',[
    goal('造訪潮汐港鎮萬國研究所','researchVisit',npc('researcher')),
    kill('討伐河童渡口的精英',worldMapId(1),ELITE),
    goal('在城鎮鐵匠鍛造一件 T1 裝備','forge',npc('smith'),{tier:1}),
    goal('成功強化一件裝備','enchant',npc('smith')),
    goal('通關一層古文明試煉塔','trial',{zone:capitalId,trial:true}),
    goal('完成一項帳號科技','researchComplete',npc('researcher')),
    goal('在萬國研究所習得一招職業被動','passive',npc('researcher')),
    goal('召喚一位隨行古代英靈','ancient',{zone:capitalId,ancient:true}),
    kill('擊敗 050 九尾妖狐・玉藻前',worldMapId(50),REGION_BOSS),
  ],spoils(5200,1250,{enchant_dust:8,academy_rune:2})),
  chapter('crossing',18,'第二章・跨海遠征歐陸冥霧','搭帆船追蹤冥霧，用月光銀抵抗亡靈。鍛造精鋼裝備，挑戰幽冥霸主。',[
    voyage('搭遠洋三桅帆船抵達 051 幽靈棧橋','ship',worldMapId(51)),
    goal('在城鎮鐵匠鑄造銀質武器','silver',npc('smith',worldMapId(51))),
    goal('鍛造一件 T3 幽冥精鋼裝備','forge',npc('smith',worldMapId(51)),{tier:3}),
    goal('成功強化一件裝備','enchant',npc('smith',worldMapId(51))),
    kill('擊敗歐陸地圖首領',worldMapId(55),MAP_BOSS),
    kill('擊敗 100 冥界死神男爵・薩麥迪',worldMapId(100),REGION_BOSS),
  ],spoils(20500,2800,{enchant_dust:14,enchant_weapon:2})),
  chapter('sun',34,'第三章・飛船直上黑曜太陽神殿','空路穿過火山灰，借鐵匠之手試煉兵刃。鍛造黑曜秘銀裝備，再挑戰太陽階梯的守門首領。',[
    voyage('搭煉金秘術飛船抵達 101 捷豹林道','airship',worldMapId(101)),
    goal('成功強化一件裝備，體驗安定值','enchant',npc('smith')),
    goal('鍛造一件 T4 黑曜秘銀裝備','forge',npc('smith',worldMapId(101)),{tier:4}),
    kill('挑戰黑曜火山地圖首領',worldMapId(105),MAP_BOSS),
    kill('擊敗 150 焚天羽蛇炎龍',worldMapId(150),REGION_BOSS),
  ],spoils(125000,6200,{enchant_dust:24,enchant_armor_blessed:1})),
  chapter('pantheon',48,'終章・萬神終焉與神話覺醒','進入冥界禁區。與其他參戰者一同挑戰輪替神明，以討伐所得鍛成自己的神話兵裝。',[
    goal('踏入 151 深淵海溝・塞壬暗礁','visit',field(visitAbyss),{zone:visitAbyss}),
    kill('在 200 萬神終焉祭壇貢獻一次世界首領討伐',worldMapId(200),WORLD_BOSS),
    goal('在城鎮鐵匠鍛造一件 T6 神話裝備','mythic',npc('smith')),
  ],spoils(490000,12500,{quest_gold_medal:2,quest_powder_cache:2,enchant_ancient_ward:1},{title:'萬神遠征者'})),
];

const weeklyQuests=[
  {id:'world',min:45,title:'萬神討伐令',story:'在終焉祭壇造成傷害、承受傷害或為討伐隊治療，並見證世界首領倒下。',
    steps:[mainQuests[4].steps[1]],reward:spoils(200000,1600,{quest_gold_medal:1,quest_powder_cache:2})},
  {id:'trials',min:10,title:'試煉征服',story:'完成古文明試煉塔三層挑戰。',
    steps:[goal('通過三次古文明試煉塔挑戰','trial',{zone:capitalId,trial:true},{},3)],
    reward:spoils(80000,2400,{quest_gold_medal:1,quest_powder_cache:1,quest_ward_fragment:3})},
  {id:'overlords',min:18,title:'四境逐王',story:'追蹤四位文明霸主的刷新情報，累積擊倒三位地區首領。',
    steps:[kill('擊殺地區首領',null,REGION_BOSS,3)],reward:spoils(115000,2000,{quest_gold_medal:1,quest_powder_cache:1,quest_ward_fragment:4})},
].map(quest=>({...quest,group:'weekly'}));

const sides=Object.fromEntries(Array.from({length:worldMapCount},(_,index)=>{
  const n=index+1,zone=worldMapId(n),ecology=ZoneSpawnRegistry[zone];
  const block=legacyContentBlocks[Math.floor(index/50)],level=Math.min(block.max,block.min+Math.floor((block.max-block.min)*(index%50)/49));
  const puzzle=n===120,elite=n%3===0,pursuit=n%3===1;
  const species=elite?ecology.elite:ecology.normal[index%3];
  const id='echo-'+n;
  const steps=[puzzle?goal('在瑪雅星象台依「晨星、正午、日落」轉動石環','puzzle',{zone,landmark:true},{id}):
    elite||pursuit?kill('追獵 '+species.name,zone,elite?ELITE:NORMAL,elite?1:4,species.id):
      goal('踏查地圖標誌並拓印地方圖紋','survey',{zone,landmark:true},{id})];
  const title=puzzle?'羽蛇石環的三刻':elite?'傳說狩獵・'+species.name:pursuit?'聚落追獵・'+species.name:'古碑踏查・'+String(n).padStart(3,'0');
  const story=puzzle?'石環按時間轉動。晨星引路，日輪居中，羽蛇護送夕陽落幕。':
    elite?'遠征隊手記記下了附近精英的活動範圍。將牠擊倒，舊手記才會顯影。':
      pursuit?'追查附近聚落的襲擊痕跡，沿著住民指認的足跡阻止下一次騷擾。':'尋找地圖標誌，在古碑旁拓印這片土地留下的紋樣。';
  return [id,{id,zone,group:'side',title,story,steps,reward:spoils(250+level**2*11,90+level*14,{[page(index)]:1+Number(elite||puzzle)},
    {title:puzzle?'羽蛇觀星者':block.name.split('・')[0]+(elite?'傳說獵手':pursuit?'巡境者':'拓印師')})}];
}));
sides.scout={id:'scout',group:'side',title:'盲潮中的求救',story:'等候野外受傷遠征軍出現，取出一瓶紅水救治。',
  steps:[goal('消耗一瓶紅水救援受傷的遠征軍','rescue',{scout:true})],
  reward:spoils(1900,260,{[page(18)]:2},{title:'遠征援手'})};

export const questGroups={main:'主線遠征',daily:'每日懸賞',side:'奇遇支線',weekly:'每週挑戰'};
export function questCalendar(now){
  const day=adventureDay(now/1000);
  return {day:day*dayMs,week:(day-((day+3)%7+7)%7)*dayMs};
}
function bandFor(level){
  return Math.max(0,legacyContentBlocks.findLastIndex(block=>level>=block.min));
}
function dailyQuests(at,band){
  const day=at/dayMs, seed=Math.imul(day^0x451c7,0x9e3779b1)>>>0, block=legacyContentBlocks[band], offset=seed%10;
  const zone=worldMapId(block.first+(offset*7)%50), bossMap=block.first+(offset+1)*5-1;
  const bossZone=worldMapId(bossMap===15?firstCampaignBossMap:bossMap);
  const materials=[block.resources[offset%block.resources.length],block.resources[(offset+1)%block.resources.length]];
  const labor=[
    goal('通關一層古文明試煉塔','trial',{zone:capitalId,trial:true}),
    kill('擊敗地圖精英',zone,ELITE),
    goal('擊退伏兵並護送馬車或帆船抵達終點','escort',{transport:true}),
  ];
  return [
    {id:'patrol',title:'野外討伐令',story:'清查附近棲地，讓商隊能重返驛路。',
      steps:[kill('擊殺一般怪物',zone,NORMAL,8+offset)],reward:spoils(310+band*1200,130+band*100,{enchant_dust:2+band})},
    {id:'threat',title:'優先消滅威脅',story:'懸賞告示板已標出本日首要威脅。',
      steps:[(seed>>>8)%3===0?kill('擊敗指定地圖首領',bossZone,MAP_BOSS):kill('擊殺指定地圖精英',zone,ELITE,1+offset%2)],
      reward:spoils(650+band*2400,190+band*180,{enchant_dust:3+band})},
    ...materials.map((item,index)=>({id:'supply-'+index,title:'古文明素材徵集 '+(index?'乙':'甲'),
      story:'選取素材產地可導航。完成後，領取獎勵時會繳交背包內指定的怪物掉落素材。',
      steps:[goal('繳交怪物素材','material',field(zone),{item},2+offset%3)],
      reward:spoils(180+band*400,75+band*90,{academy_rune:1,[page(offset+band*6+index)]:1})})),
    {id:'commission',title:'遠征委任',story:'挑戰試煉、討伐精英或保護商路，領取裝備研發材料。',
      steps:[labor[(seed>>>16)%3]],reward:spoils(500+band*800,200,
        {enchant_dust:4+band,academy_rune:1})},
  ].map(quest=>({...quest,group:'daily'}));
}

const sideId=id=>Object.hasOwn(sides,id);
const bounded=(value,max)=>Number.isSafeInteger(value)?Math.min(max,Math.max(0,value)):0;
const clockKey=value=>Number.isSafeInteger(value)&&value%dayMs===0?value:undefined;
function period(raw,stamp,definitions){
  if(clockKey(raw?.at)!==stamp)return {at:stamp,rows:{}};
  return {at:stamp,rows:Object.fromEntries(definitions.flatMap(quest=>{
    const row=raw.rows?.[quest.id];
    return row&&Object.hasOwn(raw.rows,quest.id)?[[quest.id,{count:row.claimed===true?quest.steps[0].count:
      bounded(row.count,quest.steps[0].count),claimed:row.claimed===true}]]:[];
  }))};
}
function cleanCampaign(raw){
  const next=Math.max(1,bounded(raw?.next,numberedCampaign.length+1));
  const quest=numberedCampaign[next-1];
  let reached=true;
  const marks=quest?.steps.map((step,i)=>{
    const value=reached?bounded(raw?.marks?.[i],step.count):0;
    reached=value===step.count;
    return value;
  })??[];
  return {next,marks};
}

export function completedCampaignQuest(state){
  const campaign=state.campaign;
  const quest=numberedCampaign[campaign.next-1];
  return quest&&quest.steps.every((step,i)=>campaign.marks[i]>=step.count)?quest:null;
}

function completeCampaign(state,quest){
  const tracked=state.tracked==='main/'+quest.id?null:state.tracked;
  return {...state,tracked,campaign:{next:quest.number+1,marks:[]}};
}

export function cleanQuestState(raw,now,level=1,{legacy=false}={}){
  const {day,week}=questCalendar(now);
  const band=raw?.daily?.at===day?bounded(raw.daily.band,3):bandFor(level);
  const first=raw?bounded(raw.main?.first,mainQuests.length-1):legacy?Math.max(0,mainQuests.findLastIndex(quest=>level>=quest.min)):0;
  const next=raw?Math.max(first,bounded(raw.main?.next,mainQuests.length)):first;
  const marks=Object.fromEntries(mainQuests.flatMap(quest=>quest.steps.flatMap(({count},i)=>{
    const key=quest.id+'/'+i, value=bounded(raw?.main?.marks?.[key],count);
    return value?[[key,value]]:[];
  })));
  const sideRows=Object.fromEntries(Object.entries(raw?.sides??{}).filter(([id,row])=>sideId(id)&&row&&typeof row==='object')
    .map(([id,row])=>[id,{count:row.claimed===true?sides[id].steps[0].count:bounded(row.count,sides[id].steps[0].count),claimed:row.claimed===true}]));
  const discoveries=Array.isArray(raw?.seen)?[...new Set(raw.seen.filter(id=>sideId(id)&&id!=='scout'))]:[];
  const tracked=raw?.tracked==='weekly/siege'?'weekly/trials':raw?.tracked;
  const weekly=raw?.weekly;
  const oldSiege=weekly?.rows?.siege;
  const updatedWeek=oldSiege&&!weekly.rows.trials?{...weekly,rows:{...weekly.rows,
    trials:{count:oldSiege.count>0?3:0,claimed:oldSiege.claimed===true}}}:weekly;
  return {main:{first,next,marks},campaign:cleanCampaign(raw?.campaign),daily:{...period(raw?.daily,day,dailyQuests(day,band)),band},
    weekly:period(updatedWeek,week,weeklyQuests),sides:sideRows,seen:discoveries,
    tracked:typeof tracked==='string'&&/^(main|daily|side|weekly)\/[a-z0-9-]{1,30}$/u.test(tracked)?tracked:null};
}

export function questArrivalAction({event,route={}}){
  if(route.trial)return 'trial';
  if(route.ancient)return 'ancient';
  if(route.openBag)return 'bag';
  if(route.scout||route.scoutId||route.npcId)return 'npc';
  if(route.landmark)return 'landmark';
  if(route.transport||route.vehicle)return 'transport';
  if([MAP_BOSS,REGION_BOSS,WORLD_BOSS].includes(route.tier))return 'boss';
  if(route.tier||event==='material')return 'hunt';
  return 'visit';
}

export function questEventMatches(step,event){
  if(step.event!==event.type)return false;
  return Object.entries(step.match).every(([key,wanted])=>key==='speciesIds'?wanted.includes(event.species):event[key]===wanted);
}

export function advanceQuestEvent(raw,event,now,level){
  const state=cleanQuestState(raw,now,level);
  let changed=false;
  if(event.type==='visit'){
    const id='echo-'+worldNumber(event.zone);
    if(sideId(id)&&!state.seen.includes(id)){state.seen.push(id);changed=true;}
  }
  if(event.type==='rescue'&&!state.sides.scout){state.sides.scout={count:0,claimed:false};changed=true;}
  const amount=bounded(event.amount??1,200);
  const advance=(step,before)=>questEventMatches(step,event)?Math.min(step.count,amount+before):before;
  const campaign=numberedCampaign[state.campaign.next-1];
  const index=campaign?.steps.findIndex((step,i)=>state.campaign.marks[i]<step.count)??-1;
  if(index>=0){
    const before=state.campaign.marks[index], after=advance(campaign.steps[index],before);
    if(after>before){state.campaign.marks[index]=after;changed=true;}
  }
  for(const quest of mainQuests.slice(state.main.next)){
    quest.steps.forEach((step,i)=>{
      const key=quest.id+'/'+i,before=state.main.marks[key]??0,after=advance(step,before);
      if(after>before){state.main.marks[key]=after;changed=true;}
    });
  }
  for(const [definitions,rows] of [[dailyQuests(state.daily.at,state.daily.band),state.daily.rows],
    [weeklyQuests,state.weekly.rows],[Object.keys(state.sides).map(id=>sides[id]),state.sides]]){
    for(const quest of definitions){
      const row=rows[quest.id];
      if(!row||row.claimed)continue;
      const after=advance(quest.steps[0],row.count);
      if(after>row.count){row.count=after;changed=true;}
    }
  }
  return changed?state:raw;
}

function existingMainProgress(step,context){
  const {ancient,bag=[],bagSlots=25,learned={},passiveIds=[],towerFloor=0,research={}}=context;
  switch(step.event){
    case 'bag': return Math.max(0,bagSlots-25);
    case 'ancient': return Number(Boolean(ancient?.hero));
    case 'passive': return Number(passiveIds.some(id=>learned[id]?.rank>0));
    case 'trial': return Number(towerFloor>0);
    case 'researchComplete': return Number(Object.values(research).some(rank=>rank>0));
    case 'silver': return Number(bag.some(item=>item.weaponMaterial==='silver'));
    default: return 0;
  }
}

export function questRows(state,group,context={}){
  const indexed=group==='main'?mainQuests:group==='daily'?dailyQuests(state.daily.at,state.daily.band):
    group==='weekly'?weeklyQuests:Object.values(sides).filter(quest=>quest.id==='scout'||state.seen.includes(quest.id)||state.sides[quest.id]);
  const rows=indexed.map((quest,index)=>{
    const main=group==='main', row=(group==='side'?state.sides:state[group]?.rows)?.[quest.id];
    const skipped=main&&index<state.main.first;
    const claimed=main?index<state.main.next:row?.claimed===true;
    const locked=main?index>state.main.next||(context.level??1)<quest.min:
      group==='weekly'&&(context.level??1)<quest.min;
    const accepted=main?!locked&&!claimed:Boolean(row)&&!claimed;
    const steps=quest.steps.map((step,i)=>{
      const stock=step.event==='material'?context.count?.(step.match.item)??0:0;
      const count=main?Math.max(state.main.marks[quest.id+'/'+i]??0,existingMainProgress(step,context)):Math.max(row?.count??0,stock);
      return {...step,index:i,done:claimed?step.count:Math.min(step.count,count)};
    });
    return {...quest,key:group+'/'+quest.id,skipped,claimed,locked,accepted,steps,
      ready:accepted&&steps.every(step=>step.done>=step.count)};
  });
  if(group==='main')rows.push(...numberedCampaign.map(quest=>{
    const accepted=quest.number===state.campaign.next;
    const claimed=quest.number<state.campaign.next;
    const steps=quest.steps.map((step,index)=>({...step,index,done:claimed?step.count:accepted?state.campaign.marks[index]??0:0}));
    return {...quest,key:'main/'+quest.id,accepted,claimed,locked:quest.number>state.campaign.next,steps,
      ready:accepted&&steps.every(step=>step.done>=step.count)};
  }));
  return rows;
}

export function questCommand(state,action,key,context){
  const [group]=key.split('/');
  if(!Object.hasOwn(questGroups,group))return {status:'invalid'};
  const quest=questRows(state,group,context).find(row=>row.key===key);
  if(!quest)return {status:'invalid'};
  if(action==='track'){
    if(!quest.accepted)return {status:'locked'};
    return {status:'success',state:{...state,tracked:key},quest};
  }
  if(action==='accept'){
    if(quest.locked||quest.claimed||quest.accepted||group==='main')return {status:'locked'};
    if(group==='daily'&&!context.board)return {status:'board'};
    if(group==='side'&&quest.zone!==undefined&&quest.zone!==context.zone)return {status:'place'};
  }else if(action!=='claim'||!quest.ready)return {status:'locked'};
  const claiming=action==='claim', row={count:claiming?quest.steps[0].count:0,claimed:claiming};
  let next={...state,tracked:claiming?(state.tracked===key?null:state.tracked):key};
  if(quest.number)next=completeCampaign(next,quest);
  else if(group==='main')next={...next,main:{...state.main,next:state.main.next+1}};
  else if(group==='side')next={...next,sides:{...state.sides,[quest.id]:row}};
  else next={...next,[group]:{...state[group],rows:{...state[group].rows,[quest.id]:row}}};
  return {status:'success',state:next,quest};
}

export function questTitles(state){
  const campaign=mainQuests.slice(state.main.first,state.main.next).map(quest=>quest.reward.title).filter(Boolean);
  const numbered=numberedCampaign.slice(0,state.campaign.next-1).map(quest=>quest.reward.title).filter(Boolean);
  return [...new Set([...campaign,...numbered,...Object.keys(state.sides).filter(id=>state.sides[id].claimed).map(id=>sides[id].reward.title)])];
}
