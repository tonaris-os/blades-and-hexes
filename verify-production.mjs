import assert from 'node:assert/strict';
import {createReadStream} from 'node:fs';
import {readFile,readdir} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {extname} from 'node:path';
import {once} from 'node:events';

const {chromium}=createRequire(import.meta.url)(process.env.XUANCHAO_PLAYWRIGHT??'playwright');
const config=JSON.parse(await readFile(new URL('./vercel.json',import.meta.url),'utf8'));
const directory=new URL('./'+config.outputDirectory+'/',import.meta.url);
const staticFiles=new Set((await readdir(directory,{recursive:true})).map(file=>file.replaceAll('\\','/')));
const knownMime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp'};
const play=config.rewrites.find(rule=>rule.source==='/play/:path*');
assert.equal(play?.destination,'/index.html');

const server=createServer((request,response)=>{
  const {pathname}=new URL(request.url,'http://127.0.0.1');
  const root=pathname==='/'?'/index.html':pathname;
  const name=(root==='/play'||root.startsWith('/play/')?play.destination:root).slice(1);
  const mime=knownMime[extname(name)];
  if(!staticFiles.has(name)||!mime){response.writeHead(404).end();return;}
  const cacheRule=config.headers.find(rule=>rule.source===pathname||
    rule.source==='/assets/:path*'&&pathname.startsWith('/assets/'));
  response.setHeader('Content-Type',mime);
  for(const {key,value} of cacheRule?.headers??[])response.setHeader(key,value);
  createReadStream(new URL(name,directory)).pipe(response);
});

