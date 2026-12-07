import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {SaveManager} from './map-save.js';
import {createLootStore,rollLoot} from './map-loot.js';
import {ResearchDomains,ResearchTechRegistry,researchEffects,researchQuote,researchQueueCapacity,discountedFare,potionResearch} from './map-research.js';
import {getHeroRole} from './map-hero-roles.js';
import {createHeroProgression,heroExpReward} from './map-hero-progression.js';
import {getRegion} from './map-world.js';
import {createLayout} from './map-layout.js';
import {EquipmentGenerator,enchantQuote} from './map-equipment-rules.js';

const memory=()=>{
  const entries=new Map();
  return {getItem:key=>entries.get(key)??null,setItem:(key,value)=>entries.set(key,String(value)),removeItem:key=>entries.delete(key)};
};
const stack=(id,quantity=1,level=1,rarity='common')=>({id,quantity,level,rarity});
const resources=[stack('beast_fang',250),stack('enchant_dust',250),stack('research_hourglass',5),
  stack('crawler_shell',250),stack('fire_crystal',250),stack('research_bone',250),stack('tome_tyr',1,1,'rare')];
const imported=(role,name)=>btoa(unescape(encodeURIComponent(JSON.stringify({saveVersion:7,classId:role,characterName:name,
  inventoryItems:resources,gold:20000,tutorialSeen:true}))));
assert.equal(ResearchDomains.length,4);
for(const {id} of ResearchDomains)assert.equal(Object.values(ResearchTechRegistry).filter(tech=>tech.domain===id).length,5);
const none=researchEffects(),max=researchEffects(Object.fromEntries(Object.keys(ResearchTechRegistry).map(id=>[id,10])));
assert.deepEqual([max.attack,max.defense,max.enchant,max.salvage,max.weight,max.mana,max.afflict,max.summon,max.ward,max.healing,
  max.potion,max.harvest,max.hunter,max.loot,max.xp,max.fare,max.slots,max.extraTome],
  [.20,.20,.05,.50,1000,.30,.15,.25,.30,.20,.35,.50,.15,.25,.20,.50,50,1]);
assert.equal(researchQueueCapacity({pack:4}),1);
assert.equal(researchQueueCapacity({pack:5}),2);
assert.equal(discountedFare(3,.50),2);
assert.equal(discountedFare(26,.50),13);
assert.equal(potionResearch(max),1.2*1.35);

let wall=50_000;
const storage=memory(),manager=new SaveManager(storage,{now:()=>wall});
await manager.import(imported('knight','赤霧'),1);
await manager.import(imported('mage','望潮'),2);
const slotOne=manager.open(1);
const lootOne=createLootStore(slotOne.storage,{accountVault:slotOne,now:()=>wall});
const quote=researchQuote('temper',1),before=lootOne.wallet;
assert.equal(lootOne.researchTransaction('start','temper').status,'success');
assert.equal(lootOne.wallet,before-quote.coins);
assert.equal(lootOne.countItem(quote.material),250-quote.quantity);
assert.equal(lootOne.countItem('enchant_dust'),250-quote.dust);
assert.equal(lootOne.researchTransaction('start','mithril').status,'queue');
assert.equal(lootOne.wallet,before-quote.coins);
assert.equal(slotOne.research.activeResearchQueue[0].readyAt,wall+quote.durationMs);

wall+=quote.durationMs;
const reopened=new SaveManager(storage,{now:()=>wall}),other=reopened.open(2);
const lootTwo=createLootStore(other.storage,{accountVault:other,now:()=>wall,researchAt:()=>researchEffects(other.research.accountResearchLevels)});
assert.equal(other.research.activeResearchQueue.length,0);
assert.equal(other.research.accountResearchLevels.temper,1);
assert.equal(lootTwo.wallet,20000);
const baseProfile=createHeroProgression().profile(getHeroRole('mage'));
const advanced=createHeroProgression(undefined,undefined,undefined,{researchFor:()=>lootTwo.researchBonuses}).profile(getHeroRole('mage'));
assert.equal(advanced.magicPower,Math.round((getHeroRole('mage').power+1.38+baseProfile.attributes.int*2.5)*1.02));
assert.equal(lootTwo.researchTransaction('start','temper').status,'success');
assert.equal(lootTwo.researchTransaction('accelerate','temper','coins',1).status,'stale');
assert.equal(lootTwo.researchTransaction('accelerate','temper','hourglass',2).status,'success');
assert.equal(lootTwo.countItem('research_hourglass'),4);
assert.equal(slotOne.research.accountResearchLevels.temper,2);
assert.equal(lootTwo.researchTransaction('accelerate','temper','hourglass',2).status,'stale');
assert.equal(lootTwo.countItem('research_hourglass'),4);
for(let rank=1;rank<=5;rank++){
  assert.equal(lootTwo.researchTransaction('start','pack').status,'success');
  assert.equal(lootTwo.researchTransaction('accelerate','pack','coins',rank).status,'success');
}
assert.equal(lootTwo.bagSlots.limit,88);
assert.equal(lootTwo.researchTransaction('start','pass').status,'success');
assert.equal(lootTwo.researchTransaction('start','leyline').status,'success');
assert.equal(lootTwo.researchTransaction('start','mithril').status,'queue');
assert.equal(other.research.activeResearchQueue.length,2);

