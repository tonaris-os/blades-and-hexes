import assert from 'node:assert/strict';
import { gearIconKey } from './map-gear-icons.js';
import { forgeLootPool } from './map-loot-table-registry.js';
import { createRequire } from 'node:module';
import {
  EquipmentRegistry,EquipmentGenerator,EquipmentSlots,EquipmentRarity,armorClasses,
  tierFor,itemEquipmentStats,equipStatus,handLocked,normalizeEquipmentStack,legacyEquipment,
  equipmentSet,equipmentSets,equipmentBonus,equipmentSetProgress,mitigateMythicPvp,pvpRetaliation,vocationArmorStyles,equipmentPartName,mythicPolymorph,gearTemplate,samuraiBladeTemplates,lightWeaponTemplates,equipmentBlueprint,
} from './map-equipment-system.js';
import { enchantQuote,gearLabel } from './map-equipment-rules.js';
import { createLootStore } from './map-loot.js';
import { SaveManager } from './map-save.js';
import { heroProfile,heroXpAt,statLayoutVersion,xpCurveVersion } from './map-hero-progression.js';
import { getHeroRole,heroRoles } from './map-hero-roles.js';
import { skillsFor } from './map-hero-skills.js';
import { equipmentAppearance } from './map-equipment-appearance.js';
import { createHeroSkills } from './map-hero-skill-combat.js';
import { equipGear } from './map-economy.js';
import { actionTiming } from './map-combat-mechanics.js';

const make=(id,level=1,rarity='common',role='knight',r=.17)=>
  EquipmentGenerator.generate(id,level,rarity,{role,random:()=>r});
