import assert from 'node:assert/strict';
import { createSkillLoadouts,tacticalSkillIndex,supportSkillStart,supportSlotCount } from './map-skill-loadout.js';
import { getHeroRole } from './map-hero-roles.js';
import { skillsFor,starterSkillsFor } from './map-hero-skills.js';
import { createHeroSkills } from './map-hero-skill-combat.js';
import { createCombat } from './map-combat.js';
import { createLootStore } from './map-loot.js';
import { getRegion } from './map-world.js';
import { createLayout } from './map-layout.js';
import { createMonsterPopulation } from './map-monsters.js';
import { AutoPotionManager,autoRotation,combatAutoSlots,combatFrameAccess,createCombatClock,loadHuntPreferences } from './map-auto-combat.js';
import { joystickVector } from './map-hero-joystick.js';
import { clampAim } from './map-ground-target.js';
import { deckGesture,portraitBattleZoom,portraitBattleText } from './map-portrait-hud.js';

let time=100;
const clock=createCombatClock(()=>time);
clock.setPaused(true);
time=900;
clock.setPaused(true);
assert.equal(clock.now(),100);
clock.setPaused(false);
time=925;
assert.equal(clock.now(),125);
assert.deepEqual(combatFrameAccess({overlay:true}),{simulate:true,manual:false});
assert.deepEqual(combatFrameAccess({transit:true}),{simulate:false,manual:false});

const data=new Map(), storage={getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)};
const mage=getHeroRole('mage'), knight=getHeroRole('knight'), taoist=getHeroRole('taoist'), hexer=getHeroRole('hexer');
const byName=(role,name)=>skillsFor(role).find(item=>item.name===name);
const stack=(id,quantity)=>({id,level:1,rarity:'common',quantity});

assert.deepEqual(joystickVector(3,2),{x:0,y:0});
assert.ok(Math.abs(Math.hypot(...Object.values(joystickVector(48,-44)))-1)<1e-8);
assert.deepEqual(clampAim({x:6,y:0},{x:30,y:0},8),{x:14,y:0});
assert.equal(deckGesture(-28,2),'page');
assert.equal(deckGesture(26,-3),'page');
assert.equal(deckGesture(5,-27),'auto');
assert.equal(deckGesture(-25,-25),null);
assert.equal(portraitBattleZoom*portraitBattleText,.8);
assert.equal(loadHuntPreferences(storage).autoAttackBosses,true);

