import { chargeDamage,chargeEligible,chargeSpeed,charging,flamingSiege,formationMitigation,fortificationBonus,orderVillageCharge } from './map-village-tactics.js';
import { findPath,traceWalkable } from './map-path.js';
import { blacksmithAgeByLevel } from './map-equipment-system.js';
import { militaryResearchCost,militaryTechCap,militaryTechnology,villageDay,wagePerVillager } from './map-village-economy.js';
import { resourceNames,resourceNodes,villageAges,villageBuildings,villageCampaigns,villageCaps,
  villageCenter,villageFlag,villageOfflineHours,villageRaidInterval,villageSize,villageUnits,villageMilitaryCaps,militaryCapacityByBuilding } from './map-village-rts-data.js';
import { cleanSoldierHonor,soldierFactors,changeSoldierLoyalty,earnSoldierMerit,tickSoldierLoyalty,soldierDeserts,
  conferSoldierMedal } from './map-village-honor.js';
import { ancientHero,ancientLevel,ancientMaxHp,settleAncient } from './map-ancient-heroes.js';

const blank=()=>({food:0,wood:0,gold:0,stone:0});
const int=(n,min,max,fallback=min)=>Number.isSafeInteger(n)?Math.max(min,Math.min(n,max)):fallback;
const coord=n=>Number.isFinite(n)?Math.max(1,Math.min(villageSize-2,n)):60;
const pos=value=>({x:coord(value?.x),y:coord(value?.y)});
const tile=point=>({x:Math.round(point.x),y:Math.round(point.y)});
const key=(x,y)=>x+','+y;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const ready=building=>building.hp>0&&building.work<=0;
const own=(list,k)=>typeof k==='string'&&Object.hasOwn(list,k);
const armyMember=unit=>unit.kind!=='villager';
const bagResources=raw=>Object.fromEntries(Object.keys(resourceNames).map(id=>[id,int(raw?.[id],0,1_000_000_000)]));
const nearest=(items,at)=>items.reduce((best,next)=>!best||dist(at,next)<dist(at,best)?next:best,null);
const clockSeconds=stamp=>Math.max(0,Math.floor(stamp/1000));
const workerJobs=new Set(['idle','food','wood','gold','stone','build','repair']);
const militaryOrders=new Set(['patrol','hold','move','expedition']);
const buildingLimit=4000;
export const truceSeconds=12*3600, rationSeconds=120;
export const villageRaidCenterLevel=8;
export const villageRaidUnlockText='你的領地已邁入後帝王時代，強大的古文明魔物軍團開始覬覦你的財富，請確保巡邏士兵與箭塔防線充足！';
const logLimit=80, combatRecovery=6;
const logKinds=new Set(['resources','wages','tax','mint','market','visit','siege','honor']);
const huntKinds=['salvaged_iron','wisp_shard'];
export function logVillage(state,kind,text,at=state?.time){
  if(!state)return;
  (state.log??=[]).push({kind,text,at});
  if(state.log.length>logLimit)state.log.splice(0,state.log.length-logLimit);
}
export function villageSiegeProtection(state,stamp){
  if(!state)return 'gate';
  if(state.truceUntil>stamp)return 'truce';
  return state.age<1?'novice':null;
}
export function consumeVillageRations(state,troops){
  if(!state.resources.food||!troops){state.rationTicks=0;return state.resources.food>0;}
  const supply=(state.rationTicks??0)+troops;
  state.resources.food=Math.max(0,state.resources.food-Math.floor(supply/rationSeconds));
  state.rationTicks=state.resources.food?supply%rationSeconds:0;
  return state.resources.food>0;
}
export const villageMorale=fed=>fed?{attack:1.10,incoming:1/1.10}:{attack:.85,incoming:1};
export function recoverVillageTroop(unit,age,stamp,fed){
  const max=villageUnitStats(unit,age).hp;
  if(unit.hp>max)unit.hp=max;
  if(fed&&unit.hp>0&&stamp-(unit.combatAt??-Infinity)>=combatRecovery){
    if(unit.hp<max)unit.hp=Math.min(max,unit.hp+Math.max(2,Math.ceil(max*.045)));
  }
}

export function villageTerrain(x,y,enemy=false){
  if(x<1||y<1||x>=villageSize-1||y>=villageSize-1||(enemy?false:x<38&&Math.sin(y*.12)*4+x<30&&y>24&&y<103))return 'water';
  if(!enemy&&x>villageSize-17&&y<28&&((x*17+y*19)%11)<4)return 'rock';
  return 'land';
}
const makeBuilding=(id,kind,x,y,hp=villageBuildings[kind].hp,work=0)=>({id,kind,x,y,hp,work,queue:[]});
const makeUnit=(id,kind,x,y,level=1)=>({id,kind,x,y,level,hp:villageUnitStats({kind,level}).hp,
  ...(kind==='villager'?{job:'idle',mode:'to',work:0,cargo:0,target:0,node:null}:{order:'patrol',step:id%4,to:null,
    ...(villageUnits[kind].building==='enemy'?{}:cleanSoldierHonor({}))})});
function newVillage(time,seed){
  return {version:3,time,seq:2,age:0,seed,resources:blank(),resourceDay:villageDay(time),
    deposits:{},wageDay:villageDay(time),wageDebt:0,residentTax:0,rebuild:false,onboardingComplete:false,
    militaryTech:cleanMilitaryTech(),truceUntil:0,rationTicks:0,log:[],
    buildings:[makeBuilding(1,'center',villageCenter.x,villageCenter.y)],units:[makeUnit(2,'villager',60,65)],
    nextRaid:0,raidUnlockedAt:null,raidUnlockNoticePending:false,raid:null,wilds:[],nextWilds:time,
    huntLoot:{},campaign:null,victories:[],rewards:[],losses:0,lastEvent:null};
}
export function createVillage(now=Date.now(),random=Math.random){
  return newVillage(clockSeconds(now),Math.max(1,Math.floor(random()*0x7fffffff)));
}

function cleanUnits(raw,cap,take){
  if(!Array.isArray(raw))return [];
  return raw.filter(row=>row&&own(villageUnits,row.kind)&&take(row.kind)&&Number.isSafeInteger(row.id)&&row.id>0&&row.hp>0)
    .slice(0,cap).map(row=>{
      const {x,y}=pos(row),level=Object.hasOwn(militaryTechnology,villageUnits[row.kind].family)&&
        villageUnits[row.kind].building!=='enemy'?int(row.level,1,militaryTechCap):1;
      const unit=makeUnit(int(row.id,1,1e9),row.kind,x,y,level);
      unit.hp=int(row.hp,1,10000);
      if(row.kind==='villager'){
        unit.job=workerJobs.has(row.job)?row.job:'idle';
        unit.mode=['to','work','back'].includes(row.mode)?row.mode:'to';
        unit.work=int(row.work,unit.mode==='work'?1:0,20);unit.cargo=int(row.cargo,0,30);
        if(own(resourceNames,row.carryKind))unit.carryKind=row.carryKind;
        unit.target=int(row.target,0,1e9);
        unit.node=resourceNodes.some(node=>node.id===row.node)?row.node:null;
      }else{
        unit.order=militaryOrders.has(row.order)?row.order:'patrol';
        unit.step=int(row.step,0,3);unit.to=row.to?pos(row.to):null;
        for(const key of ['chargeHitAt','innateChargeAt','fracturedUntil'])
          if(Number.isSafeInteger(row[key])&&row[key]>=0)unit[key]=row[key];
        if(Number.isFinite(row.facingX)&&Number.isFinite(row.facingY)){
          unit.facingX=row.facingX;unit.facingY=row.facingY;
        }
        if(Number.isSafeInteger(row.combatAt)&&row.combatAt>=0)unit.combatAt=row.combatAt;
        if(unit.loyalty!==undefined)Object.assign(unit,cleanSoldierHonor(row));
        if(villageUnits[row.kind].building==='enemy'&&row.monsterLevel)unit.monsterLevel=int(row.monsterLevel,1,60);
        if(villageUnits[row.kind].building==='enemy'&&row.camp)unit.camp=pos(row.camp);
      }
      return unit;
    });
}