const memory=()=>{
  const records=new Map();
  return {getItem:key=>records.get(key)??null,setItem:(key,val)=>records.set(key,val),removeItem:key=>records.delete(key),
    get length(){return records.size;},key:index=>[...records.keys()][index]};
};
const sword='gear_weapon_knight', ring='gear_tide_ring', chest='gear_warden_armor';
assert.equal(new Set(Object.values(EquipmentSlots)).size,8);
assert.equal(heroRoles.length,12);
assert.equal(legacyEquipment.filter(item=>item.slot==='weapon').length,12);
assert.deepEqual([1,2,3,4,5,6].map(tier=>equipmentSets.filter(set=>set.tier===tier).length),[3,6,9,12,12,24]);
for(const role of heroRoles){
  const vocation=vocationArmorStyles[role.id];
  assert.ok(vocation.head&&vocation.body&&vocation.feet);
  for(const tier of [1,2,3,4,5,6]){
    const set=equipmentSets.find(set=>set.tier===tier&&(set.role===role.id||!set.role&&set.armorClass===armorClasses[role.id]));
    const pieces=Object.fromEntries(['head','body','feet'].map(slot=>{
      const id=set.parts.find(id=>EquipmentRegistry[id].slot===slot),item=EquipmentRegistry[id];
      const stack=make(id,60,set.rarity,role.id);
      assert.equal(item.armorClass,armorClasses[role.id]);
      assert.equal(equipStatus(item,stack,role.id,60),'success');
      assert.equal(gearLabel(stack,role.id),equipmentPartName(item,tier,role.id));
      assert.equal(gearLabel(stack,role.id).includes(vocation[slot]),tier>=3&&!(role.id==='samurai'&&tier>=4));
      return [slot,stack];
    }));
    const appearance=equipmentAppearance(pieces,role.id);
    assert.equal(appearance.body.vocation,tier>=3?role.id:null);
    assert.equal(appearance.head.vocation,appearance.body.vocation);
    assert.equal(appearance.feet.vocation,appearance.body.vocation);
  }
  const sets=equipmentSets.filter(set=>set.role===role.id);
  assert.equal(sets.length,4);
  for(const set of sets.filter(set=>set.route)){
    const worn={};
    for(const slot of ['weapon','head','body','feet','neck','ring1']){
      const id=set.parts.find(id=>EquipmentRegistry[id].slot===slot);
      worn[slot]=make(id,1,'common',role.id);
      assert.equal(worn[slot].rarity,'mythic');
      assert.equal(worn[slot].tier,6);
      assert.equal(equipStatus(EquipmentRegistry[id],worn[slot],role.id,worn[slot].requiredLevel-1),'level');
    }
    assert.equal(equipmentSetProgress({...worn,ring2:worn.ring1})[0].count,6);
    const {neck,...five}=worn;
    assert.equal(equipmentSetProgress({...five,ring2:worn.ring1})[0].count,5);
    const bonus=equipmentBonus(worn);
    const two=equipmentBonus({head:worn.head,body:worn.body});
    const four=equipmentBonus({head:worn.head,body:worn.body,feet:worn.feet,neck:worn.neck});
    assert.equal(equipmentAppearance(worn,role.id).polymorph.route,set.route);
    assert.equal(mythicPolymorph(worn,'jiangshi'),null);
    for(const slot of Object.keys(worn)){
      const partial={...worn,[slot]:undefined};
      assert.equal(mythicPolymorph(partial,role.id),null);
      assert.equal(equipmentAppearance(partial,role.id).polymorph,null);
      assert.equal(mythicPolymorph({...worn,[slot]:{...worn[slot],durability:0}},role.id),null);
    }
    const other=sets.find(piece=>piece.route&&piece.route!==set.route);
    const otherNeck=other.parts.find(id=>EquipmentRegistry[id].slot==='neck');
    assert.equal(mythicPolymorph({...five,neck:make(otherNeck,60,'mythic',role.id)},role.id),null);
    assert.equal(mythicPolymorph({...five,ring2:worn.ring1},role.id),null);
    assert.equal(mythicPolymorph({...worn,ring2:worn.ring1,ring1:null},role.id).setId,set.id);
    const profile=gear=>heroProfile(role,{xp:heroXpAt(60)},{},()=>0,undefined,gear);
    const transformed=profile(worn);
    assert.equal(transformed.polymorph.scale,undefined);
    // Keep the same item stats and resonance while moving a core piece to an invalid slot.
    const untransformed=profile({...five,offhand:neck});
    assert.equal(untransformed.polymorph,null);
    const speed=(value)=>1+value.attackSpeed+(value.passives.haste??0);
    assert.ok(Math.abs(speed(transformed)/speed(untransformed)-1.15)<1e-9);
    assert.ok(Math.abs(transformed.baseMovementFactor/untransformed.baseMovementFactor-1.10)<1e-9);
    const windup=value=>actionTiming({windup:1000},'cast',value).windup;
    assert.ok(Math.abs(windup(transformed)-windup(untransformed)*.85)<1);
    if(set.route==='pve'){
      assert.equal(two.bossDamage,.20);
      assert.equal(four.bossPoise,.35);
      assert.equal(bonus.bossDamage,.35);
    }else{
      assert.equal(two.pvpMitigation,.25);
      assert.equal(four.pvpDuration,.25);
      const target={hp:35,max:100};
      assert.equal(mitigateMythicPvp(target,bonus,1,20),0);
      assert.equal(pvpRetaliation(bonus,target,1),.25);
      assert.equal(mitigateMythicPvp(target,bonus,9000,20),15);
    }
  }
  const legendary=sets.find(set=>set.tier===5);
  const item=make(legendary.parts[0],40,'legendary',role.id);
  assert.equal(equipmentBonus({weapon:item}).skillRanks[item.skillEnhancement.skillId],1);
}
{
  for(const set of equipmentSets.filter(set=>set.role==='berserker'||(!set.role&&set.armorClass==='HEAVY'))){
    const axes=set.parts.map(gearTemplate).filter(item=>item.role==='berserker'&&item.weaponKind);
    assert.deepEqual(axes.map(item=>item.weaponKind),['emberAxe','frostAxe']);
    const worn={};
    for(const axe of axes){
      assert.match(axe.name,/斧/);
      assert.equal(equipmentBlueprint(axe.id,set.tier).item,axe);
      const old=make(axe.id,60,set.rarity,'berserker');
      const skillEnhancement={classId:'berserker',skillId:'berserker-cast-3',ranks:1};
      const legacy=normalizeEquipmentStack({...old,name:'舊戰槌',enchant:3,skillEnhancement});
      assert.equal(legacy.enchant,3);
      if(set.tier===5)assert.equal(legacy.skillEnhancement.skillId,'berserker-atk-6');
      assert.equal(legacy.uid,old.uid);
      assert.equal(legacy.durability,old.durability);
      assert.equal(equipStatus(axe,legacy,'berserker',60),'success');
      assert.match(gearLabel(legacy,'berserker'),/斧/);
      worn[axe.slot]=legacy;
    }
    assert.equal(handLocked(worn),false);
  }
}
const sharedRobe=equipmentSets.find(set=>set.tier===3&&set.armorClass==='ROBE');
const shawl=make(sharedRobe.parts.find(id=>EquipmentRegistry[id].slot==='body'),20,'rare','taoist');
assert.match(gearLabel(shawl,'taoist'),/八卦寬袖道袍/);
assert.match(gearLabel(shawl,'mage'),/星象符文長袍/);
assert.ok(!gearLabel(shawl,'knight').includes(vocationArmorStyles.knight.body));
for(const role of heroRoles){
  const weapon=make('gear_weapon_'+role.id);
  assert.equal(equipStatus(EquipmentRegistry[weapon.id],weapon,role.id,1),'success');
  assert.ok(heroRoles.filter(entry=>entry.id!==role.id).every(entry=>equipStatus(EquipmentRegistry[weapon.id],weapon,entry.id,60)==='class'));
  const bodies=legacyEquipment.filter(item=>item.slot==='body');
  assert.equal(bodies.filter(template=>equipStatus(template,make(template.id),role.id,60)==='success').length,1);
  assert.ok(armorClasses[role.id]);
}
assert.deepEqual([1,9,10,19,20,29,30,39,40,49,50,60].map(lv=>tierFor(lv).tier),[1,1,2,2,3,3,4,4,5,5,6,6]);
const grades=Object.entries(EquipmentRarity);
const previous=new Set();
for(const [rarity,config] of grades){
  const instance=make(sword,50,rarity);
  assert.equal(instance.affixes.length,config.affixes);
  assert.equal(new Set(instance.affixes.map(entry=>entry.id)).size,config.affixes);
  assert.equal(instance.templateId,sword);
  assert.equal(instance.tier,6);
  assert.equal(instance.requiredLevel,50);
  assert.match(instance.uuid,/^[0-9a-f]{8}-[0-9a-f]{4}-4/);
  assert.ok(!previous.has(instance.uuid));previous.add(instance.uuid);
  assert.equal(Boolean(instance.skillEnhancement),rarity==='legendary');
  assert.equal(Boolean(instance.mythicEffect),rarity==='mythic');
  if(rarity==='legendary')assert.ok(skillsFor('knight').some(skill=>skill.id===instance.skillEnhancement.skillId));
}
const high=make(sword,50,'mythic',undefined,0), highAgain=make(sword,50,'mythic',undefined,.049);
assert.deepEqual(high.affixes,highAgain.affixes);
const low=make(sword,1);
assert.equal(itemEquipmentStats(make(sword,1,'rare')).attack/itemEquipmentStats(low).attack,1.45);
assert.ok(itemEquipmentStats(high).attack>itemEquipmentStats(low).attack*24);
assert.ok(itemEquipmentStats({...low,enchant:20}).attack>itemEquipmentStats(low).attack*2);
assert.ok(equipmentAppearance({weapon:high}).main.tier>equipmentAppearance({weapon:low}).main.tier);
assert.ok(equipmentAppearance({weapon:{...low,enchant:7}}).main.glow);
assert.ok(equipmentAppearance({weapon:make(sword,1,'epic')}).main.glow.tier>0);

