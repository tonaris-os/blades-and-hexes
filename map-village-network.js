import { ancientHero,ancientLevel } from './map-ancient-heroes.js';
import { chargeDamage,chargeEligible,charging,chargeSpeed,flamingSiege,formationMitigation,fortificationBonus,orderVillageCharge } from './map-village-tactics.js';
import { hasVillageBuilding,createVillage,villageUnitStats,consumeVillageRations,recoverVillageTroop,
  villageMorale,villageSiegeProtection,truceSeconds,logVillage } from './map-village-rts.js';
import { academyMaterials,isVillageResource,territoryGateMap,territoryHomeMap,villageDay } from './map-village-economy.js';
import { resourceNames,villageBuildings,villageSize,villageUnits } from './map-village-rts-data.js';
import { forgeCores,forgeMaterialIds,mitigateMythicPvp,pvpRetaliation } from './map-equipment-system.js';
import { trophyItems } from './map-collection-system.js';
import { lootItems,roomForLoot } from './map-loot-catalog.js';
import { spendItems } from './map-economy.js';
import { cleanSoldierHonor,changeSoldierLoyalty,earnSoldierMerit,tickSoldierLoyalty,soldierDeserts } from './map-village-honor.js';

export const siegeDuration=1800, siegePreparation=30;
const siegeClock=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Taipei',hour:'2-digit',hourCycle:'h23'});
export const siegeRegistrationOpen=now=>Number(siegeClock.format(now))>=12;
export const relations={ally:'同盟',neutral:'中立',hostile:'敵對'};
const names=['銀楓商隊','鳴砂戍團','玄羽寨主'];
const peerIds=[...names.map((_,i)=>'caravan-'+(i+1)),'estate-caravan'];
const military=village=>village.units.filter(u=>u.kind!=='villager'&&u.order!=='expedition'&&u.hp>0);
const blank=()=>({food:0,wood:0,gold:0,stone:0});
const validOwner=id=>typeof id==='string'&&/^[a-z0-9-]{1,80}$/.test(id);
const textId=(a,b)=>[a,b].sort().join(':');
const item=(id,quantity)=>({id,quantity,level:1,rarity:'common'});
const validAmount=(n,max=1e9)=>Number.isSafeInteger(n)&&n>0&&n<=max;
export const villageCommodities=[...Object.keys(academyMaterials),...Object.keys(resourceNames).filter(isVillageResource),...forgeMaterialIds,...Object.keys(trophyItems)];
const knownCommodity=id=>villageCommodities.includes(id);
const seconds=stamp=>Math.floor(stamp/1000);
export const commodityName=id=>resourceNames[id]??lootItems[id]?.name;
export const villageRelation=(network,a,b)=>a===b?'ally':network.relations[textId(a,b)]??'neutral';