export function cleanVillage(raw,now=Date.now()){
  if(!raw||typeof raw!=='object')return null;
  const stamp=clockSeconds(now),time=int(raw.time,0,stamp,stamp);
  const data=newVillage(time,int(raw.seed,1,0x7fffffff,1));
  data.seq=int(raw.seq,2,1e9);
  data.age=int(raw.age,0,3);
  if(Number.isSafeInteger(raw.chargeAt)&&raw.chargeAt>=0&&raw.chargeAt<=time)data.chargeAt=raw.chargeAt;
  data.militaryTech=cleanMilitaryTech(raw.militaryTech);
  data.resourceDay=int(raw.resourceDay,0,villageDay(stamp),villageDay(time));
  data.wageDay=int(raw.wageDay,0,villageDay(stamp),villageDay(time));
  data.wageDebt=int(raw.wageDebt,0,1e9);
  data.residentTax=int(raw.residentTax,0,1e9);
  data.truceUntil=int(raw.truceUntil,0,stamp+truceSeconds);
  data.rationTicks=int(raw.rationTicks,0,rationSeconds-1);
  data.log=(Array.isArray(raw.log)?raw.log:[]).filter(row=>row&&logKinds.has(row.kind)&&typeof row.text==='string'&&
    Number.isSafeInteger(row.at)&&row.at>=0&&row.at<=stamp).slice(-logLimit)
    .map(({kind,text,at})=>({kind,text:text.slice(0,240),at}));
  data.rebuild=raw.rebuild===true;
  data.deposits=Object.fromEntries(Object.entries(raw.deposits??{}).filter(([id,v])=>typeof id==='string'&&
    (/^farm-\d+$/.test(id)||resourceNodes.some(node=>node.id===id))&&Number.isInteger(v)&&v>=0&&v<=960));
  data.losses=int(raw.losses,0,1e9);
  data.resources=bagResources(raw.resources);
  const seen=new Set();
  const accept=id=>Number.isSafeInteger(id)&&id>0&&!seen.has(id)&&seen.add(id);
  const buildings=(Array.isArray(raw.buildings)?raw.buildings:[]).filter(b=>b&&own(villageBuildings,b.kind)&&b.hp>0&&accept(b.id))
    .slice(0,villageCaps.buildings).map(b=>{
      const point=tile(pos(b)),def=villageBuildings[b.kind];
      const entry=makeBuilding(b.id,b.kind,point.x,point.y,int(b.hp,1,buildingLimit),int(b.work,0,def.seconds));
      if(b.level)entry.level=int(b.level,1,10);
      entry.queue=(Array.isArray(b.queue)?b.queue:[]).filter(q=>
        q&&((own(villageUnits,q.kind)&&villageUnits[q.kind].building===b.kind)||
        (b.kind==='center'&&q.kind==='age'&&q.age===data.age+1&&q.age<4))).slice(0,8)
        .map(q=>({kind:q.kind,age:q.age,work:int(q.work,1,90,1)}));
      return entry;
    });
  if(buildings.some(b=>b.kind==='center'))data.buildings=buildings;
  const center=data.buildings.find(b=>b.kind==='center');
  const legacyLevel=Math.max(1,...data.buildings.map(b=>b.level??1));
  if((raw.version??0)<3&&legacyLevel>(center.level??1)){
    const priorMax=villageBuildingMax(center,data.age);
    center.level=legacyLevel;center.hp+=villageBuildingMax(center,data.age)-priorMax;
  }
  for(const b of data.buildings)if(b!==center&&(b.level??1)>(center.level??1))b.level=center.level??1;
  data.units=[...cleanUnits(raw.units,villageCaps.villagers,k=>k==='villager'),
    ...cleanUnits(raw.units,villageCaps.army,k=>k!=='villager'&&villageUnits[k].building!=='enemy')].filter(unit=>accept(unit.id));
  if(!data.units.length&&!Array.isArray(raw.units))data.units=[makeUnit(2,'villager',60,65)];
  data.onboardingComplete=raw.onboardingComplete===true||villageOnboardingComplete(data);
  data.seq=Math.max(data.seq,...data.buildings.map(b=>b.id),...data.units.map(u=>u.id),2);
  if(villageRaidsUnlocked(data)&&Number.isSafeInteger(raw.raidUnlockedAt)){
    data.raidUnlockedAt=int(raw.raidUnlockedAt,0,stamp);
    data.raidUnlockNoticePending=raw.raidUnlockNoticePending===true;
    data.nextRaid=int(raw.nextRaid,time,Math.max(time+24*3600,stamp+6*3600),time+villageRaidInterval);
  }
  syncVillageRaidAccess(data,stamp);
  data.nextWilds=int(raw.nextWilds,0,time+600,time);
  data.wilds=cleanUnits(raw.wilds,12,k=>villageUnits[k].building==='enemy');
  data.huntLoot=Object.fromEntries(huntKinds.map(id=>[id,int(raw.huntLoot?.[id],0,999)]).filter(([,count])=>count>0));
  if(raw.defenseReport&&typeof raw.defenseReport.text==='string')data.defenseReport={
    text:raw.defenseReport.text.slice(0,420),at:int(raw.defenseReport.at,0,stamp),offline:raw.defenseReport.offline===true};
  data.defenseReports=(Array.isArray(raw.defenseReports)?raw.defenseReports:[]).filter(r=>r&&r.offline===true&&
    typeof r.text==='string'&&Number.isSafeInteger(r.at)&&r.at>0&&r.at<=stamp).slice(-12)
    .map(({at,text})=>({at,text:text.slice(0,420),offline:true}));
  data.reportSeen=int(raw.reportSeen,0,stamp);
  data.strikeReady=int(raw.strikeReady,0,stamp+4);
  data.victories=Array.isArray(raw.victories)?[...new Set(raw.victories.filter(k=>own(villageCampaigns,k)))]:[];
  data.rewards=Array.isArray(raw.rewards)?raw.rewards.filter(row=>row&&(row.site==='defense'||own(villageCampaigns,row.site))&&
    typeof row.id==='string'&&/^siege-\d+-\d+$/.test(row.id)).slice(-100).map(({id,site})=>({id,site})):[];
  if(villageRaidsUnlocked(data)&&raw.raid&&['raiders','demons','counter'].includes(raw.raid.kind)){
    const units=cleanUnits(raw.raid.units,20,k=>villageUnits[k].building==='enemy');
    if(units.length)data.raid={kind:raw.raid.kind,units};
  }
  if(raw.campaign&&own(villageCampaigns,raw.campaign.site)){
    const row=raw.campaign,site=villageCampaigns[row.site];
    const ids=[...new Set(Array.isArray(row.ids)?row.ids:[])].filter(id=>data.units.some(u=>u.id===id&&armyMember(u)));
    if(ids.length)data.campaign={site:row.site,ids,started:int(row.started,0,time,time),
      gate:int(row.gate,0,site.gate),towers:[0,1].map(i=>int(row.towers?.[i],0,site.tower)),
      center:int(row.center,1,site.center),guards:cleanUnits(row.guards,20,k=>k!=='villager'),
      focus:['gate','tower0','tower1','center','guards'].includes(row.focus)?row.focus:null};
  }
  for(const u of data.units)if(u.order==='expedition'&&!data.campaign?.ids.includes(u.id))u.order='patrol';
  for(const u of [...data.raid?.units??[],...data.campaign?.guards??[],...data.wilds])data.seq=Math.max(data.seq,u.id);
  if(raw.lastEvent&&typeof raw.lastEvent.text==='string')data.lastEvent={text:raw.lastEvent.text.slice(0,150),
    loss:int(raw.lastEvent.loss,0,data.losses),at:int(raw.lastEvent.at,0,time)};
  return data;
}

