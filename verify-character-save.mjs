import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { SaveManager,accountKey,autosaveMs } from './map-save.js';
import { createHeroProgression,heroXpAt } from './map-hero-progression.js';
import { getHeroRole } from './map-hero-roles.js';
import { createLootStore } from './map-loot.js';
import { createSkillLoadouts } from './map-skill-loadout.js';
import { loadHuntPreferences } from './map-hunt-settings.js';
import { getRegion } from './map-world.js';

function memoryStorage(seed={}){
  const values=new Map(Object.entries(seed));
  return {
    getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key),
    key:index=>[...values.keys()][index],get length(){return values.size;},
  };
}
const item=(id,quantity=1)=>({id,level:1,rarity:'common',quantity});
const store=memoryStorage();
const saves=new SaveManager(store);
const knight=getHeroRole('knight');
saves.migrateLegacy();
assert.deepEqual(saves.list().map(slot=>slot.state),Array(4).fill('empty'));
saves.create(1,knight.id,'白鷺·守潮');
saves.create(2,knight.id,'墨潮');
saves.create(3,'samurai','青葉');
saves.create(4,'hexer','銅骨');
const ids=saves.list().map(entry=>entry.data.characterId);
assert.ok(ids.every(id=>typeof id==='string'&&/^\d{10}$/u.test(id)));
assert.equal(new Set(ids).size,4);
assert.throws(()=>saves.create(5,'taoist','南渡'),/1～4/);
assert.throws(()=>saves.create(2,'taoist','南渡'),/已有/);
const one=saves.open(1), two=saves.open(2);
assert.deepEqual(Object.keys(one.data.learnedSkills),['knight-atk-1','knight-sup-1']);
assert.equal(one.data.hotbarSlots.filter(id=>id===null).length,5);
const coords=getRegion('core-bamboo').spawn;
one.bind(()=>({currentZoneId:'core-bamboo',gridX:coords.x,gridY:coords.y,currentHP:168,currentMP:15}));
one.storage.setItem('xuanchao-role-progress-v1-knight',JSON.stringify({xp:heroXpAt(5),spent:[0,1,0,0,0,0],statVersion:3,xpCurveVersion:2}));
const progression=createHeroProgression(one.storage);
assert.equal(progression.profile(knight).level,5);
assert.equal(saves.inspect(1).data.availableAP,19);
assert.equal(saves.inspect(2).data.level,1);
const hunt=loadHuntPreferences(one.storage);
hunt.setPotion('hp',73);
hunt.setAutoAttackBosses(false);
assert.equal(saves.inspect(1).data.autoCombatSettings.potions.hp,73);
assert.equal(saves.inspect(1).data.autoCombatSettings.autoAttackBosses,false);
assert.equal(saves.inspect(2).data.autoCombatSettings.autoAttackBosses,true);
assert.equal(loadHuntPreferences(two.storage).potions.hp,60);
const bars=createSkillLoadouts(one.storage);
bars.setPreset(knight,'boss');
const starter=bars.get(knight)[0].id;
bars.set(knight,0,bars.get(knight)[1].id);
assert.notEqual(saves.inspect(1).data.hotbarSlots[0],starter);
assert.equal(saves.inspect(2).data.hotbarSlots[0],starter);
assert.equal(bars.setTactical(knight,starter),true);
assert.equal(saves.inspect(1).data.manualTacticalSkill,starter);
assert.ok(!saves.inspect(1).data.hotbarSlots.includes(starter));
assert.equal(saves.inspect(2).data.manualTacticalSkill,null);
const autoSkill=bars.get(knight).find(Boolean).id;
assert.equal(hunt.toggleSkill(autoSkill),false);
assert.equal(loadHuntPreferences(one.storage).enabled(autoSkill),false);
const gear={...item('gear_weapon_knight'),uid:'example-gear',rarity:'rare',enchant:4,affixes:[{id:'attack',amount:3}]};
one.storage.setItem('xuanchao-adventure-loot-v1',JSON.stringify({wallet:400,bag:[gear,item('enchant_weapon'),item('blue_potion',3)],
  equipped:{knight:{weapon:gear.uid}},training:{knight:{'knight-cast-1':{rank:2,practice:84}}}}));
