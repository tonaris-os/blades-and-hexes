import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {bookForSkill} from './map-skill-mastery.js';

const {chromium}=createRequire(import.meta.url)('C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright');
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
const viewport=process.argv.includes('--mobile')?{width:390,height:844}:{width:1240,height:880};
const touch=viewport.width<500;
const page=await browser.newPage({viewport,isMobile:touch,hasTouch:touch});
const problems=[];
page.on('pageerror',error=>{problems.push(error.message);console.error(error.message);});
const fixture=['mage-passive-1','stat_manual_int_1'].map(id=>{
  const item=bookForSkill(id);
  return {id:item.id,rarity:item.rarity,level:1,quantity:1};
});
await page.addInitScript(bag=>{
  if(localStorage.getItem('test-skill-seeded'))return;
  localStorage.setItem('test-skill-seeded','yes');
  localStorage.setItem('xuanchao-active-hero-v1','mage');
  localStorage.setItem('xuanchao-hero-trial-v1',JSON.stringify({bag,training:{mage:{'mage-cast-1':{rank:1,practice:9999.99}}}}));
},fixture);
const url=pathToFileURL(resolve('玄潮群島-十一職成長試玩.html')).href;
const click=async(target)=>touch?target.tap():target.click();
try{
  await page.goto(url,{timeout:85000});
  await page.locator('#hero-roster').waitFor({timeout:35000});
  await click(page.locator('#hero-roster-enter'));
  const cast=page.locator('#hero-skill-bar [data-skill-slot]');
  assert.equal(await cast.count(),7);
  await page.waitForFunction(()=>document.querySelector('[data-skill-slot="1"]').getAttribute('aria-label')==='極地奧義・暴風雪結界');
  const measurements=await cast.evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().width));
  assert.ok(measurements.every(width=>width>=44));
  await click(page.locator('#hero-skill-open'));
  const book=page.locator('#hero-skill-book');
  assert.equal(await book.locator('[data-configure-slot]').count(),7);
  await click(book.locator('[data-configure-slot="7"]'));
  await click(book.getByRole('button',{name:'輔助',exact:true}));
  await click(book.getByRole('button',{name:'裝備 星象結界・奧術護盾'}));
  await book.getByText('快捷格 7 已換成 星象結界・奧術護盾。').waitFor();
  await click(book.getByRole('button',{name:'被動',exact:true}));
  await click(book.getByRole('button',{name:'學習 元素學識'}));
  assert.match(await book.locator('[data-skill-id=mage-passive-1]').textContent(),/Lv\.1/);
  if(touch)await page.screenshot({path:'技能冊-七格與被動.png'});
  await click(book.getByRole('button',{name:'關閉技能冊'}));
  await page.waitForFunction(()=>document.querySelector('[data-skill-slot="7"]').getAttribute('aria-label')==='星象結界・奧術護盾');
  if(touch)await page.screenshot({path:'技能冊-直式七格.png'});
  await click(cast.nth(6));
  await page.waitForFunction(()=>document.querySelector('#combat-mana').textContent.includes('星象結界・奧術護盾'));
  await page.waitForFunction(()=>document.querySelector('[data-skill-slot="1"]').dataset.ready==='true');
  await click(cast.nth(0));
  const hit=page.locator('#combat-attack');
  await click(hit);
  for(let i=0;i<10;i++){
    const progress=await page.evaluate(()=>JSON.parse(localStorage.getItem('xuanchao-hero-trial-v1')).training.mage['mage-cast-1'].practice);
    if(progress>=10000)break;
    await page.waitForTimeout(510);
  }
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('xuanchao-hero-trial-v1')).training.mage['mage-cast-1'].practice>=10000);
  await click(page.locator('#hero-skill-open'));
  await click(book.getByRole('button',{name:'升級 極地奧義・暴風雪結界'}));
  assert.match(await book.locator('[data-skill-id=mage-cast-1]').textContent(),/Lv\.2/);
  await click(book.getByRole('button',{name:'關閉技能冊'}));
  await click(page.locator('#loot-open'));
  const bag=page.locator('#loot-dialog');
  await click(bag.locator('[data-item^=stat_manual_int_1]'));
  await click(bag.getByRole('button',{name:'學習',exact:true}));
  await bag.getByText('技能已升到 Lv.1。').waitFor();
  assert.equal(await bag.locator('[data-item^=stat_manual_int_1]').count(),0);
  await click(bag.getByRole('button',{name:'掉落率',exact:true}));
  await bag.locator('#loot-rate-world').selectOption('3');
  assert.match(await bag.locator('[data-rank=normal]').textContent(),/素質書 0\.025%/);
  assert.match(await bag.locator('[data-rank=world]').textContent(),/素質書 0\.25%/);
  await page.reload({timeout:85000});
  await page.locator('#hero-roster').waitFor({timeout:35000});
  await click(page.locator('#hero-roster-enter'));
  await click(page.locator('#hero-stats-open'));
  assert.match(await page.locator('#hero-stat-attributes output[aria-label="智力"]').textContent(),/^[0-9]+.*書 \+1/);
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('xuanchao-hero-trial-v1')).training.mage);
  assert.equal(saved['mage-cast-1'].rank,2);
  assert.equal(saved['mage-passive-1'].rank,1);
  assert.equal(saved.stat_manual_int_1.rank,1);
  assert.deepEqual(problems,[]);
  console.log((touch?'Mobile':'Desktop')+' seven accessible slots, cast from swapped slot, natural kill proficiency, upgrade, learn both books, exact drop display, persistence.');
}finally{await browser.close();}

