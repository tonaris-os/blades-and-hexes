import assert from 'node:assert/strict';
import { SaveManager } from './map-save.js';
import { createLootStore } from './map-loot.js';
import { cleanQuestState,mainQuests,questCalendar,questCommand,questRows,questTitles } from './map-quest-system.js';
import { heroXpAt,statLayoutVersion,xpCurveVersion } from './map-hero-progression.js';
import { getHeroRole } from './map-hero-roles.js';
import { getRegion,explorationMaps } from './map-world.js';
import { ZoneSpawnRegistry,pantheonWorldBosses } from './map-zone-spawn-registry.js';
import { campaignChapters,numberedCampaign } from './map-campaign.js';
import { worldMapId } from './map-world-regions.js';
import { lootItems } from './map-loot-catalog.js';
import { createLayout } from './map-layout.js';
import { createMonsterPopulation } from './map-monsters.js';
import { vehicleRoutes } from './map-transport-routes.js';
import { createVillage } from './map-village-rts.js';
import { harborServices,harborSkillBooks } from './map-npc-system.js';
import { sanctuarySite } from './map-sanctuary.js';
import { MonsterTier } from './map-monster-tiers.js';

const monday=Date.UTC(2027,0,4),day=86400000;
let now=monday+1000,level=1,zone='core-harbor',board=false;
assert.deepEqual(questCalendar(monday-1),{day:monday-day,week:monday-7*day});
assert.deepEqual(questCalendar(monday),{day:monday,week:monday});
assert.equal(questCalendar(monday+6*day).week,monday);
assert.equal(questCalendar(monday+7*day).week,monday+7*day);
assert.equal(ZoneSpawnRegistry['pantheon-012'].MAP_BOSS.name,'東海蟹坊主');
assert.equal(ZoneSpawnRegistry['pantheon-015'].MAP_BOSS,undefined);

const files=new Map(), storage={getItem:key=>files.get(key)??null,setItem:(key,value)=>files.set(key,value)};
const saves=new SaveManager(storage,{now:()=>now});
saves.create(1,'knight','遠征記錄');
const session=saves.open(1),key='xuanchao-adventure-loot-v1', role=getHeroRole('knight');
const ctx=()=>({role:role.id,level,zone,board,village:session.data.villageRTS,ancient:session.ancient});
const loot=createLootStore(session.storage,{now:()=>now,accountVault:session,questContextAt:ctx});
const own=()=>loot.quests('main').rows.find(row=>!row.number&&row.accepted);
const daily=()=>loot.quests('daily');
const weekly=()=>loot.quests('weekly');
const side=id=>loot.quests('side').rows.find(row=>row.id===id);
assert.ok(mainQuests.every(quest=>!quest.reward.items.mythic_shard));
assert.ok(weekly().rows.every(quest=>!quest.reward.items.mythic_shard));
const book=harborSkillBooks(role)[0];
const bagItem=(id,quantity=1)=>({id,quantity,rarity:'common',level:1});
const patchLoot=patch=>{
  session.storage.setItem(key,JSON.stringify({...JSON.parse(session.storage.getItem(key)),...patch}));loot.refresh();
};
const chapter=()=>own().steps.map(step=>step.done);
const powderStore=createLootStore(null,{initialBag:[bagItem('quest_powder_cache')]});
assert.equal(powderStore.openQuestPowderCache('quest_powder_cache/common/1').status,'success');
assert.equal(powderStore.countItem('quest_powder_cache'),0);
assert.equal(powderStore.countItem('enchant_dust'),12);
session.bind(()=>({currentZoneId:zone,gridX:sanctuarySite(getRegion('core-harbor')).x,gridY:sanctuarySite(getRegion('core-harbor')).y}));
patchLoot({wallet:5000,ground:[{id:'test-ore',region:'core-bamboo',x:8,y:8,fellAt:now-750,items:[bagItem('bronze_ore')]}]});
assert.equal(own().id,'awakening');
assert.equal(loot.collect('core-bamboo',{x:8,y:8}).items.length,1);
assert.equal(loot.expandStorage('bag',5,25).status,'success');
assert.equal(loot.purchase(book,1,{npc:{id:'merchant',...harborServices.merchant},region:{id:zone},role}),'success');
session.bindSanctuary(sanctuarySite(getRegion(zone)).respawnPoint);
loot.recordBountyKill({tier:MonsterTier.MAP_BOSS,id:'wrong-map'},'pantheon-015');
assert.deepEqual(chapter(),[1,5,1,1,0]);
loot.recordBountyKill({tier:MonsterTier.MAP_BOSS,id:'exp-map-boss-15'},'pantheon-012');
assert.equal(own().ready,true);
const cashBefore=loot.wallet;
assert.equal(loot.questAction('claim','main/awakening').status,'success');
assert.equal(loot.wallet,cashBefore+500);
assert.equal(loot.questAction('claim','main/awakening').status,'locked');
assert.equal(own(),undefined);
level=10;
assert.equal(own().id,'homestead');

