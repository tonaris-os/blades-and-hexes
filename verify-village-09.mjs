import assert from 'node:assert/strict';
import { SaveManager } from './map-save.js';
import { createLootStore } from './map-loot.js';
import { heroRoles } from './map-hero-roles.js';
import { passivesFor } from './map-hero-skills.js';
import { booksByTier } from './map-skill-mastery.js';
import { academyCost,academyMaterials,academyDrop,territoryHomeMap,villageDay } from './map-village-economy.js';
import { advanceVillage,createVillage,villageOrder,villageReserve,villageSquads } from './map-village-rts.js';
import { resourceNodes,villageBuildings,villageUnits } from './map-village-rts-data.js';
import { activeVillageSiege,advanceVillageWar,villageRelation,cleanVillageNetwork } from './map-village-network.js';
import { createLayout } from './map-layout.js';
import { getRegion } from './map-world.js';
import { worldMapId } from './map-world-regions.js';
import { findPath } from './map-path.js';

const stamp=Date.UTC(2027,0,15),oneDay=86400_000,lootKey='xuanchao-adventure-loot-v1';
assert.equal(villageDay(stamp/1000)-villageDay(stamp/1000-1),1);
const dawn=createVillage(stamp-1000,()=>.20);
dawn.deposits.woods=0;dawn.units[0].job='wood';
advanceVillage(dawn,stamp);
assert.equal(villageReserve(dawn,resourceNodes.find(node=>node.id==='woods')),960);
assert.equal(dawn.wageDebt,20);
const wagesPaid=[];
advanceVillage(dawn,stamp+45_000,Infinity,debt=>{wagesPaid.push(debt);return true;});
assert.deepEqual(wagesPaid,[20]);
assert.ok(dawn.resources.wood>0&&dawn.wageDebt===0);
const normal=createVillage(stamp,()=>.20), unpaid=createVillage(stamp,()=>.20);
normal.units[0].job=unpaid.units[0].job='wood';unpaid.wageDebt=20;
advanceVillage(normal,stamp+270_000);advanceVillage(unpaid,stamp+270_000);
assert.ok(unpaid.resources.wood<=normal.resources.wood*.40);

for(let map=1;map<=200;map++){
  const id=worldMapId(map);
  const loot=academyDrop(id,'elite',()=>0,1);
  assert.equal(loot.id,Object.keys(academyMaterials)[Math.floor((map-1)/50)]);
  const guard=map<=10?createLayout(getRegion(id)).npcs.find(npc=>npc.id==='territory-guard'):null;
  if(map<=10)assert.ok(guard&&findPath(createLayout(getRegion(id)),getRegion(id).spawn,guard.approach),id);
}
assert.equal(academyDrop('core-harbor','world',()=>0,1),null);
assert.equal(Object.values(booksByTier).flat().filter(book=>book.mark==='被').length,0);
assert.equal(heroRoles.flatMap(passivesFor).length,44);
assert.ok(villageBuildings.house.cost.wood>0&&villageBuildings.house.cost.stone>0);
assert.ok(Object.values(villageUnits).every(unit=>!unit.cost.gold));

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
assert.deepEqual(victory.war.claim,expectedLoot);
for(const id of Object.keys(expectedLoot))assert.equal(saves.inspect(1).data.villageRTS.resources[id],priorWinner[id]+expectedLoot[id]);
const loser=saves.inspect(2).data;
assert.equal(loser.villageRTS.age,0);
assert.equal(loser.villageRTS.buildings.length,1);
assert.equal(loser.villageRTS.units.length,0);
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
console.log('DEV 0.9 territory entrance, Taipei reset, payroll, mint, 44 academy passives, squads, dual-slot escrow, timed diplomacy siege, atomic winner and loser journals, and signed legacy import verified.');
