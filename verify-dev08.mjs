import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { SaveManager } from './map-save.js';
import { createLootStore,lootStackKey } from './map-loot.js';
import { createHeroProgression,heroXpAt,heroXpForNext,migrateHeroXp } from './map-hero-progression.js';
import { aggression,alignmentStatus,cleanAlignment,deathConsequence,playerKillPenalty,trainingPityLimit } from './map-dev08.js';
import { getHeroRole } from './map-hero-roles.js';
import { getRegion,mainTown,regions } from './map-world.js';
import { routeThroughPortals } from './map-zone-manager.js';
import { createLayout } from './map-layout.js';
import { findPath } from './map-path.js';
import { createCombat } from './map-combat.js';
import { tradeCategory } from './map-player-trade.js';
import { MonsterTier } from './map-monster-tiers.js';

const memory=new Map();
const storage={getItem:key=>memory.get(key)??null,setItem:(key,value)=>memory.set(key,value)};
const hour=3_600_000;
let now=hour*48;
const box=new SaveManager(storage,{now:()=>now});
box.create(1,'knight','潮汐試劍');
const session=box.open(1);
const loot=createLootStore(session.storage,{now:()=>now,random:()=>.05,huntingAt:()=>true,gearLevelAt:()=>60});
const knight=getHeroRole('knight');
const progression=createHeroProgression(session.storage,undefined,undefined,{npcXpFor:()=>loot.npcXp,
  alignmentFor:()=>loot.hardRules.alignment,hasteFor:()=>loot.hasteStages()});
const neutral={alignment:0,level:1,purpleUntil:0};

assert.equal(cleanAlignment(-90000),-32768);
assert.equal(cleanAlignment(90000),32767);
assert.equal(aggression(neutral,neutral,now,{safe:true}),neutral);
assert.equal(alignmentStatus(0,aggression(neutral,neutral,now).purpleUntil,now).id,'aggressor');
assert.equal(playerKillPenalty(neutral,neutral).alignment,-3000);
assert.equal(playerKillPenalty({...neutral,level:60},neutral).alignment,-8000);
assert.equal(deathConsequence(-3000).dropChance,.85);
assert.equal(loot.recordAdventureKill({tier:MonsterTier.WORLD_BOSS,rank:'boss'}),true);
assert.equal(loot.hardRules.alignment,150);
assert.equal(loot.hardRules.vitality,119);
const neutralDefense=progression.profile(knight);
loot.settlePlayerConduct(s=>({...s,alignment:10000}));
assert.equal(progression.profile(knight).armor,neutralDefense.armor+2);
assert.equal(progression.profile(knight).magicArmor,neutralDefense.magicArmor+2);
assert.equal(progression.profile(knight).alignmentPotion,1.05);

assert.equal(heroXpForNext(40),400000);
assert.equal(heroXpForNext(49),3000000);
for(let level=36;level<60;level++)assert.ok(heroXpForNext(level)>heroXpForNext(level-1));
assert.equal(migrateHeroXp({xpCurveVersion:2,xp:29618826}),heroXpAt(49));
assert.equal(loot.stampAdventure('core-bamboo',false,true).status,'success');
now+=10*hour;
const settled=loot.settleAbsence('core-bamboo',{safe:false,level:4,experience:20,coin:4,material:.08});
assert.equal(settled.minutes,480);
assert.equal(settled.kills,384);
assert.equal(progression.profile(knight).xp,settled.xp);
assert.equal(loot.settleAbsence('core-bamboo',{safe:false,level:4,experience:20,coin:4,material:.08}).kills,0);
let absenceAt=now;
const remoteHunt=createLootStore(null,{now:()=>absenceAt});
assert.equal(remoteHunt.stampAdventure('core-crypt',false,true).status,'success');
absenceAt+=10*hour;
const suppressed=remoteHunt.settleAbsence('core-crypt',{safe:false,level:10,experience:20,coin:4,material:.08,huntEfficiency:.112});
assert.equal(suppressed.kills,Math.floor(settled.kills*.112));