let hasNewShield=false;
const known=(role,id)=>starterSkillsFor(role).some(skill=>skill.id===id)||(hasNewShield&&role.id==='mage'&&id==='mage-sup-6');
const loadouts=createSkillLoadouts(storage,known), base=loadouts.get(mage).map(item=>item?.id??null);
assert.equal(base.length,7);
assert.equal(base.filter(id=>id===null).length,5);
hasNewShield=true;
loadouts.setPreset(mage,'boss');
loadouts.set(mage,0,byName(mage,'生命轉換・奧術護盾').id);
assert.equal(loadouts.get(mage)[0].name,'生命轉換・奧術護盾');
loadouts.setPreset(mage,'hunt');
assert.deepEqual(loadouts.get(mage).map(item=>item?.id??null),[...base.slice(0,2),'mage-sup-6',...base.slice(3)]);
const restored=createSkillLoadouts(storage,known);
restored.setPreset(mage,'boss');
assert.equal(restored.get(mage)[0].name,'生命轉換・奧術護盾');
assert.equal(restored.preset(knight),'hunt');
const manual=restored.get(mage)[1];
assert.ok(restored.setTactical(mage,manual.id));
assert.ok(!restored.get(mage).includes(manual));
assert.equal(restored.combatBar(mage)[tacticalSkillIndex],manual);
const loadedTactical=createSkillLoadouts(storage,known);
assert.equal(loadedTactical.tactical(mage),manual);
loadedTactical.setPreset(mage,'hunt');
assert.equal(loadedTactical.tactical(mage),null);
assert.ok(loadedTactical.get(mage).includes(manual));
const shield=byName(mage,'生命轉換・奧術護盾');
assert.equal(loadedTactical.support(mage).filter(Boolean).length,0);
assert.equal(loadedTactical.support(mage).length,supportSlotCount);
assert.equal(loadedTactical.setSupport(mage,0,base[0]),false);
assert.ok(loadedTactical.setSupport(mage,3,shield.id));
assert.ok(!loadedTactical.get(mage).includes(shield));
assert.equal(loadedTactical.combatBar(mage)[supportSkillStart+3],shield);
assert.ok(loadedTactical.setSupport(mage,0,shield.id));
assert.equal(loadedTactical.support(mage)[3],null);
const loadedSupport=createSkillLoadouts(storage,known);
assert.equal(loadedSupport.support(mage)[0],shield);
assert.ok(loadedSupport.setTactical(mage,shield.id));
assert.equal(loadedSupport.support(mage)[0],null);
assert.ok(loadedSupport.setSupport(mage,1,shield.id));
assert.equal(loadedSupport.tactical(mage),null);
assert.ok(loadedSupport.set(mage,5,shield.id));
assert.equal(loadedSupport.support(mage)[1],null);
assert.equal(loadedSupport.get(mage)[5],shield);
assert.ok(loadedSupport.setSupport(mage,2,shield.id));
loadedSupport.setPreset(mage,'boss');
assert.ok(loadedSupport.support(mage).every(skill=>!skill));
assert.equal(loadedSupport.tactical(mage),manual);
loadedSupport.setPreset(mage,'hunt');
assert.equal(loadedSupport.support(mage)[2],shield);
assert.ok(loadedSupport.setSupport(mage,2,null));
assert.ok(loadedSupport.get(mage).includes(shield));
const legacyAuto=new Map([['xuanchao-hunting-v1',JSON.stringify({skills:[]})]]);
const legacyStore={getItem:key=>legacyAuto.get(key),setItem:(key,value)=>legacyAuto.set(key,value)};
assert.equal(loadHuntPreferences(legacyStore).enabled(manual.id),true);
assert.equal(loadHuntPreferences(legacyStore).toggleSkill(manual.id),false);
assert.equal(loadHuntPreferences(legacyStore).enabled(manual.id),false);

const auto={enabled:()=>true,hp:.2,mp:.1,fighting:true,castingLocked:false,restrained:false,
  canCleanse:()=>false,activeBuff:()=>false,liveSummons:1,marked:false,role:'mage'};
const mageBar=['極地奧義・絕對零度暴風雪','生命轉換・奧術護盾','星辰冥想・法力湧泉'].map(name=>byName(mage,name));
assert.deepEqual(autoRotation(mageBar,auto),[2,1,0]);
assert.deepEqual(autoRotation([...Array(supportSkillStart).fill(null),shield],auto),[]);
assert.deepEqual(autoRotation([null,...mageBar,null],auto),[3,2,1]);
assert.deepEqual(autoRotation(mageBar,{...auto,enabled:id=>id!==mageBar[2].id}),[1,0]);
const taoBar=['茅山趕屍・陰兵召喚','上清・五雷正法天雷咒'].map(name=>byName(taoist,name));
assert.deepEqual(autoRotation(taoBar,{...auto,role:'taoist'}),[1]);
assert.deepEqual(autoRotation(taoBar,{...auto,role:'taoist',liveSummons:2}),[1]);
const hexBar=['血祭引爆・萬咒噬魂','南洋降頭・白骨死印'].map(name=>byName(hexer,name));
assert.deepEqual(autoRotation(hexBar,{...auto,role:'hexer'}),[1]);
assert.deepEqual(autoRotation(hexBar,{...auto,role:'hexer',marked:true}),[0,1]);
assert.deepEqual(autoRotation(Array(7).fill(null).concat(mageBar[0]),auto),[]);

