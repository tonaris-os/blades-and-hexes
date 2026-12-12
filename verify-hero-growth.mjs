import assert from 'node:assert/strict';
import { productionBrowser } from './qa-production-browser.mjs';
import { statusHitChance } from './map-combat-mechanics.js';
import { attackCritical, physicalHitChance } from './map-basic-strike.js';
import { lootItems } from './map-loot-catalog.js';
import { createLootStore, rollLoot } from './map-loot.js';
import { heroRoles } from './map-hero-roles.js';
import { attributePointCost, classicHeroXpAt, createHeroProgression, heroExpReward, heroProfile, heroStatInfo, heroXpAt, heroXpForNext, statLayoutVersion } from './map-hero-progression.js';

const [mage,knight]=['mage','knight'].map(id=>heroRoles.find(role=>role.id===id));
const storage=new Map();
const adapter={getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)};
const normal={rank:'normal',level:1};
const growth=createHeroProgression(adapter);
assert.equal(classicHeroXpAt(2),125);
assert.equal(classicHeroXpAt(50)-classicHeroXpAt(49),36065092);
assert.equal(heroXpForNext(1),188);
assert.equal(heroXpForNext(35),268487);
assert.equal(heroXpForNext(40),400000);
assert.equal(heroXpForNext(49),3000000);
assert.equal(heroXpForNext(59),Math.round(3000000*1.2**10));
for(let level=1;level<=35;level++){
  const original=classicHeroXpAt(level+1)-classicHeroXpAt(level);
  assert.equal(heroXpAt(level+1)-heroXpAt(level),Math.ceil(original*1.5));
}
const rolePrimaries={jester:'dex',knight:'vit',greatsword:'str',berserker:'str',samurai:'agi',ninja:'agi',archer:'dex',mage:'int',alchemist:'dex',taoist:'spi',hexer:'spi',priest:'spi'};
for(const role of heroRoles){
  const profile=growth.profile(role);
  assert.equal(Object.values(profile.base).reduce((a,b)=>a+b),75);
  assert.equal(profile.level,1);
  assert.equal(profile.primary,rolePrimaries[role.id]);
  assert.equal(growth.spend(role,'vit'),false);
}
while(growth.profile(knight).level===1) growth.award(knight,normal);
const before=growth.profile(knight);
assert.equal(before.remaining,5);
assert.equal(growth.spend(knight,'vit'),true);
assert.equal(growth.profile(knight).maxHp,Math.round((67+19*25+9)*1.3)+3);
assert.equal(growth.profile(knight).remaining,4);
assert.deepEqual(createHeroProgression(adapter).profile(knight),growth.profile(knight));
assert.equal(growth.profile(mage).xp,0);
assert.equal(heroExpReward(normal,12),0);
assert.ok(heroExpReward({rank:'boss',bossTier:'world',level:12},12)>heroExpReward({rank:'elite',level:12},12));
assert.equal(heroProfile(mage,{xp:heroXpAt(60)+5000}).next,0);
const storedXp='xuanchao-role-progress-v1-mage';
storage.set(storedXp,JSON.stringify({xp:85,spent:[0,1,0,0,0,0]}));
const migrated=createHeroProgression(adapter).profile(mage);
assert.equal(migrated.level,2);
assert.equal(migrated.current,Math.floor(35*263/60));
assert.equal(migrated.spent[1],1);
assert.deepEqual(createHeroProgression(adapter).profile(mage),migrated);
storage.set(storedXp,JSON.stringify({xp:269720,spent:[20,20,19,0,0,0]}));
const migratedCap=createHeroProgression(adapter).profile(mage);
assert.equal(migratedCap.level,60);
assert.equal(migratedCap.xp,heroXpAt(60));
assert.equal(migratedCap.spent[2],19);
storage.set(storedXp,JSON.stringify({xpCurveVersion:2,xp:heroXpAt(8),spent:[0,1,1,1,1,3]}));
const learned=()=>({stat_manual_cha_2:2,stat_manual_dex_1:1});
const revisions=createHeroProgression(adapter,learned);
const legacy=revisions.profile(mage);
assert.deepEqual(legacy.spent,[0,1,1,0,1,1]);
assert.equal(legacy.remaining,31);
assert.equal(legacy.attributes.dex,legacy.base.dex+4);
assert.equal(legacy.bookStats.agi,1);
assert.equal(legacy.attributes.luk,undefined);
assert.equal(revisions.spend(mage,'dex'),true);
assert.equal(revisions.profile(mage).remaining,30);
assert.deepEqual(createHeroProgression(adapter,learned).profile(mage),revisions.profile(mage));
assert.equal(JSON.parse(storage.get(storedXp)).statVersion,statLayoutVersion);
const inspect=(role,key)=>heroProfile(role,{statVersion:statLayoutVersion,xp:heroXpAt(30),
  spent:Array.from({length:6},(_,index)=>index===key?17:0)});
