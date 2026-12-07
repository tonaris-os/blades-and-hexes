import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {questApproaches,questArrivalRadius} from './map-auto-combat.js';
import {questArrivalAction,questGroups} from './map-quest-system.js';
import {MonsterTier} from './map-monster-tiers.js';
const points=questApproaches({getCell:()=>({blocked:false})},{x:10,y:10},{x:0,y:0});
assert.ok(points.length&&points.every(p=>Math.hypot(p.x-10,p.y-10)<=questArrivalRadius));
assert.deepEqual(Object.keys(questGroups),['main','daily','side','weekly']);
assert.equal(questArrivalAction({event:'kill',route:{tier:MonsterTier.MAP_BOSS}}),'boss');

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
  await page.waitForTimeout(3000);
  await page.locator('#quest-open').waitFor({state:'visible'});
  await page.locator('#quest-open').click();
  assert.equal(await page.locator('[data-quest-tab]').count(),4);
  await page.getByRole('button',{name:'自動前往',exact:true}).first().click();
  await page.locator('#auto-navigation:not([hidden])').waitFor({timeout:10000}).catch(async error=>{
    console.error(await page.evaluate(()=>({journal:document.getElementById('quest-journal').open,nodes:Object.fromEntries(['hint','auto-navigation','quest-tracker','region-name','smart-guide'].map(id=>[id,{text:document.getElementById(id)?.innerText,hidden:document.getElementById(id)?.hidden}]))})));
    throw error;
  });
  assert.match(await page.locator('#auto-navigation').innerText(),/任務/);
  await page.keyboard.press('Escape');
  await page.locator('#auto-navigation').waitFor({state:'hidden'});
  if(process.env.XUANCHAO_QUEST_ARRIVAL==='1'){
    await page.locator('#quest-tracker-action').click();
    await page.waitForFunction(()=>document.querySelector('#region-name').textContent.includes('河童渡口'),
      undefined,{timeout:90000});
    await page.waitForFunction(()=>document.querySelector('#combat-auto').getAttribute('aria-pressed')==='true'||
      document.querySelector('#quest-auto-toast').textContent.includes('目標達成'),undefined,{timeout:45000});
  }
  assert.deepEqual(errors,[]);
  console.log('Verified quest categories, route launch, cancellation and approach radius.'+
    (process.env.XUANCHAO_QUEST_ARRIVAL==='1'?' Verified overland travel and arrival auto-combat.':''));
} finally {await browser?.close();}