export function cleanVillageNetwork(raw={}){
  const list=value=>Array.isArray(value)?value:[];
  return {seq:Number.isSafeInteger(raw?.seq)?Math.max(0,raw.seq):0,
    relations:Object.fromEntries(Object.entries(raw?.relations??{}).filter(([id,relation])=>
      id.split(':').length===2&&id.split(':').every(validOwner)&&Object.hasOwn(relations,relation)).slice(-100)),
    peers:Object.fromEntries(peerIds.filter(id=>raw?.peers&&Object.hasOwn(raw.peers,id)).map(id=>[id,raw.peers[id]])),
    estateListings:Object.fromEntries(Object.entries(raw?.estateListings??{}).filter(([id,row])=>
      validOwner(id)&&row&&validAmount(row.price)&&Number.isSafeInteger(row.at)).slice(-20)),
    estateSales:list(raw?.estateSales).filter(row=>row&&validOwner(row.seller)&&validOwner(row.buyer)&&
      validAmount(row.price)&&Number.isSafeInteger(row.at)&&Number.isSafeInteger(row.tax)).slice(-20),
    listings:list(raw?.listings).filter(row=>row&&validOwner(row.seller)&&knownCommodity(row.kind)&&validAmount(row.count)&&
      validAmount(row.price)&&validAmount(row.id)).slice(-75),
    caravanSales:raw?.caravanSales&&Number.isSafeInteger(raw.caravanSales.day)?
      {day:raw.caravanSales.day,counts:Object.fromEntries(Object.entries(raw.caravanSales.counts??{}).filter(([id,n])=>
        knownCommodity(id)&&validAmount(n,20)))}:{day:0,counts:{}},
    caravanBought:Number.isSafeInteger(raw?.caravanBought)?Math.max(0,raw.caravanBought):0,
    wars:list(raw?.wars).filter(row=>row&&validOwner(row.attacker)&&validOwner(row.defender)&&row.attacker!==row.defender&&
      Number.isSafeInteger(row.at)&&row.end===row.at+siegeDuration&&['attack','defend',null].includes(row.result)&&
      row.sides?.attack&&row.sides?.defend).slice(-24),
    notices:list(raw?.notices).filter(row=>row&&Number.isSafeInteger(row.id)&&typeof row.text==='string').slice(-24)};
}
function announcement(network,text,target=null,at=0,key=null){
  if(key&&network.notices.some(row=>row.key===key&&row.target===target&&at-row.at<20))return;
  network.notices.push({id:++network.seq,text,target,at,key});network.notices=network.notices.slice(-24);
}
function addBuilding(village,kind,x,y){
  village.buildings.push({id:++village.seq,kind,x,y,hp:villageBuildings[kind].hp,work:0,queue:[]});
}
function peerVillage(id,now){
  const i=peerIds.indexOf(id),village=createVillage(now,()=>.24+i*.11);
  village.age=i===2?3:2;
  village.resources={food:155+60*i,wood:230+90*i,gold:90+40*i,stone:160+i*45};
  for(const [kind,x,y] of [['house',55,56],['market',56,63],['barracks',64,53],['gate',66,61],
    ['tower',66,57],['tower',66,66],['wall',66,63],['house',55,66],['academy',62,67]])addBuilding(village,kind,x,y);
  const kinds=['spear','crossbow','knight','sword','archer','ram'].filter(k=>villageUnits[k]);
  for(let j=0;j<10+i*5;j++){
    const kind=kinds[j%kinds.length];village.units.push({id:++village.seq,kind,x:61+j%5,y:58+j%6,hp:villageUnits[kind].hp,order:'patrol',step:j%4});
  }
  return village;
}
export function localVillageActors(network,local,now){
  const actors=new Map(local.map(row=>[row.id,row]));
  for(const [i,id] of peerIds.entries()){
    const saved=network.peers[id];
    const defaultVillage=i===3?null:peerVillage(id,now);
    actors.set(id,{id,name:names[i]??'萬國地產商隊',zone:territoryHomeMap(Math.min(4,i+2)),role:['knight','archer','samurai'][i]??'knight',level:18+i*10,
      village:structuredClone(saved?saved.village:defaultVillage),wallet:saved?.wallet??2000,
      villageRebuildCooldownUntil:saved?.villageRebuildCooldownUntil??0,
      estateFunds:saved?.estateFunds??(i===3?10_000_000:0),bag:structuredClone(saved?.bag??[]),peer:true});
  }
  return actors;
}
function changeItem(actor,id,count){
  if(isVillageResource(id)){
    if(!actor.village||actor.village.resources[id]+count<0||actor.village.resources[id]+count>1e9)return false;
    actor.village.resources[id]+=count;return true;
  }
  if(count<0){
    const available=actor.bag.reduce((n,row)=>n+(row.id===id?row.quantity:0),0);
    if(available<-count)return false;
    spendItems(actor.bag,key=>key===id,-count);
    actor.bag=actor.bag.filter(stack=>stack.quantity>0);
    return true;
  }
  const grade=trophyItems[id]?.rarity??(forgeCores[id]?(forgeCores[id].tier==='world'?'legendary':'epic'):'common');
  const stack=actor.bag.find(row=>row.id===id&&row.rarity===grade&&row.level===1);
  if(count>roomForLoot(actor.bag,{id},stack,actor.bagCapacity??200))return false;
  if(stack){
    if(!Number.isSafeInteger(stack.quantity+count))return false;
    stack.quantity+=count;
    if(!stack.quantity)actor.bag.splice(actor.bag.indexOf(stack),1);
  }else{
    actor.bag.push({...item(id,count),rarity:grade});
  }
  return true;
}
export function villageMarketOffers(network,now){
  const day=villageDay(seconds(now)),used=network.caravanSales.day===day?network.caravanSales.counts:{};
  const caravan=[...Object.keys(academyMaterials),...Object.keys(resourceNames).filter(isVillageResource)].map((kind,index)=>({
    id:'caravan:'+kind,seller:'caravan',name:'遠洋商隊',kind,count:(index<4?8:20)-(used[kind]??0),
    price:[95,135,225,345,16,23,29][index],
  })).filter(row=>row.count);
  return [...network.listings,...caravan];
}
const active=(network,id)=>network.wars.find(w=>!w.result&&(w.attacker===id||w.defender===id));
export const activeVillageSiege=active;
export const joinedVillageSiege=(network,id)=>network.wars.find(w=>!w.result&&
  Object.hasOwn(w.allies??{},id)&&inField(w.allies[id],w.tick)&&villageRelation(network,w.defender,id)==='ally');
export const defensiveVillageSiege=(network,id,host)=>!active(network,id)&&
  network.wars.find(w=>!w.result&&w.defender===host&&w.attacker!==id&&villageRelation(network,host,id)==='ally');
