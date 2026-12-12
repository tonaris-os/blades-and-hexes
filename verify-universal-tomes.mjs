import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { SaveManager } from './map-save.js';
import { createLootStore,rollLoot } from './map-loot.js';
import { lootItems } from './map-loot-catalog.js';
import { shopOffers } from './map-shop.js';
import { directTradeRestriction,tradeRestriction } from './map-player-trade.js';
import { getRegion } from './map-world.js';
import { LootTableRegistry,rollTomeDrop } from './map-loot-table-registry.js';
import { getHeroRole } from './map-hero-roles.js';
import { basicDamage } from './map-basic-strike.js';
import { createCombat } from './map-combat.js';
import { heroProfile,heroXpAt,createHeroProgression } from './map-hero-progression.js';
import { createHeroSkills } from './map-hero-skill-combat.js';
import { poiseLimit } from './map-combat-mechanics.js';
import { tomeCivilizations,tomeLootItems,tomeBonuses,tomeDamageBonus,tomeEffectLabels,universalTomes,universalSecrets,getTome,tomeUpgradeCosts } from './map-universal-tomes.js';

const boss={name:'地區首領',hp:0,level:18,rank:'boss',bossTier:'grand',family:'beast'};
const stack=(id,quantity=1)=>({id,quantity,level:1,rarity:tomeLootItems[id]?.rarity??'common'});
const data=new Map();
const storage={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key),
  get length(){return data.size;},key:index=>[...data.keys()][index]};
const manager=new SaveManager(storage);
manager.migrateLegacy();manager.create(1,'knight','典籍校驗');
const session=manager.open(1), key='xuanchao-adventure-loot-v1';
const cards=['tyr','giant','fenrir','germanic'].map(getTome);
const theirIds=cards.map(tome=>tome.id);
const emptyLibrary={unlockedTomes:{},equippedTomeSlots:[null,null,null,null]};

assert.equal(universalTomes.length,30);
assert.equal(new Set(universalTomes.map(tome=>tome.name)).size,30);
assert.equal(new Set(universalTomes.map(tome=>tome.icon)).size,6);
for(const group of new Set(universalTomes.map(tome=>tome.civilization)))assert.equal(universalTomes.filter(tome=>tome.civilization===group).length,6);
assert.equal(Object.keys(tomeLootItems).length,2*(universalTomes.length+universalSecrets.length));
assert.ok(universalTomes.every(tome=>Object.keys(tome.effects).every(key=>tomeEffectLabels[key])));
const rates=['normal','elite','small','grand','world'].map(tier=>LootTableRegistry.chance(tier,1).tome);
assert.deepEqual(rates,[0,0,.015,.06,.18]);
assert.deepEqual(['normal','elite','small','grand','world'].map(tier=>LootTableRegistry.chance(tier,60).tome),[0,0,.03,.10,.30]);
assert.equal(rollTomeDrop('normal',1,()=>.01),null);
assert.equal(rollTomeDrop('world',60,()=>0).id,cards[0].book);
for(const [tier,expected] of [['small',.03],['grand',.10],['world',.30]]){
  assert.equal(rollTomeDrop(tier,60,()=>expected),null);
  const chosen=[expected-1e-8,.7,0];
  assert.equal(rollTomeDrop(tier,60,()=>chosen.shift()).id,universalSecrets.find(item=>item.dropTier===tier).book);
}
for(const tier of ['normal','elite']){
  const lower=rollLoot({tier:tier.toUpperCase(),level:60,family:'beast',element:'亡靈'},()=>0,'core-bamboo','knight',10,null,10,true);
  assert.ok(lower.every(stack=>['currency','material','equipment'].includes(lootItems[stack.id].kind)||
    lootItems[stack.id].kind==='manual'&&lootItems[stack.id].role));
  assert.ok(lower.every(stack=>!/^tome_|^stat_manual_|^enchant_.+_cursed/.test(stack.id)));
}
const harbor=getRegion('core-harbor');
const merchant={id:'merchant',harbor:true};
assert.ok(shopOffers(merchant,harbor,'knight').every(offer=>!offer.item.bossOnly));
for(const id of [cards[0].book,cards[0].page,universalSecrets[0].book,'stat_manual_str_1','grand_heal_scroll']){
  assert.equal(tradeRestriction({id}),null);
  assert.equal(directTradeRestriction({id}),'auctionOnly');
  assert.equal(createLootStore(null,{initialWallet:999}).purchase({item:lootItems[id],unitPrice:1},1,{npc:merchant,region:harbor}),'invalid');
}