const initialDaily=daily(), patrol=initialDaily.rows[0];
assert.equal(initialDaily.rows.length,5);
assert.equal(loot.questAction('accept',patrol.key,initialDaily.current.daily.at).status,'board');
board=true;
assert.equal(loot.questAction('accept',patrol.key,initialDaily.current.daily.at).status,'success');
const {match,count}=patrol.steps[0];
loot.recordBountyKill({id:'irrelevant',tier:MonsterTier.ELITE},match.zone);
assert.equal(daily().rows[0].steps[0].done,0);
for(let i=0;i<count;i++)loot.recordBountyKill({id:'normal-'+i,tier:MonsterTier.NORMAL},match.zone);
assert.equal(daily().rows[0].ready,true);
assert.equal(loot.questAction('claim',patrol.key,initialDaily.current.daily.at).status,'success');
assert.equal(loot.handover().state.daily.points,25);
const material=daily().rows.find(row=>row.id==='supply-0'), requirement=material.steps[0];
patchLoot({bag:[bagItem(requirement.match.item,requirement.count)]});
assert.equal(loot.questAction('accept',material.key,initialDaily.current.daily.at).status,'success');
assert.equal(loot.questAction('claim',material.key,initialDaily.current.daily.at).status,'success');
assert.equal(loot.countItem(requirement.match.item),0);
const commission=daily().rows.at(-1);
assert.equal(loot.questAction('accept',commission.key,initialDaily.current.daily.at).status,'success');
assert.equal(loot.recordQuest({type:commission.steps[0].event}),true);
assert.equal(loot.questAction('claim',commission.key,initialDaily.current.daily.at).status,'village');
session.commitVillage(createVillage(now));
const food=session.data.villageRTS.resources.food;
assert.equal(loot.questAction('claim',commission.key,initialDaily.current.daily.at).status,'success');
assert.equal(session.data.villageRTS.resources.food,food+45);

zone='pantheon-120';
loot.recordQuest({type:'visit',zone});
assert.equal(loot.questAction('accept',side('echo-120').key).status,'success');
assert.equal(loot.recordQuest({type:'puzzle',id:'echo-121'}),false);
assert.equal(loot.recordQuest({type:'puzzle',id:'echo-120'}),true);
assert.equal(loot.questAction('claim',side('echo-120').key).status,'success');
assert.ok(loot.quests('side').titles.includes('羽蛇觀星者'));
const all=cleanQuestState({...session.questState,seen:explorationMaps.map(map=>'echo-'+map.number)},now);
assert.equal(questRows(all,'side').length,201);

level=48;
const week=weekly().current.weekly.at;
assert.equal(loot.questAction('accept','weekly/world',week).status,'success');
loot.recordBountyKill({id:'not-world',tier:MonsterTier.REGION_BOSS},'pantheon-200');
assert.equal(weekly().rows[0].ready,false);
loot.recordBountyKill({id:'leviathan',tier:MonsterTier.WORLD_BOSS},'pantheon-200');
assert.equal(weekly().rows[0].ready,true);
const mythicBefore=loot.countItem('mythic_shard');
const worldReward=loot.questAction('claim','weekly/world',week);
assert.equal(worldReward.status,'success');
assert.equal(worldReward.reward.items.quest_gold_medal,1);
assert.equal(worldReward.reward.items.quest_powder_cache,2);
assert.equal(loot.countItem('mythic_shard'),mythicBefore);
assert.ok(weekly().rows.every(quest=>!Object.hasOwn(quest.reward.items,'mythic_shard')));
now=monday+day;
assert.equal(loot.questAction('accept',patrol.key,initialDaily.current.daily.at).status,'expired');
assert.equal(daily().rows[0].accepted,false);
assert.equal(weekly().rows[0].claimed,true);
now=monday+7*day;
assert.equal(weekly().rows[0].claimed,false);
session.flush();
const code=await saves.export(1);
const checked=await saves.previewImport(code,1);
assert.equal(checked.questState.daily.at,now);
assert.equal(checked.questState.weekly.at,now);
assert.ok(questTitles(checked.questState).includes('羽蛇觀星者'));
const wrapper=JSON.parse(atob(code));
const inner=JSON.parse(Buffer.from(wrapper.payload,'base64').toString('utf8'));
inner.questState.daily.at=0;
wrapper.payload=Buffer.from(JSON.stringify(inner),'utf8').toString('base64');
await assert.rejects(saves.previewImport(btoa(JSON.stringify(wrapper)),1),/校驗碼/);