{
  const guard=mageBar[1], attack=mageBar[0], loadout=[attack,guard];
  const at={x:2,y:2}, target={x:3,y:3,hp:900,attrs:{hp:900,armor:0}};
  const player={hp:100,maxHp:100,level:10,profile:{maxMp:180}};
  const skills=createHeroSkills({player,roleAt:()=>mage,selectedAt:()=>target,unitsAt:()=>[target],
    positionAt:unit=>unit,safe:()=>false,clear:()=>true,hurt(){},notify(){},loadoutAt:()=>loadout,
    sandboxRules:{noCooldown:true}});
  const rotation=(atTime,enabled,options)=>combatAutoSlots({player,skills},loadout,mage,atTime,target,true,enabled,options);
  assert.equal(rotation(0)[0],1);
  const first=skills.cast(1,at,0,{fighting:true});
  assert.ok(first.spec);
  skills.update(first.spec.windup,at);
  const until=skills.boons(first.spec.windup).find(entry=>entry.id===guard.id).until;
  const refreshAt=until-1000;
  assert.ok(!rotation(refreshAt-1).includes(1));
  assert.equal(rotation(refreshAt,undefined,{bossFight:true,burstScore:()=>20})[0],1);
  assert.ok(!rotation(refreshAt,id=>id!==guard.id).includes(1));
  assert.ok(skills.cast(1,at,refreshAt-1,{fighting:true}).error);
  assert.ok(skills.cast(1,at,refreshAt,{fighting:true}).spec);
  skills.update(refreshAt+first.spec.windup,at);
  assert.ok(skills.boons(refreshAt+first.spec.windup).find(entry=>entry.id===guard.id).until>until);
}

{
  const player={hp:80,maxHp:100,level:1}, events=[];
  const skills=createHeroSkills({player,roleAt:()=>mage,selectedAt:()=>null,unitsAt:()=>[],
    positionAt:unit=>unit,safe:()=>false,clear:()=>true,hurt:()=>{},notify:(...args)=>events.push(args),initialMp:100});
  const spec=skills.specAt(0), cast=skills.cast(0,{x:2,y:2},10,undefined,{x:50,y:2});
  assert.equal(cast.spec.id,spec.id);
  assert.equal(cast.target.x,2+spec.range);
  assert.equal(skills.visuals[0].aimTarget.x,cast.target.x);
  assert.equal(skills.mp,100-spec.mp);
  const releases=skills.visuals.length;
  assert.ok(skills.cast(0,{x:2,y:2},20,undefined,{x:6,y:2}).error);
  assert.equal(skills.visuals.length,releases);
}

{
  const prefs=loadHuntPreferences(storage), uses=[];
  assert.deepEqual(prefs.potions,{hp:60,mp:25,empty:false,weight:true,resupply:false,restockHp:25,restockMp:25});
  const inventory={load:{used:82,limit:100},potionStock:()=>[]};
  let reason='';
  const potions=new AutoPotionManager({inventory,preferences:prefs,use:kind=>{uses.push(kind);return true;},
    retreat:why=>{reason=why;}});
  assert.equal(potions.tick({hp:60,maxHp:100,mp:25,maxMp:100,now:1}),null);
  assert.equal(potions.tick({hp:59,maxHp:100,mp:24,maxMp:100,now:2}),'hp');
  assert.equal(potions.tick({hp:59,maxHp:100,mp:24,maxMp:100,now:3,skipHp:true}),'mp');
  prefs.setPotion('hp',0);prefs.setPotion('mp',100);
  assert.equal(prefs.potions.mp,90);
  prefs.setPotion('weight',true);
  assert.equal(potions.safety(false),false);
  assert.equal(potions.safety(true),true);
  assert.match(reason,/82%/);
  inventory.load.used=81.99;
  assert.equal(potions.safety(true),false);
  assert.equal(potions.safety(true,{boss:true,hp:15,maxHp:100,nextHit:14}),false);
  assert.equal(potions.safety(true,{boss:true,hp:15,maxHp:100,nextHit:15}),true);
  assert.match(reason,/首領戰危急/);
  assert.equal(potions.safety(true,{boss:true,hp:14,maxHp:100}),true);
  assert.equal(potions.safety(true,{boss:false,hp:14,maxHp:100,nextHit:20}),false);
  prefs.setPotion('empty',true);
  assert.equal(potions.safety(true),true);
  assert.match(reason,/耗盡/);
  assert.deepEqual(uses,['hp','mp']);
}

