import { villageDay } from './map-village-economy.js';

const dayMs=86_400_000;
export const eventDay=now=>villageDay(now/1000);
export const legendaryChoiceBox='handover_legendary_choice';
const nonnegative=(n,max=100)=>Number.isSafeInteger(n)?Math.max(0,Math.min(max,n)):0;
const ids=(raw,allowed)=>allowed.filter(id=>Array.isArray(raw)&&raw.includes(id));
const goal=(id,label,count)=>({id,label,count});
const reward=(gold,items)=>({gold,items});
const dust=(count,items={})=>({enchant_dust:count,...items});
export const activityChests=[
  {id:25,reward:reward(0,dust(8))},
  {id:50,reward:reward(0,dust(15,{research_hourglass:1}))},
  {id:75,reward:reward(0,dust(25,{quest_ward_fragment:2}))},
  {id:100,reward:reward(0,dust(40,{research_hourglass:2,quest_ward_fragment:3}))},
];
export const expeditionDays=[
  {id:1,goals:[goal('kill','野外擊殺',8),goal('daily','完成每日任務',1)],reward:reward(300,dust(6))},
  {id:2,goals:[goal('elite','擊殺精英',2),goal('enchant','成功強化',1)],reward:reward(600,dust(8))},
  {id:3,goals:[goal('kill','野外擊殺',25),goal('harvest','村民資源入庫',25)],reward:reward(900,dust(10,{research_hourglass:1}))},
  {id:4,goals:[goal('daily','完成每日任務',2),goal('elite','擊殺精英',4)],reward:reward(1200,dust(12,{quest_ward_fragment:1}))},
  {id:5,goals:[goal('enchant','成功強化',3),goal('harvest','村民資源入庫',80)],reward:reward(1800,dust(18,{research_hourglass:1}))},
  {id:6,goals:[goal('tower','試煉塔最高通關',10),goal('elite','擊殺精英',6)],reward:reward(2400,dust(24,{quest_ward_fragment:2}))},
  {id:7,goals:[goal('kill','野外擊殺',60),goal('power','達到戰力 CP',5000)],reward:reward(3500,{[legendaryChoiceBox]:1,mythic_shard:3})},
];
export const powerMilestones=[
  {id:5000,title:'初露鋒芒',gold:1000},{id:15000,title:'群島先鋒',gold:4000},{id:30000,title:'萬國破陣者',gold:12000},
  {id:60000,title:'古文明征服者',gold:30000},{id:100000,title:'萬神之巔',gold:75000},
];
const powerIds=powerMilestones.map(row=>row.id);
const dynamicGoals=new Set(['tower','power']);

export function cleanHandoverEvents(raw,now){
  const day=eventDay(now);
  const startedAt=Number.isSafeInteger(raw?.startedAt)&&raw.startedAt>=0?Math.min(raw.startedAt,now):now;
  const active=raw?.daily?.at===day?raw.daily:null;
  return {startedAt,daily:{at:day,points:nonnegative(active?.points),harvestRemainder:nonnegative(active?.harvestRemainder,4),
    claimed:ids(active?.claimed,activityChests.map(row=>row.id))},
    celebration:{claimed:ids(raw?.celebration?.claimed,expeditionDays.map(row=>row.id)),days:expeditionDays.map((row,index)=>
      Object.fromEntries(row.goals.filter(step=>!dynamicGoals.has(step.id)).map(step=>
        [step.id,nonnegative(raw?.celebration?.days?.[index]?.[step.id],step.count)])))},
    power:{reached:nonnegative(raw?.power?.reached,100000),claimed:ids(raw?.power?.claimed,powerIds)}};
}

const openDay=(events,now)=>Math.max(1,Math.min(7,eventDay(now)-eventDay(events.startedAt)+1));
export const handoverPowerTier=power=>powerIds.findLast(id=>power>=id)??0;

export function advanceHandover(raw,type,now,amount=1){
  const next=cleanHandoverEvents(raw,now);
  if(type==='power'){
    const reached=handoverPowerTier(amount);
    if(reached<=next.power.reached)return raw;
    next.power.reached=reached;
    return next;
  }
  if(!['kill','daily','elite','enchant','harvest'].includes(type)||!Number.isSafeInteger(amount)||amount<=0)return raw;
  const daily=next.daily;
  let points={daily:25,elite:5,enchant:10}[type]??0, progress=false;
  if(type==='harvest'&&daily.points<100){
    const harvest=daily.harvestRemainder+amount;
    daily.harvestRemainder=harvest%5;
    points=Math.floor(harvest/5);
    progress=true;
  }
  if(points&&daily.points<100){daily.points=Math.min(100,daily.points+points* (type==='harvest'?1:amount));progress=true;}
  for(const row of expeditionDays.slice(0,openDay(next,now))){
    if(next.celebration.claimed.includes(row.id))continue;
    const recorded=next.celebration.days[row.id-1];
    for(const step of row.goals){
      if(step.id!==type&&!(type==='elite'&&step.id==='kill'))continue;
      const count=Math.min(step.count,recorded[step.id]+amount);
      if(count!==recorded[step.id]){recorded[step.id]=count;progress=true;}
    }
  }
  return progress?next:raw;
}

export function handoverView(raw,now,{tower=0,power=0}={}){
  const state=cleanHandoverEvents(raw,now), day=openDay(state,now);
  return {state,day,
    activity:activityChests.map(row=>({...row,ready:state.daily.points>=row.id,claimed:state.daily.claimed.includes(row.id)})),
    celebration:expeditionDays.map(row=>{
      const goals=row.goals.map(step=>({...step,done:step.id==='tower'?tower:step.id==='power'?Math.max(power,state.power.reached):
        state.celebration.days[row.id-1][step.id]}));
      return {...row,goals,locked:row.id>day,ready:row.id<=day&&goals.every(step=>step.done>=step.count),claimed:state.celebration.claimed.includes(row.id)};
    }),
    power:powerMilestones.map(row=>({...row,reward:reward(row.gold,{}),ready:Math.max(state.power.reached,power)>=row.id,
      claimed:state.power.claimed.includes(row.id)}))};
}

export function claimHandover(raw,group,id,now,context,expectedDay){
  const view=handoverView(raw,now,context);
  if(group==='activity'&&view.state.daily.at!==expectedDay)return {status:'expired'};
  const row=['activity','celebration','power'].includes(group)&&view[group].find(row=>row.id===id);
  if(!row||!row.ready)return {status:'locked'};
  if(row.claimed)return {status:'already'};
  const branch=group==='activity'?view.state.daily:view.state[group];
  branch.claimed.push(id);
  return {status:'success',state:view.state,reward:row.reward,title:row.title};
}

export const handoverTitles=raw=>powerMilestones.filter(row=>raw?.power?.claimed?.includes(row.id)).map(row=>row.title);