function makeHero(actor){
  const level=actor.level??1;
  const hp=Math.max(240,260+level*18);
  return {hp,max:hp,power:10+level*1.9,gear:actor.gear,appearance:actor.appearance,
    mp:80+level*3,ready:0,role:actor.role,skillRanks:actor.learned??{},universalPassives:actor.universalPassives??{},x:60,y:61};
}
function makeSide(actor){
  const village=actor.village;
  const defenses=kind=>village.buildings.filter(b=>b.kind===kind&&!b.work).reduce((sum,b)=>sum+b.hp,0);
  const gate=defenses('gate')+Math.floor(defenses('wall')*.28),tower=defenses('tower');
  const leader=actor.ancientHero,profile=ancientHero(leader?.id);
  const marshal=profile&&leader.hp>0?{name:profile.name,role:profile.role,hp:leader.hp,guardSize:leader.guardSize,
    power:12+ancientLevel(leader)*2.9,skill:profile.skill}:null;
  return {marshal,army:military(village).map(unit=>({...cleanSoldierHonor(unit),id:unit.id,hp:unit.hp,
    kind:unit.kind,level:unit.level,x:unit.x,y:unit.y,combatAt:unit.combatAt})),age:village.age,
    hero:makeHero(actor),troopStats:actor.universalPassives?.troopStats??0,resources:{food:village.resources.food},rationTicks:village.rationTicks??0,
    sites:Object.fromEntries(['gate','tower','center'].flatMap(kind=>{
      const site=village.buildings.find(b=>b.kind===kind&&!b.work);
      return site?[[kind,{x:site.x,y:site.y}]]:[];
    })),
    walls:village.buildings.filter(b=>b.kind==='wall'&&!b.work).slice(0,24).map(({x,y})=>({x,y})),
    gate,tower,gateMax:gate,towerMax:tower,
    center:village.buildings.find(b=>b.kind==='center').hp,last:0,target:'army'};
}
function damageArmy(source,target,power,second,kind){
  let remainder=power;
  const line=target.army.filter(u=>u.hp>0).sort((a,b)=>{
    const priority=u=>villageUnits[u.kind].family==='siege'?2:villageUnits[u.kind].family==='ranged'?1:0;
    return priority(a)-priority(b)||a.id-b.id;
  });
  while(line.length&&remainder>0){
    const u=line[0];
    const pierce=kind==='teppo'?(villageUnits.teppo.pierce??0):0;
    const armor=villageUnitStats(u).armor*(1-pierce)*(u.fracturedUntil>second?.75:1);
    const incoming=(1-armor)*formationMitigation(u,kind==='teppo'?'ranged':kind,true)*
      villageMorale(target.resources?.food>0).incoming/(1+(target.troopStats??0));
    const hit=Math.min(u.hp,remainder*incoming);
    u.combatAt=second;
    u.hp-=hit;remainder-=hit/incoming;
    if(soldierDeserts(u,villageUnitStats(u,target.age).hp,second))u.hp=0;
    if(u.hp<=.00001){u.hp=0;line.shift();}
  }
  // Heroes can still contest once their formations are depleted.
  if(target.hero.hp>0&&remainder>0)target.hero.hp=Math.max(0,target.hero.hp-remainder);
  source.last=second;
}
const armyDps=(side,other)=>{
  const family=villageUnits[other.army.find(u=>u.hp>0)?.kind]?.family;
  return side.army.reduce((p,u)=>u.hp>0?p+villageUnitStats(u).attack*(family&&villageUnits[u.kind].counter===family?1.65:1)*
    (1+villageUnitStats(u).critical*.5):p,0)*
    villageMorale(side.resources?.food>0).attack*(1+(side.troopStats??0));
};
const siegeDps=(side,stage)=>side.army.reduce((p,u)=>{
  if(u.hp<=0)return p;
  const spec=villageUnits[u.kind];
  return p+(spec.buildingPower??(spec.fortifications?fortificationBonus(u,stage)*.75:0))*villageUnitStats(u).attack;
},0)*
  villageMorale(side.resources?.food>0).attack*(1+(side.troopStats??0));