export const villageCenterLevel=state=>state?.buildings.find(b=>b.kind==='center')?.level??1;
export const villageRaidsUnlocked=state=>state?.age===villageAges.length-1&&villageCenterLevel(state)>=villageRaidCenterLevel;
function scheduleRaid(state,from=state.time){
  state.nextRaid=from+villageRaidInterval+Math.floor(random(state)*4*3600);
}
function syncVillageRaidAccess(state,unlockedAt=state.time){
  if(!villageRaidsUnlocked(state)){
    const changed=Boolean(state.nextRaid||state.raid||state.raidUnlockedAt!=null||state.raidUnlockNoticePending);
    state.nextRaid=0;state.raid=null;state.raidUnlockedAt=null;state.raidUnlockNoticePending=false;
    return changed;
  }
  if(state.raidUnlockedAt!=null)return false;
  state.raidUnlockedAt=unlockedAt;
  state.raidUnlockNoticePending=true;
  scheduleRaid(state,unlockedAt);
  logVillage(state,'siege',villageRaidUnlockText,unlockedAt);
  return true;
}
export const villageSafeRadius=18;
export const villageSafePoint=point=>dist(point,villageCenter)<=villageSafeRadius;
export function villageMonsterRange(state){
  const step=(villageCenterLevel(state)-1)/9;
  return [Math.round(3+47*step),Math.round(5+53*step)];
}
export function villageBuildingUpgrade(state,building){
  const level=building?.level??1;
  if(!building||!ready(building)||level>=10)return null;
  const base=villageBuildings[building.kind].cost;
  const scale=level+1;
  const cost={wood:Math.ceil((base.wood??65)*scale*.85),stone:Math.ceil((base.stone??48)*scale*.85)};
  if(building.kind!=='center'&&level>=villageCenterLevel(state))return {cost,locked:'center'};
  if(building.kind==='blacksmith'&&state.age<(blacksmithAgeByLevel[level+1]??3))return {cost,locked:'age'};
  return {cost,locked:null};
}
export function decorateVillageSoldier(state,id,wallet,stamp){
  const unit=state.units.find(u=>u.id===id&&armyMember(u)&&u.hp>0);
  if(!unit)return {status:'invalid'};
  const before=villageUnitStats(unit,state.age).hp,result=conferSoldierMedal(unit,wallet,stamp);
  if(result.status==='success'){
    unit.hp+=Math.max(0,villageUnitStats(unit,state.age).hp-before);
    logVillage(state,'honor',villageUnits[unit.kind].name+' #'+unit.id+' 獲頒'+result.award.name+'。',stamp);
  }
  return result;
}
function buildingHp(kind,age){
  return Math.round(villageBuildings[kind].hp*(1+age*(['wall','gate','tower'].includes(kind) ? .30 : .15)));
}
export const villageBuildingMax=(building,age)=>buildingHp(building.kind,age)+
  Math.round(villageBuildings[building.kind].hp*.18)*((building.level??1)-1);
export const hasVillageBuilding=(village,kind)=>Boolean(village?.buildings.some(b=>b.kind===kind&&ready(b)));
const nodeCapacity=node=>node.kind==='wood'?960:node.kind==='gold'?480:node.kind==='stone'?720:840;
export function villageReserve(state,node){
  return state.deposits[node.id]??nodeCapacity(node);
}
function newDay(state){
  const day=villageDay(state.time);
  if(day!==state.resourceDay){
    const days=day-state.resourceDay;
    state.resourceDay=day;state.deposits={};
    state.residentTax=Math.min(1e9,(state.residentTax??0)+Math.max(0,days)*villageHousing(state).dailyTax);
    logVillage(state,'resources','台北 08:00 資源刷新'+(days>1?'，離線跨 '+days+' 日':'')+'。',day*86400);
  }
  if(day>state.wageDay){
    const workers=state.units.filter(u=>u.kind==='villager').length;
    const wages=(day-state.wageDay)*wagePerVillager*workers;
    state.wageDebt=Math.min(1e9,state.wageDebt+wages);
    if(wages)logVillage(state,'wages',workers+' 名村民計薪 '+wages+' 潮紋幣，未付合計 '+state.wageDebt+'。',day*86400);
    state.wageDay=day;
  }
}
function cleanMilitaryTech(raw){
  return Object.fromEntries(Object.keys(militaryTechnology).map(family=>[family,int(raw?.[family],0,militaryTechCap)]));
}
export function villageUnitStats(unit,age=0){
  const def=villageUnits[unit.kind],levels=int(unit.level,1,militaryTechCap)-1;
  const honor=soldierFactors(unit),monster=1+Math.max(0,(unit.monsterLevel??3)-3)*.034;
  return {hp:Math.round(def.hp*(1+age*.08+levels*.12)*honor.health*monster),
    attack:Math.round(def.attack*(1+levels*.12)*honor.attack*monster),speed:def.speed*honor.health,
    armor:Math.min(.70,(levels*.055+1)*honor.defense-1),critical:Math.min(.75,honor.critical+(def.critical??0))};
}
const defenseWeights={center:1,tower:.75,gate:.58,wall:.34};
const ancientVillageAttack=(hero,profile)=>Math.round((12+ancientLevel(hero)*2.9+hero.medal*4+
  (hero.armament?.power??0))*profile.power);
export function villageMilitaryPower(state,hero){
  const profile=ancientHero(hero?.id);
  const ancient=profile&&hero.hp>0&&hero.loyalty>=30?Math.round(
    (ancientLevel(hero)*35+ancientMaxHp(hero)*.4+ancientVillageAttack(hero,profile)*9+profile.aura*200)*
    (.75+hero.loyalty*.005)):0;
  if(!state)return {total:ancient,ancient,army:0,defenses:0};
  const morale=villageMorale(state.resources.food>0);
  let army=0,defenses=0;
  for(const unit of state.units){
    if(!armyMember(unit)||unit.hp<=0||unit.order==='expedition')continue;
    const {hp,attack,armor,critical}=villageUnitStats(unit,state.age);
    const family=villageUnits[unit.kind].family;
    // Existing troops retain their training level. The academy also rates
    // the readiness to replace troops in their own weapon family.
    const reserve=Math.max(0,(state.militaryTech?.[family]??0)-(unit.level??1))*8;
    army+=hp*.4+attack*morale.attack*7+armor*180+critical*200+(1-morale.incoming)*180+reserve;
  }
  for(const building of state.buildings){
    if(!Object.hasOwn(defenseWeights,building.kind)||!ready(building))continue;
    defenses+=defenseWeights[building.kind]*(villageBuildingMax(building,state.age)*.32+(building.level??1)*45);
  }
  army=Math.round(army);defenses=Math.round(defenses);
  return {total:ancient+army+defenses,ancient,army,defenses};
}
export const villageBirthLevel=(state,kind)=>Math.max(1,state.militaryTech?.[villageUnits[kind].family]??0);
export function villageResearchQuote(state,family){
  const level=state?.militaryTech?.[family]??0;
  return {level,cost:militaryResearchCost(family,level+1)};
}
export function researchVillageMilitary(state,family,wallet,count){
  if(!hasVillageBuilding(state,'academy'))return {status:'academy'};
  const {level,cost}=villageResearchQuote(state,family);
  if(!cost)return {status:'locked'};
  const resources={wood:cost.wood,stone:cost.stone};
  if(wallet<cost.coins||!canAffordVillage(state,resources))return {status:'funds'};
  if(Object.entries(cost.items).some(([id,amount])=>count(id)<amount))return {status:'materials'};
  spend(state,resources);
  state.militaryTech??=cleanMilitaryTech();
  state.militaryTech[family]=level+1;
  return {status:'success',level:level+1,cost};
}
export function villageHousing(state){
  const levels=state.buildings.reduce((sum,b)=>sum+(b.kind==='house'&&ready(b)?b.level??1:0),0);
  return {villagerLimit:Math.min(villageCaps.villagers,1+levels*villageBuildings.house.housing),
    dailyTax:levels*6,prosperity:Math.min(20,levels)};
}
export function villagePopulation(state){
  const housing=villageHousing(state),troops=Object.fromEntries(Object.keys(villageMilitaryCaps).map(family=>[family,{used:0,queued:0,limit:0}]));
  let villagers=0,queuedVillagers=0;
  for(const unit of state.units){
    if(unit.hp<=0)continue;
    if(!armyMember(unit))villagers++;
    else if(troops[villageUnits[unit.kind]?.family])troops[villageUnits[unit.kind].family].used++;
  }
  for(const building of state.buildings){
    if(building.hp<=0)continue;
    const capacity=militaryCapacityByBuilding[building.kind];
    if(capacity&&ready(building)){
      const [family,perLevel]=capacity,row=troops[family];
      row.limit=Math.min(villageMilitaryCaps[family],row.limit+perLevel*(building.level??1));
    }
    for(const order of building.queue){
      if(order.kind==='villager')queuedVillagers++;
      else if(troops[villageUnits[order.kind]?.family])troops[villageUnits[order.kind].family].queued++;
    }
  }
  const branches=Object.values(troops);
  return {...housing,troops,villagers,queuedVillagers,army:branches.reduce((n,row)=>n+row.used,0),
    armyLimit:branches.reduce((n,row)=>n+row.limit,0),queuedArmy:branches.reduce((n,row)=>n+row.queued,0)};
}
export function villageTrainingSpace(population,kind,includeQueue=true){
  if(kind==='villager')return population.villagers+(includeQueue?population.queuedVillagers:0)<population.villagerLimit;
  const family=population.troops[villageUnits[kind]?.family];
  return Boolean(family&&family.used+(includeQueue?family.queued:0)<family.limit&&
    population.army+(includeQueue?population.queuedArmy:0)<villageCaps.army);
}

