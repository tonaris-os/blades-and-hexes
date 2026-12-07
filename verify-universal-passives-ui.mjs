import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
const {chromium}=createRequire(import.meta.url)(process.env.XUANCHAO_PLAYWRIGHT??'C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright');
let browser;
try {
  browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  const page=await browser.newPage({viewport:{width:1280,height:900}}), errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
  await page.route('http://game.test/**',async route=>{try{const path=decodeURIComponent(new URL(route.request().url()).pathname).replace(/^\//,'')||'index.html';const body=await readFile(path);await route.fulfill({body,contentType:path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':path.endsWith('.html')?'text/html':'application/octet-stream'});}catch{await route.fulfill({status:404});}});
  await page.goto('http://game.test/index.html');
  await page.locator('#title-start').click();
  await page.locator('[data-slot="1"] .slot-card').click();
  await page.locator('#creation-classes [data-class-id=taoist]').click();
  await page.locator('#creation-name').fill('任務測試');
  await page.locator('#create-character-form button[type=submit]').click();
  await page.locator('#smart-guide-action').waitFor();
  await page.evaluate(async()=>{
    const {SaveManager}=await import('/map-save.js');
    const session=new SaveManager(localStorage).open(1);
    const key='xuanchao-adventure-loot-v1', loot=JSON.parse(session.storage.getItem(key));
    loot.bag.push({id:'universal_passive_god_hunter',rarity:'rare',level:1,quantity:2});
    session.storage.setItem(key,JSON.stringify(loot));
  });
  await page.goto('http://game.test/index.html#play-1');
  await page.reload();
  await page.locator('#smart-guide-action').waitFor();
  await page.waitForTimeout(3000);
  await page.locator('#hero-skill-open').waitFor({state:'visible'});
  await page.locator('#hero-skill-open').click();
  await page.locator('[data-skill-category=passive]').click({timeout:3000});
  assert.equal(await page.locator('[data-universal-passive]').count(),12);
  assert.equal(await page.locator('[data-passive-slot]').count(),4);
  const book=page.locator('#hero-skill-book');
  await book.locator('[data-universal-upgrade=god_hunter]').click();
  await book.locator('[data-universal-upgrade=god_hunter]').click();
  await book.locator('[data-passive-slot="2"]').click();
  await book.locator('[data-universal-equip=god_hunter]').click();
  assert.match(await book.locator('[data-passive-slot="2"]').textContent(),/古神獵殺者/);
  assert.match(await book.locator('[data-universal-passive=god_hunter]').textContent(),/Lv\.2/);
  await book.getByRole('button',{name:'關閉技能冊'}).click();
  await page.locator('#gear-open').click();
  const equipment=page.locator('#character-equipment');
  await equipment.locator('[data-gear-preset=pvp]').click();
  await equipment.locator('#gear-preset-save').click();
  await equipment.locator('[data-gear-preset=pvp]').click();
  await equipment.getByRole('button',{name:'關閉角色裝備'}).click();
  await page.locator('#hero-skill-open').click();
  await book.locator('[data-skill-category=passive]').click();
  assert.equal(await book.locator('[data-preset=boss]').getAttribute('aria-pressed'),'true');
  assert.match(await book.locator('[data-passive-slot="2"]').textContent(),/空白/);
  await book.locator('[data-preset=hunt]').click();
  assert.match(await book.locator('[data-passive-slot="2"]').textContent(),/古神獵殺者/);
  assert.deepEqual(errors,[]);
  console.log('Verified four-slot skill UI, book study/upgrade, and PvE/PvP loadout separation.');
} finally {await browser?.close();}