const offer=id=>({item:lootItems[id],unitPrice:1});
const {lootItems}=await import('./map-loot-catalog.js');
for(const id of ['swift_draught','brave_draught','ranger_biscuit'])assert.equal(loot.purchase(offer(id),1),'success');
const stackKey=id=>lootStackKey(loot.bag.find(row=>row.id===id));
assert.equal(loot.useSwiftness(stackKey('swift_draught'),knight).status,'success');
assert.equal(loot.useSwiftness(stackKey('brave_draught'),knight).status,'success');
assert.equal(loot.useSwiftness(stackKey('ranger_biscuit'),knight).status,'role');
assert.equal(loot.hasteStages(),3);
assert.ok(Math.abs(progression.profile(knight).moveSpeed/progression.profile(knight).baseMovementFactor-1.32)<1e-9);

assert.equal(regions.length,201);
const town=createLayout(mainTown),entrance=mainTown.portals.find(portal=>portal.direction==='north');
assert.ok(findPath(town,mainTown.spawn,entrance));
assert.ok(routeThroughPortals(mainTown.id,'pantheon-200',getRegion)?.length);
assert.equal(getRegion('zone-01-town'),undefined);
assert.equal(tradeCategory({id:'rift_scroll_11'}),'scroll');
const gate=loot.drop({hp:0,rank:'boss',tier:MonsterTier.MAP_BOSS,level:8,name:'守門者',family:'drake'},
  'pantheon-010',{x:36,y:24},'knight',0,4,undefined,false,getRegion('pantheon-010'));
assert.ok(gate.items.every(item=>!item.id.startsWith('rift_scroll_')));

const eliteLoot=createLootStore(null,{random:()=>.9999});
for(let index=0;index<trainingPityLimit;index++){
  const result=eliteLoot.drop({hp:0,tier:MonsterTier.ELITE,rank:'elite',family:'drake',level:19,name:'精英'},'core-bamboo',{x:34,y:35},'knight');
  assert.ok(result.items.every(row=>row.id!=='insight_page'&&!/^(stat_manual_|tome_)/.test(row.id)));
}
const coast=getRegion('core-bamboo'),layout=createLayout(coast),combat=createCombat(coast,layout,0,null,loot,knight,progression,null,{random:()=>.1});
let start;
for(let y=coast.spawn.y-4;y<=coast.spawn.y+4&&!start;y++)for(let x=coast.spawn.x-4;x<=coast.spawn.x+4&&!start;x++){
  if(!layout.getCell(x,y).blocked&&!layout.isSafeArea(x,y)&&combat.inviteLocalRival({x,y},100))start={x,y};
}
assert.ok(start);
loot.settlePlayerConduct(record=>({...record,alignment:0}));
combat.update(100,start);
const rival=combat.units.find(unit=>unit.localRival);
assert.ok(rival);
rival.hp=1;
const duelAt={x:Math.round((start.x+rival.x)/2),y:Math.round((start.y+rival.y)/2)};
assert.ok(!layout.isSafeArea(duelAt.x,duelAt.y)&&!layout.getCell(duelAt.x,duelAt.y).blocked);
combat.update(110,duelAt);
combat.attack(duelAt,120,rival);
for(let time=160;time<1100;time+=40)combat.update(time,duelAt);
assert.equal(loot.hardRules.alignment,-3000);
const beforeXp=progression.profile(knight).xp;
const xpLoss=progression.penalizeDeath(knight,-3000);
assert.ok(xpLoss>0);
assert.equal(progression.profile(knight).xp,beforeXp-xpLoss);
assert.equal(loot.deathDrop('core-bamboo',start).status,'success');

const code=await box.export(1), envelope=JSON.parse(Buffer.from(code,'base64').toString());
assert.equal(envelope.version,'1.0.0');
assert.equal(envelope.sha256,createHash('sha256').update(envelope.payload).digest('hex'));
assert.equal((await box.previewImport(code,2)).alignment,-3000);
const altered=JSON.parse(Buffer.from(envelope.payload,'base64').toString());
altered.gold++;
envelope.payload=Buffer.from(JSON.stringify(altered)).toString('base64');
await assert.rejects(box.previewImport(Buffer.from(JSON.stringify(envelope)).toString('base64'),2),/校驗碼不符/);
console.log('DEV 0.8 progression, local PvP exercise, eight-hour offline receipts, new world routes, rare pity, consumables, and SHA-256 save verification passed.');