const baseKnight=inspect(knight,-1), edge=inspect(knight,0), tough=inspect(knight,1), agile=inspect(knight,2), dexterous=inspect(knight,3);
assert.ok(edge.power>baseKnight.power&&edge.armorBreak>baseKnight.armorBreak&&edge.weaponLoadLimit>baseKnight.weaponLoadLimit);
assert.ok(tough.healthRegen>baseKnight.healthRegen&&tough.vitalityReduction>baseKnight.vitalityReduction);
assert.ok(agile.evasion>baseKnight.evasion&&agile.cooldown<baseKnight.cooldown&&agile.moveSpeed>baseKnight.moveSpeed);
assert.ok(agile.critical>baseKnight.critical);
assert.equal(attackCritical(inspect(mage,2),0,()=>.02),false);
assert.equal(attackCritical(inspect(mage,2),0,()=>0),true);
const challenge={rank:'boss',level:37};
assert.equal(physicalHitChance(agile,challenge),physicalHitChance(baseKnight,challenge));
assert.ok(physicalHitChance(dexterous,challenge)>physicalHitChance(baseKnight,challenge));
assert.equal(dexterous.attackSpeed,baseKnight.attackSpeed);
assert.ok(dexterous.castHaste>baseKnight.castHaste);
const [archer,alchemist,taoist]=['archer','alchemist','taoist'].map(id=>heroRoles.find(role=>role.id===id));
assert.ok(inspect(archer,3).power>inspect(archer,-1).power);
assert.ok(inspect(archer,3).criticalDamage>inspect(archer,-1).criticalDamage);
assert.ok(inspect(alchemist,3).thrownPower>inspect(alchemist,-1).thrownPower);
const baseMage=inspect(mage,-1), intelligent=inspect(mage,4), spiritual=inspect(mage,5);
assert.ok(intelligent.maxMp>baseMage.maxMp&&intelligent.magicArmor>baseMage.magicArmor&&intelligent.dotPower>baseMage.dotPower);
assert.ok(intelligent.dotMultiplier>baseMage.dotMultiplier);
assert.ok(spiritual.maxMp>baseMage.maxMp);
assert.ok(spiritual.support>baseMage.support&&spiritual.manaRegen>baseMage.manaRegen);
assert.ok(spiritual.statusResistance>baseMage.statusResistance&&spiritual.statusHitBonus>baseMage.statusHitBonus);
assert.equal(inspect(taoist,5).summonInheritance,.75);
assert.equal(inspect(taoist,-1).summonInheritance,.75);
{
  const stack=(id,quantity,rarity='common',level=1)=>({id,quantity,rarity,level});
  const key='craft-verification';
  const options={storageKey:key,random:()=>.40,initialBag:[
    stack('herb_bundle',5),stack('wisp_shard',1),stack('isles-1-2-common-carapace',1,'common',2),
  ]};
  const supplies=createLootStore(adapter,options);
  assert.deepEqual(supplies.craftSupply('tide_coin',1),{status:'invalid'});
  assert.equal(supplies.craftSupply('red_potion',baseKnight.craftBonus,undefined,{workshop:true}).quantity,1);
  assert.equal(supplies.craftSupply('blue_potion',dexterous.craftBonus,undefined,{workshop:true}).quantity,2);
  assert.equal(supplies.craftSupply('antidote',dexterous.craftBonus,undefined,{workshop:true}).quantity,2);
  const beforeFailure=JSON.stringify(supplies.bag);
  assert.equal(supplies.craftSupply('red_potion',dexterous.craftBonus,undefined,{workshop:true}).status,'materials');
  assert.equal(JSON.stringify(supplies.bag),beforeFailure);
  assert.equal(createLootStore(adapter,options).bag.find(stack=>stack.id==='blue_potion').quantity,2);
}
assert.equal(rollLoot({...normal,family:'wisp'},()=>.40).length,1);
const {rollForgingMaterials}=await import('./map-loot-table-registry.js');
assert.equal(rollForgingMaterials('core-bamboo','normal',60,()=>.08).length,0);
assert.equal(rollForgingMaterials('core-bamboo','normal',60,()=>.08,1.10).length,1);
{
  const key='pity-verification';
  const now=()=>1;
  let drops=createLootStore(adapter,{now,storageKey:key,random:()=>.99});
  const mob={...normal,hp:0,level:30,family:'wisp'};
  for(let i=0;i<25;i++)drops.drop({...mob,level:20},'zone-01-field-5',{x:1,y:1},'mage',0,30);
  assert.deepEqual(JSON.parse(storage.get(key)).pity,{});
  for(let i=0;i<19;i++)drops.drop({...mob},'zone-01-field-5',{x:1,y:1},'mage',0,30);
  assert.equal(JSON.parse(storage.get(key)).pity['mage:field'],19);
  drops=createLootStore(adapter,{now,storageKey:key,random:()=>.99});
  const award=drops.drop({...mob},'zone-01-field-5',{x:1,y:1},'mage',0,30);
  assert.ok(award.items.some(item=>['rare','epic','legendary'].includes(item.rarity)));
  assert.deepEqual(JSON.parse(storage.get(key)).pity,{});

  drops=createLootStore(adapter,{now,storageKey:key,random:()=>.60});
  for(let i=0;i<5;i++)drops.drop({...mob,rank:'boss'},'zone-01-field-5',{x:1,y:1},'mage',0,30);
  assert.equal(JSON.parse(storage.get(key)).pity['mage:boss'],5);
  const reward=drops.drop({...mob,rank:'boss'},'zone-01-field-5',{x:1,y:1},'mage',0,30);
  assert.ok(reward.items.some(item=>item.rarity==='epic'||item.rarity==='legendary'));
  assert.deepEqual(JSON.parse(storage.get(key)).pity,{});
}

