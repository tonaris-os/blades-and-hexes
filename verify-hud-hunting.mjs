import assert from 'node:assert/strict';
import {loadHuntPreferences} from './map-auto-combat.js';
import {autoHuntBoss} from './map-boss-assist.js';
import {MonsterTier} from './map-monster-tiers.js';
import {productionBrowser,seedCombatSlot} from './qa-production-browser.mjs';

const legacy=new Map([['xuanchao-hunting-v1',JSON.stringify({range:'hold',autoEngageBosses:false})]]);
const storage={getItem:key=>legacy.get(key),setItem:(key,value)=>legacy.set(key,value)};
const prefs=loadHuntPreferences(storage);
assert.equal(prefs.autoAttackBosses,true);
prefs.setAutoAttackBosses(false);
assert.equal(prefs.toggleSkill('mage-cast-5'),false);
assert.equal(loadHuntPreferences(storage).enabled('mage-cast-5'),false);
assert.equal(loadHuntPreferences(storage).enabled('mage-cast-9'),true);
assert.equal(loadHuntPreferences(storage).autoAttackBosses,false);
for(const tier of [MonsterTier.MAP_BOSS,MonsterTier.REGION_BOSS,MonsterTier.WORLD_BOSS]){
  assert.equal(autoHuntBoss({tier,rank:'boss',hp:1},false),false);
  assert.equal(autoHuntBoss({tier,rank:'boss',hp:1},true),tier!==MonsterTier.WORLD_BOSS);
}

for(const mobile of [false,true]){
  const viewport=mobile?{width:390,height:844}:{width:1280,height:900};
  const {browser,page,assets,origin,errors}=await productionBrowser({
    viewport,isMobile:mobile,hasTouch:mobile,timezoneId:'America/New_York',reducedMotion:'reduce',
  });
  try{
    await page.addInitScript(()=>{Math.random=()=>.09;});
    await page.goto(origin);
    await seedCombatSlot(page,assets,{role:'mage',name:'霜潮旅人'});
    const game=origin+'/play/hunt';
    await page.goto(game+'#play-1');
    const auto=page.locator('#combat-auto');
    await auto.waitFor();
    const name=page.locator('#hero-nameplate');
    assert.equal(await name.textContent(),'霜潮旅人');
    const bounds=async selector=>{
      const box=await page.locator(selector).boundingBox();
      assert.ok(box&&box.x>=0&&box.y>=0&&box.x+box.width<=viewport.width+1&&box.y+box.height<=viewport.height+1,selector);
      return box;
    };
    const head=await bounds('.hero-hud'),map=await bounds('#minimap-toggle');
    assert.ok(head.x<viewport.width/2&&map.x>viewport.width/2);
    const autoBox=await bounds('#combat-auto');
    const attackBox=await bounds('#combat-attack');
    assert.ok(autoBox.x+autoBox.width<=attackBox.x||attackBox.x+attackBox.width<=autoBox.x||
      autoBox.y+autoBox.height<=attackBox.y||attackBox.y+attackBox.height<=autoBox.y);
    const cells=page.locator('#hero-skill-bar [data-skill-slot]');
    assert.equal(await cells.count(),7);
    if(mobile){
      for(const cell of await cells.all()){
        const box=await cell.boundingBox();
        assert.equal(box?.width,42);
        assert.equal(box?.height,42);
      }
      const tactical=await bounds('[data-tactical-skill]'),deck=await bounds('#combat-deck');
      assert.equal(deck.y-tactical.y-tactical.height,6);
      await page.locator('#combat-deck-page').tap();
      await page.waitForFunction(()=>document.getElementById('combat-deck').dataset.page==='support');
      await page.locator('#combat-deck-page').tap();
    }
    assert.equal(await page.locator('#hero-hud-portrait').evaluate(node=>
      node.getContext('2d').getImageData(0,0,node.width,node.height).data.some((v,i)=>i%4===3&&v>200)),true);
    const clock=await page.locator('#taipei-clock').evaluate(el=>[el.textContent,
      new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(el.dateTime))]);
    assert.equal(clock[0],clock[1]);
    const openSettings=async ()=>{
      if(mobile)await page.locator('#hud-drawer-toggle').tap();
      await page.locator('#hud-settings-open').click();
      await page.locator('#hud-settings[open]').waitFor();
    };
    await openSettings();
    assert.equal(await page.locator('#hunt-range').count(),0);
    const bosses=page.locator('#auto-engage-bosses');
    assert.ok(await bosses.isChecked());
    await bosses.uncheck();
    await page.getByRole('button',{name:'關閉戰鬥設定'}).click();
    const spell=cells.nth(0), lock=page.locator('[data-auto-slot="1"]');
    assert.equal(await lock.getAttribute('aria-pressed'),'true');
    const click=mobile?'tap':'click';
    const waitPressed=(selector,pressed)=>page.waitForFunction(({selector,pressed})=>
      document.querySelector(selector)?.getAttribute('aria-pressed')===pressed,{selector,pressed},{timeout:6000});
    const waitSkill=pressed=>waitPressed('[data-auto-slot="1"]',pressed);
    const toggleSkill=async expected=>{
      if(!mobile){
        await lock.click();
        await waitSkill(expected);
        return;
      }
      const box=await spell.boundingBox();
      const cdp=await page.context().newCDPSession(page);
      try{
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2}]});
        await waitSkill(expected);
      }finally{
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        await cdp.detach();
      }
    };
    await toggleSkill('false');
    await waitSkill('false');
    await toggleSkill('true');
    await waitSkill('true');
    await auto[click]();
    await waitPressed('#combat-auto','true');
    assert.match(await page.locator('#hint').textContent(),/全圖巡邏/);
    await page.waitForFunction(()=>Number(document.querySelector('[data-skill-slot="1"] .skill-time').textContent)>0,undefined,{timeout:25000});
    await page.waitForFunction(()=>Number(document.querySelector('#combat-xp-bar').value)>0,undefined,{timeout:25000});
    await auto[click]();
    await waitPressed('#combat-auto','false');
    assert.ok(await spell.isVisible());
    await page.goto(game+'?reload=1#play-1');
    await auto.waitFor();
    assert.equal(await name.textContent(),'霜潮旅人');
    await openSettings();
    assert.equal(await bosses.isChecked(),false);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
}
console.log('Desktop and portrait HUD, skill deck, portraits, Taipei clock, full-map AUTO, battle XP and persisted boss consent verified.');
