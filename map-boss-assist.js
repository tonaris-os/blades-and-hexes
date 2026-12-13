import { monsterPulseStrike,strikeCovers,spreadRadius } from './map-combat.js';
import { immovableMonster,monsterTier,MonsterTier } from './map-monster-tiers.js';
import { canStep } from './map-path.js';
import { skillConditions } from './map-skill-conditions.js';
import { skillSlotCount } from './map-skill-loadout.js';

export const bossAssistTarget=mob=>Boolean(mob?.hp&&!mob.ai?.returning&&!mob.trainingDummy&&immovableMonster(mob));
export function autoHuntBoss(mob,enabled){
  const tier=monsterTier(mob);
  return enabled&&bossAssistTarget(mob)&&(tier===MonsterTier.MAP_BOSS||tier===MonsterTier.REGION_BOSS);
}
export const bossMechanicTarget=(boss,units)=>units.find(mob=>mob.master===boss&&mob.hp&&!mob.ai?.returning&&mob.bossMechanic==='totem')??
  units.find(mob=>mob.master===boss&&mob.hp&&!mob.ai?.returning&&mob.bossMechanic==='illusion')??boss;
export const bossNoticeRange=11;
export const bossConfirmRange=17;
const travelSteps=[[-1,0],[0,-1],[1,0],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]];
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

export function bossDangerWindows(casts,hazards,now,{includeBasic=false,fieldOnly=false}={}){
  const until=now+3500, windows=[];
  const add=(cast,time)=>{if(time>=now&&time<=until)windows.push({cast,time});};
  for(const cast of casts){
    const field=cast.move.ecologyTelegraph||cast.kind?.startsWith('ecology')&&cast.bar;
    if((!cast.bar&&!(includeBasic&&cast.kind==='melee'))||cast.cancelled||fieldOnly&&!field||
      !field&&!cast.afterDeath&&!bossAssistTarget(cast.mob))continue;
    if(cast.move.pulses){
      for(let i=cast.pulsesDone??0;i<cast.move.pulses;i++)
        add(monsterPulseStrike(cast,i),cast.hitAt+i*cast.move.pulseInterval);
    }else if(!cast.hit)add(cast,cast.hitAt);
  }
  for(const hazard of hazards){
    if(fieldOnly&&!hazard.move.ecologyTelegraph||!bossAssistTarget(hazard.mob)&&!hazard.move.ecologyTelegraph||!(hazard.interval>0))continue;
    for(let time=Math.max(hazard.next,now);time<=Math.min(hazard.ends,until);time+=hazard.interval){
      const cast=hazard.move.spread?{...hazard,move:{...hazard.move,size:spreadRadius(hazard,time)}}:hazard;
      add(cast,time);
    }
  }
  return windows.sort((a,b)=>a.time-b.time);
}

function dangerAt(cast,point,radius){
  return !cast.shelters?.some(place=>gap(place,point)<=cast.move.shelter-.12)&&strikeCovers(cast,point,radius);
}

// Estimate the position at each actual impact, including crossing a red area before it resolves.
function pointAtDistance(origin,route,distance){
  let from=origin;
  for(const to of route){
    const length=gap(from,to);
    if(length>distance){
      const t=distance/length;
      return {x:from.x+(to.x-from.x)*t,y:from.y+(to.y-from.y)*t};
    }
    distance-=length;
    from=to;
  }
  return from;
}

export function threatenedOnRoute(windows,origin,route,now,speed,radius){
  return windows.filter(({cast,time})=>dangerAt(cast,pointAtDistance(origin,route,Math.max(0,time-now)*speed),radius));
}

export function nextBossHitDamage(windows,origin,route,now,speed,forecast){
  let impactTime=null, damage=0;
  for(const {cast,time} of windows){
    if(impactTime!==null&&time!==impactTime)break;
    const point=pointAtDistance(origin,route,Math.max(0,time-now)*speed);
    const hit=forecast(cast,point,time);
    if(hit>0){impactTime=time;damage+=hit;}
  }
  return damage;
}

export function bossDodgeRoute({layout,origin,start,now,speed,radius,windows,boss,canEnter}){
  const initial=gap(origin,start)>.001?[start]:[];
  const initialDanger=threatenedOnRoute(windows,origin,initial,now,speed,radius).length;
  if(!initialDanger||speed<=0)return null;
  const queue=[{point:start,route:[],distance:gap(origin,start)}];
  const visited=new Set([start.x+','+start.y]);
  let escape=null, best=Infinity;
  for(let index=0;index<queue.length&&index<175;index++){
    const {point,route,distance}=queue[index];
    if(route.length){
      const hits=threatenedOnRoute(windows,origin,[...initial,...route],now,speed,radius).length;
      const score=hits*100+distance+gap(point,boss)*.18;
      if(hits<initialDanger&&score<best){best=score;escape=route;}
    }
    if(route.length>=7||best<100&&distance>best)continue;
    for(const [dx,dy] of travelSteps){
      const next={x:point.x+dx,y:point.y+dy},id=next.x+','+next.y;
      if(visited.has(id)||!canEnter(next)||!canStep(layout,point.x,point.y,next.x,next.y))continue;
      if(dx&&dy&&(!canEnter({x:next.x,y:point.y})||!canEnter({x:point.x,y:next.y})))continue;
      visited.add(id);
      queue.push({point:next,route:[...route,next],distance:distance+Math.hypot(dx,dy)});
    }
  }
  return escape;
}

export function bossInterruptTiming(skills,slot,skill,hero,boss,now){
  const cast=boss?.cast;
  if(!skill||cast?.bar!=='spell'||cast.hit||cast.cancelled||cast.hitAt<=now||
    !(skills.canBreakCast?.(skill,boss)??skillConditions(skill).some(effect=>effect.type==='silence')))return null;
  const timing=skills.assistTiming(slot,hero,boss,now);
  return timing&&now+(timing.interruptContact??timing.contact)+65<cast.hitAt?timing:null;
}

export function bossInterruptSlots(skills,loadout,enabled,hero,boss,now){
  return loadout.slice(0,skillSlotCount).flatMap((skill,slot)=>{
    if(!skill||!enabled(skill.id))return [];
    const timing=bossInterruptTiming(skills,slot,skill,hero,boss,now);
    return timing?[{slot,contact:timing.interruptContact??timing.contact}]:[];
  }).sort((a,b)=>a.contact-b.contact).map(option=>option.slot);
}

export function bossBurstScore(skills,slot,hero,boss,now){
  const remaining=boss.poiseBrokenUntil-now;
  if(!(remaining>0))return 0;
  const timing=skills.assistTiming(slot,hero,boss,now);
  if(!timing||timing.contact+50>=remaining)return 0;
  const {spec,contact,interval}=timing, hits=spec.hits??1;
  const inside=Math.min(hits,1+Math.floor((remaining-contact-50)/interval));
  return (spec.power??0)*(spec.markedBonus??1)*inside/hits;
}
