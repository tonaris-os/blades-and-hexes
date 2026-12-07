import assert from 'node:assert/strict';
import { SaveManager } from './map-save.js';
import { createLootStore } from './map-loot.js';
import { heroRoles } from './map-hero-roles.js';
import { passivesFor } from './map-hero-skills.js';
import { booksByTier } from './map-skill-mastery.js';
import { academyCost,academyMaterials,academyDrop,militaryBlueprintDrop,militaryResearchCost,militaryTechnology,
  territoryHomeMap,villageDay } from './map-village-economy.js';
import { advanceVillage,createVillage,villageOrder,villageReserve,villageSquads,villageUnitStats } from './map-village-rts.js';
import { resourceNodes,villageBuildings,villageUnits } from './map-village-rts-data.js';
import { activeVillageSiege,advanceVillageWar,villageRelation,cleanVillageNetwork,applyVillageNetwork,joinedVillageSiege } from './map-village-network.js';
import { createLayout } from './map-layout.js';
import { getRegion } from './map-world.js';
import { worldMapId } from './map-world-regions.js';
import { findPath } from './map-path.js';
import { playEffect } from './map-audio-sfx.js';

const stamp=Date.UTC(2027,0,15),oneDay=86400_000,lootKey='xuanchao-adventure-loot-v1';
assert.equal(villageDay(stamp/1000)-villageDay(stamp/1000-1),1);
const dawn=createVillage(stamp-1000,()=>.20);
dawn.deposits.woods=0;dawn.units[0].job='wood';
advanceVillage(dawn,stamp);
assert.equal(villageReserve(dawn,resourceNodes.find(node=>node.id==='woods')),960);
assert.equal(dawn.wageDebt,20);
assert.ok(dawn.log.some(row=>row.kind==='resources'&&row.at===stamp/1000));
const drum=[], drumAir=[];
playEffect({tone:(_out,at,hz)=>drum.push([at,hz]),air:(_out,at)=>drumAir.push(at)},null,3,'siegeBeacon');
assert.deepEqual(drum,[[3,91],[3.18,79],[3.4,62]]);
assert.deepEqual(drumAir,[3,3.18,3.4]);
const wagesPaid=[];
advanceVillage(dawn,stamp+45_000,Infinity,debt=>{wagesPaid.push(debt);return true;});
assert.deepEqual(wagesPaid,[20]);
assert.ok(dawn.log.some(row=>row.kind==='wages'&&row.text.includes('已發放')));
assert.ok(dawn.resources.wood>0&&dawn.wageDebt===0);
const normal=createVillage(stamp,()=>.20), unpaid=createVillage(stamp,()=>.20);
normal.units[0].job=unpaid.units[0].job='wood';unpaid.wageDebt=20;
advanceVillage(normal,stamp+270_000);advanceVillage(unpaid,stamp+270_000);
assert.ok(unpaid.resources.wood<=normal.resources.wood*.40);

for(let map=1;map<=200;map++){
  const id=worldMapId(map);
  const loot=academyDrop(id,'elite',()=>0,1);
  assert.equal(loot.id,Object.keys(academyMaterials)[Math.floor((map-1)/50)]);
  assert.equal(militaryBlueprintDrop(id,'normal',()=>0).id,Object.values(militaryTechnology)[Math.floor((map-1)/50)].blueprint);
  const guard=map<=10?createLayout(getRegion(id)).npcs.find(npc=>npc.id==='territory-guard'):null;
  if(map<=10)assert.ok(guard&&findPath(createLayout(getRegion(id)),getRegion(id).spawn,guard.approach),id);
}
assert.equal(academyDrop('core-harbor','world',()=>0,1),null);
assert.equal(Object.values(booksByTier).flat().filter(book=>book.mark==='被').length,0);
assert.equal(heroRoles.flatMap(passivesFor).length,44);
assert.ok(villageBuildings.house.cost.wood>0&&villageBuildings.house.cost.stone>0);
assert.ok(Object.values(villageUnits).every(unit=>!unit.cost.gold));
assert.ok(Object.values(villageUnits).filter(unit=>unit.coins).every(({cost,coins})=>
  cost.food>0&&cost.wood>0&&cost.stone>0&&coins>0));

