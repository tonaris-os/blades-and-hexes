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
  const book=page.locator('#hero-skill-book');
  assert.equal(await book.locator('[data-universal-passive],[data-passive-slot]').count(),0);
  assert.ok(await book.locator('#skill-book-slots').isHidden());
  assert.ok(await book.locator('[data-skill-id="taoist-cast-2"]').isVisible());
  assert.ok(await book.locator('[data-skill-id="taoist-passive-1"]').isVisible());
  assert.match(await book.locator('#skill-book-list').textContent(),/萬國研究所/);
  await book.locator('[data-skill-category=attack]').click();
  assert.equal(await book.locator('[data-configure-slot]').count(),7);
  await book.locator('[data-skill-category=support]').click();
  assert.ok(await book.locator('[data-skill-id="taoist-cast-10"]').isVisible());
  await book.getByRole('button',{name:'關閉技能冊'}).click();
  assert.equal(await page.evaluate(async()=>{
    const {SaveManager}=await import('/map-save.js');
    return new SaveManager(localStorage).inspect(1).data.inventoryItems
      .filter(item=>item.id==='enchant_dust').reduce((count,item)=>count+item.quantity,0);
  }),6);
  assert.deepEqual(errors,[]);
  console.log('Verified retired books in a saved character, class-only passive UI, and intact combat/support loadouts.');
} finally {await browser?.close();}