const region=getRegion('core-harbor'),layout=createLayout(region);
assert.ok(layout.npcs.some(npc=>npc.id==='researcher'&&npc.name==='奧古斯都'&&!layout.getCell(npc.approach.x,npc.approach.y).blocked));
assert.equal(layout.getCell(region.spawn.x+7,region.spawn.y-6).prop,'core-research-lab');
const knight=getHeroRole('knight'),plain=createHeroProgression().profile(knight);
const boosted=createHeroProgression(undefined,undefined,undefined,{researchFor:()=>max});
const maxProfile=boosted.profile(knight);
assert.equal(maxProfile.maxHp,Math.round((67+plain.attributes.vit*25)*1.3*1.2));
assert.equal(maxProfile.maxMp,Math.round((30+plain.attributes.int*15)*1.3));
assert.ok(Math.abs(maxProfile.armor-plain.armor*1.2)<1e-8);
assert.equal(maxProfile.weaponLoadLimit-plain.weaponLoadLimit,1000);
const enemy={rank:'normal',tier:'NORMAL',family:'beast',level:1,element:'土'};
assert.equal(boosted.award(knight,enemy).xp,Math.round(heroExpReward(enemy,1)*1.20));
const gear=EquipmentGenerator.generate('gear_weapon_knight',10,'common',{random:()=>.9});
gear.enchant=6;
assert.ok(Math.abs(enchantQuote(gear,'standard',max.enchant).chance-.93)<1e-8);
const rawCoins=rollLoot({...enemy,level:10},()=>.5,'core-bamboo','knight')[0].quantity;
assert.equal(rollLoot({...enemy,level:10},()=>.5,'core-bamboo','knight',0,null,max.loot)[0].quantity,Math.round(18.5*1.25));
assert.equal(rawCoins,19);
assert.ok(rollLoot(enemy,()=>0,'core-bamboo','knight').some(item=>item.id==='research_hourglass'));

{
  let time=0;
  const bag=createLootStore(memory(),{now:()=>time,random:()=>0,gearLevelAt:()=>50,
    researchAt:()=>max,huntingAt:()=>true,capacityAt:()=>0,tomeContextAt:()=>({level:1,safe:true}),
    initialBag:[stack('tome_tyr',1,1,'rare')],
  });
  assert.equal(bag.setFilters({salvage:'uncommon',gear:false}).status,'success');
  const mob={...enemy,name:'試驗怪物',hp:0,lootLife:1};
  bag.drop(mob,'core-bamboo',{x:3,y:3},'knight');
  time=1200;bag.collect('core-bamboo',{x:3,y:3},null,true);
  assert.ok(bag.countItem('enchant_dust')>=3);
  assert.ok(!bag.bag.some(item=>item.uid),'Filtered equipment never occupies the bag');
  const tomeBag=createLootStore(memory(),{researchAt:()=>max,tomeContextAt:()=>({level:1,safe:true}),
    initialBag:[stack('tome_tyr',1,1,'rare')]});
  assert.equal(tomeBag.learnTome('tyr').status,'success');
  assert.equal(tomeBag.equipTome(4,'tyr').status,'success');
  assert.equal(tomeBag.tomeLibrary.equippedTomeSlots[4],'tyr');
}
{
  const local=memory(), lab=new SaveManager(local,{now:()=>wall});
  await lab.import(imported('knight','石岸'),1);
  const slot=lab.open(1),bag=createLootStore(slot.storage,{accountVault:slot,now:()=>wall});
  const initial=bag.wallet, native=local.setItem;
  local.setItem=(key,value)=>{if(key==='xuanchao-account-v1')throw Error('disk');native(key,value);};
  assert.equal(bag.researchTransaction('start','temper').status,'storage');
  assert.equal(bag.wallet,initial);assert.equal(bag.countItem('beast_fang'),250);
  local.setItem=native;
  assert.equal(slot.research.activeResearchQueue.length,0);
  local.setItem('xuanchao-account-v1',JSON.stringify({...lab.account(),accountResearchLevels:{meridian:10}}));
  const withTome=createLootStore(slot.storage,{accountVault:slot,now:()=>wall,tomeContextAt:()=>({level:1,safe:true}),
    researchAt:()=>researchEffects(slot.research.accountResearchLevels)});
  assert.equal(withTome.learnTome('tyr').status,'success');
  assert.equal(withTome.equipTome(4,'tyr').status,'success');
  assert.equal(lab.open(1).data.equippedTomeSlots[4],'tyr');
  let extra=0;
  const full=createLootStore(memory(),{researchAt:()=>({slots:extra}),initialBag:Array.from({length:60},()=>
    EquipmentGenerator.generate('gear_weapon_knight',10,'common',{random:()=>.8}))});
  const node={id:'core-bamboo-gather-1',cycle:0,item:'basic_ore',quantity:1,cooldown:600};
  assert.equal(full.gatherResource(node),'capacity');
  extra=10;
  assert.equal(full.gatherResource(node),'success');
  assert.deepEqual(full.bagSlots,{used:61,limit:70});
}
console.log('20 techs, account sharing, both accelerators, durable offline completion, 2 queues, material costs, portable slots, combat stats, drops and auto salvage verified.');

