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
async function portraitDimensions(page){
  const dimensions=await page.evaluate(()=>{
    const measure=id=>{
      const {x,y,width,height}=document.querySelector(id).getBoundingClientRect();
      return {x,y,width,height};
    };
    return {viewport:innerWidth,hero:measure('.hero-hud'),map:measure('.location'),
      deck:measure('#combat-deck'),footer:measure('.game-shortcuts'),xp:measure('#combat-xp-bar'),
      cells:[...document.querySelectorAll('#hero-skill-bar [data-skill-slot], #combat-attack')]
        .map(button=>[button.offsetWidth,button.offsetHeight]),
      supply:['#combat-potion','#combat-mp-potion','#combat-auto'].map(measure)};
  });
  const {viewport,hero,map,deck,footer,xp,cells,supply}=dimensions;
  assert.equal(hero.height,68);
  assert.equal(map.height,68);
  assert.ok(hero.x+hero.width<=map.x);
  assert.deepEqual([deck.width,deck.height,viewport-deck.x-deck.width],[85,169,6]);
  assert.deepEqual(cells,Array.from({length:8},()=>[42,42]));
  assert.equal(footer.height,38);
  assert.equal(xp.height,4);
  assert.ok(supply.every(({y,width,height})=>y===supply[0].y&&width===36&&height===36));
  assert.ok(deck.y+deck.height<supply[0].y&&supply[0].y+36<=footer.y);
}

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
  await page.locator('#hud-drawer-toggle').tap();
  assert.ok(await page.locator('#hud-drawer #hud-settings-open').isVisible());
  assert.equal(await page.locator('#hud-drawer #balance-version').count(),1);
  await page.locator('#atlas-toggle').tap();
  await page.locator('#atlas-search').fill('無盡裂隙・第 1 層');
  await page.locator('[data-region="zone-01-town"]').tap();
  await page.waitForFunction(()=>document.getElementById('region-name').textContent==='無盡裂隙・第 1 層',undefined,{timeout:15000});
  await page.waitForFunction(()=>document.querySelector('#hero-skill-bar [data-skill-slot="1"]')?.getAttribute('aria-label')==='迴旋盾擊');
  assert.equal(await page.locator('#hero-skill-bar [data-skill-slot]:disabled').count(),5);
  await portraitDimensions(page);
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
  const portrait=await browser.newPage({viewport:{width:320,height:568},isMobile:true,hasTouch:true});
  const portraitErrors=[];
  portrait.on('pageerror',error=>portraitErrors.push(error.message));
  await portrait.goto(origin+'/');
  await portrait.evaluate(async assets=>{
    const {SaveManager}=await import(assets+'map-save.js');
    const {getRegion}=await import(assets+'map-world.js');
    const {createLayout}=await import(assets+'map-layout.js');
    const {createMonsterPopulation}=await import(assets+'map-monsters.js');
    const zone=getRegion('core-bamboo'), layout=createLayout(zone);
    const mob=createMonsterPopulation(zone,layout).entry.find(unit=>unit.family==='bandit')??
      createMonsterPopulation(zone,layout).entry[0];
    const point=[{x:mob.x-3,y:mob.y},{x:mob.x,y:mob.y+3},{x:mob.x,y:mob.y-3}]
      .find(({x,y})=>!layout.getCell(x,y).blocked&&!layout.isSafeArea(x,y))??mob;
    const manager=new SaveManager(localStorage);
    manager.create(1,'knight','潮汐巡衛');
    const session=manager.open(1);
    session.bind(()=>({currentZoneId:zone.id,gridX:point.x,gridY:point.y}));
    session.dismissTutorial();
  },region);
  await portrait.goto(origin+'/#play-1');
  await portrait.reload();
  await portrait.waitForFunction(()=>document.querySelector('[data-skill-slot="1"]')?.getAttribute('aria-label')==='迴旋盾擊');
  await portraitDimensions(portrait);
  const projection=await portrait.locator('#scene').evaluate(canvas=>canvas.getContext('2d').getTransform().a/(canvas.width/canvas.clientWidth));
  assert.ok(Math.abs(projection-1.3)<.02,projection);
  const touch=await portrait.context().newCDPSession(portrait);
  const center=async selector=>{
    const r=await portrait.locator(selector).boundingBox();
    return {x:r.x+r.width/2,y:r.y+r.height/2};
  };
  const dispatch=(type,point)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:point?[point]:[]});
  const gesture=async (from,to,hold=0)=>{
    await dispatch('touchStart',from);
    if(hold)await portrait.waitForTimeout(hold);
    if(to)await dispatch('touchMove',to);
    await dispatch('touchEnd');
  };
  await gesture(await center('#combat-attack'),null,570);
  await portrait.locator('#combat-target-toggle').waitFor();
  assert.ok((await portrait.locator('#combat-target-toggle').boundingBox()).height<=36);
  assert.match(await portrait.locator('#combat-target-name').textContent(),/Lv\.\d+ .+ ｜ .+屬性/);
  assert.equal(await portrait.evaluate(()=>{
    const target=document.getElementById('combat-target');
    const boss=document.getElementById('encounter-hud'),guide=document.getElementById('new-player-guide');
    const before=target.getBoundingClientRect(),visibility=[boss.hidden,guide.hidden];
    boss.hidden=guide.hidden=false;
    const after=target.getBoundingClientRect(), encounter=boss.getBoundingClientRect();
    [boss.hidden,guide.hidden]=visibility;
    return before.top===after.top&&before.width===after.width&&after.bottom<=encounter.top;
  }),true);
  assert.ok(await portrait.locator('#combat-target-details').isHidden());
  await gesture(await center('#combat-target-toggle'),null,530);
  assert.match(await portrait.locator('#combat-target-details').textContent(),/生命.*力.*體.*敏/);
  assert.ok(await portrait.locator('#combat-target-details').isVisible());
  await gesture(await center('#combat-target-toggle'),null,530);
  assert.ok(await portrait.locator('#combat-target-details').isHidden());

  const skill=portrait.locator('[data-skill-slot="1"]'), start=await center('[data-skill-slot="1"]');
  await gesture(start,{x:start.x,y:start.y-32});
  await portrait.locator('[data-skill-slot="1"][aria-pressed=true]').waitFor();
  await gesture(start,null,620);
  await portrait.locator('[data-skill-slot="1"][aria-pressed=false]').waitFor();
  await dispatch('touchStart',start);
  await portrait.waitForTimeout(245);
  await dispatch('touchMove',{x:130,y:215});
  await portrait.locator('#cancel-ground-aim').waitFor();
  await dispatch('touchMove',await center('#cancel-ground-aim'));
  await dispatch('touchEnd');
  assert.ok(await portrait.locator('#cancel-ground-aim').isHidden());
  assert.equal(await skill.getAttribute('aria-pressed'),'false');
  await gesture(start,{x:start.x-36,y:start.y});
  await portrait.locator('#combat-deck[data-page=supplies]').waitFor();
  assert.equal(await portrait.locator('[data-combat-supply]:visible').count(),8);
  await portrait.locator('[data-combat-supply=buff]').getByText('銅牆鐵壁',{exact:true}).waitFor();
  const pot=await center('[data-combat-supply=hp]');
  await gesture({x:pot.x-12,y:pot.y},{x:pot.x+26,y:pot.y});
  await portrait.locator('#combat-deck[data-page=skills]').waitFor();
  await portrait.locator('#combat-deck-collapse').tap();
  await portrait.locator('#combat-deck-collapse[aria-expanded=false]').waitFor();
  await portrait.locator('#combat-deck[data-collapsed]').waitFor({state:'hidden'});
  await portrait.locator('#combat-deck-collapse').tap();
  await portrait.locator('#combat-deck:not([data-collapsed])').waitFor();
  await portrait.setViewportSize({width:430,height:932});
  await portraitDimensions(portrait);
  if(process.env.XUANCHAO_HUD_SCREENSHOT)
    await portrait.screenshot({path:process.env.XUANCHAO_HUD_SCREENSHOT});
  await portrait.setViewportSize({width:844,height:390});
  await portrait.locator('.game:not([data-portrait])').waitFor();
  assert.ok(await portrait.locator('#combat-target-switch').isVisible());
  assert.ok(await portrait.locator('.hud-tools #hud-settings-open').isVisible());
  assert.deepEqual(portraitErrors,[]);
  await portrait.close();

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
  console.log('Production HTTP/PWA, 320/390/430px portrait HUD and 1.3× zoom, target hold, skill grid swipe/hold/aim/collapse, landscape restoration, save reload and book/auction flows verified.');
}finally{
  await phone?.close();
  await browser?.close();
  await new Promise(resolve=>server.close(resolve));
}