const rings=[make(ring),make(ring,10),make(ring,20,'rare')];
const shield=make('gear_tide_buckler'), broad=make('gear_weapon_greatsword'), armor=make(chest,20);
let level=1;
const inventory=createLootStore(memory(),{initialBag:[low,high,shield,broad,armor,...rings],gearLevelAt:()=>level});
assert.equal(inventory.equip('knight',high.uid).status,'level');
assert.equal(inventory.equip('knight',broad.uid).status,'class');
assert.equal(inventory.equip('knight',shield.uid,true,'head').status,'slot');
assert.equal(inventory.equip('knight',low.uid).status,'success');
assert.equal(inventory.equip('knight',shield.uid).status,'success');
level=35;
for(const target of rings.slice(0,2))assert.equal(inventory.equip('knight',target.uid).status,'success');
assert.equal(inventory.gear('knight').ring1.uid,rings[0].uid);
assert.equal(inventory.gear('knight').ring2.uid,rings[1].uid);
assert.equal(inventory.equip('knight',rings[2].uid,true,'ring2').status,'success');
assert.equal(inventory.gear('knight').ring2.uid,rings[2].uid);
assert.equal(inventory.equip('knight',rings[0].uid,true,'ring2').status,'success');
assert.equal(inventory.gear('knight').ring1,undefined);
assert.equal(inventory.equip('knight',rings[0].uid,false).status,'success');
const draft={bag:[shield,broad],equipped:{greatsword:{offhand:shield.uid}}};
assert.equal(equipGear(draft,'greatsword',broad.uid,true,1).clearedOffhand,true);
assert.equal(draft.equipped.greatsword.offhand,undefined);
assert.ok(draft.bag.some(item=>item.uid===shield.uid));
assert.ok(handLocked({weapon:broad}));