const rows=new Map();let rejectSlots=false,now=stamp;
const storage={getItem:key=>rows.get(key)??null,setItem(key,value){
  if(rejectSlots&&key.startsWith('xuanchao-save-slot-'))throw Error('interrupted projection');
  rows.set(key,value);
}};
const saves=new SaveManager(storage,{now:()=>now});
saves.create(1,'knight','霜海將軍');saves.create(2,'mage','村寨術師');
const heroes=[saves.open(1),saves.open(2)],me=heroes[0],foe=heroes[1];
const ids=heroes.map(s=>s.data.tradeIdentity);
const [attacker,defender]=ids;
let location=territoryHomeMap(1);
me.bind(()=>({currentZoneId:location,gridX:45,gridY:52}));
function building(village,kind,x,y){
  village.buildings.push({id:++village.seq,kind,x,y,hp:villageBuildings[kind].hp,work:0,queue:[]});
}
function seed(strong){
  const village=createVillage(now,()=>.4);village.age=3;
  village.resources={food:83,wood:92,gold:40,stone:35};
  if(!strong){village.militaryTech.infantry=6;building(village,'blacksmith',51,65);village.buildings.at(-1).level=5;}
  for(const [kind,x,y] of [['market',53,63],['academy',53,58],['mint',62,66],['gate',65,62],['tower',67,56]])
    building(village,kind,x,y);
  for(let i=0;i<(strong?50:2);i++){
    const kind=strong?(i<15?'trebuchet':'paladin'):'militia',def=villageUnits[kind];
    village.units.push({id:++village.seq,kind,x:61+i%4,y:62+i%3,hp:def.hp,order:'patrol',step:0});
  }
  return village;
}
me.commitVillage(seed(true));foe.commitVillage(seed(false));
const troops=villageSquads(me.data.villageRTS);
assert.equal(troops.flatMap(s=>s.members).length,50);
assert.ok(troops.every(s=>s.members.length>=5&&s.members.length<=10));
const materials=Object.keys(academyMaterials).map(id=>({id,level:1,rarity:'common',quantity:60}));
me.storage.setItem(lootKey,JSON.stringify({wallet:450,bag:materials}));
foe.storage.setItem(lootKey,JSON.stringify({wallet:900,bag:[]}));
let bag=createLootStore(me.storage,{accountVault:me,now:()=>now});
const school=passivesFor('knight')[0];
assert.equal(bag.upgradeSkill('knight',school.id),'academy');
for(let i=1;i<=5;i++){
  assert.ok(academyCost(i));
  assert.equal(bag.researchVillagePassive('knight',school.id).rank,i);
}
assert.equal(bag.researchVillagePassive('knight',school.id).status,'max');
assert.equal(bag.researchVillagePassive('mage',passivesFor('mage')[0].id).status,'academy');
assert.equal(me.commitVillageFinance({...me.data.villageRTS,wageDebt:20},1).paid,20);
assert.ok(me.data.villageRTS.log.some(row=>row.kind==='mint'));
assert.ok(me.data.villageRTS.log.some(row=>row.kind==='wages'));
assert.equal(me.data.gold,530);
assert.equal(me.data.villageRTS.resources.gold,30);

