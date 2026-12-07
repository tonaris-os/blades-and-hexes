import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { huntRadius, loadHuntPreferences } from './map-hunt-settings.js';

const map={width:512,height:320};
assert.equal(huntRadius(map,'hold'),4);
assert.equal(huntRadius(map,'small'),8);
assert.equal(huntRadius(map,'full'),Infinity);
const data=new Map(), storage={getItem:key=>data.get(key), setItem:(key,value)=>data.set(key,value)};
const settings=loadHuntPreferences(storage);
assert.equal(settings.range,'hold');
settings.setRange('full');
assert.equal(settings.toggleSkill('mage-cast-1'),true);
assert.equal(loadHuntPreferences(storage).enabled('mage-cast-1'),true);
assert.equal(loadHuntPreferences(storage).enabled('mage-cast-2'),false);
assert.equal(loadHuntPreferences(storage).range,'full');

const {chromium}=createRequire(import.meta.url)('C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright');
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
const game=pathToFileURL(resolve('玄潮群島-十一職成長試玩.html')).href;
const mobile=process.argv.includes('--mobile');
const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:900},isMobile:mobile,hasTouch:mobile,timezoneId:'America/New_York'});
const errors=[];
page.on('pageerror',error=>{errors.push(error.message);console.error(error.message);});
await page.addInitScript(()=>localStorage.setItem('xuanchao-active-hero-v1','mage'));