export function footprint(kind,x,y){
  const {w,h}=villageBuildings[kind];
  return {left:x-Math.floor(w/2),right:x+Math.ceil(w/2)-1,top:y-Math.floor(h/2),bottom:y+Math.ceil(h/2)-1};
}
function boundsCells(kind,x,y){
  const {left,right,top,bottom}=footprint(kind,x,y);
  const cells=[];
  for(let a=left;a<=right;a++)for(let b=top;b<=bottom;b++)cells.push({x:a,y:b});
  return cells;
}
export function canPlaceVillageBuilding(state,kind,x,y){
  if(!own(villageBuildings,kind)||kind==='center'||!Number.isInteger(x)||!Number.isInteger(y)||
    state.buildings.length>=villageCaps.buildings||x<1||y<1||x>=villageSize-1||y>=villageSize-1||villageBuildings[kind].age>state.age)return false;
  if(kind==='blacksmith'&&state.buildings.some(b=>b.kind===kind&&b.hp>0))return false;
  const occupied=new Set(state.buildings.flatMap(b=>boundsCells(b.kind,b.x,b.y).map(c=>key(c.x,c.y))));
  return boundsCells(kind,x,y).every(p=>villageTerrain(p.x,p.y)==='land'&&!occupied.has(key(p.x,p.y))&&
    !resourceNodes.some(resource=>dist(resource,p)<2)&&dist(villageFlag,p)>.5&&
    !state.units.some(u=>u.order!=='expedition'&&dist(u,p)<.8));
}
export const canAffordVillage=(state,cost)=>Object.entries(cost).every(([id,n])=>state.resources[id]>=n);
function spend(state,cost){
  if(!canAffordVillage(state,cost))return false;
  for(const [id,n] of Object.entries(cost))state.resources[id]-=n;
  return true;
}
function deposit(state,items){
  for(const [id,n] of Object.entries(items))state.resources[id]=Math.min(1e9,state.resources[id]+n);
}
function notify(state,text,loss=0){
  state.lastEvent={text,at:state.time,loss};
}
function random(state){
  state.seed=(Math.imul(48271,state.seed)>>>0)%0x7fffffff||1;
  return state.seed/0x7fffffff;
}
const findCenter=state=>state.buildings.find(b=>b.kind==='center');
const workerAt=(state,id)=>state.units.find(u=>u.kind==='villager'&&u.id===id);
const live=(items)=>items.filter(item=>item.hp>0);

export function villageOrder(state,order,wallet=0){
  const {type,id,kind}=order;
  const urban=state.buildings.find(b=>b.id===id);
  const workers=state.units.filter(u=>u.kind==='villager');
  const soldiers=state.units.filter(u=>armyMember(u)&&u.order!=='expedition'&&order.ids?.includes(u.id));
  if(type==='job'){
    if(!['idle','build','repair'].includes(kind)&&!own(resourceNames,kind))return 'invalid';
    const selected=id==='all'?workers:[workerAt(state,id)].filter(Boolean);
    const farm=kind==='food'&&state.buildings.find(b=>b.id===order.farm&&b.kind==='farm'&&ready(b));
    for(const worker of selected)Object.assign(worker,{job:kind,mode:worker.cargo?'back':'to',work:0,
      target:['build','repair'].includes(kind)?state.buildings.find(b=>b.work)?.id??0:farm?.id??0,
      node:resourceNodes.some(n=>n.id===order.node&&n.kind===kind)?order.node:null});
    return selected.length?'success':'worker';
  }
  if(type==='rebuild'){
    if(!state.rebuild||workers.length)return 'locked';
    state.units.push(makeUnit(++state.seq,'villager',60,64));state.rebuild=false;
    return 'success';
  }
  if(type==='reinforce'){
    const quote=villageBuildingUpgrade(state,urban);
    if(!quote||quote.locked)return 'locked';
    if(!spend(state,quote.cost))return 'funds';
    const before=villageBuildingMax(urban,state.age);
    urban.level=(urban.level??1)+1;urban.hp+=villageBuildingMax(urban,state.age)-before;
    if(urban.kind==='center')syncVillageRaidAccess(state);
    return 'success';
  }
  if(type==='build'){
    const worker=workerAt(state,order.worker)??workers.find(u=>u.job!=='build');
    if(!worker)return 'worker';
    if(!canPlaceVillageBuilding(state,kind,order.x,order.y))return 'place';
    const def=villageBuildings[kind];
    if(!spend(state,def.cost))return 'funds';
    const building=makeBuilding(++state.seq,kind,order.x,order.y,Math.ceil(def.hp/3),def.seconds);
    state.buildings.push(building);
    Object.assign(worker,{job:'build',target:building.id,work:0,mode:'to'});
    return 'success';
  }
  if(type==='resume'){
    const worker=workerAt(state,order.worker);
    if(!urban?.work||!worker)return 'worker';
    Object.assign(worker,{job:'build',target:urban.id,work:0,mode:'to'});
    return 'success';
  }
  if(type==='train'){
    const def=own(villageUnits,kind)&&villageUnits[kind];
    if(!def||!urban||!ready(urban)||urban.kind!==def.building||state.age<def.age||urban.queue.length>=8)return 'locked';
    if(!villageTrainingSpace(villagePopulation(state),kind))return 'cap';
    if(wallet<def.coins)return 'coins';
    if(!spend(state,def.cost))return 'funds';
    urban.queue.push({kind,work:def.seconds});
    return 'success';
  }
  if(type==='upgrade'){
    const unit=soldiers[0],next=unit&&villageUnits[unit.kind].upgrade;
    if(!next||state.age<villageUnits[next].age)return 'locked';
    const readyCount=soldiers.filter(u=>u.kind===unit.kind);
    if(!spend(state,{food:20*readyCount.length,stone:18*readyCount.length}))return 'funds';
    for(const soldier of readyCount){
      soldier.kind=next;
      soldier.hp=villageUnitStats(soldier,state.age).hp;
    }
    return 'success';
  }
  if(type==='age'){
    const center=findCenter(state),next=villageAges[state.age+1];
    if(!next||!center||center.queue.length>=8||center.queue.some(q=>q.kind==='age')||
      !next.requires.every(k=>state.buildings.some(b=>b.kind===k&&ready(b))))return 'locked';
    if(!spend(state,next.cost))return 'funds';
    center.queue.push({kind:'age',age:state.age+1,work:next.seconds});
    return 'success';
  }
  if(type==='charge'){
    if(!state.campaign&&!state.raid)return 'locked';
    const troops=state.units.filter(u=>armyMember(u)&&(state.campaign?state.campaign.ids.includes(u.id):u.order!=='expedition'));
    return orderVillageCharge(state,troops,state.time);
  }
  if(type==='military'){
    if(!soldiers.length||!['patrol','hold','move'].includes(kind))return 'army';
    for(const unit of soldiers){unit.order=kind;unit.to=kind==='move'?pos(order.to):null;}
    return 'success';
  }
  if(type==='siege'){
    const site=own(villageCampaigns,kind)&&villageCampaigns[kind];
    if(!site||state.campaign||state.age<site.age||state.rewards.length>=100)return 'locked';
    if(!soldiers.some(u=>villageUnits[u.kind].family==='siege')||soldiers.length<3)return 'siege';
    const ids=soldiers.slice(0,villageCaps.army).map((u,index)=>{
      u.order='expedition';u.to=null;u.x=36-(villageUnits[u.kind].family==='siege'?4:0)-(index%3);
      u.y=57+(index%8);return u.id;
    });
    state.campaign={site:kind,ids,started:state.time,gate:site.gate,towers:[site.tower,site.tower],center:site.center,focus:null,
      guards:site.guards.map((unit,index)=>makeUnit(++state.seq,unit,70+index%4,53+index*2))};
    notify(state,'遠征軍已抵達 '+site.name+'。先攻破城門，再拆除兩座箭塔。');
    return 'success';
  }
  if(type==='focus'&&state.campaign&&['gate','tower0','tower1','center','guards'].includes(kind)){
    state.campaign.focus=kind;return 'success';
  }
  return 'invalid';
}