const run=(session,action)=>session.villageNetworkCommand(action);
assert.equal(run(me,{kind:'list',item:'academy_rune',count:3,price:47}).status,'success');
const listing=saves.account().villageNetwork.listings[0];
const beforeBuy=saves.inspect(1).data.gold;
assert.equal(run(foe,{kind:'buy',id:listing.id,count:2}).status,'success');
assert.equal(foe.data.gold,806);
assert.equal(saves.inspect(1).data.gold,beforeBuy+94);
assert.equal(foe.data.inventoryItems.find(item=>item.id==='academy_rune').quantity,2);
assert.ok(foe.data.villageRTS.log.some(row=>row.kind==='market'&&row.text.includes('購得')));
assert.ok(saves.inspect(1).data.villageRTS.log.some(row=>row.kind==='market'&&row.text.includes('出售給')));
const current=saves.open(1);
current.bind(()=>({currentZoneId:location,gridX:45,gridY:52}));
bag=createLootStore(current.storage,{accountVault:current,now:()=>now});
assert.equal(run(current,{kind:'relation',to:defender,relation:'ally'}).status,'success');
assert.equal(run(current,{kind:'visit',to:defender,move:'attack'}).status,'invalid');
assert.equal(villageRelation(saves.account().villageNetwork,defender,attacker),'ally');
assert.equal(run(current,{kind:'relation',to:defender,relation:'neutral'}).status,'success');
assert.equal(run(current,{kind:'visit',to:defender,move:'attack',targetType:'building'}).protected,true);
assert.equal(villageRelation(saves.account().villageNetwork,defender,attacker),'hostile');
assert.equal(run(foe,{kind:'list',item:'wood',count:10,price:20}).status,'success');
assert.equal(run(current,{kind:'declare',to:defender}).status,'gate');
location=territoryHomeMap(2);
const declaration=run(current,{kind:'declare',to:defender});
assert.equal(declaration.status,'success');
assert.equal(declaration.war.end-declaration.war.at,1800);
assert.equal(declaration.war.at-Math.floor(now/1000),30);
assert.ok(activeVillageSiege(saves.account().villageNetwork,defender));
const expectedLoot=saves.inspect(2).data.villageRTS.resources;
expectedLoot.wood+=10;
const priorWinner=saves.inspect(1).data.villageRTS.resources;
now+=180_000;
rejectSlots=true;
const victory=run(current,{kind:'tick'});
assert.equal(victory.war.result,'attack');
assert.equal(saves.account().pending.other.length,1);
assert.ok(victory.war.sides.attack.resources.food<priorWinner.food);
expectedLoot.food=victory.war.sides.defend.resources.food;
assert.deepEqual(victory.war.claim,expectedLoot);
for(const id of Object.keys(expectedLoot))assert.equal(saves.inspect(1).data.villageRTS.resources[id],
  (id==='food'?victory.war.sides.attack.resources.food:priorWinner[id])+expectedLoot[id]);
const loser=saves.inspect(2).data;
assert.equal(loser.villageRTS.age,0);
assert.equal(loser.villageRTS.buildings.length,1);
assert.ok(!loser.villageRTS.buildings.some(b=>b.kind==='blacksmith'));
assert.equal(loser.villageRTS.units.length,0);
assert.equal(loser.villageRTS.truceUntil,victory.war.tick+43200);
assert.equal(saves.inspect(1).data.villageRTS.truceUntil,loser.villageRTS.truceUntil);
assert.ok(loser.villageRTS.log.some(row=>row.kind==='siege'&&row.text.includes('攻城戰敗')));
assert.deepEqual(loser.villageRTS.militaryTech,{infantry:0,ranged:0,cavalry:0,siege:0});
assert.equal(loser.gold,806);
assert.equal(loser.inventoryItems.find(item=>item.id==='academy_rune').quantity,2);
assert.equal(villageOrder(loser.villageRTS,{type:'rebuild'}),'success');
assert.equal(loser.villageRTS.units.length,1);
rejectSlots=false;
saves.settleAccount();
assert.equal(foe.syncVillageFromNetwork(),true);
assert.equal(foe.data.villageRTS.rebuild,true);
assert.equal(run(current,{kind:'tick'}).status,'none');
assert.equal(saves.inspect(1).data.learnedSkills[school.id].rank,5);

const clock={at:10,end:1810,tick:1809,result:null,sides:{
  attack:{target:'army',army:[],hero:{hp:100,max:100,power:1}},
  defend:{army:[],gate:150,tower:150,center:300,hero:{hp:100,max:100,power:1}},
}};
advanceVillageWar(clock,1809_999);assert.equal(clock.result,null);
advanceVillageWar(clock,1810_000);assert.equal(clock.result,'defend');
assert.equal(cleanVillageNetwork().notices.length,0);
const envelope=JSON.parse(atob(await saves.export(1)));
assert.equal(envelope.version,'0.9.0');
assert.equal((await saves.previewImport(btoa(JSON.stringify({...envelope,version:'0.8.0'})),3)).version,'0.9.0');