{
  const region=getRegion('core-bamboo'),layout=createLayout(region);
  const at=createMonsterPopulation(region,layout).entry[0];
  const loot=createLootStore(storage,{storageKey:'test-potions',initialBag:[stack('red_potion',2),stack('blue_potion',1)]});
  const combat=createCombat(region,layout,0,null,loot,mage,undefined,null,{random:()=>.10});
  combat.update(0,at);
  combat.player.hp=30;
  for(const mob of combat.units)mob.nextAction=Infinity;
  assert.equal(combat.canDrink('hp',1),true);
  const red=loot.takePotion('hp','red_potion/common/1');
  assert.ok(combat.drinkFromBag('hp',red,at,1));
  assert.equal(loot.countItem('red_potion'),1);
  assert.ok(combat.player.hp>30);
  assert.ok(combat.skills.supportEffects.some(effect=>effect.type==='heal'));
  const cast=combat.castSkill(0,at,2,undefined,at);
  assert.ok(cast.spec);
  assert.equal(combat.canDrink('mp',3),false);
  const before=combat.skills.mp;
  const blue=loot.takePotion('mp','blue_potion/common/1');
  assert.ok(combat.drinkFromBag('mp',blue,at,combat.player.supplyReady));
  assert.equal(loot.countItem('blue_potion'),0);
  assert.ok(combat.skills.mp>before);
  assert.ok(combat.skills.supportEffects.some(effect=>effect.type==='mana'));
}

console.log('Mobile combat units: normalized stick, two saved seven-slot bars, smart rotation, target clamp, potion inventories/VFX/thresholds and safety rules.');