assert.deepEqual([5,29,30,59,60,98,99].map(attributePointCost),[1,1,2,2,3,3,0]);
const maxProfile=heroProfile(mage,{xp:heroXpAt(60),statVersion:statLayoutVersion,spent:[0,0,0,94,0,0]});
assert.equal(maxProfile.baseAttributes.dex,99);
assert.equal(maxProfile.allocationCost.dex,0);
assert.equal(maxProfile.earned-maxProfile.remaining,197);
assert.equal(maxProfile.castHaste,.50);
assert.equal(maxProfile.castMilestones,3);
assert.equal(migratedCap.earned,295);
const bookOnly=heroProfile(taoist,undefined,{stat_manual_wis_5:5});
assert.equal(bookOnly.attributes.spi,43);
assert.equal(bookOnly.summonBonus,0);
const boosted=heroProfile(taoist,{xp:heroXpAt(20),statVersion:statLayoutVersion,spent:[0,0,0,25,0,25]});
assert.ok(Math.abs(boosted.castHaste-.244)<1e-9);
assert.equal(boosted.summonBonus,0);
assert.equal(boosted.summonInheritance,.75);
assert.equal(boosted.karmaLimit,229);
const normalHit=physicalHitChance(baseKnight,{profile:{evasion:.55},level:30});
assert.ok(physicalHitChance(dexterous,{profile:{evasion:.55},level:30})>normalHit);
assert.ok(Math.abs(statusHitChance(.88,37,24)-(.88+.185-.096))<1e-12);
{
  const roleKey='xuanchao-role-progress-v1-knight';
  const data={xpCurveVersion:2,statVersion:statLayoutVersion,xp:heroXpAt(30),spent:[0,26,0,0,0,0]};
  storage.set(roleKey,JSON.stringify(data));
  const supplies=createLootStore(adapter,{storageKey:'respec-payment-test',initialWallet:3500,
    initialBag:[{id:'forget_potion',level:1,rarity:'common',quantity:1}]});
  const options={payReset:(id,method,receipt)=>supplies.payStatReset(id,method,receipt),receiptFor:id=>supplies.resetReceipt(id)};
  const growth=createHeroProgression(adapter,undefined,undefined,options);
  assert.equal(growth.profile(knight).poiseShieldMax,1);
  assert.equal(growth.reset(knight,'free').status,'invalid');
  assert.equal(growth.reset(knight,'coins').status,'success');
  assert.equal(supplies.wallet,500);
  assert.equal(growth.profile(knight).remaining,145);
  assert.equal(growth.reset(knight,'coins').status,'empty');
  assert.equal(supplies.wallet,500);
  assert.equal(growth.spend(knight,'vit'),true);
  assert.equal(growth.reset(knight,'coins').status,'funds');
  assert.equal(growth.profile(knight).remaining,144);

  assert.equal(supplies.payStatReset('knight','potion',1).status,'success');
  // Simulate a shutdown after payment but before the progress record is updated.
  const saved=JSON.parse(storage.get(roleKey));
  assert.equal(saved.resetReceipt,1);
  const reopened=createHeroProgression(adapter,undefined,undefined,options);
  assert.equal(reopened.profile(knight).resetReceipt,2);
  assert.equal(reopened.profile(knight).remaining,145);
  assert.equal(supplies.bag.some(item=>item.id==='forget_potion'),false);
  assert.equal(reopened.spend(knight,'vit'),true);
  assert.equal(createHeroProgression(adapter,undefined,undefined,options).profile(knight).remaining,144);
}
{
  const stack=(id,quantity)=>({id,quantity,rarity:'common',level:1});
  const stock=createLootStore(adapter,{storageKey:'capacity-test',capacityAt:()=>3,initialWallet:1000,
    initialBag:[stack('herb_bundle',2),stack('red_potion',1)]});
  assert.equal(stock.purchase({item:lootItems.red_potion,unitPrice:1},1),'weight');
  assert.equal(stock.wallet,1000);
  assert.equal(stock.craftSupply('red_potion',0,undefined,{workshop:true}).status,'success');
  assert.equal(stock.load.used,2);
  const brewer=createLootStore(adapter,{storageKey:'recipe-test',random:()=>.99,initialBag:[
    stack('herb_bundle',3),stack('wisp_shard',2),stack('crawler_shell',1),
  ]});
  assert.equal(brewer.craftSupply('forget_potion',0,'mage',{workshop:true}).status,'class');
  assert.equal(brewer.craftSupply('forget_potion',0,'alchemist',{workshop:true}).status,'success');
  assert.equal(brewer.bag.find(item=>item.id==='forget_potion')?.quantity,1);
}
{
  const key='capacity-drop-test', region='zone-01-field-5';
  const item=(id,quantity)=>({id,quantity,level:1,rarity:'common'});
  storage.set(key,JSON.stringify({bag:[item('red_potion',1)],ground:[
    {id:'drop-1',region,x:2,y:2,fellAt:100,items:[item('red_potion',5),item('tide_coin',3)]},
  ]}));
  const store=createLootStore(adapter,{storageKey:key,capacityAt:()=>3,now:()=>1500});
  assert.deepEqual(store.collect(region,{x:2,y:2}).items,[item('red_potion',2),item('tide_coin',3)]);
  assert.deepEqual(store.ground(region)[0].items,[item('red_potion',3)]);
  assert.equal(store.wallet,3);
  assert.equal(store.collect(region,{x:2,y:2}).items.length,0);
}
console.log('All 59 XP thresholds, 12 profiles, XP rewards, save migration, allocation and cap passed');
if(process.argv.includes('--unit'))process.exit();