function boardFor(state,raiders=false){
  const blocked=new Set(state.buildings.filter(b=>b.hp>0&&(b.kind!=='gate'||raiders)&&b.kind!=='farm')
    .flatMap(b=>boundsCells(b.kind,b.x,b.y).map(p=>key(p.x,p.y))));
  return {getCell:(x,y)=>({blocked:villageTerrain(x,y)!=='land'||blocked.has(key(x,y))})};
}
function doorstep(board,kind,building,from){
  const {left,right,top,bottom}=footprint(kind,building.x,building.y),cells=[];
  for(let x=left-1;x<=right+1;x++)for(let y=top-1;y<=bottom+1;y++)
    if((x===left-1||x===right+1||y===top-1||y===bottom+1)&&!board.getCell(x,y).blocked)cells.push({x,y});
  return nearest(cells,from);
}
function move(unit,target,distance,board,paths){
  if(!target)return false;
  if(dist(unit,target)<.27)return true;
  let travel=distance;
  while(travel>.01){
    let next=target;
    if(board){
      const start=tile(unit),end=tile(target),direct=dist(unit,target)<=travel?target:
        {x:unit.x+(target.x-unit.x)*travel/dist(unit,target),y:unit.y+(target.y-unit.y)*travel/dist(unit,target)};
      if(!traceWalkable(board,unit,direct)){
        let route=paths.get(unit.id);
        if(!route||route.x!==end.x||route.y!==end.y){
          const nodes=findPath(board,start,end,undefined,700);
          route={...end,nodes:nodes??[]};paths.set(unit.id,route);
        }
        while(route.nodes.length&&dist(unit,route.nodes[0])<.27)route.nodes.shift();
        next=route.nodes[0];
        if(!next||!traceWalkable(board,unit,next)){paths.delete(unit.id);return false;}
      }
    }
    const span=dist(unit,next);
    if(span<.01)return true;
    const taken=Math.min(travel,span);
    unit.facingX=(next.x-unit.x)/span;unit.facingY=(next.y-unit.y)/span;
    unit.x+=(next.x-unit.x)*taken/span;
    unit.y+=(next.y-unit.y)*taken/span;
    travel-=taken;
    if(dist(unit,target)<.27)return true;
  }
  return false;
}

function workVillagers(state,board,paths,onHarvest){
  if(state.wageDebt>0&&state.time%10>=3)return;
  const center=findCenter(state),prosperity=villageHousing(state).prosperity;
  for(const worker of state.units.filter(u=>u.kind==='villager'&&u.hp>0)){
    if(worker.job==='idle')continue;
    const walk=target=>move(worker,target,villageUnits.villager.speed,board,paths);
    if(worker.job==='build'||worker.job==='repair'){
      const building=state.buildings.find(b=>b.id===worker.target&&b.hp>0&&b.work>0)??
        nearest(state.buildings.filter(b=>b.hp>0&&b.work>0),worker)??
        nearest(state.buildings.filter(b=>ready(b)&&b.hp<villageBuildingMax(b,state.age)),worker);
      if(!building){worker.target=0;continue;}
      worker.target=building.id;
      if(walk(doorstep(board,building.kind,building,worker))){
        if(!building.work){
          if(spend(state,{wood:1,stone:1}))building.hp=Math.min(villageBuildingMax(building,state.age),building.hp+6);
        }else if(!--building.work){
          building.hp=villageBuildingMax(building,state.age);worker.target=0;
          if(!['wall','gate'].includes(building.kind))notify(state,villageBuildings[building.kind].name+' 已完工。');
        }
      }
      continue;
    }
    if(worker.mode==='back'){
      const kind=worker.carryKind??worker.job;
      const depot=nearest(state.buildings.filter(b=>ready(b)&&villageBuildings[b.kind].depot?.includes(kind)),worker)??center;
      if(walk(doorstep(board,depot.kind,depot,worker))){
        const before=state.resources[kind];
        deposit(state,{[kind]:worker.cargo});
        onHarvest?.(state.resources[kind]-before,state.time);
        worker.cargo=0;worker.mode='to';worker.carryKind=null;
      }
      continue;
    }
    const farms=worker.job==='food'?state.buildings.filter(b=>b.kind==='farm'&&ready(b))
      .map(b=>({...b,id:'farm-'+b.id,kind:'food',plot:b.id})):[];
    const options=[...farms,...resourceNodes.filter(n=>n.kind===worker.job)].filter(n=>villageReserve(state,n)>0);
    const node=options.find(b=>b.plot===worker.target)??options.find(n=>n.id===worker.node)??nearest(options,worker);
    if(!node){worker.mode='to';continue;}
    if(worker.mode==='to'&&walk(node)){worker.mode='work';worker.work=worker.job==='stone'?4:3;}
    else if(worker.mode==='work'&&!--worker.work){
      const request=worker.job==='wood'?18:worker.job==='food'?16:worker.job==='gold'?14:12;
      const reserve=villageReserve(state,node);
      worker.cargo=Math.min(request+Math.round(request*prosperity/100),reserve);state.deposits[node.id]=reserve-worker.cargo;
      worker.carryKind=worker.job;worker.mode='back';
    }
  }
}

function workQueues(state,board){
  for(const building of state.buildings.filter(ready)){
    const current=building.queue[0];
    if(!current||--current.work>0)continue;
    if(current.kind==='age'){
      const old=state.age;
      state.age=current.age;building.queue.shift();
      for(const b of state.buildings.filter(ready))b.hp+=buildingHp(b.kind,state.age)-buildingHp(b.kind,old);
      for(const u of state.units)u.hp+=villageUnitStats(u,state.age).hp-villageUnitStats(u,old).hp;
      notify(state,'已進入'+villageAges[state.age].name+'。');
      syncVillageRaidAccess(state);
      continue;
    }
    const spawn=doorstep(board,building.kind,building,villageFlag);
    if(spawn&&villageTrainingSpace(villagePopulation(state),current.kind,false)){
      building.queue.shift();
      const unit=makeUnit(++state.seq,current.kind,spawn.x,spawn.y,villageBirthLevel(state,current.kind));
      if(armyMember(unit)){unit.lastHonorAt=state.time;unit.decoratedAt=state.time;}
      unit.hp=villageUnitStats(unit,state.age).hp;
      state.units.push(unit);
    }else current.work=1;
  }
}

function villageOnboardingComplete(state){
  return state.units.some(unit=>armyMember(unit)&&unit.hp>0)&&
    ['house','mint'].every(kind=>state.buildings.some(b=>b.kind===kind&&ready(b)));
}