if(process.argv.includes('--browser')){
  const {chromium}=createRequire(import.meta.url)('C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright');
  const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    const url=new URL('./玄潮群島-角色大廳試玩.html',import.meta.url).href;
    await page.goto(url);
    await page.evaluate(({bag,at})=>{
      for(const slot of [1,2])localStorage.setItem('xuanchao-save-slot-v2:'+slot,JSON.stringify({
        saveVersion:7,classId:slot===1?'knight':'mage',characterName:slot===1?'赤霧':'望潮',
        gold:4000,inventoryItems:bag,tutorialSeen:true,currentZoneId:'core-harbor',gridX:at.x,gridY:at.y,
      }));
      location.hash='play-1';
    },{bag:resources,at:layout.npcs.find(npc=>npc.id==='researcher').approach});
    await page.reload();
    await page.locator('#research-open').tap();
    assert.equal(await page.locator('[data-research-domain]').count(),4);
    assert.equal(await page.locator('[data-research-tech]').count(),5);
    await page.locator('[data-start-research="temper"]').tap();
    assert.match(await page.locator('#research-queue-label').textContent(),/1 \/ 1/);
    if(process.argv.includes('--proof'))await page.screenshot({path:'刃與咒-潮汐秘術研究所.png'});
    await page.locator('[data-research-rush="hourglass"]').tap();
    assert.match(await page.locator('[data-research-tech="temper"] header').textContent(),/Lv.1 \/ 10/);
    await page.getByRole('button',{name:'關閉研究所'}).tap();
    await page.evaluate(()=>{location.hash='play-2';});await page.reload();
    await page.locator('#research-open').waitFor();
    await page.locator('#minimap-toggle').tap();
    await page.locator('#region-map').waitFor();
    await page.locator('#radar-npc-navigation').locator('xpath=..').locator('summary').tap();
    await page.locator('#radar-npc-navigation [data-navigate-npc="researcher"]').tap();
    await page.locator('#research-lab').waitFor();
    assert.match(await page.locator('[data-research-tech="temper"] header').textContent(),/Lv.1 \/ 10/);
    await page.locator('[data-research-domain="logistics"]').tap();
    await page.locator('[data-start-research="auction"]').tap();
    await page.locator('[data-research-rush="coins"]').tap();
    assert.match(await page.locator('[data-research-tech="auction"] header').textContent(),/Lv.1 \/ 10/);
    await page.evaluate(()=>{
      localStorage.setItem('xuanchao-save-slot-v2:3',JSON.stringify({saveVersion:7,classId:'priest',characterName:'野外試驗',
        gold:70,tutorialSeen:true,currentZoneId:'core-bamboo',gridX:52,gridY:52}));
      location.hash='play-3';
    });
    await page.reload();
    await page.locator('#auction-open').tap();
    await page.locator('#auction-dialog').waitFor();
    assert.deepEqual(errors,[]);
    console.log('Mobile shortcut and NPC, both payment controls, cross-character research, and the remote field auction verified.');
  }finally{await browser.close();}
}