const sideOf=(war,id)=>war.attacker===id?'attack':'defend';
function walkSiegeHero(hero,side,gate){
  hero.moving=false;
  if(hero.hp<=0||!hero.to||hero.staggerUntil>hero.clock)return;
  const x=side==='attack'&&gate>0?Math.min(62,hero.to.x):hero.to.x;
  const dx=x-hero.x,dy=hero.to.y-hero.y;
  const travel=Math.hypot(dx,dy);
  if(!travel)return;
  const speed=2.7*(1+(hero.appearance?.polymorph?.moveSpeed??0))*(1+(hero.universalPassives?.pvpSpeed??0));
  hero.moving=true;hero.heading=[dx,dy];
  if(travel<=speed){hero.x=x;hero.y=hero.to.y;}
  else{hero.x+=dx/travel*speed;hero.y+=dy/travel*speed;}
}
function strikeSiegeHero(source,target,damage,second,control=false){
  if(source.hp<=0||target.hp<=0)return;
  const time=second*1000,gear=source.gear;
  const pressure=damage*(1+pvpRetaliation(gear,source,time));
  const armor=target.gear?.siegeArmor??0;
  const adjusted=pressure/(1+armor*(1-Math.min(1,(gear?.pvpPierce??0)+(source.universalPassives?.pvpPenetration??0)))*.005);
  target.hp=Math.max(0,target.hp-mitigateMythicPvp(target,target.gear,time,adjusted,pressure*(gear?.pvpTrueDamage??0)));
  if(control&&((second*37)%100)/100>=(target.gear?.pvpControl??0))
    target.staggerUntil=second+2*(1-(target.gear?.pvpDuration??0));
}
function inField(member,stamp){
  return member.present&&stamp-(member.seen??stamp)<=20;
}
function fieldSupport(war){
  return Object.values(war.allies??{}).filter(member=>inField(member,war.tick)&&member.hero.hp>0);
}
const heroPower=hero=>hero.hp>0?hero.power*(1+(hero.appearance?.polymorph?.attackSpeed??0)):0;
export function siegeFormation(side,second,starts,index,position={},chargeAdvance=0){
  const attacker=side==='attack',advance=attacker?Math.min(23,Math.max(0,(second-starts)*23/35)):0;
  return {x:(attacker?33+advance-(index%5)*1.25:position.x??67)+(attacker?1:-1)*chargeAdvance,
    y:attacker?49+Math.floor(index/5)*2.1:position.y??62+index%9};
}
function formationTick(war,name,side,opponent,structure,stage){
  const second=war.tick,attacker=name==='attack';
  const front=side.army.filter(unit=>unit.hp>0);
  const victims=opponent.army.filter(unit=>unit.hp>0);
  const contacts=war.impacts;
  let burst=0;
  front.forEach((unit,index)=>{
    const def=villageUnits[unit.kind],family=def.family;
    const active=charging(side,second)&&chargeEligible(unit);
    if(active)unit.chargeAdvance=Math.min(8,(unit.chargeAdvance??0)+def.speed*(chargeSpeed-1));
    const from=siegeFormation(name,second,war.at,index,{x:unit.x??structure.x+3,y:unit.y},unit.chargeAdvance??0);
    const target=attacker?structure:{x:Math.min(structure.x-2,33+Math.max(0,(second-war.at)*23/35)),y:from.y};
    const gap=Math.abs(target.x-from.x);
    if(contacts.length<36&&((family==='ranged'&&second%3===0)||flamingSiege(unit.kind)&&second%4===0)){
      const walls=opponent.walls;
      const wall=attacker&&flamingSiege(unit.kind)&&stage==='gate'&&walls?.length&&index%3===0?
        walls[(second+index)%walls.length]:null;
      contacts.push({from,to:wall??{...target,y:target.y+(index%5-2)*.36},
        kind:unit.kind==='teppo'||flamingSiege(unit.kind)?unit.kind:'ranged',enemy:attacker,fort:false});
    }
    if(gap>Math.max(8,def.range+3)||!victims.length)return;
    const bonus=chargeDamage(side,unit,second);
    if(!bonus)return;
    burst+=villageUnitStats(unit).attack*bonus*.12;
    const targets=unit.kind==='war_chariot'?victims.filter(foe=>villageUnits[foe.kind].family==='infantry').slice(0,4):
      victims.slice(0,unit.kind==='akazonae'?4:1);
    for(const victim of targets){
      victim.chargeAdvance=Math.max(-4,(victim.chargeAdvance??0)-1.25);
      if(unit.kind==='akazonae')victim.fracturedUntil=second+4;
      if(unit.kind==='war_chariot'&&heroPower(side.hero))victim.hp=Math.max(0,victim.hp-def.attack*.06);
    }
    if(contacts.length<54)contacts.push({from,to:target,kind:unit.kind==='akazonae'?'flame-charge':'charge',enemy:attacker,fort:false});
  });
  if(side.marshal?.hp>0&&victims.length&&second-war.at>=5&&second>=(side.marshal.ready??0)){
    side.marshal.ready=second+20;side.marshal.cast=second;
    orderVillageCharge(side,front,second);
    burst+=side.marshal.power*.1;
  }
  return burst;
}
export function advanceVillageWar(war,now){
  const until=Math.min(war.end,seconds(now));
  if(war.result||until<=war.tick)return;
  const {attack,defend}=war.sides;
  while(war.tick<until&&!war.result){
    war.tick++;
    for(const side of [attack,defend]){
      const army=side.army.filter(u=>u.hp>0);
      const fed=side.resources&&consumeVillageRations(side,army.length);
      for(const soldier of army)tickSoldierLoyalty(soldier,fed,war.tick);
      if(war.tick<=war.at)for(const soldier of army)recoverVillageTroop(soldier,side.age,war.tick,fed);
    }
    if(war.tick<=war.at)continue;
    war.impacts=[];
    attack.hero.clock=defend.hero.clock=war.tick;
    walkSiegeHero(attack.hero,'attack',defend.gate);
    walkSiegeHero(defend.hero,'defend',defend.gate);
    const pressure=armyDps(attack,defend),response=armyDps(defend,attack);
    const stage=defend.gate>0?'gate':defend.tower>0?'tower':'center';
    const structure=defend.sites?.[stage]??{x:stage==='gate'?64:stage==='tower'?71:75,y:61};
    const attackCharge=formationTick(war,'attack',attack,defend,structure,stage);
    const defendCharge=formationTick(war,'defend',defend,attack,structure,stage);
    const siege=siegeDps(attack,stage);
    if(attack.target!=='army'||!defend.army.some(u=>u.hp>0)){
      const prior=defend[stage];
      defend[stage]=Math.max(0,defend[stage]-(siege+(stage==='center'?pressure*.25+heroPower(attack.hero)*.18:0))*.018);
      if(prior>0&&defend[stage]===0)
        for(const soldier of defend.army)if(soldier.hp>0)changeSoldierLoyalty(soldier,-5);
    }
    function fire(source,target,power,extra){
      const shots=source.army.filter(u=>u.hp>0&&['ranged','siege'].includes(villageUnits[u.kind].family));
      const all=source.army.filter(u=>u.hp>0).length;
      const p=shots.length/Math.max(1,all);
      const gunners=shots.filter(u=>u.kind==='teppo').length/Math.max(1,all);
      const heavy=shots.filter(u=>villageUnits[u.kind].family==='siege').length/Math.max(1,all);
      if(p>gunners+heavy)damageArmy(source,target,power*(p-gunners-heavy),war.tick,'ranged');
      if(gunners)damageArmy(source,target,power*gunners,war.tick,'teppo');
      if(heavy)damageArmy(source,target,power*heavy,war.tick,'siege');
      damageArmy(source,target,power*(1-p)+extra,war.tick);
    }
    fire(attack,defend,(pressure+heroPower(attack.hero)*.6)*(defend.gate>0?.018:.06)*(attack.target==='army'?1:.48),attackCharge);
    fire(defend,attack,(response+heroPower(defend.hero)*.7)*(defend.gate>0?.056:.062),defendCharge);
    if(defend.tower>0)damageArmy(defend,attack,Math.min(90,defend.tower*.12)*(defend.gate>0?.056:.062),war.tick,'ranged');
    const defenders=[defend.hero];
    for(const member of fieldSupport(war)){
      const ally=member.hero;
      ally.clock=war.tick;walkSiegeHero(ally,'defend',defend.gate);
      if(Math.hypot(ally.x-55,ally.y-61)<=14)
        damageArmy(defend,attack,heroPower(ally)*.045,war.tick);
      defenders.push(ally);
    }
    const nearby=defenders.filter(hero=>hero.hp>0&&Math.hypot(attack.hero.x-hero.x,attack.hero.y-hero.y)<=5);
    if(defend.gate<=0&&nearby.length){
      const closest=nearby.reduce((best,hero)=>Math.hypot(attack.hero.x-hero.x,attack.hero.y-hero.y)<
        Math.hypot(attack.hero.x-best.x,attack.hero.y-best.y)?hero:best);
      strikeSiegeHero(attack.hero,closest,heroPower(attack.hero)*.34,war.tick);
      for(const hero of nearby)strikeSiegeHero(hero,attack.hero,heroPower(hero)*.34,war.tick);
    }
    if(defend.center<=0)war.result='attack';
    else if(!attack.army.some(u=>u.hp>0)||war.tick>=war.end)war.result='defend';
  }
}
function resetDefeated(actor,stamp){
  const prior=actor.village;
  const rebuilt=createVillage(stamp,()=>.31);
  Object.assign(rebuilt,{units:[],rebuild:true,wageDebt:0,losses:prior.losses+1,victories:prior.victories,rewards:prior.rewards,log:prior.log,
    lastEvent:{text:'攻城戰敗。文明退回黑暗時代，請在城鎮中心安置首位村民。',loss:prior.losses+1,at:seconds(stamp)}});
  actor.village=rebuilt;
}
function settleWar(network,actors,war,changed){
  if(!war.result||war.settled)return;
  const winnerKey=war.result==='attack'?war.attacker:war.defender;
  const loserKey=winnerKey===war.attacker?war.defender:war.attacker;
  const winner=actors.get(winnerKey),loser=actors.get(loserKey);
  if(!winner?.village||!loser?.village)return;
  for(const [side,actor] of [[war.sides.attack,actors.get(war.attacker)],[war.sides.defend,actors.get(war.defender)]]){
    if(side.resources){
      actor.village.resources.food=side.resources.food;
      actor.village.rationTicks=side.rationTicks;
    }
  }
  const resources={...loser.village.resources};
  network.listings=network.listings.filter(offer=>{
    if(offer.seller!==loser.id||!isVillageResource(offer.kind))return true;
    resources[offer.kind]+=offer.count;return false;
  });
  const won=war.sides[war.result];
  const troops=new Map(won.army.map(u=>[u.id,u]));
  winner.village.units=winner.village.units.flatMap(u=>{
    const fought=troops.get(u.id);
    if(!fought)return [u];
    if(fought.hp<=0)return [];
    const survivor={...u,...cleanSoldierHonor(fought),hp:Math.ceil(fought.hp),order:'patrol',combatAt:war.tick};
    changeSoldierLoyalty(survivor,6);earnSoldierMerit(survivor,8);
    return [survivor];
  });
  if(war.result==='defend'){
    const center=winner.village.buildings.find(b=>b.kind==='center');
    center.hp=Math.max(1,Math.ceil(won.center));
    const initial=makeSide(winner);
    winner.village.buildings=winner.village.buildings.filter(b=>{
      const section=b.kind==='tower'?'tower':['wall','gate'].includes(b.kind)?'gate':null;
      if(section&&!b.work){
        const max=won[section+'Max']??initial[section];
        if(max)b.hp=Math.ceil(b.hp*won[section]/max);
      }
      return b.hp>0;
    });
  }
  resetDefeated(loser,war.tick*1000);
  for(const kind of Object.keys(blank()))winner.village.resources[kind]+=resources[kind];
  winner.village.time=war.tick;
  winner.village.nextRaid=Math.max(winner.village.nextRaid,war.tick+120);
  winner.village.lastEvent={text:'攻城戰勝利，已接收 '+loser.name+' 的全部領地庫存。',at:war.tick,loss:0};
  for(const actor of [winner,loser]){
    actor.village.truceUntil=war.tick+truceSeconds;
    logVillage(actor.village,'siege',actor===winner?
      '攻城勝利。接收 '+loser.name+' 的剩餘庫存。已啟用 12 小時休戰保護。':
      '攻城戰敗。'+winner.name+' 接收庫存，領地退回黑暗時代。已啟用 12 小時休戰保護。',war.tick);
  }
  war.settled=true;war.claim=resources;
  changed.add(winnerKey);changed.add(loserKey);
  announcement(network,winner.name+' 擊敗 '+loser.name+'，接收全部領地庫存。');
}