function contact(state,source,target,kind,enemy=false,fort=false){
  if(state.impacts.length<54)state.impacts.push({from:{x:source.x,y:source.y},to:{x:target.x,y:target.y},kind,enemy,fort});
}
function troopSpeed(state,unit){
  return villageUnitStats(unit).speed*(charging(state,state.time)&&chargeEligible(unit)?chargeSpeed:1);
}
function firstCollision(state,source,target,enemy,fort,board){
  const bonus=enemy?0:chargeDamage(state,source,state.time);
  if(!bonus)return 1;
  const enemies=fort?state.campaign?.guards:state.raid?.units.includes(target)?state.raid.units:state.wilds;
  const dx=target.x-source.x,dy=target.y-source.y,distance=Math.hypot(dx,dy)||1;
  const shove=(unit,step)=>{
    const to={x:unit.x+dx/distance*step,y:unit.y+dy/distance*step};
    if(board&&traceWalkable(board,unit,to))Object.assign(unit,to);
  };
  const length=source.kind==='war_chariot'?4:source.kind==='akazonae'?2.6:0;
  for(const unit of enemies??[]){
    if(unit===target||unit.hp<=0)continue;
    const along=((unit.x-target.x)*dx+(unit.y-target.y)*dy)/distance;
    const across=Math.abs((unit.x-target.x)*dy-(unit.y-target.y)*dx)/distance;
    if(!length||(source.kind==='war_chariot'?
      villageUnits[unit.kind].family!=='infantry'||along<-.3||along>length||across>1.25:dist(unit,target)>length))continue;
    unit.hp-=Math.max(1,Math.round(villageUnitStats(source).attack*.6));
    if(source.kind==='akazonae'){unit.fracturedUntil=state.time+4;shove(unit,1.5);}
  }
  if(source.kind==='akazonae')target.fracturedUntil=state.time+4;
  contact(state,source,target,source.kind==='akazonae'?'flame-charge':'charge',enemy,fort);
  shove(target,1.3);
  return 1+bonus;
}
function attackUnit(state,source,target,age=0,enemy=false,fort=false,fed=false,board){
  const type=villageUnits[source.kind];
  const morale=villageMorale(fed);
  const bonus=(state.raid||fort)?state.universalPassives?.troopStats??0:0;
  const prevent=enemy?morale.incoming/(1+bonus):morale.attack*(1+bonus);
  const stats=villageUnitStats(source);
  const critical=stats.critical>0&&random(state)<stats.critical?1.5:1;
  const dx=target.x-source.x,dy=target.y-source.y;
  const frontal=-(dx*(target.facingX??-1)+dy*(target.facingY??0))>=0;
  const armor=villageUnitStats(target,age).armor*(1-(type.pierce??0))*(target.fracturedUntil>state.time?.75:1);
  const collision=firstCollision(state,source,target,enemy,fort,board);
  source.facingX=dx/(Math.hypot(dx,dy)||1);source.facingY=dy/(Math.hypot(dx,dy)||1);
  target.hp-=Math.max(1,Math.round(stats.attack*(1+age*.10)*critical*collision*
    (type.counter===villageUnits[target.kind].family?2.55:1)*(1-armor)*prevent*formationMitigation(target,type.family,frontal)));
  if(enemy&&soldierDeserts(target,villageUnitStats(target,state.age).hp,state.time)){
    target.hp=0;logVillage(state,'honor',villageUnits[target.kind].name+' #'+target.id+' 負傷後叛逃。');
  }else if(!enemy&&target.hp<=0){
    earnSoldierMerit(source,2);changeSoldierLoyalty(source,1);
  }
  (enemy?target:source).combatAt=state.time;
  contact(state,source,target,source.kind==='teppo'||flamingSiege(source.kind)?source.kind:type.family,enemy,fort);
}
export function villageSquads(state){
  const troops=state.units.filter(u=>armyMember(u)&&u.order==='patrol'&&u.hp>0).sort((a,b)=>a.id-b.id);
  const groups=Math.ceil(troops.length/10);
  return Array.from({length:groups},(_,i)=>{
    const start=Math.floor(i*troops.length/groups),end=Math.floor((i+1)*troops.length/groups);
    return {id:troops[start].id,leader:troops[start],members:troops.slice(start,end)};
  });
}
function localArmy(state,board,paths,fed,commanded){
  const enemy=[...(state.raid?.units??[]),...state.wilds.filter(u=>!villageSafePoint(u))];
  const buildings=state.buildings;
  const edge=Math.min(33,Math.max(10,...buildings.map(b=>Math.ceil(dist(villageCenter,b))+4)));
  const rounds=[{x:60-edge,y:60-edge},{x:60+edge,y:60-edge},{x:60+edge,y:60+edge},{x:60-edge,y:60+edge}];
  const force=state.units.filter(u=>armyMember(u)&&u.order!=='expedition'&&u.hp>0),plans=new Map();
  for(const squad of villageSquads(state)){
    const {leader,members}=squad,corner=rounds[leader.step];
    const target=nearest(live(enemy).filter(u=>members.some(troop=>dist(troop,u)<18)),leader);
    members.forEach((troop,index)=>plans.set(troop.id,{leader,target,corner,index}));
  }
  for(const soldier of force){
    const plan=plans.get(soldier.id),def=villageUnits[soldier.kind];
    const target=plan?.target?.hp>0?plan.target:nearest(live(enemy).filter(u=>dist(u,soldier)<18),soldier);
    if(target&&dist(soldier,target)<=def.range){attackUnit(state,soldier,target,state.age,false,false,fed,board);continue;}
    if(commanded?.has(soldier.id))continue;
    if(target&&(soldier.order!=='hold'||charging(state,state.time)&&chargeEligible(soldier))){
      const flank=plan&&def.family==='cavalry'&&dist(soldier,target)>3;
      const goal=flank?{x:target.x+(plan.index%2?2:-2),y:target.y+1}:target;
      move(soldier,goal,troopSpeed(state,soldier),board,paths);continue;
    }
    if(soldier.order==='patrol'){
      const lane={x:plan.corner.x+(plan.index%3-1)*1.25,y:plan.corner.y+Math.floor(plan.index/3)*1.25};
      if(move(soldier,lane,troopSpeed(state,soldier),board,paths)&&soldier===plan.leader)soldier.step=(soldier.step+1)%4;
    }
    if(soldier.order==='move'&&move(soldier,soldier.to,troopSpeed(state,soldier),board,paths)){soldier.order='hold';soldier.to=null;}
  }
  for(const tower of buildings.filter(b=>b.kind==='tower'&&ready(b))){
    const def=villageBuildings.tower,target=nearest(live(enemy),tower);
    if(target&&dist(tower,target)<=def.range){
      target.hp-=Math.max(1,Math.round((def.attack+state.age*3)*(1-villageUnitStats(target).armor)));
      contact(state,tower,target,'tower');
    }
  }
}
const wildCamps=[{x:42,y:39},{x:88,y:45},{x:43,y:90},{x:92,y:86}];
function collectWilds(state){
  for(const mob of state.wilds.filter(unit=>unit.hp<=0)){
    const bonus=Math.floor((mob.monsterLevel??3)/10);
    deposit(state,{food:4+bonus,stone:2+bonus});
    const id=mob.kind==='demon'?'wisp_shard':'salvaged_iron';
    const loot=state.huntLoot??={};
    loot[id]=Math.min(999,(loot[id]??0)+1+Math.floor(bonus/3));
  }
  state.wilds=live(state.wilds);
}
function monsterAt(state,kind,x,y){
  const [min,max]=villageMonsterRange(state);
  const unit=makeUnit(++state.seq,kind,x,y);
  unit.monsterLevel=min+Math.floor(random(state)*(max-min+1));
  unit.hp=villageUnitStats(unit).hp;
  return unit;
}
function refreshWilds(state){
  const [min,max]=villageMonsterRange(state);
  if(state.time<state.nextWilds&&state.wilds.every(u=>u.monsterLevel>=min&&u.monsterLevel<=max))return;
  state.wilds=wildCamps.flatMap(({x,y},i)=>[monsterAt(state,i<2?'raider':'demon',x,y),
    monsterAt(state,i<2?'raider':'demon',x+2,y+2)]).map(unit=>({...unit,camp:{x:unit.x,y:unit.y}}));
  state.nextWilds=state.time+210;
}
function fightWilds(state,board,paths,fed){
  const patrol=state.units.filter(u=>armyMember(u)&&u.order!=='expedition'&&u.hp>0&&!villageSafePoint(u));
  for(const mob of live(state.wilds)){
    const home=mob.camp??={x:mob.x,y:mob.y};
    const target=nearest(patrol.filter(u=>u.hp>0&&dist(u,home)<=7),mob);
    if(target&&dist(mob,target)<=villageUnits[mob.kind].range){
      attackUnit(state,mob,target,0,true,false,fed);
      continue;
    }
    const border={getCell:(x,y)=>({blocked:villageSafePoint({x,y})||board.getCell(x,y).blocked})};
    move(mob,target??home,target?2.3:1.4,border,paths);
  }
}
function dispatchAncient(state,defense,board,paths){
  const hero=defense?.ancient?.hero;
  const profile=ancientHero(hero?.id);
  if(!profile||hero.hp<=0||(!defense.offline&&hero.duty!=='guard'))return;
  const army=state.units.filter(u=>armyMember(u)&&u.hp>0&&u.order!=='expedition');
  const enemies=state.raid?.units??state.wilds;
  if(!enemies.some(u=>u.hp>0))return;
  const anchor=defense.anchor??={...villageCenter};
  const target=nearest(live(enemies),anchor);
  const squad=army.slice(0,state.raid&&defense.offline?army.length:hero.guardSize);
  const commanded=new Set(squad.map(unit=>unit.id));
  for(const soldier of squad){
    if(dist(soldier,target)>villageUnits[soldier.kind].range)
      move(soldier,target,troopSpeed(state,soldier),board,paths);
  }
  move(anchor,target,2.7*(1+(defense.universalPassives?.ancientStats??0)),board,paths);
  if(dist(anchor,target)>profile.range+2||state.time<(defense.nextHeroAttack??0))return commanded;
  defense.nextHeroAttack=state.time+3;
  const bonus=defense.universalPassives?.ancientStats??0;
  const power=Math.round(ancientVillageAttack(hero,profile)*(1+bonus));
  target.hp-=power;contact(state,anchor,target,'ancient');
  if(state.raid&&orderVillageCharge(state,army,state.time)==='success')
    contact(state,anchor,target,'charge');
  for(const soldier of squad.filter(u=>dist(u,target)<8))target.hp-=Math.max(1,Math.round(villageUnitStats(soldier).attack*profile.aura));
  if(profile.guard){
    const hurt=squad.find(u=>u.hp<villageUnitStats(u,state.age).hp);
    if(hurt)hurt.hp=Math.min(villageUnitStats(hurt,state.age).hp,hurt.hp+Math.ceil(power*.24));
  }
  if(target.hp>0)hero.hp=Math.max(0,hero.hp-Math.max(2,Math.round(villageUnitStats(target).attack*.55/(1+bonus))));
  else{
    hero.xp+=target.monsterLevel??4;hero.merit++;hero.loyalty=Math.min(100,hero.loyalty+1);
  }
  if(settleAncient(defense.ancient,state.time*1000))logVillage(state,'siege',profile.name+' 戰死或離去。古代英雄冷卻 10 日。');
  return commanded;
}
export function villageFieldStrike(state,id,point,power){
  const target=[...(state.raid?.units??[]),...state.wilds].find(u=>u.id===id&&u.hp>0);
  if(!target||dist(point,target)>8||!Number.isFinite(power)||state.strikeReady>state.time)return false;
  target.hp-=Math.max(1,Math.round(power*.48));state.strikeReady=state.time+2;
  if(target.hp<=0&&state.wilds.includes(target)){
    const guard=nearest(state.units.filter(armyMember),target);
    if(guard&&dist(guard,target)<8)earnSoldierMerit(guard,2);
  }
  return true;
}
function raidStart(state,counter=false){
  if(!villageRaidsUnlocked(state)){
    if(counter)notify(state,'遠征軍覆沒。');
    return;
  }
  const dir=Math.floor(random(state)*4),edge=25;
  const at=[{x:60,y:edge},{x:villageSize-1-edge,y:60},{x:60,y:villageSize-1-edge},{x:edge+8,y:60}][dir];
  const demons=counter||random(state)>.55;
  const count=counter?Math.min(17,6+state.age*3):Math.min(13,2+state.age*2+Math.floor(random(state)*3));
  const units=Array.from({length:count},(_,i)=>{
    const unit=counter?makeUnit(++state.seq,'demon',at.x+(i%5)-2,at.y+Math.floor(i/5)):
      monsterAt(state,demons?'demon':'raider',at.x+(i%5)-2,at.y+Math.floor(i/5));
    if(counter)unit.hp+=20;
    return unit;
  });
  const existing=state.raid?.units??[];
  state.raid={kind:counter?'counter':demons?'demons':'raiders',units:[...existing,...units].slice(0,20)};
  notify(state,counter?'遠征軍覆沒，敵對城寨已派軍反攻你的城鎮中心！':demons?'妖魔軍團正從領地邊緣進攻！':'發現海盜掠奪隊，守軍已開始迎敵！');
}
function fightRaid(state,board,paths,fed){
  if(!state.raid)return;
  const units=state.units.filter(u=>armyMember(u)&&u.order!=='expedition'&&u.hp>0);
  for(const enemy of live(state.raid.units)){
    const def=villageUnits[enemy.kind];
    const rival=nearest(units.filter(u=>u.hp>0&&dist(u,enemy)<7),enemy);
    if(rival&&dist(rival,enemy)<def.range+.35){attackUnit(state,enemy,rival,0,true,false,fed);continue;}
    const landmark=nearest(state.buildings.filter(b=>b.hp>0),enemy);
    if(!landmark)continue;
    const gate=nearest(state.buildings.filter(b=>b.hp>0&&['wall','gate'].includes(b.kind)&&dist(b,enemy)<5.5),enemy);
    const target=gate??landmark,edge=doorstep(board,target.kind,target,enemy);
    const power=villageUnitStats(enemy).attack;
    if(edge&&dist(enemy,edge)<1.4){target.hp-=power;contact(state,enemy,target,'infantry',true);}
    else if(!move(enemy,rival??edge,def.speed,board,paths)&&gate&&dist(enemy,gate)<3)gate.hp-=power;
  }
  state.raid.units=live(state.raid.units);
  if(!state.raid.units.length){state.raid=null;notify(state,'襲擊已擊退。');}
}