server.listen(0,'127.0.0.1');
await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
let browser,phone;
try{
  const home=await fetch(origin+'/');
  assert.equal(home.status,200);
  const html=await home.text();
  const region=/<script type="module" src="(\/assets\/[^/]+\/)map-preview\.js"/.exec(html)?.[1];
  assert.ok(region,'Browser imports must use the fingerprinted static directory');
  assert.equal(await (await fetch(origin+'/play')).text(),html);
  assert.equal(await (await fetch(origin+'/play/refresh')).text(),html);
  assert.equal((await fetch(origin+region+'WORLD-HEROES.WEBP')).status,404);
  assert.equal((await fetch(origin+'/missing.js')).status,404);
  assert.match((await fetch(origin+region+'world-heroes.webp')).headers.get('Cache-Control'),/immutable/);
  assert.equal((await fetch(origin+'/service-worker.js')).headers.get('Cache-Control'),'no-cache');

  const manifestResponse=await fetch(origin+'/manifest.webmanifest');
  assert.match(manifestResponse.headers.get('Content-Type'),/application\/manifest\+json/);
  const manifest=await manifestResponse.json();
  assert.equal(manifest.display,'standalone');
  assert.equal(manifest.start_url,'/');
  for(const icon of manifest.icons){
    const {status,buffer}=await fetch(origin+icon.src).then(async response=>({status:response.status,buffer:Buffer.from(await response.arrayBuffer())}));
    assert.equal(status,200);
    const [width,height]=icon.sizes.split('x').map(Number);
    assert.deepEqual([buffer.readUInt32BE(16),buffer.readUInt32BE(20)],[width,height]);
  }

  phone=await chromium.launchPersistentContext('',{executablePath:process.env.XUANCHAO_CHROME,
    viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const page=phone.pages()[0]??await phone.newPage();
  const errors=[],badResponses=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('response',response=>{if(response.status()>=400)badResponses.push(response.url()+' '+response.status());});
  await page.goto(origin+'/play/refresh',{timeout:65000});
  await page.locator('#title-start').waitFor();
  await page.waitForFunction(()=>document.querySelector('.title-art')?.naturalWidth>0);
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),undefined,{timeout:30000});
  assert.equal(await page.locator('meta[name="apple-mobile-web-app-capable"]').getAttribute('content'),'yes');
  assert.equal(await page.locator('body').evaluate(body=>getComputedStyle(body).touchAction),'manipulation');
  assert.match(await page.locator('meta[name=viewport]').getAttribute('content'),/^width=device-width, initial-scale=1\.0, maximum-scale=1\.0, user-scalable=no/);
  const connection=await phone.newCDPSession(page);
  const installability=await connection.send('Page.getInstallabilityErrors');
  assert.deepEqual(installability.installabilityErrors,[]);

  await page.locator('#title-start').tap();
  await page.locator('[data-slot="1"] .slot-card').tap();
  await page.locator('[data-class-id="mage"]').tap();
  assert.deepEqual(await page.locator('#creation-profile strong').allTextContents(),['8','10','10','10','19','18']);
  assert.match(await page.locator('#creation-recommendation').textContent(),/推薦主修 智力/);
  await page.locator('[data-class-id="knight"]').tap();
  assert.deepEqual(await page.locator('#creation-profile strong').allTextContents(),['15','18','11','11','8','12']);
  await page.locator('#creation-name').fill('港鎮試航');
  await page.locator('#create-character-form button[type=submit]').tap();
  await page.waitForFunction(()=>document.getElementById('region-name').textContent==='潮汐港鎮');
  assert.equal(await page.locator('#hero-nameplate').textContent(),'港鎮試航');
  await page.locator('#hardcore-hud').waitFor({state:'visible'});
  assert.match(await page.locator('#hardcore-hud').textContent(),/白名 0.*活力 120\/120/);
  assert.equal(await page.locator('#balance-version').textContent(),'DEV 0.8');
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('xuanchao-save-slot-v2:1')).classId),'knight');
  assert.deepEqual(await page.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('xuanchao-save-slot-v2:1')).learnedSkills)),
    ['knight-cast-1','knight-cast-2']);
  await page.locator('#hero-skill-open').tap();
  const book=page.locator('#hero-skill-book');
  assert.match(await book.locator('#skill-book-count').textContent(),/已習得 2 \/ 10/);
  const signature=book.locator('[data-skill-id="knight-cast-8"]');
  assert.match(await signature.textContent(),/未習得.*地區／世界首領掉落／拍賣行/s);
  assert.equal(await signature.locator('[data-assign-skill]').isDisabled(),true);
  assert.equal(await signature.locator('[data-upgrade-skill]').isDisabled(),true);
  await book.getByRole('button',{name:'關閉技能冊'}).tap();
  await page.locator('#hero-stats-open').tap();
  assert.match(await page.locator('[data-stat-milestone="vit"]').textContent(),/基礎 18.*每級 HP \+3.*下階 25/);
  await page.locator('#hero-stats form button').tap();
  await page.locator('#atlas-toggle').tap();
  await page.locator('#atlas-search').fill('無盡裂隙・第 1 層');
  await page.locator('[data-region="zone-01-town"]').tap();
  await page.waitForFunction(()=>document.getElementById('region-name').textContent==='無盡裂隙・第 1 層',undefined,{timeout:15000});
  await page.waitForFunction(()=>document.querySelector('#hero-skill-bar [data-skill-slot="1"]')?.getAttribute('aria-label')==='迴旋盾擊');
  assert.equal(await page.locator('#hero-skill-bar [data-skill-slot]:disabled').count(),5);
  await page.reload();
  await page.locator('#title-start').tap();
  assert.match(await page.locator('[data-slot="1"] .slot-description').textContent(),/無盡裂隙/);

  await phone.setOffline(true);
  await page.goto(origin+'/play/refresh');
  await page.locator('#title-start').waitFor();
  await page.waitForFunction(()=>document.querySelector('.title-art')?.naturalWidth>0);
  assert.deepEqual(errors,[]);
  assert.deepEqual(badResponses,[]);

  await phone.close();phone=undefined;
  browser=await chromium.launch({executablePath:process.env.XUANCHAO_CHROME});
  const desktop=await browser.newPage({viewport:{width:1280,height:800}});
  await desktop.goto(origin+'/');
  await desktop.locator('#title-start').click();
  assert.equal(await desktop.locator('.slot-card').count(),4);
  const desktopErrors=[];
  desktop.on('pageerror',error=>desktopErrors.push(error.message));
  await desktop.evaluate(async assets=>{
    const {SaveManager}=await import(assets+'map-save.js');
    const {bookForSkill}=await import(assets+'map-skill-mastery.js');
    const manager=new SaveManager(localStorage);
    manager.create(1,'mage','秘笈試讀');
    const session=manager.open(1);
    const bag=[['mage-cast-1',2],['samurai-cast-1',1]].map(([id,quantity])=>{
      const book=bookForSkill(id);
      return {id:book.id,rarity:book.rarity,level:book.level,quantity};
    });
    session.storage.setItem('xuanchao-adventure-loot-v1',JSON.stringify({wallet:3000,bag}));
  },region);
  await desktop.reload();
  await desktop.locator('#title-start').click();
  await desktop.locator('[data-slot="1"] .slot-card').click();
  await desktop.waitForFunction(()=>document.getElementById('region-name').textContent==='潮汐港鎮');
  await desktop.locator('#loot-open').click();
  const bag=desktop.locator('#loot-dialog'), useBook=bag.getByRole('button',{name:'使用技能書',exact:true});
  await bag.locator('[data-item^=skillbook_samurai-cast-1]').click();
  await useBook.click();
  await bag.getByText('這本技能書屬於其他職業。').waitFor();
  await bag.locator('[data-item^=skillbook_mage-cast-1]').click();
  await useBook.click();
  await bag.getByText('已領悟技能 Lv.1。').waitFor();
  await useBook.click();
  await bag.getByText('已研讀同名書，熟練度 +2500。').waitFor();
  await bag.locator('form button').first().click();
  await desktop.locator('#hero-skill-open').click();
  const learned=desktop.locator('#hero-skill-book');
  assert.match(await learned.locator('#skill-book-count').textContent(),/已習得 3 \/ 10/);
  const frost=learned.locator('[data-skill-id="mage-cast-1"]');
  assert.equal(await frost.locator('[data-assign-skill]').isEnabled(),true);
  assert.match(await frost.textContent(),/熟練度 2,500 \/ 10,000/);
  await learned.getByRole('button',{name:'關閉技能冊'}).click();
  await desktop.locator('#auction-open').click();
  await desktop.locator('#market-filter-category').selectOption('skillbook');
  assert.ok(await desktop.locator('[data-market-offer]').count()>0);
  assert.deepEqual(desktopErrors,[]);
  console.log('Production HTTP, mobile starting skill locks and seven slots, save reload, PWA installability/offline, book learning, duplicate study, and the auction skillbook filter verified.');
}finally{
  await phone?.close();
  await browser?.close();
  await new Promise(resolve=>server.close(resolve));
}