const samuraiSetNames={
  t4_samurai:['黑鐵鬼武者・二天具足','黑鋼太刀','影流脇差','黑鐵半面鬼面','黑漆金邊輕鎧','踏風腳絆草鞋','修羅玉佩','劍豪指環'],
  t5_samurai:['妖刀村正・血櫻戰裝','妖刀・村正','妖脇差・貞宗','暗紅抹額鬼面兜','血櫻戰國輕鎧','鬼步疾行草鞋','血櫻勾玉','二天印戒'],
  t6_samurai_pve:['二天一流・劍聖獵神套','天叢雲・緋紅神太刀','布都御魂・暗紫神脇差','劍聖羅剎鬼面','獵神戰國大鎧','無想踏空履','八咫瓊勾玉','修羅神戒'],
  t6_samurai_pvp:['第六天魔王・修羅霸主套','鬼丸國綱・滅世妖刀','三日月宗近・破陣脇差','魔王雙角鬼面','霸主黑金具足','影殺瞬步履','修羅血晶墜','鬼神霸戒'],
};
const samuraiSets=equipmentSets.filter(set=>set.role==='samurai');
for(const set of samuraiSets){
  assert.deepEqual([set.name,...set.parts.map(id=>gearTemplate(id).name)],samuraiSetNames[set.id]);
}
for(let tier=1;tier<=6;tier++){
  const pairs=Map.groupBy(samuraiBladeTemplates(tier),item=>item.setId);
  assert.equal(pairs.size,[1,2,3,1,1,2][tier-1]);
  for(const pair of pairs.values()){
    const [main,offhand]=pair.map(item=>make(item.id,60,item.rarity,'samurai'));
    assert.deepEqual(pair.map(item=>item.weaponKind),['katana','wakizashi']);
    assert.equal(handLocked({weapon:main}),false);
    const build={bag:[main,offhand],equipped:{}};
    assert.equal(equipGear(build,'ninja',offhand.uid,true,70).status,'class');
    assert.equal(equipGear(build,'samurai',offhand.uid,true,70).status,'success');
    assert.equal(equipGear(build,'samurai',main.uid,true,70).clearedOffhand,false);
    assert.deepEqual(build.equipped.samurai,{offhand:offhand.uid,weapon:main.uid});
    assert.equal(enchantQuote(offhand).scrollId,'enchant_weapon');
  }
}
const hunt=samuraiSets.find(set=>set.route==='pve'),duel=samuraiSets.find(set=>set.route==='pvp');
const wornHunt=Object.fromEntries(hunt.parts.map(id=>[gearTemplate(id).slot,make(id,60,'mythic','samurai')]));
const [main,side]=[wornHunt.weapon,wornHunt.offhand];
const pair=equipmentBonus({weapon:main,offhand:side});
assert.equal(pair.samuraiComboDamage,.05);
assert.equal(pair.bossPoise,undefined);
assert.ok(Math.abs(equipmentBonus({weapon:main,offhand:side,head:wornHunt.head,body:wornHunt.body}).bossPoise-.45)<1e-9);
assert.equal(equipmentBonus(wornHunt).samuraiBleedDamage,.08);
assert.equal(equipmentSetProgress(wornHunt)[0].count,7);
assert.equal(equipmentAppearance(wornHunt,'samurai').dualBlades,true);
assert.equal(equipmentAppearance({...wornHunt,offhand:{...side,durability:0}},'samurai').dualBlades,false);
const different=make(duel.parts.find(id=>gearTemplate(id).slot==='offhand'),60,'mythic','samurai');
assert.equal(equipmentBonus({...wornHunt,offhand:different}).samuraiComboDamage,undefined);
assert.equal(equipmentAppearance({...wornHunt,offhand:different},'samurai').dualBlades,false);
assert.equal(mythicPolymorph({...wornHunt,offhand:null},'samurai').setId,hunt.id);