const inventory=createLootStore(one.storage,{random:()=>0});
assert.equal(inventory.enchant(gear.uid,'standard',false,4).status,'success');
assert.equal(saves.inspect(1).data.equippedItems.weapon.enchantLevel,5);
const upgradedAffixes=saves.inspect(1).data.equippedItems.weapon.affixes;
assert.equal(upgradedAffixes.length,2);
assert.deepEqual(upgradedAffixes[0],gear.affixes[0]);
assert.equal(saves.inspect(1).data.learnedSkills['knight-atk-1'].practice,84);
assert.equal(saves.inspect(1).data.gold,345);
assert.equal(saves.inspect(2).data.gold,0);
assert.equal(saves.inspect(1).data.currentZoneId,'core-bamboo');
assert.equal(saves.inspect(1).data.currentHP,168);
assert.equal(inventory.changeEquipmentPreset(knight.id,'pve','save').status,'success');
assert.equal(Object.keys(inventory.equipmentPresets(knight.id).pve).length,8);
assert.equal(inventory.equip(knight.id,gear.uid,false).status,'success');
assert.equal(inventory.changeEquipmentPreset(knight.id,'pvp','save').status,'success');
assert.equal(inventory.changeEquipmentPreset(knight.id,'pve','apply').status,'success');
assert.equal(saves.inspect(1).data.equippedItems.weapon.enchantLevel,5);
const inCombatInventory=createLootStore(one.storage,{canApplyEquipmentPreset:()=>false});
assert.equal(inCombatInventory.changeEquipmentPreset(knight.id,'pvp','apply').status,'combat');
assert.equal(saves.inspect(1).data.equippedItems.weapon.enchantLevel,5);
assert.deepEqual(saves.inspect(2).data.equipmentPresets,{});
assert.equal(saves.inspect(1).data.characterId,ids[0]);
assert.equal(bars.setSupport(knight,4,autoSkill),true);
assert.equal(saves.inspect(1).data.supportHotbarSlots[4],autoSkill);
assert.ok(!saves.inspect(1).data.hotbarSlots.includes(autoSkill));
assert.ok(saves.inspect(2).data.supportHotbarSlots.every(id=>id===null));
const backup=await saves.export(1);
const restored=new SaveManager(memoryStorage());
assert.equal((await restored.import(backup,1)).characterId,ids[0]);
assert.equal((await restored.import(backup,1,'白鷺·守潮')).characterId,ids[0]);
await assert.rejects(saves.import(backup,4,'錯誤'),/覆寫/);
assert.equal((await saves.import(backup,4,'銅骨')).characterName,'白鷺·守潮');
assert.equal(saves.inspect(4).data.slotId,4);
assert.match(saves.inspect(4).data.characterId,/^\d{10}$/u);
assert.notEqual(saves.inspect(4).data.characterId,ids[0]);
assert.equal(saves.inspect(1).data.characterId,ids[0]);
assert.equal(saves.inspect(4).data.currentMP,15);
assert.equal(saves.inspect(4).data.manualTacticalSkill,starter);
assert.equal(saves.inspect(4).data.supportHotbarSlots[4],autoSkill);
assert.ok(!saves.inspect(4).data.hotbarSlots.includes(starter));
assert.ok(!saves.inspect(4).data.hotbarSlots.includes(autoSkill));
assert.equal(loadHuntPreferences(saves.open(4).storage).enabled(autoSkill),false);
assert.equal(saves.inspect(4).data.equipmentPresets.knight.pve.weapon,gear.uid);
assert.equal(saves.inspect(4).data.equipmentPresets.knight.pvp.weapon,null);
assert.equal(Object.keys(saves.inspect(4).data.learnedSkills).length,2);
const envelope=JSON.parse(Buffer.from(backup,'base64').toString('utf8'));
const portable=JSON.parse(Buffer.from(envelope.payload,'base64').toString('utf8'));
delete portable.version;
delete portable.modules;
delete portable.autoCombatSettings;
portable.saveVersion=1;
assert.deepEqual((await saves.previewImport(Buffer.from(JSON.stringify(portable)).toString('base64'),4)).equippedItems.weapon.affixes,upgradedAffixes);
assert.equal((await saves.previewImport(Buffer.from(JSON.stringify(portable)).toString('base64'),4)).autoCombatSettings.potions.mp,25);
await assert.rejects(saves.import(Buffer.from('{"saveVersion":99,"classId":"knight"}').toString('base64'),3),/較新|校驗/);
await assert.rejects(saves.import('not-base64',3),/格式/);
assert.equal(saves.inspect(3).data.characterName,'青葉');
assert.throws(()=>saves.remove(1,'白鷺'),/保留/);
const stale=saves.open(1);
one.dismissTutorial();
assert.throws(()=>stale.flush(),/另一個視窗/);
saves.remove(1,'白鷺·守潮');
assert.equal(saves.inspect(1).state,'empty');
assert.throws(()=>one.flush(),/另一個視窗/);
store.setItem('xuanchao-save-slot-v2:3','{broken');
assert.equal(saves.inspect(3).state,'invalid');
assert.throws(()=>saves.create(3,'knight','試試'),/已有/);
saves.remove(3,saves.confirmation(3));