if(process.argv.includes('--mobile')){
  const {createRequire}=await import('node:module');
  const {resolve}=await import('node:path');
  const {pathToFileURL}=await import('node:url');
  const {chromium}=createRequire(import.meta.url)('C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright');
  const url=pathToFileURL(resolve('玄潮群島-十一職成長試玩.html')).href;
  const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  try{
    const errors=[];
    async function play({bag,prefs}){
      const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
      page.on('pageerror',err=>errors.push(err.message));
      await page.addInitScript(({bag,prefs})=>{
        const saves=[['xuanchao-hero-trial-v1',{bag}],['xuanchao-hunting-v1',{potions:prefs}]];
        for(const [key,value] of saves)if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(value));
        window.combatStrokes={target:false,aim:false};
        const stroke=CanvasRenderingContext2D.prototype.stroke;
        CanvasRenderingContext2D.prototype.stroke=function(...args){
          if(this.canvas.id==='scene'){
            if(this.strokeStyle==='#9df6ff')window.combatStrokes.aim=true;
            if(this.strokeStyle==='#ff6861')window.combatStrokes.target=true;
          }
          return stroke.apply(this,args);
        };
      },{bag,prefs});
      await page.goto(url,{timeout:65000});
      await page.locator('[data-role=mage]').click({timeout:45000});
      await page.locator('#hero-roster-enter').click();
      return page;
    }
    const page=await play({bag:[stack('red_potion',2),stack('blue_potion',2)],prefs:{hp:0,mp:90}});
    const spell=page.locator('[data-skill-slot="1"]'), lock=page.locator('[data-auto-slot="1"]');
    assert.equal(await page.locator('[data-skill-slot]').count(),7);
    await page.waitForFunction(()=>document.querySelector('#combat-mp-potion-count').textContent==='×2');
    assert.equal(await lock.getAttribute('aria-pressed'),'true');
    await page.locator('#combat-target-switch').tap();
    await page.waitForFunction(()=>window.combatStrokes.target);
    const client=await page.context().newCDPSession(page);
    const touch=async(type,x,y)=>client.send('Input.dispatchTouchEvent',{
      type,touchPoints:type==='touchEnd'?[]:[{x,y,id:0}],
    });
    const bounds=await spell.boundingBox(), x=Math.round(bounds.x+bounds.width/2),y=Math.round(bounds.y+bounds.height/2);
    const aimZone=page.locator('#cancel-ground-aim');
    const hold=async()=>{
      await touch('touchStart',x,y);
      await page.waitForTimeout(232);
      await touch('touchMove',195,439);
      await aimZone.waitFor({state:'visible'});
    };
    await hold();
    const cancel=await aimZone.boundingBox();
    await touch('touchMove',Math.round(cancel.x+cancel.width*.5),Math.round(cancel.y+cancel.height*.5));
    await aimZone.waitFor();
    await page.waitForFunction(()=>document.querySelector('#cancel-ground-aim').dataset.over==='true');
    await touch('touchEnd');
    await aimZone.waitFor({state:'hidden'});
    assert.equal(await spell.locator('.skill-time').textContent(),'');
    await hold();
    await page.waitForFunction(()=>window.combatStrokes.aim);
    if(process.argv.includes('--proof'))await page.screenshot({path:'玄潮群島-七槽觸控戰鬥.png'});
    await touch('touchEnd');
    try{await page.waitForFunction(()=>Number(document.querySelector('[data-skill-slot="1"] .skill-time').textContent)>0,
      null,{timeout:5000});}catch(error){
      console.error(await page.evaluate(()=>({log:document.querySelector('#combat-log').textContent,
        hint:document.querySelector('#hint').textContent,mana:document.querySelector('#combat-mana').textContent,
        aim:[document.querySelector('#cancel-ground-aim').hidden,window.combatStrokes],
        slot:document.querySelector('[data-skill-slot="1"]').outerHTML})),errors);throw error;
    }
    await page.waitForFunction(()=>document.querySelector('#combat-mp-potion-count').textContent==='×1');
    await page.locator('#combat-attack').tap();
    await page.waitForFunction(()=>document.querySelector('#combat-attack').getAttribute('aria-pressed')==='true'||
      Number(document.querySelector('#combat-xp-bar').value)>0);
    await page.close();

    const fallback=await play({bag:[stack('return_scroll',1)],prefs:{hp:0,mp:0,empty:true}});
    await fallback.locator('#combat-auto').tap();
    await fallback.locator('#return-channel').waitFor({state:'visible',timeout:5000});
    await fallback.locator('#return-channel').waitFor({state:'hidden',timeout:5000});
    assert.equal(await fallback.locator('#combat-auto').getAttribute('aria-pressed'),'false');
    const safe=await fallback.evaluate(()=>({name:document.querySelector('#region-name').textContent,
      scroll:JSON.parse(localStorage.getItem('xuanchao-hero-trial-v1')).bag.some(item=>item.id==='return_scroll')}));
    assert.equal(safe.scroll,safe.name!=='潮汐港鎮');
    await fallback.close();
    assert.deepEqual(errors,[]);
    console.log('Mobile browser: 7 slots, auto toggles, target lock, 200 ms touch aim, valid and cancelled casts, MP potion consumption, and safety return channel compatible with attack interruption.');
  }finally{await browser.close();}
}