for(const [level,index] of [[1,0],[10,1],[20,2],[38,3],[60,4]]){
  const migrated=cleanQuestState(null,now,level,{legacy:true});
  assert.equal(migrated.main.first,index);
  assert.equal(migrated.main.next,index);
  assert.equal(questRows(migrated,'main',{level})[index].id,mainQuests[index].id);
  if(index)assert.equal(questCommand(migrated,'claim','main/awakening',{level}).status,'locked');
}
saves.create(2,'mage','老遠征者');
const slotKey='xuanchao-save-slot-v2:2',old=JSON.parse(storage.getItem(slotKey));
delete old.questState;
const oldLoot=JSON.parse(old.modules[key]);delete oldLoot.questState;
old.modules[key]=JSON.stringify(oldLoot);
old.modules['xuanchao-role-progress-v1-mage']=JSON.stringify({xp:heroXpAt(38),xpCurveVersion,statVersion:statLayoutVersion,spent:[]});
storage.setItem(slotKey,JSON.stringify(old));
assert.equal(saves.open(2).questState.main.first,3);
assert.deepEqual(saves.open(2).questState.campaign,{next:1,marks:[0]});
const legacy=cleanQuestState({main:{first:0,next:1,marks:{'homestead/0':1}},tracked:'main/homestead'},now,31);
assert.deepEqual(legacy.main,{first:0,next:1,marks:{'homestead/0':1}});
assert.equal(legacy.tracked,'main/homestead');
assert.deepEqual(legacy.campaign,{next:1,marks:[0]});
const territory=structuredClone(session.data.villageRTS);
territory.age=1;
territory.units.push({id:++territory.seq,kind:'spear',hp:110,x:61,y:61,order:'patrol'});
session.commitVillage(territory);
assert.equal(loot.questAction('accept','weekly/siege',weekly().current.weekly.at).status,'success');
const rival=session.villageDirectory().actors.find(actor=>actor.id==='caravan-1');
zone=rival.zone;
now+=4*3600_000;
assert.equal(session.villageNetworkCommand({kind:'relation',to:rival.id,relation:'hostile'}).status,'success');
const declaration=session.villageNetworkCommand({kind:'declare',to:rival.id});
assert.equal(declaration.status,'success');
assert.equal(weekly().rows.find(quest=>quest.id==='siege').ready,false);
now=(declaration.war.end+1)*1000;
const settlement=session.villageNetworkCommand({kind:'tick'});
assert.equal(settlement.status,'success');
assert.ok(settlement.war.result);
assert.equal(weekly().rows.find(quest=>quest.id==='siege').ready,true);
assert.equal(campaignChapters.length,20);
assert.ok(campaignChapters.every(chapter=>chapter.journal.length===10));
assert.equal(numberedCampaign.length,200);
assert.equal(new Set(numberedCampaign.map(quest=>quest.id)).size,200);
assert.equal(new Set(numberedCampaign.map(quest=>quest.story)).size,200);
assert.equal(numberedCampaign.filter(quest=>quest.steps.some(step=>step.match.tier===MonsterTier.MAP_BOSS)).length,40);
assert.deepEqual(numberedCampaign.filter(quest=>quest.steps.some(step=>step.match.tier===MonsterTier.REGION_BOSS))
  .map(quest=>quest.number),[50,100,150,195]);
assert.deepEqual(numberedCampaign[199].steps.map(step=>step.match.tier),[MonsterTier.MAP_BOSS,MonsterTier.WORLD_BOSS]);
assert.deepEqual(numberedCampaign[199].steps[1].match.speciesIds,pantheonWorldBosses.map(boss=>boss.id));
assert.deepEqual(cleanQuestState({campaign:{next:195,marks:[0,1]}},now).campaign,{next:195,marks:[0,0]});
assert.equal(numberedCampaign[2].steps[0].match.species,'exp-elite-3-tengu');