export const siegeStructures={gate:{x:64,y:61},tower0:{x:76,y:53},tower1:{x:76,y:69},center:{x:89,y:61}};
function fightSiege(state,fed,defense){
  const battle=state.campaign;
  if(!battle){if(defense)defense.siegeAnchor=null;return;}
  const site=villageCampaigns[battle.site];
  const army=()=>state.units.filter(u=>u.hp>0&&battle.ids.includes(u.id));
  const morale=villageMorale(fed);
  const paths=new Map();
  const fortBoard={getCell(x,y){
    const border=(x===64&&y>=39&&y<=82)&&!(battle.gate<=0&&y>=59&&y<=63);
    return {blocked:border||villageTerrain(x,y,true)!=='land'};
  }};
  const stages=battle.gate>0?['gate']:battle.towers.some(n=>n>0)?['tower0','tower1'].filter(k=>battle.towers[Number(k.at(-1))]>0):['center'];
  const hp=id=>id==='gate'?battle.gate:id==='center'?battle.center:battle.towers[Number(id.at(-1))];
  function reduce(id,power){
    const value=Math.max(0,hp(id)-power);
    if(id==='gate')battle.gate=value;
    else if(id==='center')battle.center=value;
    else battle.towers[Number(id.at(-1))]=value;
  }
  for(const unit of army()){
    const def=villageUnits[unit.kind],siege=def.family==='siege';
    const foe=nearest(live(battle.guards).filter(u=>dist(unit,u)<def.range+4),unit);
    const focus=stages.includes(battle.focus)?battle.focus:nearest(stages.map(id=>({...siegeStructures[id],id})),unit).id;
    const point=siegeStructures[focus];
    if(hp(focus)>0&&siege&&dist(unit,point)<=def.range){
      unit.combatAt=state.time;
      reduce(focus,Math.round(villageUnitStats(unit).attack*def.buildingPower*(1+state.age*.12)*morale.attack*(1+(state.universalPassives?.troopStats??0))));
      const wallHit=focus==='gate'&&flamingSiege(unit.kind)&&unit.id%3===0;
      contact(state,unit,wallHit?{x:point.x,y:point.y+(unit.id%2?4:-4)}:point,unit.kind,false,true);
      if(def.splash)for(const guard of live(battle.guards))if(dist(guard,point)<=def.splash){
        const frontal=(unit.x-guard.x)*(guard.facingX??-1)+(unit.y-guard.y)*(guard.facingY??0)>=0;
        guard.hp-=Math.round(villageUnitStats(unit).attack*(1-villageUnitStats(guard).armor)*
          formationMitigation(guard,'siege',frontal)*morale.attack);
      }
    }else if(foe&&def.family!=='siege'&&dist(foe,unit)<=def.range){attackUnit(state,unit,foe,state.age,false,true,fed,fortBoard);}
    else if(foe&&def.family!=='siege'&&(battle.focus==='guards'||dist(unit,foe)<4)){move(unit,foe,troopSpeed(state,unit),fortBoard,paths);}
    else if(!siege&&(focus==='center'||def.fortifications)&&dist(unit,point)<=def.range+1){
      unit.combatAt=state.time;
      reduce(focus,Math.round(villageUnitStats(unit).attack*.75*fortificationBonus(unit,focus.startsWith('tower')?'tower':focus)*morale.attack*(1+(state.universalPassives?.troopStats??0))));
      contact(state,unit,point,def.family,false,true);
    }else{
      const goal=battle.gate>0?{x:62,y:point.y}:point;
      move(unit,goal,troopSpeed(state,unit),fortBoard,paths);
    }
  }
  const leader=defense?.ancient?.hero,profile=ancientHero(leader?.id);
  const escort=army();
  if(profile&&leader.hp>0&&leader.duty==='guard'&&escort.length){
    const anchor=defense.siegeAnchor??={x:36,y:61};
    const focus=nearest(live(battle.guards),anchor)??siegeStructures[stages[0]];
    const objective=battle.gate>0&&focus.x>=64?{x:62,y:focus.y}:focus;
    move(anchor,objective,2.7,fortBoard,paths);
    if(dist(anchor,focus)<=Math.max(3,profile.range)&&(defense.siegeCast??-20)+20<=state.time){
      defense.siegeCast=state.time;
      orderVillageCharge(state,escort,state.time);
      const power=ancientVillageAttack(leader,profile);
      if(focus.hp>0)focus.hp-=power;
      else reduce(stages[0],Math.round(power*.45));
      contact(state,anchor,focus,'ancient',false,true);
    }
  }
  for(const guard of live(battle.guards)){
    const def=villageUnits[guard.kind],opponents=army();
    const frontline=opponents.filter(u=>villageUnits[u.kind].family!=='siege'&&dist(u,guard)<12);
    const target=nearest(frontline.length?frontline:opponents,guard);
    if(!target)break;
    if(dist(target,guard)<=def.range)attackUnit(state,guard,target,site.age,true,true,fed);
    else{
      const goal=battle.gate>0&&target.x<64?{x:65,y:Math.max(53,Math.min(69,target.y))}:target;
      move(guard,goal,def.speed,fortBoard,paths);
    }
  }
  for(let i=0;i<2;i++)if(battle.towers[i]>0){
    const point=siegeStructures['tower'+i],target=nearest(army(),point);
    if(target&&dist(point,target)<=14){
      target.combatAt=state.time;
      target.hp-=Math.max(1,Math.round((10+site.age*3)*(1-villageUnitStats(target).armor)*formationMitigation(target,'ranged',(point.x-target.x)*(target.facingX??1)+(point.y-target.y)*(target.facingY??0)>=0)*morale.incoming/(1+(state.universalPassives?.troopStats??0))));
      contact(state,point,target,'tower',true,true);
    }
  }
  battle.guards=live(battle.guards);
  if(!battle.center){
    for(const u of army()){u.order='patrol';u.x=65+u.id%3;u.y=64+u.id%4;earnSoldierMerit(u,6);changeSoldierLoyalty(u,5);}
    deposit(state,site.resources);
    state.rewards.push({site:battle.site,id:'siege-'+state.time+'-'+(++state.seq)});
    if(!state.victories.includes(battle.site))state.victories.push(battle.site);
    state.campaign=null;notify(state,'攻陷 '+site.name+'！戰利品與稱號已結算。');
    logVillage(state,'siege','攻陷 '+site.name+'，已取得遠征戰利品。');
  }else if(!army().length){
    state.campaign=null;raidStart(state,true);
  }else if(!army().some(u=>villageUnits[u.kind].family==='siege')&&(battle.gate||battle.towers.some(Boolean))){
    if(state.time-battle.started<150)return;
    for(const u of army())u.hp=0;
    state.campaign=null;raidStart(state,true);
  }
}