const previous={...portable,saveVersion:14,characterName:'零',classId:'samurai'};
delete previous.characterId;
const previousStore=memoryStorage({'xuanchao-save-slot-v2:2':JSON.stringify(previous)});
const migrated=new SaveManager(previousStore).inspect(2).data;
assert.match(migrated.characterId,/^\d{10}$/u);
assert.equal(JSON.parse(previousStore.getItem('xuanchao-save-slot-v2:2')).characterId,migrated.characterId);
assert.equal(new SaveManager(previousStore).open(2).data.characterId,migrated.characterId);
assert.equal(migrated.characterName,'零');
assert.equal(migrated.classId,'samurai');

const old=memoryStorage({'xuanchao-active-hero-v1':'taoist','xuanchao-hero-name-v1-taoist':'紫符',
  'xuanchao-adventure-loot-v1':JSON.stringify({wallet:109,bag:[item('return_scroll',2)]})});
const legacy=new SaveManager(old);
legacy.migrateLegacy();
assert.equal(legacy.inspect(1).data.characterName,'紫符');
assert.match(legacy.inspect(1).data.characterId,/^\d{10}$/u);
assert.equal(legacy.inspect(1).data.gold,109);
assert.equal(legacy.inspect(1).data.tutorialSeen,true);
assert.deepEqual(legacy.inspect(1).data.learnedSkills['taoist-cast-2'],{rank:1,practice:0});
assert.equal(Object.keys(legacy.inspect(1).data.learnedSkills).filter(id=>id.includes('-cast-')&&id!=='taoist-cast-2').length,9);
assert.ok(!legacy.inspect(1).data.hotbarSlots.includes('taoist-cast-2'));
legacy.remove(1,'紫符');legacy.migrateLegacy();
assert.equal(legacy.inspect(1).state,'empty');
{
  const snapshot={saveVersion:15,classId:'knight',characterName:'舊盾騎士',
    learnedSkills:{'knight-cast-1':{rank:2,practice:84},'knight-cast-8':{rank:4,practice:16},
      'knight-passive-4':{rank:2,practice:0},'knight-passive-8':{rank:3,practice:0}},
    hotbarSlots:['knight-cast-8','knight-cast-1'],manualTacticalSkill:'knight-cast-2',
  };
  const oldKnight=new SaveManager(memoryStorage({'xuanchao-save-slot-v2:1':JSON.stringify(snapshot)})).inspect(1);
  assert.equal(oldKnight.state,'ready');
  assert.deepEqual(oldKnight.data.hotbarSlots.slice(0,2),['knight-atk-7','knight-atk-1']);
  assert.equal(oldKnight.data.manualTacticalSkill,'knight-sup-1');
  assert.deepEqual(oldKnight.data.learnedSkills['knight-atk-7'],{rank:4,practice:16});
  assert.equal(oldKnight.data.learnedSkills['knight-pas-6'].rank,3);
}
const partialStore=memoryStorage({'xuanchao-save-slot-v2:1':JSON.stringify({
  saveVersion:7,classId:'samurai',characterName:'部分舊檔',gold:51,inventoryItems:[item('return_scroll')],
  migrationWarehouse:{map:true},modules:{'xuanchao-adventure-loot-v1':'true'},
})});
const partial=new SaveManager(partialStore);
const recovered=partial.inspect(1);
assert.equal(recovered.state,'ready');
assert.equal(recovered.data.gold,51);
assert.equal(recovered.data.inventoryItems[0].id,'return_scroll');
assert.deepEqual(recovered.data.migrationWarehouse,[]);
for(const other of [[null,{slot:1,raw:42}],0,false,'']){
  partialStore.setItem(accountKey,JSON.stringify({sharedStorage:[],pending:{slot:2,raw:'{}',other}}));
  assert.equal(partial.inspect(1).state,'ready');
  assert.throws(()=>partial.settleAccount(),/舊版跨角色交易紀錄無法讀取/);
}
console.log('Verified ten-digit character IDs, isolated slots, legacy migration, points, loadouts, loot, affixes, Unicode import/export, corruption and stale-session protection.');