export function applyVillageNetwork(network,actors,self,action,now,zone){
  const changed=new Set(),me=actors.get(self);
  if(!me)return {status:'invalid',changed};
  const stamp=seconds(now);
  const done=value=>({status:'success',changed,...value});
  const fail=status=>({status,changed});
  const foe=actors.get(action.to);
  const dirty=actor=>changed.add(actor.id);
  const engaged=id=>active(network,id)??joinedVillageSiege(network,id);
  const atMarket=id=>hasVillageBuilding(actors.get(id)?.village,'market')&&!active(network,id);
  if(action.kind==='caravan'){
    if(stamp-network.caravanBought<45||active(network,self))return fail('none');
    const quotes=Object.fromEntries(villageMarketOffers(network,now).filter(row=>row.seller==='caravan').map(row=>[row.kind,row.price]));
    const offer=network.listings.find(row=>row.seller===self&&stamp-(row.at??stamp)>=45&&row.price<=quotes[row.kind]*1.12);
    if(!offer)return fail('none');
    const buyer=actorCaravan(actors,stamp),count=Math.min(offer.count,3,Math.floor(buyer.wallet/offer.price));
    if(!count)return fail('none');
    const result=applyVillageNetwork(network,actors,buyer.id,{kind:'buy',id:offer.id,count},now,buyer.zone);
    if(result.status==='success')network.caravanBought=stamp;
    return result;
  }
  if(['tick','cast','focus','move','charge','join-defense','leave-defense'].includes(action.kind)){
    const joining=action.kind==='join-defense';
    const war=joining?defensiveVillageSiege(network,self,foe?.id):engaged(self);
    if(!war)return fail('none');
    if(joining&&(me.peer||zone!==foe.zone||engaged(self)&&engaged(self)!==war))return fail('gate');
    if(joining&&war.allies?.[self]&&inField(war.allies[self],war.tick))return fail('none');
    if(action.kind==='tick'&&stamp<=war.tick)return fail('none');
    if(action.kind==='charge'&&stamp<war.at)return fail('locked');
    for(const side of ['attack','defend']){
      const participant=actors.get(side==='attack'?war.attacker:war.defender);
      if(!participant?.village)continue;
      const troop=war.sides[side];
      troop.hero.appearance=participant.appearance;
      troop.resources??={food:participant.village.resources.food};
      troop.rationTicks??=participant.village.rationTicks??0;
    }
    advanceVillageWar(war,now);
    if(joining&&!war.result){
      const allies=war.allies??={};
      const first=!Object.hasOwn(allies,self);
      const member=allies[self]??={hero:{...makeHero(me),x:67,y:66},present:false};
      member.present=true;member.seen=Math.max(stamp,war.at);
      if(first){
        logVillage(foe.village,'visit',me.name+' 加入領地協防。',stamp);
        dirty(foe);
      }
      return done({war});
    }
    if(war.allies?.[self]){
      if(action.kind==='leave-defense')war.allies[self].present=false;
      else war.allies[self].seen=Math.max(stamp,war.at);
    }
    if(!war.result&&stamp>=war.at){
      const ally=war.allies?.[self]?.present?war.allies[self]:null;
      const side=sideOf(war,self),unit=war.sides[side],hero=ally?.hero??unit.hero;
      if(action.kind==='charge'){
        if(ally||hero.hp<=0)return fail('locked');
        const status=orderVillageCharge(unit,unit.army,stamp);
        if(status!=='success')return fail(status);
      }
      if(action.kind==='focus'&&!ally&&side==='attack'&&['army','structure'].includes(action.target))unit.target=action.target;
      if(action.kind==='move'&&[action.x,action.y].every(n=>Number.isInteger(n)&&n>=2&&n<=villageSize-3)){
        hero.to={x:action.x,y:action.y};
      }
      if(action.kind==='cast'){
        const mana=validAmount(action.mana,90)?action.mana:12;
        if(hero.ready>stamp||hero.hp<=0||hero.mp<mana)return done({war});
        hero.mp-=mana;hero.ready=stamp+6;hero.cast=stamp;
        const enemy=war.sides[side==='attack'?'defend':'attack'];
        if(action.support){
          const target=ally&&unit.hero.hp>0&&unit.hero.hp<unit.hero.max&&Math.hypot(hero.x-unit.hero.x,hero.y-unit.hero.y)<=8?unit.hero:hero;
          target.hp=Math.min(target.max,target.hp+hero.power*2.1);
        }
        else{
          const rank=(hero.skillRanks[action.skill]?.rank??0)+(hero.gear?.skillRanks?.[action.skill]??0);
          const power=hero.power*(2.1+Math.min(1.5,rank*.10));
          const targets=side==='attack'?[enemy.hero,...fieldSupport(war).map(m=>m.hero)]:[enemy.hero];
          const target=targets.filter(t=>t.hp>0).sort((a,b)=>Math.hypot(hero.x-a.x,hero.y-a.y)-Math.hypot(hero.x-b.x,hero.y-b.y))[0];
          if(target&&Math.hypot(hero.x-target.x,hero.y-target.y)<=8)
            strikeSiegeHero(hero,target,power,stamp,action.control);
          else damageArmy(unit,enemy,power,stamp);
        }
      }
    }
    settleWar(network,actors,war,changed);
    return done({war});
  }
  if(action.kind==='relation'){
    if(!foe||foe===me||!Object.hasOwn(relations,action.relation)||engaged(self)||engaged(foe.id))return fail('invalid');
    network.relations[textId(self,foe.id)]=action.relation;
    return done();
  }
  if(action.kind==='declare'){
    if(!foe?.village||!me.village||foe===me||villageRelation(network,self,foe.id)!=='hostile'||!territoryGateMap(zone)||zone!==foe.zone||
      engaged(self)||engaged(foe.id)||[me,foe].some(actor=>actor.village.campaign))return fail('gate');
    const protection=villageSiegeProtection(foe.village,stamp);
    if(protection)return fail(protection);
    if(!military(me.village).length)return fail('army');
    if(!siegeRegistrationOpen(now))return fail('night-truce');
    const war={id:++network.seq,attacker:self,defender:foe.id,at:stamp+siegePreparation,end:stamp+siegePreparation+siegeDuration,
      tick:stamp,result:null,settled:false,allies:{},sides:{attack:makeSide(me),defend:makeSide(foe)}};
    war.sides.attack.hero.x=47;war.sides.defend.hero.x=66;
    war.sides.attack.target='structure';
    network.wars=[...network.wars.filter(w=>!w.result),...network.wars.filter(w=>w.result).slice(-12),war];
    if(me.village.truceUntil>stamp){
      me.village.truceUntil=0;
      logVillage(me.village,'siege','主動向 '+foe.name+' 宣戰，休戰保護提前解除。',stamp);
    }
    logVillage(me.village,'siege','向 '+foe.name+' 宣戰，備戰 30 秒。',stamp);
    logVillage(foe.village,'siege',me.name+' 已在入口宣戰，備戰 30 秒。',stamp);
    dirty(foe);
    announcement(network,me.name+' 已在野外入口向 '+foe.name+' 宣戰。30 秒後開戰，戰時 30 分鐘。');
    announcement(network,'烽火警報｜'+me.name+' 已向你的領地宣戰。請回防！',foe.id,stamp,'siege-'+war.id);
    return done({war});
  }
  if(action.kind==='visit'){
    if(!foe?.village||foe===me||engaged(self)||active(network,foe.id))return fail('locked');
    const relation=villageRelation(network,self,foe.id);
    if(action.move==='enter'){
      const text=me.name+' 進入領地（'+relations[relation]+'）。';
      if((foe.village.log??[]).some(row=>row.kind==='visit'&&row.text===text&&stamp-row.at<60))return fail('none');
      logVillage(foe.village,'visit',text,stamp);dirty(foe);return done();
    }
    if(action.move==='assist'&&relation==='ally'&&foe.village.raid?.units.length){
      const threat=foe.village.raid.units[0];threat.hp-=21+me.level*2;
      foe.village.raid.units=foe.village.raid.units.filter(u=>u.hp>0);
      if(!foe.village.raid.units.length)foe.village.raid=null;
      dirty(foe);return done();
    }
    if(action.move==='attack'&&relation!=='ally'){
      network.relations[textId(self,foe.id)]='hostile';
      const target=action.targetType==='building'?null:foe.village.units.find(u=>u.id===action.target)??
        military(foe.village)[0];
      if(target){
        const morale=target.kind!=='villager'?villageMorale(foe.village.resources.food>0).incoming:1;
        target.hp-=Math.max(1,Math.round((15+me.level*1.8)*(1-villageUnitStats(target).armor)*morale));
        target.combatAt=stamp;
        foe.village.units=foe.village.units.filter(u=>u.hp>0);
        const text=me.name+' 闖入領地，攻擊'+villageUnits[target.kind].name+'。';
        if(!(foe.village.log??[]).some(row=>row.kind==='siege'&&row.text===text&&stamp-row.at<20))
          logVillage(foe.village,'siege',text,stamp);
        announcement(network,'烽火警報｜'+text+'請回防！',foe.id,stamp,'intrusion-'+self);
        dirty(foe);
      }
      return done({protected:!target});
    }
    return fail('invalid');
  }
  if(action.kind==='list'){
    if(!atMarket(self)||!knownCommodity(action.item)||!validAmount(action.count,1000)||!validAmount(action.price,1e6)||
      network.listings.length>=75)return fail('market');
    if(!changeItem(me,action.item,-action.count))return fail('materials');
    network.listings.push({id:++network.seq,seller:self,kind:action.item,count:action.count,price:action.price,at:stamp});
    logVillage(me.village,'market','寄售 '+commodityName(action.item)+' ×'+action.count+'，每份 '+action.price+' 潮紋幣。',stamp);
    dirty(me);return done();
  }
  if(action.kind==='cancel'){
    const row=network.listings.find(r=>r.id===action.id&&r.seller===self);
    if(!row||active(network,self)||!changeItem(me,row.kind,row.count))return fail('capacity');
    network.listings=network.listings.filter(r=>r!==row);
    logVillage(me.village,'market','下架 '+commodityName(row.kind)+' ×'+row.count+'。',stamp);
    dirty(me);return done();
  }
  if(action.kind==='buy'){
    const row=villageMarketOffers(network,now).find(r=>r.id===action.id);
    const access=atMarket(self)||atMarket(action.market)&&villageRelation(network,self,action.market)!=='hostile';
    const seller=row&&actors.get(row.seller);
    if(!access||active(network,self)||!row||row.seller===self||!validAmount(action.count,row.count)||seller&&active(network,seller.id))return fail('market');
    const cost=action.count*row.price;
    if(me.wallet<cost)return fail('coins');
    if(seller&&!Number.isSafeInteger(seller.wallet+cost))return fail('capacity');
    if(!changeItem(me,row.kind,action.count))return fail('capacity');
    me.wallet-=cost;
    const trade=commodityName(row.kind)+' ×'+action.count+'，共 '+cost+' 潮紋幣。';
    logVillage(me.village,'market','向 '+(seller?.name??row.name??'商隊')+' 購得 '+trade,stamp);
    if(seller){seller.wallet+=cost;logVillage(seller.village,'market','出售給 '+me.name+'：'+trade,stamp);dirty(seller);}
    if(row.seller==='caravan'){
      const day=villageDay(stamp);
      if(network.caravanSales.day!==day)network.caravanSales={day,counts:{}};
      network.caravanSales.counts[row.kind]=(network.caravanSales.counts[row.kind]??0)+action.count;
    }else{
      const remaining=row.count-action.count;
      network.listings=network.listings.flatMap(item=>item.id!==row.id?[item]:remaining?[{...item,count:remaining}]:[]);
    }
    dirty(me);return done();
  }
  return fail('invalid');
}

function actorCaravan(actors,stamp){return actors.get(peerIds[Math.floor(stamp/45)%names.length]);}