if(process.argv.includes('--production-auto')){
  const {productionBrowser}=await import('./qa-production-browser.mjs');
  const {browser,page,assets,origin,errors}=await productionBrowser({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  try{
    await page.goto(origin);
    await page.evaluate(async assets=>{
      const {SaveManager}=await import(assets+'map-save.js');
      const {getRegion}=await import(assets+'map-world.js');
      const {createLayout}=await import(assets+'map-layout.js');
      const {createMonsterPopulation}=await import(assets+'map-monsters.js');
      const {traceWalkable}=await import(assets+'map-path.js');
      const zone=getRegion('core-bamboo'),layout=createLayout(zone);
      const pop=createMonsterPopulation(zone,layout);
      let point;
      for(const monster of pop.entry){
        if(monster.rank!=='normal')continue;
        point=[[2,0],[-2,0],[0,2],[0,-2]].map(([dx,dy])=>({x:monster.x+dx,y:monster.y+dy}))
          .find(p=>!layout.getCell(p.x,p.y).blocked&&!layout.isSafeArea(p.x,p.y)&&traceWalkable(layout,p,monster));
        if(point)break;
      }
      if(!point)throw Error('Missing walkable encounter for AUTO acceptance.');
      const saves=new SaveManager(localStorage);
      saves.create(1,'knight','戰術驗收');
      const session=saves.open(1);
      session.bind(()=>({currentZoneId:zone.id,gridX:point.x,gridY:point.y}));
      session.storage.setItem('xuanchao-hunting-v1',JSON.stringify({range:'small',skills:[]}));
      session.dismissTutorial();
    },assets);
    await page.goto(origin+'/play/tactical#play-1');
    const ranged=page.locator('[data-skill-slot="1"]'), tactical=page.locator('[data-tactical-skill]');
    await page.getByRole('button',{name:'配置手動戰術格',exact:true}).tap();
    const book=page.locator('#hero-skill-book');
    await book.locator('[data-skill-category=support]').tap();
    await book.locator('[data-assign-skill=knight-sup-1]').tap();
    await book.getByRole('button',{name:'關閉技能冊'}).tap();
    await page.locator('[data-tactical-skill][data-skill-id=knight-sup-1]').waitFor();
    assert.equal(await ranged.getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('#hero-skill-bar [data-skill-id=knight-sup-1]').count(),0);
    await page.locator('#combat-auto').tap();
    await page.waitForFunction(()=>Number(document.querySelector('[data-skill-slot="1"] .skill-time')?.textContent)>0);
    assert.equal(await tactical.locator('.skill-time').textContent(),'');
    await page.locator('#combat-auto').tap();
    await page.locator('[data-tactical-skill][data-ready=true]').tap();
    await page.waitForFunction(()=>Number(document.querySelector('[data-tactical-skill] .skill-time')?.textContent)>0);
    await page.clock.setFixedTime(new Date('2026-12-08T12:00:00.000Z'));
    await page.addInitScript(()=>{if(location.pathname==='/play/grinding')Math.random=()=>.5;});
    await page.evaluate(async assets=>{
      const {SaveManager}=await import(assets+'map-save.js');
      const {mainTown}=await import(assets+'map-world.js');
      const {createLayout}=await import(assets+'map-layout.js');
      const pier=createLayout(mainTown).facilities.find(facility=>facility.kind==='ship');
      const saves=new SaveManager(localStorage);
      saves.create(2,'knight','推薦練功驗收');
      const session=saves.open(2);
      session.bind(()=>({currentZoneId:mainTown.id,gridX:pier.approach.x,gridY:pier.approach.y}));
      session.storage.setItem('xuanchao-adventure-loot-v1',JSON.stringify({wallet:300,bag:[]}));
      session.dismissTutorial();
    },assets);
    await page.goto(origin+'/play/grinding#play-2');
    await page.waitForFunction(()=>document.getElementById('region-name').textContent==='潮汐港鎮・萬國樞紐');
    await page.locator('#hud-drawer-toggle').tap();
    await page.locator('#atlas-toggle').tap();
    const recommended=await page.locator('#atlas-results [data-grind]').first().getAttribute('data-region');
    await page.locator('#atlas-recommend').tap();
    await page.waitForFunction(()=>document.getElementById('region-name').textContent==='遠洋三桅帆船',null,{timeout:15000});
    try{
      await page.waitForFunction(id=>{
        const save=JSON.parse(localStorage.getItem('xuanchao-save-slot-v2:2'));
        return save.currentZoneId===id&&document.getElementById('combat-auto').getAttribute('aria-pressed')==='true';
      },recommended,{timeout:85000});
    }catch(error){
      const state=await page.evaluate(()=>Object.fromEntries(['region-name','coordinates','hint','combat-log','carriage-notice',
        'newbie-nav-status','combat-auto'].map(id=>[id,document.getElementById(id)?.textContent])));
      throw Error('Expected AUTO in '+recommended+' after scheduled travel. '+JSON.stringify({state,errors}),{cause:error});
    }
    assert.deepEqual(errors,[]);
    console.log('Production AUTO left the tactical slot manual and the recommendation boarded a ship, reached the chosen map and enabled hunting.');
  }finally{await browser.close();}
}