saves.create(3,'archer','兵種科技');
const academy=saves.open(3),foundation=createVillage(now,()=>.42);
foundation.age=3;
foundation.resources={wood:8500,stone:8500,food:5000,gold:0};
for(const [kind,x,y] of [['academy',53,58],['barracks',57,53],['range',63,54],['stable',67,59],['workshop',72,63],['house',54,64]])
  building(foundation,kind,x,y);
foundation.nextRaid+=500;
const army=[['infantry','sword'],['ranged','crossbow'],['cavalry','knight'],['siege','onager']];
for(const [family,kind] of army)
  assert.equal(villageOrder(foundation,{type:'train',kind,id:foundation.buildings.find(b=>b.kind===militaryTechnology[family].building).id},40000),'success');
academy.commitVillage(foundation);
assert.equal(academy.researchVillageMilitary('infantry').status,'funds');
academy.storage.setItem(lootKey,JSON.stringify({wallet:40000,bag:[]}));
assert.equal(academy.researchVillageMilitary('infantry').status,'materials');
const supplies=[...Object.keys(academyMaterials),...Object.values(militaryTechnology).map(tech=>tech.blueprint)];
academy.storage.setItem(lootKey,JSON.stringify({wallet:40000,bag:supplies.map(id=>({id,level:1,rarity:'common',quantity:40}))}));
rejectSlots=true;
assert.throws(()=>academy.researchVillageMilitary('infantry'),/interrupted projection/);
rejectSlots=false;
assert.equal(saves.open(3).data.villageRTS.militaryTech.infantry,0);
let expectedCoins=40000,expectedWood=foundation.resources.wood,expectedStone=foundation.resources.stone;
for(const [index,[family]] of army.entries()){
  for(let rank=1;rank<=index+6;rank++){
    const cost=militaryResearchCost(family,rank);
    expectedCoins-=cost.coins;expectedWood-=cost.wood;expectedStone-=cost.stone;
    assert.equal(academy.researchVillageMilitary(family).level,rank);
  }
}
assert.equal(academy.data.gold,expectedCoins);
assert.equal(academy.data.villageRTS.resources.wood,expectedWood);
assert.equal(academy.data.villageRTS.resources.stone,expectedStone);
const afterTraining=structuredClone(saves.open(3).data.villageRTS);
now+=40_000;advanceVillage(afterTraining,now);
academy.commitVillage(afterTraining);
for(const [index,[family,kind]] of army.entries()){
  const recruit=saves.open(3).data.villageRTS.units.find(u=>u.kind===kind);
  const rank=index+6;
  assert.equal(recruit.level,rank);
  assert.equal(recruit.hp,villageUnitStats(recruit,3).hp);
  assert.ok(villageUnitStats(recruit).attack>villageUnits[kind].attack&&villageUnitStats(recruit).armor>0);
}
for(let rank=7;rank<=10;rank++)assert.equal(academy.researchVillageMilitary('infantry').level,rank);
assert.equal(academy.researchVillageMilitary('infantry').status,'locked');
assert.equal(saves.open(3).data.villageRTS.units.find(u=>u.kind==='sword').level,6);

const scrimmage=cleanVillageNetwork(),scrimmageTime=stamp/1000;
const side=(id,strong=false)=>({id,name:id,village:seed(strong),zone:territoryHomeMap(2),level:15,
  role:'knight',wallet:3000,bag:[],learned:{}});
const invader=side('invader',true),host=side('host'),ally=side('ally'),neutral=side('neutral');
const participants=new Map([invader,host,ally,neutral].map(actor=>[actor.id,actor]));
const networkCommand=(actor,action,delta=0,zone=host.zone)=>
  applyVillageNetwork(scrimmage,participants,actor.id,action,stamp+delta*1000,zone);