const warrior=getHeroRole('knight'), level40={xp:heroXpAt(40)};
const bare=heroProfile(warrior,level40), dressed=heroProfile(warrior,level40,{},()=>0,undefined,{weapon:make(sword,40,'mythic'),body:armor});
assert.ok(dressed.physicalPower>bare.physicalPower&&dressed.armor>bare.armor&&dressed.magicArmor>bare.magicArmor&&dressed.maxHp>bare.maxHp);
const old={id:chest,uid:'old-light-armor',rarity:'rare',level:20,quantity:1,enchant:7,affixes:[{id:'armor',amount:3}]};
assert.equal(normalizeEquipmentStack(old).uuid,normalizeEquipmentStack(old).uuid);
const manager=new SaveManager(memory());
const legacyMain={...make('gear_weapon_samurai',20,'legendary','samurai'),enchantLevel:6,
  skillEnhancement:{classId:'samurai',skillId:'samurai-cast-1',amount:.10}};
const legacy={saveVersion:3,characterName:'穿裝遷移',classId:'samurai',exp:heroXpAt(20),
  inventoryItems:[{...old,enchantLevel:7},legacyMain],equippedItems:{body:old.uid,weapon:legacyMain.uid}};
const migratedBlade=normalizeEquipmentStack(legacyMain);
assert.equal(migratedBlade.skillEnhancement.skillId,'samurai-atk-5');
const migrated=await manager.import(Buffer.from(JSON.stringify(legacy)).toString('base64'),1);
assert.equal(migrated.equippedItems.body.templateId,'gear_light_body');
assert.equal(migrated.equippedItems.weapon.uuid,legacyMain.uuid);
assert.equal(migrated.equippedItems.weapon.enchantLevel,6);
assert.equal(migrated.equippedItems.offhand,undefined);
assert.equal(migrated.equippedItems.body.enchantLevel,7);
assert.equal(migrated.equippedItems.body.tier,3);
assert.deepEqual(migrated.equippedItems.body.affixes[0],old.affixes[0]);
assert.equal((await manager.import(await manager.export(1),2)).equippedItems.body.uuid,migrated.equippedItems.body.uuid);
const tooEarly={...legacy,exp:heroXpAt(10)};
const unequipped=await manager.import(Buffer.from(JSON.stringify(tooEarly)).toString('base64'),3);
assert.equal(unequipped.equippedItems.body,undefined);
assert.equal(unequipped.inventoryItems[0].uid,old.uid);

// Hold base stats constant and compare the same skill with and without its legendary effect.
const legendary=make(sword,30,'legendary');
const skill=skillsFor('knight').find(skill=>skill.id===legendary.skillEnhancement.skillId);
function powerOfItem(stack){
  const profile=heroProfile(warrior,level40,{},()=>0,undefined,{weapon:stack});
  const player={hp:profile.maxHp,maxHp:profile.maxHp,level:40,profile};
  const hero={x:0,y:0},target={x:1,y:0,hp:100_000,level:40,rank:'normal',family:'beast',attrs:{armor:0}};
  const engine=createHeroSkills({player,roleAt:()=>warrior,selectedAt:()=>target,unitsAt:()=>[target],
    positionAt:unit=>unit,safe:()=>false,clear:()=>true,hurt:(unit,amount)=>{unit.hp-=amount;},
    notify(){},loadoutAt:()=>[skill],random:()=>.35});
  assert.equal(engine.cast(0,hero,0).error,undefined);
  for(let time=0;time<4400;time+=25)engine.update(time,hero);
  return 100_000-target.hp;
}
assert.ok(powerOfItem(legendary)>powerOfItem({...legendary,skillEnhancement:null}));