if(process.argv.includes('--browser')){
  const {chromium}=createRequire(import.meta.url)(process.env.XUANCHAO_PLAYWRIGHT??'C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright');
  const browser=await chromium.launch({executablePath:process.env.XUANCHAO_CHROME??'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  const preview=new URL('./玄潮群島-角色大廳試玩.html',import.meta.url).href;
  try{
    const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
    page.setDefaultTimeout(20000);
    const errors=[];
    page.on('pageerror',error=>{errors.push(error.message);console.error(error.message);});
    await page.addInitScript(()=>{
      const setIntervalOriginal=window.setInterval;
      window.setInterval=(fn,ms,...args)=>{
        if(ms===30000&&!window.testAutosave)window.testAutosave=()=>fn(...args);
        return setIntervalOriginal(fn,ms,...args);
      };
    });
    const tap=id=>page.locator(id).tap();
    const saved=id=>page.evaluate(slot=>JSON.parse(localStorage.getItem('xuanchao-save-slot-v2:'+slot)),id);
    await page.goto(preview,{timeout:65000});
    await tap('#title-start');
    assert.equal(await page.locator('.slot-card').count(),4);
    await tap('[data-slot="1"] .slot-card');
    assert.equal(await page.locator('[data-class-id]').count(),12);
    await tap('[data-class-id="taoist"]');
    assert.equal(await page.locator('.workspace').isVisible(),false);
    assert.equal(await page.locator('.hero-xp-footer').isVisible(),false);
    const directions=new Set();
    for(let i=0;i<8;i++){
      await tap('#creation-rotate');directions.add(await page.locator('#creation-facing').textContent());
    }
    assert.equal(directions.size,8);
    await tap('#creation-walk');
    assert.equal(await page.locator('#creation-walk').getAttribute('aria-pressed'),'true');
    const stage=page.locator('#creation-canvas');
    const crop=()=>stage.evaluate(canvas=>Array.from(canvas.getContext('2d').getImageData(145,74,110,78).data).join(','));
    const walkingFrame=await crop();
    await page.waitForTimeout(205);
    assert.notEqual(await crop(),walkingFrame,'the walking pose advances while standing on the preview platform');
    const createButton=await page.locator('#create-character-form button[type=submit]').boundingBox();
    assert.ok(createButton.y+createButton.height<=390,'create button fits in the landscape viewport');
    if(process.argv.includes('--proof'))await page.screenshot({path:'玄潮群島-角色大廳實測.png'});
    await tap('#creation-skill');
    assert.equal(await page.locator('#creation-demo h3').textContent(),'上清・五雷正法天雷咒');
    await page.waitForFunction(()=>Boolean(document.querySelector('#creation-demo [role="status"]').textContent));
    await tap('#creation-demo [data-close-skill-preview]');
    const previews={
      greatsword:'極限奧義・超究武神霸斬',samurai:'八方鬼哭・雙刀亂舞連斬',knight:'奧義：不惜身命・燻赫狂牙',berserker:'奧林匹斯・弒神審判',
      jester:'瘋狂輪盤・魔導步槍',ninja:'禁術奧義・天照黑炎與八門夜凱',archer:'固有結界・無限劍制萬劍雨',hexer:'南洋降頭・白骨死印',alchemist:'禁忌鍊成・賢者之石滅世爆轟',mage:'大魔法使奧義・終焉隕星雨',priest:'終極神蹟・大天使末日審判',
    };
    for(const [id,skill] of Object.entries(previews)){
      await tap('[data-class-id="'+id+'"]');
      await tap('#creation-skill');
      assert.equal(await page.locator('#creation-demo h3').textContent(),skill);
      await page.waitForFunction(()=>Boolean(document.querySelector('#creation-demo [role="status"]').textContent));
      await tap('#creation-demo [data-close-skill-preview]');
    }
    await tap('[data-class-id="taoist"]');
    await tap('#creation-random');
    assert.ok(await page.locator('#creation-name').inputValue());
    await page.locator('#creation-name').fill('潮生·道士');
    await tap('#create-character-form button[type=submit]');
    await page.locator('#smart-guide-action').waitFor({state:'visible'});
    assert.equal(await page.locator('#region-name').textContent(),'潮汐港鎮・萬國樞紐');
    assert.equal((await saved(1)).classId,'taoist');
    assert.equal((await saved(1)).characterName,'潮生·道士');
    await tap('#smart-guide-toggle');
    assert.ok(await page.locator('#smart-guide-action').isHidden());
    await tap('#smart-guide-toggle');

    const before=(await saved(1)).revision;
    assert.equal(autosaveMs,30000);
    await page.evaluate(()=>window.testAutosave());
    assert.ok((await saved(1)).revision>before);
    if(!await page.locator('#hud-settings-open').isVisible())await tap('#hud-drawer-toggle');
    await tap('#hud-settings-open');
    assert.equal(await page.locator('#hunt-range').count(),0);
    await page.locator('#auto-engage-bosses').uncheck();
    assert.equal((await saved(1)).autoCombatSettings.autoAttackBosses,false);
    await tap('#open-save-transfer');
    await tap('#save-export');
    const code=await page.locator('#save-code').inputValue();
    assert.ok(code.length>100);
    await page.locator('#save-import-slot').selectOption('3');
    await tap('#save-import');
    assert.equal((await saved(3)).characterName,'潮生·道士');
    await tap('#save-transfer button[aria-label="關閉存檔備份"]');
    await tap('#save-to-title');
    await tap('#title-start');
    await tap('[data-slot="2"] .slot-card');
    await tap('[data-class-id="samurai"]');
    await page.locator('#creation-name').fill('返潮');
    await tap('#create-character-form button[type=submit]');
    await page.locator('#smart-guide-action').waitFor({state:'visible'});
    assert.equal((await saved(2)).classId,'samurai');
    assert.notEqual((await saved(2)).autoCombatSettings.autoAttackBosses,false);
    await page.reload();
    await tap('#title-start');
    await tap('[data-slot="1"] .slot-card');
    await page.waitForFunction(()=>document.querySelector('#hero-nameplate')?.textContent==='潮生·道士');
    assert.equal(await page.locator('#new-player-guide').isVisible(),false);
    assert.equal((await saved(1)).autoCombatSettings.autoAttackBosses,false);

    if(!await page.locator('.hud-navigation summary').isVisible())await tap('#hud-drawer-toggle');
    await tap('.hud-navigation summary');
    await page.locator('#exit-select').selectOption('0');
    await tap('#route-exit');
    await page.waitForFunction(()=>document.querySelector('#region-name')?.textContent==='001 青苔淺灘・河童渡口',{},{timeout:30000});
    await page.locator('#map-fade').waitFor({state:'hidden'});
    assert.equal((await saved(1)).currentZoneId,'core-bamboo');
    await page.reload();
    await tap('#title-start');
    assert.match(await page.locator('[data-slot="1"] .slot-description').textContent(),/青苔淺灘/);
    await tap('[data-slot="1"] .slot-card');
    await page.waitForFunction(()=>document.querySelector('#region-name')?.textContent==='001 青苔淺灘・河童渡口');
    await page.reload();
    await tap('#title-start');
    await tap('[data-slot="2"] .slot-delete');
    await page.locator('#delete-character-name').fill('誤刪');
    await tap('#delete-character-form button[type=submit]');
    assert.match(await page.locator('#delete-character-status').textContent(),/保留/);
    await page.locator('#delete-character-name').fill('返潮');
    await tap('#delete-character-form button[type=submit]');
    assert.equal(await page.locator('[data-slot="2"]').getAttribute('data-state'),'empty');
    assert.deepEqual(errors,[]);
    console.log('Landscape touch lobby, 12 signature VFX demonstrations, eight headings, walking, timer, portal autosave, reload, settings backup, and confirmed deletion passed.');
  }finally{await browser.close();}
}