function collapse(state){
  const {victories,rewards,time,seed,losses,seq,log,truceUntil,defenseReport,defenseReports,reportSeen}=state;
  Object.assign(state,newVillage(time,seed),{victories,rewards,losses:losses+1,seq,log,truceUntil,defenseReport,defenseReports,reportSeen});
  notify(state,'你的城鎮中心已被夷為平地，文明火種熄滅，領地退回黑暗時代！',state.losses);
  logVillage(state,'siege',state.lastEvent.text);
}
export function advanceVillage(state,now=Date.now(),maxSteps=Infinity,payWages=null,defense=null){
  const target=clockSeconds(now);
  const raidAccessChanged=syncVillageRaidAccess(state);
  if(target<=state.time)return raidAccessChanged;
  const floor=target-villageOfflineHours*3600;
  state.impacts=[];
  const daily=()=>{
    newDay(state);
    if(state.wageDebt&&payWages?.(state.wageDebt)){
      logVillage(state,'wages','已發放 '+state.wageDebt+' 潮紋幣薪水。');state.wageDebt=0;
    }
  };
  if(floor>state.time){
    if(state.nextRaid&&state.raidUnlockedAt<=state.time)state.nextRaid+=floor-state.time;
    state.time=floor;daily();
  }
  Object.defineProperty(state,'universalPassives',{value:defense?.universalPassives??{},configurable:true,writable:true,enumerable:false});
  let paths=new Map(),attackPaths=new Map(),board,raidBoard,buildingSignature='';
  for(let steps=0;state.time<target&&steps<maxSteps;steps++){
    state.impacts.length=0;
    const town=state.buildings,hasActivity=state.raid||state.nextRaid||state.campaign||town.some(b=>b.queue.length)||
      state.units.some(u=>u.job&&u.job!=='idle'||armyMember(u))||town.filter(ready).length>=3;
    if(!hasActivity){state.time=target;refreshWilds(state);daily();break;}
    state.time++;
    daily();
    const signature=town.map(b=>b.id).join(',');
    if(signature!==buildingSignature){
      board=boardFor(state);raidBoard=boardFor(state,true);buildingSignature=signature;
      paths=new Map();attackPaths=new Map();
    }
    if(state.nextRaid&&state.time>=state.nextRaid){
      scheduleRaid(state);
      if(!state.raid)raidStart(state);
    }
    workVillagers(state,board,paths,defense?.onHarvest);
    workQueues(state,board);
    if(!state.onboardingComplete&&villageOnboardingComplete(state))state.onboardingComplete=true;
    const force=state.units.filter(u=>armyMember(u)&&u.hp>0);
    const fed=consumeVillageRations(state,force.length);
    const activeRaid=state.raid, buildingsBefore=state.buildings.length;
    collectWilds(state);
    refreshWilds(state);
    const commanded=dispatchAncient(state,defense,board,paths);
    localArmy(state,board,paths,fed,commanded);
    fightWilds(state,board,attackPaths,fed);
    fightRaid(state,raidBoard,attackPaths,fed);
    fightSiege(state,fed,defense);
    for(const unit of force){
      if(state.buildings.filter(ready).length<buildingsBefore&&state.buildings.some(b=>b.hp<=0))changeSoldierLoyalty(unit,-5);
      tickSoldierLoyalty(unit,fed,state.time);recoverVillageTroop(unit,state.age,state.time,fed);
    }
    const fallen=!(findCenter(state)?.hp>0);
    if(activeRaid&&(fallen||!state.raid)){
      const result=fallen?'城鎮中心失守':'成功擊退怪物軍團';
      const troopCount=force.filter(u=>u.hp>0).length;
      const hero=defense?.ancient?.hero;
      const text=result+'。存活士兵 '+troopCount+' 名；城鎮中心耐久 '+Math.max(0,findCenter(state)?.hp??0)+'；'+
        (hero?'古代英雄 '+ancientHero(hero.id).name+' 剩餘 '+hero.hp+' 生命。':'古代英雄未在場或已離隊。');
      state.defenseReport={at:state.time,text,offline:Boolean(defense?.offline)};
      if(defense?.offline)state.defenseReports=[...(state.defenseReports??[]),state.defenseReport].slice(-12);
      logVillage(state,'siege',text);
      if(!fallen){
        for(const unit of force.filter(u=>u.hp>0)){earnSoldierMerit(unit,6);changeSoldierLoyalty(unit,4);}
        if(hero){hero.xp+=35;hero.merit+=4;hero.loyalty=Math.min(100,hero.loyalty+5);}
        if(state.rewards.length<100)state.rewards.push({site:'defense',id:'siege-'+state.time+'-'+(++state.seq)});
      }else if(hero){hero.loyalty=Math.max(0,hero.loyalty-20);settleAncient(defense.ancient,state.time*1000);}
    }
    if(fallen){collapse(state);buildingSignature='';continue;}
    state.units=live(state.units);
    collectWilds(state);
    state.buildings=live(state.buildings);
  }
  return true;
}
