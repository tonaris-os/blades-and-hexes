export const releaseVersion='1.0.0';
const hour=3_600_000, minute=60_000;
export const vitalityCap=120;
export const vitalityBonus=.30;
export const penitence=Object.freeze({cost:1500,alignment:2500});
export const pantheonPrayer=Object.freeze({vitality:20,cooldown:24*hour});
export const trainingPityLimit=40;

export function cleanAlignment(value){
  return Number.isFinite(value)?Math.min(32767,Math.max(-32768,Math.trunc(value))):0;
}

export function alignmentStatus(value,purpleUntil=0,now=Date.now()){
  if(value<0)return {id:'chaotic',label:'紅名',color:`hsl(2 100% ${Math.round(65+35*value/32768)}%)`};
  if(purpleUntil>now)return {id:'aggressor',label:'紫名',color:'#d78aff'};
  if(value>=10000)return {id:'lawful',label:'藍名',color:'#8bcaff'};
  return {id:'neutral',label:'白名',color:'#fff3d9'};
}

export const monsterAlignment={NORMAL:10,ELITE:35,MAP_BOSS:75,REGION_BOSS:110,WORLD_BOSS:150};

export function aggression(attacker,target,now,{safe=false,arena=false}={}){
  if(safe||arena||target.alignment<0||target.purpleUntil>now)return attacker;
  return {...attacker,purpleUntil:Math.max(attacker.purpleUntil??0,now+30_000)};
}

export function playerKillPenalty(attacker,target,{arena=false}={}){
  if(arena||target.alignment<0)return attacker;
  const difference=Math.max(0,(attacker.level??1)-(target.level??1));
  return {...attacker,alignment:cleanAlignment(attacker.alignment-Math.min(8000,3000+difference*500))};
}

export function cleanHardRules(input,now){
  const integer=(value,min,max,fallback)=>Number.isSafeInteger(value)?Math.max(min,Math.min(max,value)):fallback;
  const stamp=value=>integer(value,0,now,now);
  return {
    alignment:cleanAlignment(input?.alignment),
    purpleUntil:integer(input?.purpleUntil,0,now+30_000,0),
    vitality:integer(input?.vitality,0,vitalityCap,vitalityCap),
    vitalityAt:stamp(input?.vitalityAt),
    dailyVitalityAt:stamp(input?.dailyVitalityAt),
    pantheonPrayerAt:integer(input?.pantheonPrayerAt,0,now,0),
    restMs:integer(input?.restMs,0,5*minute-1,0),
    resting:input?.resting===true,
    offlineAt:stamp(input?.offlineAt),
    trainingPity:integer(input?.trainingPity,0,trainingPityLimit-1,0),
    achievements:Object.fromEntries(['kills','bosses','deaths','offlineClaims','penitences']
      .flatMap(key=>Number.isSafeInteger(input?.achievements?.[key])&&input.achievements[key]>0?[[key,input.achievements[key]]]:[])),
  };
}

export function incrementAchievement(record,key){
  return {...record,achievements:{...record.achievements,[key]:(record.achievements[key]??0)+1}};
}

export function replenishVitality(record,now,safe){
  const elapsed=Math.max(0,now-record.vitalityAt);
  const interval=5*minute, day=24*hour;
  const rest=(record.restMs??0)+(record.resting?elapsed:0);
  const dailyAt=record.dailyVitalityAt??record.vitalityAt;
  const days=Math.floor(Math.max(0,now-dailyAt)/day);
  return {...record,vitality:Math.min(vitalityCap,record.vitality+Math.floor(rest/interval)+days*60),
    vitalityAt:now,dailyVitalityAt:dailyAt+days*day,restMs:rest%interval,resting:safe};
}

export function deathConsequence(alignment){
  if(alignment<0)return {xp:.05,dropChance:.85,materialOnly:false,maxDrops:3};
  if(alignment>=10000)return {xp:.01,dropChance:.03,materialOnly:true,maxDrops:1};
  return {xp:.03,dropChance:.12,materialOnly:true,maxDrops:1};
}

export function offlineRewards(elapsed,{safe,level,killRate,experience,coin,material}){
  const minutes=Math.floor(Math.min(8*hour,Math.max(0,elapsed))/minute);
  if(safe||minutes<5)return {minutes,kills:0,xp:0,gold:0,material:0};
  const kills=Math.floor(minutes*Math.max(0,killRate)*.40);
  return {minutes,kills,xp:Math.floor(kills*experience),gold:Math.floor(kills*coin),
    material:level>=1?Math.floor(kills*material):0};
}