const seed={wallet:9000,bagCapacity:60,bag:[stack(cards[0].book,3),...cards.slice(1).map(tome=>stack(tome.book))]};
session.storage.setItem(key,JSON.stringify(seed));
let context={level:1,safe:true},time=Date.now();
const loot=createLootStore(session.storage,{tomeContextAt:()=>context,random:()=>0,now:()=>time});
assert.deepEqual(loot.tomeLibrary,emptyLibrary);
for(const tome of cards)assert.equal(loot.learnTome(tome.id).rank,1);
assert.equal(loot.countItem(cards[0].book),0);
assert.equal(loot.countItem(cards[0].page),2);
assert.equal(loot.learnTome('tyr').status,'known');
loot.drop(boss,'core-bamboo',{x:12,y:12},'knight',0,1);
time+=600;
const picked=loot.collect('core-bamboo',{x:12,y:12}).items;
assert.ok(picked.some(item=>item.id===cards[0].page));
assert.ok(!picked.some(item=>item.id===cards[0].book));
assert.equal(loot.countItem(cards[0].page),3);
assert.equal(loot.equipTome(0,'tyr').status,'success');
assert.equal(loot.equipTome(1,'giant').status,'success');
assert.equal(loot.equipTome(2,'fenrir').status,'locked');
assert.equal(loot.equipTome(3,'germanic').status,'locked');
assert.equal(tomeBonuses(loot.tomeLibrary,1).resonance.str,.05);
context.safe=false;
assert.equal(loot.equipTome(0,null).status,'unsafe');
context.safe=true;
session.storage.setItem('xuanchao-role-progress-v1-knight',JSON.stringify({xp:heroXpAt(35),statVersion:3,xpCurveVersion:2,spent:[]}));
context.level=35;
assert.equal(loot.equipTome(2,'fenrir').status,'success');
assert.equal(loot.equipTome(3,'germanic').status,'success');
assert.equal(tomeBonuses(loot.tomeLibrary,35).resonance.str,.15);
assert.equal(loot.equipTome(1,'tyr').status,'success');
assert.deepEqual(loot.tomeLibrary.equippedTomeSlots,['giant','tyr','fenrir','germanic']);
assert.ok(loot.upgradeTome('tyr',1).rank===2);
assert.ok(loot.upgradeTome('tyr',2).rank===3);
assert.equal(loot.upgradeTome('tyr',3).status,'pages');
const state=JSON.parse(session.storage.getItem(key));
state.bag.push(stack(cards[0].page,8));
session.storage.setItem(key,JSON.stringify(state));
assert.equal(loot.upgradeTome('tyr',3).rank,4);
assert.equal(loot.upgradeTome('tyr',4).rank,5);
assert.equal(loot.upgradeTome('tyr',5).status,'max');
assert.equal(loot.countItem(cards[0].page),0);
const coins=picked.filter(item=>item.id==='tide_coin').reduce((total,item)=>total+item.quantity,0);
assert.equal(loot.wallet,9000+coins-tomeUpgradeCosts.slice(1).reduce((sum,cost)=>sum+cost.gold,0));
const slot=manager.inspect(1).data;
assert.equal(slot.unlockedTomes.tyr,5);
assert.deepEqual(slot.equippedTomeSlots,['giant','tyr','fenrir','germanic']);
assert.equal((await manager.import(await manager.export(1),2)).unlockedTomes.tyr,5);
assert.equal(manager.inspect(2).data.equippedTomeSlots[3],'germanic');
manager.create(3,'knight','空白');
assert.equal(manager.inspect(3).data.unlockedTomes.tyr,undefined);
const v2Envelope=JSON.parse(Buffer.from(await manager.export(3),'base64').toString('utf8'));
const v2=JSON.parse(Buffer.from(v2Envelope.payload,'base64').toString('utf8'));
delete v2.version;
v2.saveVersion=2;delete v2.unlockedTomes;delete v2.equippedTomeSlots;
assert.deepEqual((await manager.import(Buffer.from(JSON.stringify(v2)).toString('base64'),4)).equippedTomeSlots,emptyLibrary.equippedTomeSlots);