saves.create(3,'knight','二百張遠征');
const travelSave=saves.open(3);
const questLoot=()=>createLootStore(travelSave.storage,{now:()=>now,accountVault:travelSave,capacityAt:()=>0,
  questContextAt:()=>({role:'knight',level:70,zone,board:false})});
let expedition=questLoot();
const initialGold=expedition.wallet;
assert.equal(expedition.questAction('claim','main/campaign-002').status,'locked');
let totalXp=0,totalGold=0;
const totalItems={};
for(const [i,quest] of numberedCampaign.entries()){
  const {reward}=quest;
  assert.equal(quest.id,'campaign-'+String(i+1).padStart(3,'0'));
  assert.equal(quest.zone,worldMapId(i+1));
  assert.equal(quest.chapter,Math.floor(i/10)+1);
  assert.ok(Number.isSafeInteger(reward.xp)&&reward.xp>0);
  assert.ok(Number.isSafeInteger(reward.gold)&&reward.gold>0);
  assert.ok(reward.items.enchant_dust>0&&!Object.hasOwn(reward.items,'mythic_shard'));
  assert.ok(Object.entries(reward.items).every(([id,count])=>lootItems[id]&&Number.isSafeInteger(count)&&count>0));
  assert.equal(expedition.quests('main').current.campaign.next,i+1);
  zone=quest.zone;
  const ecology=ZoneSpawnRegistry[zone];
  for(const step of quest.steps){
    const {match,count,event}=step;
    assert.equal(step.route.zone,zone);
    if(event==='arrival'){
      assert.ok(vehicleRoutes('core-harbor',match.vehicle).some(ride=>ride.to===zone));
      expedition.recordQuest({type:'visit',zone});
      assert.equal(expedition.quests('main').current.campaign.marks[0],0);
      expedition.recordQuest({type:'arrival',zone,vehicle:match.vehicle});
      continue;
    }
    assert.equal(event,'kill');
    const options=match.tier===MonsterTier.NORMAL?ecology.normal:match.tier===MonsterTier.ELITE?ecology.elites:
      match.tier===MonsterTier.WORLD_BOSS?pantheonWorldBosses:[ecology[match.tier]];
    const species=match.species??match.speciesIds?.at(-1);
    assert.ok(options.some(entry=>entry?.id===species),quest.id+' registered species');
    if([MonsterTier.NORMAL,MonsterTier.ELITE].includes(match.tier)){
      const region=getRegion(zone);
      const population=createMonsterPopulation(region,createLayout(region)).entry;
      assert.ok(population.some(mob=>mob.id===species||mob.id.startsWith(species+'-ecology-')),quest.id+' live population');
      assert.ok(match.tier===MonsterTier.NORMAL?count>=10&&count<=20:count>=1&&count<=2);
    }else assert.equal(count,1);
    const checkpoint=expedition.quests('main').current.campaign.marks;
    if(i===194||i===199){
      expedition.recordBountyKill({id:'impostor',tier:match.tier},zone);
      assert.deepEqual(expedition.quests('main').current.campaign.marks,checkpoint);
    }
    for(let n=0;n<count;n++){
      const id=match.tier===MonsterTier.NORMAL?species+'-ecology-10-'+n:species;
      expedition.recordBountyKill({id,tier:match.tier},zone);
      if(i===0&&n===4){expedition=questLoot();assert.equal(expedition.quests('main').current.campaign.marks[0],5);}
    }
  }
  totalXp+=reward.xp;totalGold+=reward.gold;
  for(const [id,count] of Object.entries(reward.items))totalItems[id]=(totalItems[id]??0)+count;
  assert.equal(expedition.quests('main').current.campaign.next,i+2);
  assert.equal(expedition.questAction('claim','main/'+quest.id).status,'locked');
}
assert.equal(expedition.npcXp,totalXp);
assert.equal(expedition.wallet,initialGold+totalGold);
for(const [id,count] of Object.entries(totalItems)){
  const overflow=expedition.migrationWarehouse.filter(item=>item.id===id).reduce((sum,item)=>sum+item.quantity,0);
  assert.equal(expedition.countItem(id)+overflow,count);
}
const finalCampaign=await saves.previewImport(await saves.export(3),3);
assert.deepEqual(finalCampaign.questState.campaign,{next:201,marks:[]});
assert.ok(questTitles(finalCampaign.questState).includes('萬神終焉遠征者'));
console.log('Verified all 200 sequential campaign quests, 40 map bosses, contributions and rewards, signed restore, and legacy/daily/weekly/side progression.');