for(const tier of [1,2,3,4,5,6]){
  for(const [id,pair] of Map.groupBy(lightWeaponTemplates('jester',tier),piece=>piece.setId)){
    assert.deepEqual(pair.map(piece=>[piece.slot,gearIconKey(piece),piece.twoHanded??false]),[['weapon','cards',false],['offhand','roulette',false]]);
    for(const piece of pair){
      assert.ok(equipmentBlueprint(piece.id,tier),piece.id+' forge recipe');
      assert.equal(equipStatus(piece,{},'jester',70),'success');
      assert.equal(equipStatus(piece,{},'ninja',70),'class');
    }
    assert.ok(equipmentSet(id));
  }
  assert.ok(lightWeaponTemplates('jester',tier).length>=2);
}
for(const [tier,level,dropTier] of [[1,1,'normal'],[2,10,'normal'],[3,20,'elite'],[4,30,'small'],[5,40,'grand'],[6,60,'world']]){
  assert.ok(forgeLootPool('pantheon-150',dropTier,'jester',level).equipment.some(id=>gearTemplate(id).weaponKind==='roulette'&&gearTemplate(id).setTier===tier));
}

console.log('12 weapons, three armor classes, six tiers/grades, affix counts, mythic maxima, all eight slots, exclusions, final stats, legendary damage and save migration verified.');