const profile=(role,...ids)=>heroProfile(getHeroRole(role),{xp:heroXpAt(35)},{},()=>0,
  {unlockedTomes:Object.fromEntries(ids.map(id=>[id,5])),equippedTomeSlots:ids});
const tank=profile('knight','oath','testudo','titan','baptism'), baseline=profile('knight');
assert.ok(tank.maxHp>baseline.maxHp);
assert.equal(tank.manaRegen,baseline.manaRegen);
assert.ok(tank.armor>baseline.armor&&tank.magicArmor>baseline.magicArmor);
assert.ok(Math.abs(tank.vitalityReduction-(1-(1-.09)*(1-.275)))<1e-9);
assert.ok(poiseLimit(getHeroRole('knight'),tank)>poiseLimit(getHeroRole('knight'),baseline)+60);
assert.ok(profile('hexer','taishang').karmaLimit>profile('hexer').karmaLimit);
assert.ok(profile('archer','robin').accuracyBonus>profile('archer').accuracyBonus);
assert.ok(profile('ninja','tengu').evasion>profile('ninja').evasion);
assert.ok(profile('ninja','iga').attackSpeed>profile('ninja').attackSpeed);
assert.ok(profile('mage','paracelsus').manaRegen>profile('mage').manaRegen);
assert.ok(profile('mage','solomon').maxMp>profile('mage').maxMp);
assert.ok(profile('mage','hermes').castHaste>profile('mage').castHaste);
assert.ok(profile('hexer','lanna').dotMultiplier>profile('hexer').dotMultiplier);
assert.ok(profile('hexer','ajan').statusHitBonus>profile('hexer').statusHitBonus);
assert.ok(profile('priest','sanqing').support>profile('priest').support);
assert.ok(tomeDamageBonus(profile('knight','germanic','mjolnir','valhalla','elf').tomes,
  {basic:true,marked:true,hpRatio:.25,distance:7})>2);
assert.ok(basicDamage(profile('knight','giant'),40,{random:()=>0}).loss>basicDamage(baseline,40,{random:()=>0}).loss);
assert.ok(basicDamage(profile('mage','emerald'),55,{random:()=>.5}).loss>basicDamage(profile('mage'),55,{random:()=>.5}).loss);
assert.equal(basicDamage(profile('mage','shinkage'),55,{random:()=>0}).critical,true);

const hero={x:1,y:1}, monster={x:2,y:2,hp:9000,level:1,rank:'normal',family:'wisp',attrs:{armor:12}};
function skillTest(role,build,{random=()=>0,initialMp=90}={}){
  const player={hp:100,maxHp:build.maxHp,level:35,profile:build};
  const engine=createHeroSkills({player,roleAt:()=>getHeroRole(role),selectedAt:()=>monster,unitsAt:()=>[monster],
    positionAt:mob=>mob,safe:()=>false,clear:()=>true,hurt(){},notify(){},initialMp,random});
  function run(ms){for(let time=0;time<=ms;time+=25)engine.update(time,hero);}
  return {player,engine,run};
}
for(const tome of universalSecrets){
  const trial=skillTest('mage',profile('mage'));
  const before=trial.player.hp;
  if(tome.spell.mode==='resolve'||tome.spell.mode==='aegis')
    trial.engine.afflict({type:'silence',duration:2200},0,hero,0,{forced:true});
  assert.equal(trial.engine.castUniversal(tome,5,hero,10),null);
  assert.equal(trial.engine.mp,90-tome.spell.mana);
  if(tome.spell.mode==='speed')assert.ok(trial.engine.speedStages(200));
  if(tome.spell.mode==='heal')assert.ok(trial.player.hp>before);
  if(tome.spell.mode==='ward'||tome.spell.mode==='aegis')assert.ok(trial.engine.buff('guard',200)>=tome.spell.power);
  if(tome.spell.mode==='resolve'||tome.spell.mode==='aegis'){
    assert.ok(trial.engine.afflictions.can('skill',200));
    assert.equal(trial.engine.afflict({type:'silence',duration:2200},200,hero,0),'immune');
  }
}
const standard=skillTest('mage',profile('mage'));
const hermetic=skillTest('mage',profile('mage','hermes','equivalence','orrery'));
const mage0=standard.engine.cast(0,hero,0).spec,mage1=hermetic.engine.cast(0,hero,0).spec;
assert.ok(mage1.windup<mage0.windup&&mage1.cooldown<mage0.cooldown);
assert.ok(standard.engine.mp<90);assert.equal(hermetic.engine.mp,90);
const baseSummons=skillTest('taoist',profile('taoist'));
const enhanced=skillTest('taoist',profile('taoist','xiangxi'));
for(const sample of [baseSummons,enhanced])sample.run(10100);
assert.equal(enhanced.engine.summons.length,2);
assert.ok(enhanced.engine.summons[0].maxHp>baseSummons.engine.summons[0].maxHp);
assert.ok(enhanced.engine.summons[0].profile.armor>0);
const priest=skillTest('priest',profile('priest','amulet','abbey'));
const before=priest.player.hp;
priest.engine.afflict({type:'poison',duration:2000,factor:.2},0,hero,10,{forced:true});
assert.ok(priest.engine.respond({cleanse:'wounds'},10,hero).includes('poison'));
assert.ok(priest.player.hp>before);
priest.engine.restoreTomeMana(hero,20,9);
assert.equal(priest.engine.mp,99);
const afterCleanse=priest.player.hp;
priest.engine.drinkPotion('hp',hero,30,.1);
assert.ok(priest.player.hp-afterCleanse>Math.ceil(priest.player.maxHp*.1));