const mobile=process.argv.includes('--mobile');
const {browser,page,assets,origin,errors}=await productionBrowser({
  viewport:mobile?{width:390,height:844}:{width:1260,height:875},isMobile:mobile,hasTouch:mobile,
});
try {
  await page.goto(origin);
  await page.locator('#title-start').click();
  await page.locator('[data-slot="1"] .slot-card').click();
  for(const role of heroRoles){
    await page.locator('#creation-classes [data-class-id="'+role.id+'"]').click();
    const profile=heroProfile(role);
    assert.deepEqual((await page.locator('#creation-profile strong').allTextContents()).map(Number),Object.values(profile.base));
    assert.match(await page.locator('#creation-recommendation').textContent(),new RegExp(heroStatInfo[profile.primary][0].split(' ')[0]));
  }
  await page.locator('#creation-classes [data-class-id=mage]').click();
  await page.locator('#creation-name').fill('六維驗收');
  await page.locator('#create-character-form button[type=submit]').click();
  await page.locator('#smart-guide-action').waitFor();
  await page.evaluate(async assets=>{
    const {SaveManager}=await import(assets+'map-save.js');
    const {createHeroProgression}=await import(assets+'map-hero-progression.js');
    const {getHeroRole}=await import(assets+'map-hero-roles.js');
    const saves=new SaveManager(localStorage),mage=getHeroRole('mage');
    const session=saves.open(1),growth=createHeroProgression(session.storage);
    while(growth.profile(mage).level<2)growth.award(mage,{rank:'normal',level:1});
    saves.create(2,'knight','獨立騎士');
  },assets);
  await page.goto(origin+'/play/growth#play-1');
  await page.waitForFunction(()=>document.querySelector('#hero-xp-level')?.textContent==='Lv.2');
  const panel=page.locator('#hero-stats');
  const add=panel.getByRole('button',{name:'體質加1'});
  await page.locator('#hero-stats-open').click();
  assert.equal(await panel.locator('#hero-stat-points').textContent(),'可分配 5 AP ／ 5 AP');
  await add.click();
  assert.equal(await panel.locator('#hero-stat-points').textContent(),'可分配 4 AP ／ 5 AP');
  await page.goto(origin+'/play/growth?reload=1#play-1');
  await page.waitForFunction(()=>document.querySelector('#hero-xp-level')?.textContent==='Lv.2');
  await page.locator('#hero-stats-open').click();
  assert.equal(await panel.locator('#hero-stat-points').textContent(),'可分配 4 AP ／ 5 AP');
  await page.goto(origin+'/play/growth?slot=2#play-2');
  await page.waitForFunction(()=>document.querySelector('#hero-nameplate')?.textContent==='獨立騎士');
  assert.equal(await page.locator('#hero-xp-level').textContent(),'Lv.1');
  assert.deepEqual(errors,[]);
  console.log('Production creation stats across 12 classes, AP allocation, save reload and independent slots verified.');
}finally{await browser.close();}