if(process.argv.includes('--browser')){
  const {chromium}=createRequire(import.meta.url)(process.env.XUANCHAO_PLAYWRIGHT??'C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright');
  const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  const preview=new URL('./玄潮群島-角色大廳試玩.html',import.meta.url).href;
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    page.setDefaultTimeout(20000);
    const errors=[];
    page.on('pageerror',error=>{errors.push(error.message);console.error(error.message);});
    const main={...make(sword,40,'legendary'),enchant:10};
    const character=[main,make('gear_tide_buckler',30,'epic'),make('gear_heavy_head',20,'rare'),
      make(chest,40,'mythic'),make('gear_heavy_feet',30,'epic'),make('gear_reef_pendant',20,'rare'),...rings.slice(0,2)];
    const progressModule=role=>({['xuanchao-role-progress-v1-'+role]:JSON.stringify({statVersion:statLayoutVersion,xpCurveVersion,
      xp:heroXpAt(40),spent:[]})});
    const base={saveVersion:4,characterName:'白鷺裝備試驗',classId:'knight',modules:progressModule('knight'),inventoryItems:[low,high,...character],
      currentZoneId:'core-harbor',tutorialSeen:true};
    await page.goto(preview);
    const tap=selector=>page.locator(selector).tap();
    const openGear=async()=>{
      if(!await page.locator('#gear-open').isVisible())await tap('#hud-drawer-toggle');
      await tap('#gear-open');
    };
    const saved=id=>page.evaluate(slot=>JSON.parse(localStorage.getItem('xuanchao-save-slot-v2:'+slot)),id);
    await tap('#title-start');await tap('#roster-import');
    await page.locator('#save-code').fill(Buffer.from(JSON.stringify(base)).toString('base64'));
    await tap('#save-import');await tap('#save-transfer button[aria-label="關閉存檔備份"]');
    await tap('[data-slot="1"] .slot-card');
    await page.waitForFunction(()=>document.querySelector('#region-name')?.textContent.startsWith('潮汐港鎮'));
    const portrait=page.locator('#gear-paper-canvas'), snapshot=()=>portrait.evaluate(canvas=>canvas.toDataURL());
    await openGear();
    assert.match(await page.locator('#gear-role').textContent(),/Lv\.40/);
    await page.waitForFunction(()=>document.querySelector('#gear-paper-canvas').getContext('2d').getImageData(126,170,1,1).data[3]>0);
    const blank=await snapshot();
    await tap('#gear-bag');
    for(const item of character){
      await tap('[data-item="'+item.uid+'"]');
      assert.equal(await page.locator('#loot-detail .gear-compare-table').count(),1);
      if(item.uid===character[7].uid)await page.locator('[data-gear-compare]').selectOption('ring2');
      await tap('#loot-detail [data-action="equip"]');
      assert.match(await page.locator('#loot-bag-feedback').textContent(),/已穿戴/);
    }
    await tap('[data-item="'+low.uid+'"]');
    assert.ok(await page.locator('#loot-detail [data-delta="down"]').count()>0);
    if(process.argv.includes('--proof'))await page.screenshot({path:'刃與咒-裝備比對實測.png'});
    await tap('[data-item="'+high.uid+'"]');
    assert.equal(await page.locator('#loot-detail [data-action="equip"]').isDisabled(),true);
    await tap('#bag-gear-open');
    await page.waitForFunction(()=>document.querySelector('#gear-paper-canvas').getContext('2d').getImageData(126,170,1,1).data[3]>0);
    assert.notEqual(await snapshot(),blank);
    assert.equal(await page.locator('#gear-paper-slots .gear-slot-flag').count(),8);
    assert.equal((await saved(1)).equippedItems.weapon.enchantLevel,10);
    assert.equal((await saved(1)).equippedItems.weapon.uuid,main.uuid);
    const eight=new Set();
    for(let index=0;index<8;index++){
      await tap('#gear-turn');eight.add(await page.locator('#gear-heading').textContent());
    }
    assert.equal(eight.size,8);
    if(process.argv.includes('--proof'))await page.screenshot({path:'刃與咒-角色裝備實測.png'});
    await tap('[data-gear-slot="ring2"]');await tap('#gear-unequip');
    assert.equal((await saved(1)).equippedItems.ring2,undefined);
    assert.ok((await saved(1)).inventoryItems.some(item=>item.uuid===character[7].uuid));
    await page.reload();await tap('#title-start');await tap('[data-slot="1"] .slot-card');
    await page.waitForFunction(()=>document.querySelector('#region-name')?.textContent.startsWith('潮汐港鎮'));
    await openGear();
    assert.equal(await page.locator('#gear-paper-slots .gear-slot-flag').count(),7);
    await page.reload();await tap('#title-start');await tap('#roster-import');
    const katana=make('gear_weapon_samurai',40,'legendary','samurai');
    const wakizashi=make('gear_t4_samurai_offhand_samurai',40,'epic','samurai');
    const contract=equipmentBlueprint('gear_t1_light_1_offhand_samurai',1);
    const materials=contract.materials.map(({id,count})=>({id,quantity:count,level:1,rarity:'common'}));
    const twoHands={...base,classId:'samurai',characterName:'二刀流試驗',gold:500,modules:progressModule('samurai'),inventoryItems:[katana,wakizashi,...materials],
      equippedItems:{weapon:katana.uid}};
    await page.locator('#save-code').fill(Buffer.from(JSON.stringify(twoHands)).toString('base64'));
    await page.locator('#save-import-slot').selectOption('2');
    await tap('#save-import');await tap('#save-transfer button[aria-label="關閉存檔備份"]');
    await tap('[data-slot="2"] .slot-card');
    await page.waitForFunction(()=>document.querySelector('#region-name')?.textContent.startsWith('潮汐港鎮'));
    await tap('#loot-open');await tap('[data-item="'+wakizashi.uid+'"]');await tap('#loot-detail [data-action="equip"]');
    await tap('#bag-gear-open');
    const sideSlot=page.locator('[data-gear-slot="offhand"]');
    assert.equal(await sideSlot.getAttribute('data-locked'),null);
    assert.match(await sideSlot.getAttribute('title'),/副手・脇差.*影流脇差/);
    assert.equal((await saved(2)).equippedItems.weapon.uuid,katana.uuid);
    assert.equal((await saved(2)).equippedItems.offhand.uuid,wakizashi.uuid);
    await page.locator('#character-equipment').evaluate(dialog=>dialog.close());
    const menu=page.locator('#hud-drawer-toggle');
    if(await menu.getAttribute('aria-expanded')!=='true')await menu.tap();
    await tap('.hud-navigation summary');
    await page.locator('#exit-select').selectOption('npc-smith');
    await tap('#route-exit');
    await page.locator('#npc-dialog').waitFor({state:'visible',timeout:24000});
    await tap('#npc-economy [data-mode=samurai-forge]');
    await page.getByLabel('二刀流武器').selectOption(contract.item.id);
    await page.getByRole('button',{name:'委託鍛造'}).tap();
    assert.ok((await saved(2)).inventoryItems.some(stack=>stack.templateId===contract.item.id));
    assert.deepEqual(errors,[]);
    console.log('Phone-size UI verified: eight wearable slots, ring selection, downgrade arrows, level blocking, updated eight-heading art, unequip and reload.');
  }finally{await browser.close();}
}