const arena={id:'tome-test-arena',width:90,height:90,seed:712,district:1,theme:'ruins',kind:'field',
  grid:{x:0,y:0},spawn:{x:40,y:40},arrivals:[],portals:[]};
const layout={getCell:(x,y)=>({terrain:'grass',height:0,blocked:x<1||y<1||x>=89||y>=89}),
  isSafeArea:()=>false,bossAnchors:[]};
const combatProgress=createHeroProgression({getItem:()=>JSON.stringify({xp:heroXpAt(35),statVersion:3,xpCurveVersion:2,spent:[]})},undefined,undefined,{tomesFor:()=>({
  unlockedTomes:{fenrir:5,thorn_cross:5,abbey:5},equippedTomeSlots:['fenrir','thorn_cross','abbey',null],
})});
const fight=createCombat(arena,layout,0,null,null,getHeroRole('knight'),combatProgress,null,{random:()=>0});
const origin={x:40,y:40};
fight.update(0,origin);
const target=fight.units[0];
for(const mob of fight.units){
  mob.nextAction=Infinity;mob.attrs.alert=0;
  if(mob!==target){mob.hp=0;mob.respawn=Infinity;}
}
Object.assign(target,{x:41,y:40,home:{x:41,y:40},step:null,rank:'normal',tier:'NORMAL',poise:500,attrs:{...target.attrs,attack:65,hp:2500,armor:0,alert:0},hp:2500});
target.ai.reset(0);
target.nextAction=Infinity;target.nextSkill=Infinity;
fight.player.hp=Math.floor(fight.player.maxHp*.65);
const lifeBefore=fight.player.hp;
assert.equal(fight.attack(origin,100,target),null);
fight.update(330,origin);
assert.ok(target.hp<2500,'real basic attack struck the monster');
assert.ok(fight.player.hp>lifeBefore,'physical strike healed the hero');
target.nextAction=400;target.nextSkill=Infinity;
fight.update(400,origin);
assert.equal(target.cast?.kind,'melee');
const impactAt=target.cast.hitAt;
fight.update(impactAt+10,origin);
assert.ok(fight.impacts.some(impact=>impact.tomeReflection),'monster melee reflected real damage');
target.nextAction=Infinity;
const postStrike=fight.player.hp;
for(let now=impactAt+300;now<impactAt+1700;now+=180)fight.update(now,origin);
assert.ok(fight.player.hp>postStrike,'abbey regeneration runs while natural healing is blocked');

console.log('30 books in 5 civilizations, 6 icon forms, tiered drops, conversions, four slots, both resonances, transaction costs, combat hooks, and slot migration passed.');

