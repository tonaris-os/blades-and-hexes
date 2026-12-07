export const soldierMedals=Object.freeze([
  {name:'青銅勇氣勳章',merit:5,coins:45,loyalty:15},
  {name:'白銀百戰勳章',merit:14,coins:110,loyalty:22},
  {name:'黃金統帥勳章',merit:28,coins:240,loyalty:30},
]);
const bounded=(value,max,fallback=0)=>Number.isSafeInteger(value)?Math.max(0,Math.min(max,value)):fallback;
export function cleanSoldierHonor(row){
  return {loyalty:bounded(row.loyalty,100,70),medal:bounded(row.medal,3),merit:bounded(row.merit,1e6),
    decoratedAt:bounded(row.decoratedAt,Number.MAX_SAFE_INTEGER),lastHonorAt:bounded(row.lastHonorAt,Number.MAX_SAFE_INTEGER)};
}
export function soldierFactors(unit){
  const trained=1+(unit.medal??0)*.025;
  const loyalty=unit.loyalty??70;
  return {health:trained*(loyalty>=85?1.12:1),attack:trained*(loyalty>=85?1.12:loyalty<40?.85:1),
    defense:trained*(loyalty>=85?1.12:loyalty<40?.85:1),critical:loyalty>=85?.05:0};
}
export function changeSoldierLoyalty(unit,amount){
  if(unit.loyalty!==undefined)unit.loyalty=Math.max(0,Math.min(100,unit.loyalty+amount));
}
export function earnSoldierMerit(unit,amount){
  if(unit.loyalty!==undefined)unit.merit=Math.min(1e6,(unit.merit??0)+amount);
}
export function tickSoldierLoyalty(unit,fed,stamp){
  if(unit.loyalty===undefined)return;
  if(!unit.lastHonorAt){unit.lastHonorAt=stamp;unit.decoratedAt||=stamp;return;}
  const periods=Math.floor((stamp-unit.lastHonorAt)/600);
  if(periods<1)return;
  const neglected=stamp-(unit.decoratedAt||unit.lastHonorAt)>=48*3600;
  changeSoldierLoyalty(unit,(fed?1:-3)*periods-(neglected?2*periods:0));
  unit.lastHonorAt+=periods*600;
}
export function soldierDeserts(unit,maximum,stamp){
  return (unit.loyalty??70)<40&&unit.hp>0&&unit.hp<=maximum*.24&&(unit.id*113+stamp*37)%100<18;
}
export function conferSoldierMedal(unit,wallet,stamp){
  const award=soldierMedals[unit.medal??0];
  if(!award||(unit.merit??0)<award.merit)return {status:'merit'};
  if(wallet<award.coins)return {status:'funds'};
  unit.medal=(unit.medal??0)+1;unit.merit-=award.merit;unit.decoratedAt=stamp;
  changeSoldierLoyalty(unit,award.loyalty);
  return {status:'success',award};
}