assert.equal(networkCommand(ally,{kind:'relation',to:host.id,relation:'ally'}).status,'success');
assert.equal(networkCommand(invader,{kind:'relation',to:host.id,relation:'hostile'}).status,'success');
assert.equal(networkCommand(ally,{kind:'visit',to:host.id,move:'enter'}).status,'success');
assert.ok(host.village.log.some(row=>row.kind==='visit'));
const patrolUnit=host.village.units.find(u=>u.kind==='militia');
const patrolHp=patrolUnit.hp;
assert.equal(networkCommand(invader,{kind:'visit',to:host.id,move:'attack',target:patrolUnit.id}).status,'success');
assert.ok(patrolUnit.hp<patrolHp&&Number.isInteger(patrolUnit.hp));
assert.ok(scrimmage.notices.some(row=>row.target===host.id&&row.text.includes('闖入')));
host.village.age=0;
assert.equal(networkCommand(invader,{kind:'declare',to:host.id}).status,'novice');
invader.village.truceUntil=host.village.truceUntil=scrimmageTime+43200;
host.village.age=1;
assert.equal(networkCommand(invader,{kind:'declare',to:host.id},43199).status,'truce');
assert.equal(invader.village.truceUntil,scrimmageTime+43200);
invader.village.truceUntil+=50;
const rematch=networkCommand(invader,{kind:'declare',to:host.id},43200);
assert.equal(rematch.status,'success');
assert.equal(invader.village.truceUntil,0);
assert.ok(scrimmage.notices.some(row=>row.target===host.id&&row.text.includes('宣戰')));
assert.notEqual(networkCommand(neutral,{kind:'join-defense',to:host.id},43201).status,'success');
assert.equal(networkCommand(ally,{kind:'join-defense',to:host.id},43201,territoryHomeMap(1)).status,'gate');
assert.equal(networkCommand(ally,{kind:'join-defense',to:host.id},43201).status,'success');
assert.equal(joinedVillageSiege(scrimmage,ally.id)?.defender,host.id);
assert.notEqual(networkCommand(ally,{kind:'visit',to:host.id,move:'attack',target:2},43202).status,'success');
const battle=rematch.war, attacking=battle.sides.attack,defending=battle.sides.defend;
networkCommand(ally,{kind:'tick'},43231);
const defendingCenter=defending.center;
const attackHp=attacking.army.reduce((n,u)=>n+u.hp,0);
const allyMp=battle.allies.ally.hero.mp;
assert.equal(networkCommand(ally,{kind:'cast',skill:'demo',mana:12,support:false},43231).status,'success');
assert.equal(battle.allies.ally.hero.mp,allyMp-12);
assert.equal(defending.center,defendingCenter);
assert.ok(attacking.army.reduce((n,u)=>n+u.hp,0)<attackHp);
assert.equal(networkCommand(ally,{kind:'leave-defense'},43231).status,'success');
assert.equal(joinedVillageSiege(scrimmage,ally.id),undefined);
assert.equal(networkCommand(ally,{kind:'join-defense',to:host.id},43232).status,'success');
assert.equal(battle.allies.ally.hero.mp,allyMp-12);

const draft=structuredClone(academy.data.villageRTS);
const barracksId=draft.buildings.find(b=>b.kind==='barracks').id;
const housing={id:++draft.seq,kind:'house',x:81,y:65,hp:100,work:0,queue:[]};
draft.buildings.push(housing);
academy.commitVillage(draft);
const recruit={type:'train',kind:'militia',id:barracksId},beforeArmy=academy.data.villageRTS.resources,beforeWallet=academy.data.gold;
const {coins,cost}=villageUnits.militia;
assert.equal(villageOrder(structuredClone(draft),recruit,coins-1),'coins');
assert.equal(academy.recruitVillage(recruit),'success');
assert.equal(academy.data.gold,beforeWallet-coins);
for(const [id,n] of Object.entries(cost))assert.equal(academy.data.villageRTS.resources[id],beforeArmy[id]-n);
console.log('DEV 0.9 territory entrance, Taipei reset, payroll, mint, 44 academy passives, squads, dual-slot escrow, timed diplomacy siege, atomic winner and loser journals, and signed legacy import verified.');