if(process.argv.includes('--browser')){
  const {chromium}=createRequire(import.meta.url)('C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright');
  const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    page.setDefaultTimeout(20000);
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    const preview=new URL('./玄潮群島-角色大廳試玩.html',import.meta.url);
    const seedSave={saveVersion:3,classId:'knight',characterName:'白鷺典藏試驗',exp:heroXpAt(35),gold:9000,
      inventoryItems:[stack(cards[0].book,3),...cards.slice(1).map(tome=>stack(tome.book))],tutorialSeen:true,
      currentZoneId:'core-harbor'};
    await page.goto(preview.href);
    const tap=selector=>page.locator(selector).tap();
    await tap('#title-start');
    await tap('#roster-import');
    await page.locator('#save-code').fill(Buffer.from(JSON.stringify(seedSave)).toString('base64'));
    await tap('#save-import');
    await tap('#save-transfer button[aria-label="關閉存檔備份"]');
    await tap('[data-slot="1"] .slot-card');
    await page.waitForFunction(()=>document.querySelector('#region-name')?.textContent==='潮汐港鎮');
    await tap('#loot-open');
    for(const tome of cards){
      await tap('[data-item="'+tome.book+'/rare/1"]');
      await tap('#loot-detail [data-action="use"]');
      assert.match(await page.locator('#loot-bag-feedback').textContent(),/已收錄/);
    }
    assert.equal(await page.locator('[data-item="'+cards[0].page+'/common/1"]').count(),1);
    await tap('#loot-dialog button[aria-label="關閉戰利品"]');
    await tap('#tome-open');
    assert.match(await page.locator('#tome-state').textContent(),/典籍 4/);
    assert.equal(await page.locator('#tome-tabs button').count(),6);
    const visibleNames=new Set();
    for(const id of Object.keys(tomeCivilizations)){
      await tap('[data-tome-group="'+id+'"]');
      for(const name of await page.locator('#tome-shelf [data-tome-id]').evaluateAll(cards=>cards.map(card=>card.dataset.tomeId)))visibleNames.add(name);
    }
    assert.equal(visibleNames.size,35);
    await tap('[data-tome-group="norse"]');
    for(const [i,tome] of cards.entries()){
      await tap('[data-tome-id="'+tome.id+'"]');
      await tap('[data-tome-slot="'+i+'"]');
      if(i===1)assert.match(await page.locator('#tome-resonance').textContent(),/\+5%/);
    }
    assert.match(await page.locator('#tome-resonance').textContent(),/\+15%/);
    await page.locator('[data-tome-id="tyr"]').dragTo(page.locator('[data-tome-slot="1"]'));
    assert.match(await page.locator('[data-tome-slot="1"]').textContent(),/提爾斷鋼戰記/);
    await page.locator('[data-tome-id="tyr"]').dragTo(page.locator('[data-tome-slot="0"]'));
    assert.match(await page.locator('[data-tome-slot="0"]').textContent(),/提爾斷鋼戰記/);
    await tap('[data-tome-id="tyr"]');
    await tap('#tome-upgrade');
    assert.match(await page.locator('#tome-detail .tome-detail-heading small').textContent(),/Lv.2/);
    if(process.argv.includes('--proof'))await page.screenshot({path:'玄潮群島-萬國典籍閣實測.png'});
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('xuanchao-save-slot-v2:1')));
    assert.equal(saved.unlockedTomes.tyr,2);
    assert.equal(saved.gold,8820);
    assert.deepEqual(saved.equippedTomeSlots,theirIds);
    await page.reload();
    await tap('#title-start');await tap('[data-slot="1"] .slot-card');
    await page.waitForFunction(()=>document.querySelector('#region-name')?.textContent==='潮汐港鎮');
    await tap('#tome-open');
    assert.match(await page.locator('#tome-resonance').textContent(),/\+15%/);
    const status=await page.locator('#tome-detail .tome-detail-heading small').textContent();
    assert.match(status,/Lv.2/);
    await tap('#tome-library button[aria-label="關閉萬國典籍閣"]');
    await tap('.hud-navigation summary');await page.locator('#exit-select').selectOption('0');await tap('#route-exit');
    await page.waitForFunction(()=>document.querySelector('#region-name')?.textContent==='青苔淺灘',{}, {timeout:30000});
    await page.locator('#map-fade').waitFor({state:'hidden'});
    await tap('#tome-open');
    assert.equal(await page.locator('[data-tome-slot="0"]').isDisabled(),true);
    await tap('#tome-library button[aria-label="關閉萬國典籍閣"]');
    assert.deepEqual(errors,[]);
    console.log('Phone-size UI: import, inventory learning, 30 catalog entries, click equip, resonance, upgrade, reload, and no equip in the wild passed.');
  }finally{await browser.close();}
}