try{
  await page.goto(game,{timeout:45000});
  const enter=page.locator('#hero-roster-enter');
  const nameplate=page.locator('#hero-nameplate');
  await page.locator('#hero-name').fill('霜潮旅人');
  await enter.click();
  assert.equal(await nameplate.textContent(),'霜潮旅人');
  const portrait=page.locator('#hero-hud-portrait');
  const mapPanel=page.locator('.location');
  const spell=page.locator('[data-skill-slot="1"]');
  const settingsButton=page.getByRole('button',{name:'設定',exact:true});
  const auto=page.getByRole('button',{name:'自動攻擊',exact:true});
  const actions=page.locator('.combat-actions');
  const viewport=page.viewportSize();
  async function checkLayout(){
    const head=await page.locator('.hero-hud').boundingBox(), area=await mapPanel.boundingBox(), rail=await actions.boundingBox();
    assert.ok(head.x<=20&&head.y<=20&&area.y<=20);
    assert.ok(area.x>viewport.width/2&&area.x+area.width>=viewport.width-15);
    assert.ok(rail.x>=0&&rail.x+rail.width>=viewport.width-15);
    const tag=await nameplate.boundingBox();
    assert.ok(Math.abs(tag.x+tag.width/2-viewport.width/2)<4);
    assert.ok(tag.y+tag.height<viewport.height/2);
    const hitSizes=await page.locator('#hero-skill-bar [data-skill-slot]').evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().width));
    assert.equal(hitSizes.length,7);
    assert.ok(hitSizes.every(size=>size>=44));
    assert.equal(await portrait.evaluate(node=>node.getContext('2d').getImageData(0,0,node.width,node.height).data.some((v,i)=>i%4===3&&v>200)),true);
  }
  await checkLayout();

  const identical=await page.evaluate(async()=>{
    const {heroRoles}=await import('@xuanchao/map-hero-roles.js');
    const {skillsFor,passivesFor}=await import('@xuanchao/map-hero-skills.js');
    const {paintIcon}=await import('@xuanchao/map-skill-ui.js');
    const { manualList,paintManualBook }=await import('@xuanchao/map-skill-manuals.js');
    const seen=new Map(), dup=[];
    const canvas=document.createElement('canvas');canvas.width=canvas.height=32;
    for(const skill of [...heroRoles.flatMap(role=>[...skillsFor(role),...passivesFor(role)]),...manualList]){
      canvas.getContext('2d').clearRect(0,0,32,32);
      if(skill.kind==='manual') paintManualBook(canvas.getContext('2d'),skill,0,0,32);
      else paintIcon(canvas,skill);
      const key=canvas.toDataURL();
      if(seen.has(key))dup.push([seen.get(key),skill.name]);
      seen.set(key,skill.name);
    }
    return {count:seen.size,dup};
  });
  assert.deepEqual(identical,{count:184,dup:[]});
  const clock=await page.locator('#taipei-clock').evaluate(el=>({
    displayed:el.textContent,
    expected:new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(el.dateTime))
  }));
  assert.equal(clock.displayed,clock.expected);
  await settingsButton.click();
  await page.locator('#hunt-range').selectOption('full');
  await page.getByRole('button',{name:'關閉戰鬥設定'}).click();
  assert.match(await auto.getAttribute('title'),/全圖巡邏/);
  const bounds=await spell.boundingBox();
  const x=bounds.x+bounds.width/2,y=bounds.y+bounds.height/2;
  if(mobile){
    const cdp=await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    await page.waitForTimeout(630);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else{
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.waitForTimeout(630);
    await page.mouse.up();
  }
  assert.equal(await spell.getAttribute('aria-pressed'),'true');
  assert.equal(await spell.locator('.skill-time').textContent(),'');
  await auto.click();
  assert.equal(await auto.getAttribute('aria-pressed'),'true');
  await page.waitForFunction(()=>Number(document.querySelector('[data-skill-slot="1"] .skill-time').textContent)>0,{},{timeout:10000});
  await page.waitForFunction(()=>Number(document.querySelector('#combat-xp-bar').value)>0,{},{timeout:19000});
  if(mobile)await page.screenshot({path:'玄潮群島-直式操作實測.png'});
  await auto.click();
  assert.equal(await auto.getAttribute('aria-pressed'),'false');
  console.log('HUD geometry and portraits, 184 distinct skill and manual icons, Taipei clock, range, long-press, live auto-cast and kill');

  await page.reload();
  await enter.waitFor();
  assert.equal(await page.locator('#hero-name').inputValue(),'霜潮旅人');
  await enter.click();
  assert.equal(await nameplate.textContent(),'霜潮旅人');
  await page.waitForFunction(()=>document.querySelector('[data-skill-slot="1"]')?.getAttribute('aria-pressed')==='true');
  await settingsButton.click();
  assert.equal(await page.locator('#hunt-range').inputValue(),'full');
  await page.getByRole('button',{name:'關閉戰鬥設定'}).click();
  await page.getByRole('button',{name:'世界地圖',exact:true}).click();
  await page.locator('[data-region]').filter({hasText:'城鎮'}).first().click();
  await page.locator('#combat-panel').waitFor({state:'hidden'});
  assert.equal(await page.locator('#hero-hud-portrait').isVisible(),true);
  assert.equal(await page.locator('#combat-mana-bar').isVisible(),true);
  await page.getByRole('button',{name:'更換職業'}).click();
  await page.locator('[data-role=knight]').click();
  assert.equal(await page.locator('#hero-name').inputValue(),'');
  await enter.click();
  assert.equal(await nameplate.textContent(),'騎士');
  await page.getByRole('button',{name:'更換職業'}).click();
  await page.locator('[data-role=mage]').click();
  await enter.click();
  assert.equal(await nameplate.textContent(),'霜潮旅人');

  await page.locator('#grand-roster').click();
  await page.locator('[data-grand]:enabled:not([data-grand=leviathan])').first().click();
  await auto.click();
  await page.waitForFunction(()=>document.querySelector('#combat-auto').getAttribute('aria-pressed')==='true');
  assert.equal(await auto.getAttribute('data-paused'),'false');
  await auto.click();
  await settingsButton.click();
  assert.equal(await page.locator('#auto-avoid-major').isChecked(),true);
  await page.locator('#auto-avoid-major').uncheck();
  await page.getByRole('button',{name:'關閉戰鬥設定'}).click();
  await auto.click();
  await page.waitForFunction(()=>document.querySelector('#combat-auto').dataset.paused==='true',{},{timeout:10000});
  assert.equal(await auto.getAttribute('aria-pressed'),'false');
  await auto.click();
  await page.waitForFunction(()=>document.querySelector('#combat-auto').getAttribute('aria-pressed')==='true');
  await page.waitForFunction(()=>document.querySelector('#combat-target-name').textContent.includes('首領'));
  assert.deepEqual(errors,[]);
  console.log('Saved range and skill, town HUD, world map, boss pause and second-tap consent verified.');
}finally{await browser.close();}
