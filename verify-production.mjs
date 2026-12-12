import assert from 'node:assert/strict';
import {createReadStream} from 'node:fs';
import {readFile,readdir,writeFile} from 'node:fs/promises';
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
  if(pathname==='/qa/vfx'&&process.env.XUANCHAO_VFX_QA){
    response.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
    response.end('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0;background:#14121c}</style>');
    return;
  }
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
      deck:measure('#combat-deck'),tactical:measure('[data-tactical-skill]'),footer:measure('.game-shortcuts'),xp:measure('#combat-xp-bar'),
      cells:[...document.querySelectorAll('#hero-skill-bar [data-skill-slot], #combat-attack')]
        .map(button=>[button.offsetWidth,button.offsetHeight]),
      supply:['#combat-potion','#combat-mp-potion','#combat-auto','#power-idle-open'].map(measure)};
  });
  const {viewport,hero,map,deck,tactical,footer,xp,cells,supply}=dimensions;
  assert.equal(hero.height,68);
  assert.equal(map.height,68);
  assert.ok(hero.x+hero.width<=map.x);
  assert.deepEqual([deck.width,deck.height,viewport-deck.x-deck.width],[85,169,6]);
  assert.deepEqual(cells,Array.from({length:8},()=>[42,42]));
  assert.deepEqual([tactical.width,tactical.height,deck.y-tactical.y-tactical.height,deck.x+deck.width-tactical.x-tactical.width],[42,42,6,0]);
  assert.equal(footer.height,38);
  assert.equal(xp.height,4);
  assert.ok(supply.every(({y,width,height})=>y===supply[0].y&&width===36&&height===36));
  assert.ok(deck.y+deck.height<supply[0].y&&supply[0].y+36<=footer.y);
}

async function verifySpriteArt(browser,region){
  const artPage=await browser.newPage();
  await artPage.goto(origin+'/');
  const art=await artPage.evaluate(async assets=>{
    const [scene,gear,equipment,wagon,spawns,raster,sheets]=await Promise.all(
      ['map-scene-sprites.js','map-gear-icons.js','map-equipment-system.js','map-carriage-art.js',
        'map-zone-spawn-registry.js','map-monster-raster.js','map-monster-sheets.js'].map(name=>import(assets+name)));
    await Promise.all([scene.loadSceneSprites(assets+'world-scene-atlas.webp'),gear.loadGearIconArt(assets+'item-relic-atlas.webp')]);
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=scene.sceneCell;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    function pixels(paint){
      ctx.clearRect(0,0,canvas.width,canvas.height);
      paint();
      const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      const colors=new Set();
      for(let i=0;i<data.length;i+=4)if(data[i+3]>200)
        colors.add((data[i]>>4)*256+(data[i+1]>>4)*16+(data[i+2]>>4));
      return colors.size;
    }
    const weakFrames=scene.sceneSpriteNames.filter(name=>pixels(()=>scene.paintSceneSprite(ctx,name,96,183,192))<5);
    const missingGear=Object.values(equipment.EquipmentRegistry).filter(item=>!gear.paintGearIcon(ctx,item.id,0,0,96)).map(item=>item.id);
    const wagons=Array.from({length:8},(_,direction)=>pixels(()=>wagon.paintCarriage(ctx,96,160,{facing:direction*4,moving:true,now:700})));
    const zones=Object.values(spawns.ZoneSpawnRegistry);
    const leaders=zones.flatMap(zone=>[zone.MAP_BOSS,zone.REGION_BOSS].filter(Boolean)).concat(spawns.pantheonWorldBosses);
    const missingMonsters=zones.flatMap(zone=>[...zone.normal,...zone.elites]).concat(leaders)
      .map(type=>type.art??type.sheet)
      .filter(key=>key!=='jiangshi-original'&&!raster.hasPaintedMonster(key)&&!sheets.monsterSpriteKeys.includes(key));
    return {weakFrames,missingGear,wagons,missingMonsters,zones:zones.length,leaders:leaders.length};
  },region);
  await artPage.close();
  assert.deepEqual(art.weakFrames,[],'All scene cells must render with material shading');
  assert.deepEqual(art.missingGear,[],'Every equipment template must resolve to a drawn atlas icon');
  assert.deepEqual(art.missingMonsters,[],'World spawn art must resolve to an original or painted sprite');
  assert.equal(art.zones,200);
  assert.equal(art.leaders,47);
  assert.ok(art.wagons.every(colors=>colors>16),'All eight wagon directions must render');
}

try{
  const home=await fetch(origin+'/');
  assert.equal(home.status,200);
  const html=await home.text();
  const region=/<script type="module" src="(\/assets\/[^/]+\/)map-preview\.js"/.exec(html)?.[1];
  assert.ok(region,'Browser imports must use the fingerprinted static directory');
  const serviceWorker=await (await fetch(origin+'/service-worker.js')).text();
  for(const atlas of ['world-scene-atlas.webp','item-relic-atlas.webp','world-monster-painted.webp','world-rage-spirits.webp','world-rage-avatars.webp']){
    const response=await fetch(origin+region+atlas);
    assert.equal(response.status,200);
    assert.match(response.headers.get('Content-Type'),/image\/webp/);
    if(atlas!=='world-monster-painted.webp')assert.ok(serviceWorker.includes(region+atlas));
  }
  const relicStyles=region+'map-relic-ui.css';
  assert.ok(html.includes('href="'+relicStyles+'"'),'The fingerprinted HUD stylesheet is linked');
  assert.match((await fetch(origin+relicStyles)).headers.get('Content-Type'),/text\/css/);
  assert.ok(serviceWorker.includes(relicStyles));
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

  phone=await chromium.launchPersistentContext(process.env.XUANCHAO_PWA_PROFILE??'',{executablePath:process.env.XUANCHAO_CHROME,
    viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const page=phone.pages()[0]??await phone.newPage();
  await page.addInitScript(()=>{Math.random=()=>.81;});
  const errors=[],badResponses=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('response',response=>{if(response.status()>=400)badResponses.push(response.url()+' '+response.status());});
  await page.goto(origin+'/play/refresh',{timeout:65000});
  await page.locator('#title-start').waitFor();
  assert.equal(await page.locator('#game-title-name').textContent(),'萬神紀元：刃與咒');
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
  await page.waitForFunction(()=>document.getElementById('region-name').textContent==='潮汐港鎮・萬國樞紐');
  const smartBar=page.locator('#smart-guide');
  await smartBar.waitFor();
  assert.equal((await smartBar.boundingBox()).height,32);
  assert.match(await page.locator('#smart-guide-action').textContent(),/步驟 1.*技能書/);
  await page.locator('#smart-guide-toggle').tap();
  assert.ok(await page.locator('#smart-guide-action').isHidden());
  await page.locator('#smart-guide-toggle').tap();
  await page.locator('#hud-drawer-toggle').tap();
  await page.locator('#adventure-guide-open').tap();
  assert.equal(await page.locator('#adventure-guide [data-experience]').count(),6);
  await page.getByRole('button',{name:'關閉冒險手冊'}).tap();
  assert.equal(await page.locator('#hero-nameplate').textContent(),'港鎮試航');
  await page.locator('#hardcore-hud').waitFor({state:'visible'});
  assert.match(await page.locator('#hardcore-hud').textContent(),/白名 0.*活力 120\/120/);
  assert.equal(await page.locator('#balance-version').textContent(),'1.0.0');
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('xuanchao-save-slot-v2:1')).classId),'knight');
  assert.deepEqual(await page.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('xuanchao-save-slot-v2:1')).learnedSkills)),
    ['knight-cast-1','knight-cast-2']);
  await page.locator('#hud-drawer-toggle').tap();
  await page.locator('#trial-open').tap();
  assert.match(await page.locator('#trial-best').textContent(),/0 \/ 100/);
  assert.ok(await page.locator('#trial-sweep').isDisabled());
  await page.locator('#trial-start').tap();
  assert.match(await page.locator('#region-name').textContent(),/試煉塔.*第 1 層/);
  assert.match(await page.locator('#trial-live-text').textContent(),/試煉 1 \/ 100/);
  await page.locator('#combat-auto').tap();
  assert.equal(await page.locator('#combat-auto').getAttribute('aria-pressed'),'true');
  await page.locator('#trial-exit').tap();
  assert.match(await page.locator('#trial-status').textContent(),/已退出/);
  assert.equal(await page.locator('#region-name').textContent(),'潮汐港鎮・萬國樞紐');
  await page.getByRole('button',{name:'關閉試煉塔'}).tap();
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
  await page.evaluate(async assets=>{
    const {SaveManager}=await import(assets+'map-save.js');
    const session=new SaveManager(localStorage).open(1);
    session.storage.setItem('xuanchao-adventure-loot-v1',JSON.stringify({wallet:300,bag:[]}));
    session.dismissTutorial();
  },region);
  await page.goto(origin+'/play/refresh#play-1');
  await page.reload();
  await page.waitForFunction(()=>document.getElementById('region-name').textContent==='潮汐港鎮・萬國樞紐');
  await page.locator('#hud-drawer-toggle').tap();
  assert.ok(await page.locator('#hud-drawer #hud-settings-open').isVisible());
  assert.equal(await page.locator('#hud-drawer #balance-version').count(),1);
  await page.locator('#minimap-toggle').tap();
  assert.equal(await page.locator('#minimap-toggle').getAttribute('aria-expanded'),'true');
  assert.match(await page.locator('.location #minimap-level').textContent(),/安全區/);
  const recommended=page.locator('#atlas-results [data-grind]');
  assert.ok([1,2].includes(await recommended.count()),'A new Lv.1 hero gets a short list of recommendations');
  await page.locator('[data-atlas-tab=all]').tap();
  assert.equal(await page.locator('#atlas-results [data-region]').count(),201);
  await page.locator('[data-favorite-map="core-bamboo"]').tap();
  await page.locator('[data-atlas-tab=favorites]').tap();
  assert.equal(await page.locator('#atlas-results [data-grind][data-region="core-bamboo"]').count(),1);
  await page.locator('[data-atlas-tab=bosses]').tap();
  assert.match(await page.locator('[data-atlas-boss-map="pantheon-200"][data-boss-tier="WORLD_BOSS"]').textContent(),/首領存活中/);
  await page.locator('[data-atlas-tab=all]').tap();
  assert.equal(await page.locator('#atlas').getAttribute('data-relic-civilization'),'capital');
  const marks=new Set();
  for(const [zone,block] of [['core-bamboo','east'],['core-crypt','europe'],['core-lava','america'],['core-abyss','abyss']]){
    const row=page.locator('#atlas-results .atlas-travel-row').filter({has:page.locator('[data-region="'+zone+'"]')});
    assert.equal(await row.getAttribute('data-relic-civilization'),block);
    marks.add(await row.locator('.atlas-row').evaluate(button=>getComputedStyle(button,'::before').backgroundImage));
  }
  assert.equal(marks.size,4,'Each civilization has a distinct map crest');
  await page.locator('#atlas-civilizations summary').tap();
  await page.locator('#atlas-culture').selectOption('美洲');
  await page.locator('#atlas-culture-entries').getByRole('heading',{name:/印加與安地斯/}).waitFor();
  await page.locator('#atlas-civilizations summary').tap();
  await page.locator('#atlas-search').fill('維齊洛波奇特利');
  assert.equal(await page.locator('#atlas-results [data-region]').count(),1);
  assert.equal(await page.locator('#atlas-results [data-region]').getAttribute('data-boss-tier'),'WORLD_BOSS');
  await page.locator('[data-preview-map="pantheon-200"]').tap();
  await page.locator('#region-map-title').waitFor();
  assert.equal(await page.locator('#region-map').getAttribute('data-relic-civilization'),'abyss');
  assert.equal(await page.locator('#region-map-title').textContent(),'200 萬神終焉祭壇');
  assert.match(await page.locator('#radar-boss-roster').textContent(),/奧西里斯/);
  assert.match(await page.locator('#region-map-danger').textContent(),/極度危險/);
  await page.getByRole('button',{name:'關閉區域地圖'}).tap();
  await page.locator('#atlas-search').fill('002');
  const walkStarted=Date.now();
  await page.locator('[data-region="pantheon-002"]').tap();
  await page.locator('#carriage-dialog').waitFor({state:'visible',timeout:23000});
  assert.ok(Date.now()-walkStarted>=3200,'Walking to the captain uses the slower on-foot pace');
  assert.equal(await page.locator('#carriage-title').textContent(),'遠洋三桅帆船');
  assert.equal(await page.locator('#carriage-stations [data-station="core-bamboo"]').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('#npc-teleport,#bookmark-confirm,#carriage-express').count(),0);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('xuanchao-save-slot-v2:1')).gold),300);
  await page.locator('#travel-charter').tap();
  await page.waitForFunction(()=>document.getElementById('region-name').textContent==='遠洋三桅帆船',undefined,{timeout:10000});
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('xuanchao-save-slot-v2:1')).gold),225);
  await page.waitForFunction(()=>document.querySelector('#travel-progress').value>.15,undefined,{timeout:8000});
  await page.locator('#arrival-guide').waitFor({state:'visible',timeout:40000});
  await page.locator('[data-arrival-bind="no"]').tap();
  await page.waitForFunction(()=>document.getElementById('region-name').textContent.startsWith('002 青苔淺灘'),undefined,{timeout:65000});
  await page.waitForFunction(()=>document.querySelector('#hero-skill-bar [data-skill-slot="1"]')?.getAttribute('aria-label')==='聖盾飛擲');
  assert.equal(await page.locator('#hero-skill-bar [data-skill-slot]:disabled').count(),5);
  await portraitDimensions(page);
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('xuanchao-save-slot-v2:1'))?.currentZoneId==='pantheon-002');
  await page.goto(origin+'/play/reload-check');
  await page.locator('#title-start').tap();
  assert.match(await page.locator('[data-slot="1"] .slot-description').textContent(),/002 青苔淺灘/);
  await page.locator('[data-slot="1"] .slot-card').tap();
  await page.waitForFunction(()=>document.getElementById('region-name').textContent.startsWith('002 青苔淺灘'));

  await phone.setOffline(true);
  await page.goto(origin+'/play/refresh');
  await page.locator('#title-start').waitFor();
  await page.waitForFunction(()=>document.querySelector('.title-art')?.naturalWidth>0);
  assert.deepEqual(errors,[]);
  assert.deepEqual(badResponses,[]);

  await phone.close();phone=undefined;
  browser=await chromium.launch({executablePath:process.env.XUANCHAO_CHROME});
  {
    const rookie=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const rookieErrors=[];rookie.on('pageerror',error=>rookieErrors.push(error.message));
    await rookie.addInitScript(()=>{
      Math.random=()=>.81;
      const epoch=Math.floor(Date.now()/120000)*120000+119400;
      Date.now=()=>epoch;
    });
    await rookie.goto(origin+'/');
    await rookie.evaluate(async assets=>{
      const [{SaveManager},{getRegion},{createLayout}]=await Promise.all(['map-save.js','map-world.js','map-layout.js']
        .map(file=>import(assets+file)));
      const manager=new SaveManager(localStorage);
      manager.create(1,'knight','指南遠征者');
      const session=manager.open(1),merchant=createLayout(getRegion('core-harbor')).npcs.find(npc=>npc.id==='merchant');
      session.bind(()=>({currentZoneId:'core-harbor',gridX:merchant.approach.x,gridY:merchant.approach.y}));
      session.storage.setItem('xuanchao-adventure-loot-v1',JSON.stringify({wallet:1100,bag:[]}));
      session.flush();
    },region);
    await rookie.goto(origin+'/play/guide#play-1');
    await rookie.locator('#smart-guide-action').tap();
    await rookie.locator('#npc-dialog[open]').waitFor();
    const offer=rookie.locator('#npc-shop [data-guide-book]').first();
    const skill=(await offer.getAttribute('data-offer')).replace('skillbook_','');
    await offer.tap();
    await rookie.locator('#npc-shop-buy').tap();
    await rookie.locator('#npc-close').tap();
    await rookie.locator('#smart-guide-action').tap();
    const skillRow=rookie.locator('[data-skill-id="'+skill+'"]');
    await skillRow.locator('[data-upgrade-skill][data-newbie-spotlight]').tap();
    await rookie.waitForFunction(id=>{
      const saved=JSON.parse(localStorage.getItem('xuanchao-save-slot-v2:1'));
      return saved.learnedSkills[id]&&saved.hotbarSlots.includes(id);
    },skill);
    await rookie.getByRole('button',{name:'關閉技能冊'}).tap();
    await rookie.locator('#smart-guide-action').filter({hasText:/步驟 2.*教堂/}).waitFor();
    await rookie.locator('#smart-guide-action').tap();
    await rookie.locator('#auto-navigation').waitFor();
    const nav=rookie.locator('.location #auto-navigation');
    assert.ok(await nav.isVisible());
    await nav.getByRole('button',{name:'取消自動導航'}).tap();
    await rookie.locator('#auto-navigation').waitFor({state:'hidden'});
    await rookie.locator('#smart-guide-action').tap();
    await rookie.locator('#sanctuary-bind').waitFor({timeout:25000});
    await rookie.locator('#sanctuary-bind').tap();
    await rookie.locator('#npc-close').tap();
    await rookie.locator('#smart-guide-action').filter({hasText:/步驟 3.*水虎河童/}).waitFor();
    await rookie.locator('#hud-drawer-toggle').tap();
    await rookie.locator('#adventure-guide-open').tap();
    await rookie.locator('[data-experience="travel"]').tap();
    await rookie.locator('#auto-navigation').waitFor();
    await rookie.waitForFunction(()=>document.getElementById('region-name').textContent==='遠洋三桅帆船',undefined,{timeout:50000});
    assert.ok(await rookie.locator('#carriage-dialog').isHidden());
    await rookie.locator('[data-arrival-bind="yes"]').tap({timeout:45000});
    await rookie.waitForFunction(()=>JSON.parse(localStorage.getItem('xuanchao-save-slot-v2:1')).respawnPoint.zoneId==='core-crypt',
      undefined,{timeout:30000});
    assert.deepEqual(rookieErrors,[]);
    await rookie.close();
  }

  await verifySpriteArt(browser,region);
  const portrait=await browser.newPage({viewport:{width:320,height:568},deviceScaleFactor:2,isMobile:true,hasTouch:true});
  const portraitErrors=[];
  portrait.on('pageerror',error=>portraitErrors.push(error.message));
  await portrait.goto(origin+'/');
  await portrait.evaluate(async assets=>{
    const {SaveManager}=await import(assets+'map-save.js');
    const {getRegion}=await import(assets+'map-world.js');
    const {createLayout}=await import(assets+'map-layout.js');
    const {createMonsterPopulation}=await import(assets+'map-monsters.js');
    const {heroXpAt,xpCurveVersion,statLayoutVersion}=await import(assets+'map-hero-progression.js');
    const zone=getRegion('core-bamboo'), layout=createLayout(zone);
    const mob=createMonsterPopulation(zone,layout).entry.find(unit=>unit.family==='bandit')??
      createMonsterPopulation(zone,layout).entry[0];
    const point=[{x:mob.x-3,y:mob.y},{x:mob.x,y:mob.y+3},{x:mob.x,y:mob.y-3}]
      .find(({x,y})=>!layout.getCell(x,y).blocked&&!layout.isSafeArea(x,y))??mob;
    const manager=new SaveManager(localStorage);
    manager.create(1,'knight','潮汐巡衛');
    const session=manager.open(1);
    session.bind(()=>({currentZoneId:zone.id,gridX:point.x,gridY:point.y}));
    session.storage.setItem('xuanchao-role-progress-v1-knight',
      JSON.stringify({xp:heroXpAt(2),xpCurveVersion,statVersion:statLayoutVersion,spent:[]}));
    session.dismissTutorial();
  },region);
  await portrait.goto(origin+'/#play-1');
  await portrait.reload();
  await portrait.waitForFunction(()=>document.querySelector('[data-skill-slot="1"]')?.getAttribute('aria-label')==='聖盾飛擲');
  await portraitDimensions(portrait);
  assert.match(await portrait.locator('.location #minimap-level').textContent(),/Lv\.1–2/);
  assert.equal(await portrait.locator('.game').getAttribute('data-relic-civilization'),'east');
  assert.match(await portrait.locator('#hero-open').evaluate(node=>getComputedStyle(node,'::before').clipPath),/^polygon/);
  assert.equal(await portrait.locator('.relic-xp-track').evaluate(node=>getComputedStyle(node,'::before').animationName),'relic-stardust');
  const cpBadge=portrait.locator('#hero-hud-cp');
  await cpBadge.tap();
  assert.match(await portrait.locator('#hero-power-total').textContent(),/戰力 CP [\d,]+/u);
  assert.equal(await portrait.locator('#hero-power-breakdown > div').count(),5);
  const initialBadge=await cpBadge.textContent();
  await portrait.getByRole('button',{name:'體質加1'}).tap();
  await portrait.locator('#combat-power-toast:popover-open').waitFor();
  assert.match(await portrait.locator('#combat-power-toast').textContent(),/戰力提升 \+[\d,]+/u);
  assert.notEqual(await cpBadge.textContent(),initialBadge);
  await portrait.getByRole('button',{name:'關閉角色素質'}).tap();
  await portrait.locator('#hud-drawer-toggle').tap();
  await portrait.locator('#atlas-toggle').tap();
  await portrait.locator('[data-atlas-tab=all]').tap();
  await portrait.locator('#atlas-search').fill('萬神終焉祭壇');
  const ratingRow=portrait.locator('.atlas-travel-row').filter({hasText:'萬神終焉祭壇'});
  assert.equal(await ratingRow.locator('.map-cp-rating.power-warning').count(),2);
  await ratingRow.getByRole('button',{name:/查看 .*地形/u}).tap();
  await portrait.locator('#region-map[open]').waitFor();
  assert.match(await portrait.locator('#region-map-cp').textContent(),/野外建議.*世界首領建議/u);
  await portrait.getByRole('button',{name:'關閉區域地圖'}).tap();
  await portrait.locator('#atlas-close').tap();
  assert.ok((await portrait.locator('#quest-tracker').boundingBox()).height<=28);
  await portrait.locator('#quest-tracker-toggle').tap();
  assert.ok(await portrait.locator('#quest-tracker-action').isHidden());
  await portrait.locator('#quest-tracker-toggle').tap();
  await portrait.locator('#hud-drawer-toggle').tap();
  await portrait.locator('#quest-open').tap();
  assert.match(await portrait.locator('.campaign-summary h3').textContent(),/第 1 章.*001 \/ 200/);
  assert.equal(await portrait.locator('#quest-rows [data-quest^="main/campaign-"]').count(),10);
  assert.equal(await portrait.locator('.campaign-legacy [data-quest^="main/"]').count(),5);
  await portrait.locator('[data-quest-tab="daily"]').tap();
  assert.equal(await portrait.locator('#quest-rows [data-quest^="daily/"]').count(),5);
  assert.ok(await portrait.getByRole('button',{name:'前往告示板'}).first().isVisible());
  await portrait.locator('[data-quest-tab="weekly"]').tap();
  assert.equal(await portrait.locator('#quest-rows [data-quest^="weekly/"]').count(),3);
  await portrait.getByRole('button',{name:'關閉任務日誌'}).tap();
  await portrait.locator('#hud-drawer-toggle').tap();
  await portrait.locator('#hud-settings-open').tap();
  const autoRage=portrait.locator('#auto-rage-setting');
  assert.ok(await autoRage.isChecked());
  await autoRage.uncheck();
  const impactMode=portrait.getByLabel('戰鬥噴血與戰場血漬特效');
  const settingsDialog=portrait.locator('#hud-settings');
  const fpsCap=portrait.locator('#render-fps-cap'),lowPowerRender=portrait.locator('#render-low-power');
  assert.equal(await fpsCap.inputValue(),'30');
  assert.ok(await lowPowerRender.isChecked());
  const sceneScale=()=>{const canvas=document.getElementById('scene');
    return canvas.width/canvas.getBoundingClientRect().width;};
  await portrait.waitForFunction(()=>{const canvas=document.getElementById('scene');
    return canvas.width>100&&canvas.width/canvas.getBoundingClientRect().width<=1.26;});
  await lowPowerRender.uncheck();
  assert.ok(await portrait.evaluate(sceneScale)<=1.26);
  await fpsCap.selectOption('60');
  await portrait.waitForFunction(()=>{const canvas=document.getElementById('scene');
    return canvas.width/canvas.getBoundingClientRect().width>1.26;});
  assert.equal(await impactMode.inputValue(),'full');
  await impactMode.selectOption('off');
  await impactMode.selectOption('sparks');
  await portrait.goto(origin+'/#play-1');
  await portrait.reload();
  await portrait.waitForFunction(()=>document.querySelector('[data-skill-slot="1"]')?.getAttribute('aria-label')==='聖盾飛擲');
  await portrait.locator('#hud-drawer-toggle').tap();
  await portrait.locator('#hud-settings-open').tap();
  assert.equal(await impactMode.inputValue(),'sparks');
  assert.equal(await autoRage.isChecked(),false);
  assert.equal(await fpsCap.inputValue(),'60');
  assert.equal(await lowPowerRender.isChecked(),false);
  await fpsCap.selectOption('30');
  await lowPowerRender.check();
  await impactMode.selectOption('full');
  await settingsDialog.getByRole('button',{name:'關閉戰鬥設定'}).tap();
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
  assert.match(await portrait.locator('#combat-target-name').textContent(),/^Lv\.\d+ .+/);
  const targetTraits=portrait.locator('#combat-target-traits');
  assert.ok(await targetTraits.isVisible());
  assert.match(await targetTraits.textContent(),/^\[[^・]+・[^・]+・(?:物理系|法術系|雙修)・(?:微型|小型|標準|大型|巨型)\]$/);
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
  assert.match(await portrait.locator('#combat-target-details').textContent(),/怪物偵察[\s\S]*生命/);
  assert.ok(await portrait.locator('#combat-target-details').isVisible());
  assert.equal(await portrait.locator('#combat-scout-attributes meter').count(),6);
  assert.ok(await portrait.locator('#combat-scout-drops li').count()>0);
  await gesture(await center('#combat-target-toggle'),null,530);
  assert.ok(await portrait.locator('#combat-target-details').isHidden());
  await portrait.locator('#combat-target-toggle').tap();
  assert.ok(await portrait.locator('#combat-target-details').isVisible());
  await portrait.locator('#combat-scout-close').tap();
  assert.ok(await portrait.locator('#combat-target-details').isHidden());

  const skill=portrait.locator('[data-skill-slot="1"]'), start=await center('[data-skill-slot="1"]');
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
  await portrait.locator('#combat-deck[data-page=support]').waitFor();
  assert.equal(await portrait.locator('[data-support-skill-slot]:visible').count(),7);
  assert.ok(await portrait.locator('[data-tactical-skill]').isVisible());
  await portrait.locator('#combat-open-supplies').tap();
  await portrait.locator('#combat-deck[data-page=supplies]').waitFor();
  assert.equal(await portrait.locator('[data-combat-supply]:visible').count(),8);
  await portrait.locator('[data-combat-supply=buff]').getByText('城壁反擊',{exact:true}).waitFor();
  const pot=await center('[data-combat-supply=hp]');
  await gesture({x:pot.x-12,y:pot.y},{x:pot.x+26,y:pot.y});
  await portrait.locator('#combat-deck[data-page=skills]').waitFor();
  await portrait.locator('#combat-deck-collapse').tap();
  await portrait.locator('#combat-deck-collapse[aria-expanded=false]').waitFor();
  await portrait.locator('#combat-deck[data-collapsed]').waitFor({state:'hidden'});
  assert.ok(await portrait.locator('[data-tactical-skill]').isHidden());
  await portrait.locator('#combat-deck-collapse').tap();
  await portrait.locator('#combat-deck:not([data-collapsed])').waitFor();
  const burst=portrait.locator('#rage-pulse'),autoTag=portrait.locator('#rage-auto-toggle');
  await burst.waitFor();
  assert.equal(await autoTag.getAttribute('aria-pressed'),'false');
  const plate=await portrait.locator('[data-tactical-skill]').boundingBox();
  const tags=await portrait.locator('#rage-controls').boundingBox();
  assert.ok(tags.y+tags.height<=plate.y&&tags.width<=85&&tags.height<=26);
  assert.equal((await portrait.locator('#hero-rage-meter').boundingBox()).height,4);
  const offeredTactic=await portrait.locator('[data-tactical-skill]').getAttribute('aria-label');
  await portrait.evaluate(async assets=>{
    const {RageGauge}=await import(assets+'map-rage-awakening.js');
    const view=RageGauge.prototype.view;
    RageGauge.prototype.view=function(time,role){
      RageGauge.prototype.view=view;
      this.value=100;this.lastContact=this.updatedAt=time;
      return view.call(this,time,role);
    };
  },region);
  await portrait.locator('#rage-pulse:enabled').waitFor();
  assert.equal(await portrait.locator('[data-tactical-skill]').getAttribute('aria-label'),offeredTactic);
  await burst.tap();
  await portrait.locator('#hero-rage-hud[data-awake]').waitFor();
  assert.equal(await portrait.locator('[data-tactical-skill]').getAttribute('aria-label'),offeredTactic);
  await autoTag.tap();
  assert.equal(await autoTag.getAttribute('aria-pressed'),'true');
  assert.ok(await autoRage.isChecked());
  await portrait.setViewportSize({width:430,height:932});
  await portraitDimensions(portrait);
  if(process.env.XUANCHAO_HUD_SCREENSHOT)
    await portrait.screenshot({path:process.env.XUANCHAO_HUD_SCREENSHOT});
  await portrait.evaluate(()=>{
    window.powerSavingFrames=[];
    const transform=CanvasRenderingContext2D.prototype.setTransform;
    CanvasRenderingContext2D.prototype.setTransform=function(...args){
      if(this.canvas.id==='scene'&&!document.getElementById('power-idle').hidden)window.powerSavingFrames.push(performance.now());
      return transform.apply(this,args);
    };
  });
  await portrait.locator('#power-idle-open').tap();
  await portrait.locator('#power-idle').waitFor({state:'visible'});
  await portrait.waitForFunction(()=>document.querySelector('#power-idle-stats').textContent.includes('00:00:01'));
  await portrait.waitForFunction(()=>window.powerSavingFrames.length>=5,undefined,{timeout:15000});
  const powerFrames=await portrait.evaluate(()=>window.powerSavingFrames.slice(0,5));
  assert.ok(powerFrames.at(-1)-powerFrames[0]>=4*(1000/15-3),'Blackout rendering stays capped at 15 FPS');
  assert.match(await portrait.locator('#power-idle-stats').textContent(),/經驗 \+\d+.*潮紋幣 \+\d+/u);
  const slider=await portrait.locator('#power-idle-unlock').boundingBox();
  await gesture({x:slider.x+9,y:slider.y+slider.height/2},{x:slider.x+slider.width-3,y:slider.y+slider.height/2});
  await portrait.locator('#power-idle').waitFor({state:'hidden'});
  assert.equal(await portrait.locator('#combat-auto').getAttribute('aria-pressed'),'true');
  await portrait.locator('#combat-auto').tap();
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
    const bag=[['mage-cast-1',2],['samurai-atk-5',1]].map(([id,quantity])=>{
      const book=bookForSkill(id);
      return {id:book.id,rarity:book.rarity,level:book.level,quantity};
    });
    session.storage.setItem('xuanchao-adventure-loot-v1',JSON.stringify({wallet:3000,bag}));
  },region);
  await desktop.reload();
  await desktop.locator('#title-start').click();
  await desktop.locator('[data-slot="1"] .slot-card').click();
  await desktop.waitForFunction(()=>document.getElementById('region-name').textContent==='潮汐港鎮・萬國樞紐');
  await desktop.locator('#loot-open').click();
  const bag=desktop.locator('#loot-dialog'), useBook=bag.getByRole('button',{name:'使用技能書',exact:true});
  await bag.locator('[data-item^=skillbook_samurai-atk-5]').click();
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
  await desktop.close();

  const chapel=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const chapelErrors=[];
  chapel.on('pageerror',error=>chapelErrors.push(error.message));
  await chapel.addInitScript(()=>{Math.random=()=>.04;});
  await chapel.goto(origin+'/');
  const location=await chapel.evaluate(async assets=>{
    const {SaveManager}=await import(assets+'map-save.js');
    const {getRegion}=await import(assets+'map-world.js');
    const {createLayout}=await import(assets+'map-layout.js');
    const {heroXpAt,statLayoutVersion,xpCurveVersion}=await import(assets+'map-hero-progression.js');
    const manager=new SaveManager(localStorage);
    manager.create(1,'knight','聖殿實測');
    manager.create(2,'knight','紅名流放');
    const valid=manager.open(1), red=manager.open(2);
    const zone=getRegion('core-crypt'),plan=createLayout(zone);
    const priest=plan.npcs.find(npc=>npc.sanctuary);
    valid.bind(()=>({currentZoneId:zone.id,gridX:priest.approach.x,gridY:priest.approach.y}));
    valid.storage.setItem('xuanchao-adventure-loot-v1',JSON.stringify({wallet:100,bag:[]}));
    const progress={xp:heroXpAt(3)+140,spent:[],statVersion:statLayoutVersion,xpCurveVersion};
    valid.storage.setItem('xuanchao-role-progress-v1-knight',JSON.stringify(progress));
    valid.dismissTutorial();
    red.commitDeath({wallet:0,bag:[],hardRules:{alignment:-4000}},progress,{killer:'流亡巡兵',kind:'player',killerAlignment:-800,
      xpLoss:40,alignment:-4000,drops:[{name:'稀有塔盾 +7',worn:true}]});
    return plan.sanctuary.respawnPoint;
  },region);
  let visit=0;
  const enterSlot=slot=>chapel.goto(origin+'/play/sanctuary?visit='+(++visit)+'#play-'+slot);
  const row=slot=>chapel.evaluate(slot=>JSON.parse(localStorage.getItem('xuanchao-save-slot-v2:'+slot)),slot);
  const drawer=chapel.locator('#hud-drawer-toggle');
  const openDrawer=async()=>{
    if(await drawer.getAttribute('aria-expanded')!=='true')await drawer.tap();
  };
  const approachPriest=async()=>{
    await openDrawer();
    await chapel.locator('.hud-navigation summary').tap();
    await chapel.locator('#exit-select').selectOption('npc-sanctuary-priest');
    await chapel.locator('#route-exit').click();
    await chapel.locator('#sanctuary-prayer').waitFor({state:'visible',timeout:10000});
  };
  await enterSlot(1);
  await approachPriest();
  await chapel.locator('#sanctuary-bind').tap();
  assert.deepEqual((await row(1)).respawnPoint,location);
  await chapel.locator('#npc-close').tap();
  await openDrawer();
  await chapel.locator('#atlas-toggle').tap();
  assert.match(await chapel.locator('#atlas-soul-anchor').textContent(),/聖殿修道院/);
  await chapel.locator('#atlas-soul-anchor').tap();
  assert.match(await chapel.locator('#region-map-rule').textContent(),/自然回復 ×6/);
  await chapel.getByRole('button',{name:'關閉區域地圖'}).tap();
  await chapel.goto(origin+'/');
  await chapel.evaluate(async assets=>{
    const {SaveManager}=await import(assets+'map-save.js');
    const {getRegion}=await import(assets+'map-world.js');
    const {createLayout}=await import(assets+'map-layout.js');
    const {createMonsterPopulation}=await import(assets+'map-monsters.js');
    const {traceWalkable}=await import(assets+'map-path.js');
    const map=getRegion('core-crypt'), layout=createLayout(map);
    const mobs=createMonsterPopulation(map,layout).entry;
    const combinations=mobs.flatMap(mob=>mob.aggro?[[1,0],[0,1],[-1,0],[0,-1]].map(([dx,dy])=>({mob,x:mob.x+dx,y:mob.y+dy})):[]);
    const point=combinations.find(at=>!layout.isSafeArea(at.x,at.y)&&!layout.getCell(at.x,at.y).blocked&&
      traceWalkable(layout,at,at.mob)&&!mobs.some(mob=>mob.x===at.x&&mob.y===at.y));
    if(!point)throw new Error('No walkable live encounter');
    const session=new SaveManager(localStorage).open(1);
    session.bind(()=>({currentZoneId:map.id,gridX:point.x,gridY:point.y,currentHP:1,currentMP:0}));
    session.flush();
  },region);
  await enterSlot(1);
  const death=chapel.locator('#sanctuary-death');
  await death.waitFor({state:'visible',timeout:18000});
  assert.match(await chapel.locator('#death-killer').textContent(),/怪物/);
  assert.match(await chapel.locator('#death-xp').textContent(),/−[1-9][0-9,]* XP/);
  assert.equal((await row(1)).currentHP,0);
  await enterSlot(1);
  await death.waitFor({state:'visible'});
  assert.match(await chapel.locator('#death-destination').textContent(),/聖殿修道院/);
  await chapel.locator('#sanctuary-revive').tap();
  const restored=await row(1);
  assert.deepEqual([restored.currentZoneId,restored.gridX,restored.gridY],[location.zoneId,location.x,location.y]);
  assert.ok(restored.currentHP>0&&restored.soulWeaknessUntil>Date.now());
  assert.equal(restored.deathReport,null);
  await approachPriest();
  await chapel.locator('#sanctuary-prayer').tap();
  const healed=await row(1);
  assert.equal(healed.gold,75);
  assert.equal(healed.soulWeaknessUntil,0);
  assert.ok(healed.currentHP>restored.currentHP&&healed.currentMP>restored.currentMP);
  await enterSlot(2);
  await death.waitFor({state:'visible'});
  assert.match(await chapel.locator('#death-killer').textContent(),/紅名玩家/);
  assert.match(await chapel.locator('#death-drops').textContent(),/稀有塔盾 \+7（穿戴中）/);
  assert.match(await chapel.locator('#death-destination').textContent(),/墮落者荒野祭壇/);
  await chapel.locator('#sanctuary-revive').tap();
  assert.equal((await row(2)).currentZoneId,'pantheon-002');
  assert.equal((await row(2)).respawnPoint.zoneId,'core-harbor');
  assert.deepEqual(chapelErrors,[]);
  await chapel.close();

  const forgePhone=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const forgeErrors=[];
  forgePhone.on('pageerror',error=>forgeErrors.push(error.message));
  await forgePhone.goto(origin+'/');
  await forgePhone.evaluate(async assets=>{
    const [{SaveManager},{createLayout},{mainTown},{equipmentBlueprint,EquipmentGenerator},{createVillage}]=await Promise.all(
      ['map-save.js','map-layout.js','map-world.js','map-equipment-system.js','map-village-rts.js'].map(file=>import(assets+file)));
    const manager=new SaveManager(localStorage);
    manager.create(1,'knight','鍛造實測');
    const session=manager.open(1),smith=createLayout(mainTown).npcs.find(npc=>npc.id==='smith');
    session.bind(()=>({currentZoneId:mainTown.id,gridX:smith.approach.x,gridY:smith.approach.y}));
    const recipe=equipmentBlueprint('gear_t1_heavy_1_weapon_knight',1);
    const bag=recipe.materials.map(({id,count})=>({id,quantity:count,level:1,rarity:'common'}));
    bag.push(...Array.from({length:24},()=>EquipmentGenerator.generate('gear_weapon_knight',1,'common')));
    const ground=[{id:'full-bag-demo',region:mainTown.id,x:smith.approach.x,y:smith.approach.y,fellAt:Date.now()-700,
      items:[{id:'tide_coin',level:1,rarity:'common',quantity:13},{id:'red_potion',level:1,rarity:'common',quantity:1}]}];
    session.storage.setItem('xuanchao-adventure-loot-v1',JSON.stringify({wallet:20000,bag,ground}));
    session.dismissTutorial();
    const land=createVillage();
    land.buildings.push({id:++land.seq,kind:'blacksmith',x:54,y:58,hp:180,work:0,queue:[]});
    session.commitVillage(land);
  },region);
  await forgePhone.goto(origin+'/play/forge#play-1');
  await forgePhone.locator('#loot-full-warning').waitFor({state:'visible'});
  const fullWarning=forgePhone.locator('#loot-full-warning');
  assert.match(await fullWarning.textContent(),/背包空間已滿/);
  const warningLayout=await fullWarning.evaluate(node=>{
    const box=node.getBoundingClientRect(),game=node.closest('.game').getBoundingClientRect();
    const toolbar=node.parentElement.querySelector('.game-shortcuts').getBoundingClientRect();
    return {height:box.height,nearBottom:box.top>game.top+game.height*.7,aboveToolbar:box.bottom<=toolbar.top,
      fits:node.scrollWidth<=node.clientWidth&&getComputedStyle(node).whiteSpace==='nowrap'};
  });
  assert.ok(warningLayout.height<=24&&warningLayout.nearBottom&&warningLayout.aboveToolbar&&warningLayout.fits,JSON.stringify(warningLayout));
  assert.equal(await forgePhone.locator('#loot-wallet').textContent(),'20,013');
  const navigateNpc=async id=>{
    const menu=forgePhone.locator('#hud-drawer-toggle');
    if(await menu.getAttribute('aria-expanded')!=='true')await menu.tap();
    await forgePhone.locator('.hud-navigation summary').tap();
    await forgePhone.locator('#exit-select').selectOption('npc-'+id);
    await forgePhone.locator('#route-exit').tap();
    await forgePhone.locator(id==='steward'?'#village-rts':'#npc-dialog').waitFor({state:'visible',timeout:24000});
  };
  await forgePhone.locator('#loot-open').tap();
  assert.equal(await forgePhone.locator('#loot-pickup,[data-loot-pane=craft]').count(),0);
  assert.match(await forgePhone.locator('#loot-bag-slots').textContent(),/25 \/ 25/);
  assert.match(await forgePhone.locator('#loot-migration-note').textContent(),/遷移暫存/);
  await forgePhone.locator('#bag-expansion summary').tap();
  await forgePhone.locator('#bag-expansion [data-expand-slots="5"]').tap();
  assert.match(await forgePhone.locator('#loot-bag-slots').textContent(),/2[56] \/ 30/);
  await forgePhone.getByRole('button',{name:'關閉戰利品'}).tap();
  await navigateNpc('smith');
  assert.match(await forgePhone.locator('#npc-name').textContent(),/赫菲斯托斯/);
  assert.equal(await forgePhone.locator('#npc-economy [data-mode=craft]').count(),0);
  assert.equal(await forgePhone.locator('#npc-economy [data-mode=repair]').count(),1);
  await forgePhone.locator('#npc-close').tap();
  await navigateNpc('steward');
  assert.ok(await forgePhone.locator('#village-drawer').isHidden());
  await forgePhone.locator('[data-village-dock=affairs]').tap();
  await forgePhone.locator('[data-village-tab=forge]').tap();
  await forgePhone.locator('#village-forge-tier').selectOption('3');
  const parts=await forgePhone.locator('#village-forge-part').textContent();
  assert.match(parts,/十字桶盔/);
  assert.match(parts,/銀白聖殿板甲與披風/);
  await forgePhone.locator('#village-forge-tier').selectOption('4');
  assert.match(await forgePhone.locator('#village-forge-materials').textContent(),/瑪雅大祭司核心魂石/);
  assert.equal(await forgePhone.locator('#village-forge-submit').isDisabled(),true);
  await forgePhone.locator('#village-forge-tier').selectOption('6');
  await forgePhone.locator('#village-forge-set').selectOption('t6_knight_pvp');
  assert.match(await forgePhone.locator('#village-forge-materials').textContent(),/刻耳柏洛斯核心魂石/);
  await forgePhone.locator('#village-forge-tier').selectOption('1');
  await forgePhone.locator('#village-forge-submit').tap();
  assert.match(await forgePhone.locator('#village-notice').textContent(),/已鍛造/);
  await forgePhone.locator('#village-leave').tap();
  await navigateNpc('warehouse');
  assert.match(await forgePhone.locator('#warehouse-slots').textContent(),/100 格/);
  await forgePhone.locator('#warehouse-expansion summary').tap();
  await forgePhone.locator('#warehouse-expansion [data-expand-slots="50"]').tap();
  assert.match(await forgePhone.locator('#warehouse-slots').textContent(),/150 格/);
  await forgePhone.locator('[data-warehouse-mode=migration]').tap();
  await forgePhone.locator('[data-warehouse-category=equipment]').tap();
  await forgePhone.locator('#warehouse-search').fill('銘潮');
  assert.equal(await forgePhone.locator('[data-warehouse-item]').count(),1);
  await forgePhone.locator('#warehouse-submit').tap();
  assert.match(await forgePhone.locator('#warehouse-status').textContent(),/已領取暫存/);
  assert.deepEqual(forgeErrors,[]);
  await forgePhone.close();

  const mythicPhone=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const mythicErrors=[];
  mythicPhone.on('pageerror',error=>mythicErrors.push(error.message));
  await mythicPhone.goto(origin+'/');
  await mythicPhone.evaluate(async assets=>{
    const [{SaveManager},{heroXpAt,statLayoutVersion,xpCurveVersion},{EquipmentGenerator,equipmentSets,gearTemplate}]=await Promise.all(
      ['map-save.js','map-hero-progression.js','map-equipment-system.js'].map(file=>import(assets+file)));
    const saves=new SaveManager(localStorage);
    for(const [slot,route] of [[1,'pve'],[2,'pvp']]){
      saves.create(slot,'knight','神話'+route);
      const session=saves.open(slot);
      const set=equipmentSets.find(row=>row.id==='t6_knight_'+route);
      const slots=['weapon','head','body','feet','neck','ring1'];
      const bag=slots.map(kind=>EquipmentGenerator.generate(set.parts.find(id=>gearTemplate(id).slot===kind),60,'mythic'));
      const alternate=equipmentSets.find(row=>row.id==='t6_knight_'+(route==='pve'?'pvp':'pve'));
      const backup=slots.map(kind=>EquipmentGenerator.generate(alternate.parts.find(id=>gearTemplate(id).slot===kind),60,'mythic'));
      const equipmentPresets={knight:{[alternate.route]:Object.fromEntries(slots.map((kind,index)=>[kind,backup[index].uid]))}};
      session.storage.setItem('xuanchao-role-progress-v1-knight',JSON.stringify({xp:heroXpAt(60),statVersion:statLayoutVersion,xpCurveVersion,spent:[]}));
      session.storage.setItem('xuanchao-adventure-loot-v1',JSON.stringify({bag:[...bag,...backup],equipmentPresets,equipped:{knight:Object.fromEntries(
        slots.map((kind,index)=>[kind,bag[index].uid]))}}));
      session.dismissTutorial();
    }
  },region);
  for(const [slot,word] of [[1,'獵神史詩'],[2,'萬神霸主']]){
    await mythicPhone.goto(origin+'/play/mythic?slot='+slot+'#play-'+slot);
    const badge=mythicPhone.locator('#hero-polymorph-status');
    await badge.waitFor({state:'visible'});
    await mythicPhone.locator('#hud-drawer-toggle').tap();
    await mythicPhone.locator('#gear-open').tap();
    const detail=mythicPhone.locator('#gear-paper-detail');
    await detail.getByText(new RegExp(word+' · 6 件')).waitFor();
    assert.match(await detail.textContent(),/已啟用 6 件/);
    assert.match(await detail.textContent(),/神話變身中/);
    await mythicPhone.waitForFunction(()=>document.querySelector('#gear-paper-canvas').getContext('2d')
      .getImageData(12,12,200,220).data.some((value,i)=>i%4===3&&value>150));
    if(slot===1){
      await mythicPhone.locator('#gear-preset-save').tap();
      assert.match(await mythicPhone.locator('#gear-preset-status').textContent(),/已儲存/);
      await mythicPhone.locator('[data-gear-preset="pvp"]').tap();
      await detail.getByText(/萬神霸主 · 6 件/).waitFor();
      await mythicPhone.locator('[data-gear-preset="pve"]').tap();
      await detail.getByText(/獵神史詩 · 6 件/).waitFor();
      assert.equal(await mythicPhone.evaluate(()=>{
        const saved=JSON.parse(localStorage.getItem('xuanchao-save-slot-v2:1'));
        return saved.equipmentPresets.knight.pve.weapon===saved.equippedItems.weapon.uuid;
      }),true);
    }
    await mythicPhone.locator('[data-gear-slot="neck"]').tap();
    await mythicPhone.locator('#gear-unequip').tap();
    assert.equal(await badge.evaluate(element=>element.hidden),true);
    assert.doesNotMatch(await detail.textContent(),/神話變身中/);
  }
  assert.deepEqual(mythicErrors,[]);
  await mythicPhone.close();

  const armorPage=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const armorErrors=[];
  armorPage.on('pageerror',error=>armorErrors.push(error.message));
  await armorPage.goto(origin+'/');
  const armorFrames=await armorPage.evaluate(async ({assets,proof})=>{
    const [{heroRoles,heroBodyScale,authoredHeroRows},{equipmentAppearance},{armorClasses,equipmentSets,gearTemplate},{loadHeroArt,paintHero,heroAtlas},rageArt,{rageForms},{hasReforgedHero}]=await Promise.all(
      ['map-hero-roles.js','map-equipment-appearance.js','map-equipment-system.js','map-hero-art.js','map-rage-art.js','map-rage-awakening.js','map-reforged-hero-art.js']
        .map(file=>import(assets+file)));
    await Promise.all([loadHeroArt(assets+'world-heroes.webp',authoredHeroRows),
      rageArt.loadRageArt(assets+'world-rage-relics.webp',assets+'world-rage-spirits.webp',assets+'world-rage-avatars.webp')]);
    const canvas=document.createElement('canvas');canvas.width=144;canvas.height=120;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    const drawImage=ctx.drawImage.bind(ctx);
    let trace,rims=0,actorTrails=[],usedOriginal=false,activeRole;
    ctx.drawImage=(image,...args)=>{
      if(image===heroAtlas(activeRole)||(args.length===8&&args[2]===144&&args[3]===112)){
        const {a,b,c,d}=ctx.getTransform();trace=[a,b,c,d,args[6],args[7]];
        usedOriginal=image===heroAtlas(activeRole);
      }else if(args.length===4&&ctx.globalCompositeOperation==='lighter'){
        if(image.width===166&&image.height===134){
          rims++;
        }else if(image.width===144&&image.height===112){
          const {e,f}=ctx.getTransform();
          actorTrails.push([e,f]);
        }
      }
      drawImage(image,...args);
    };
    function style(role,tier,route,partial=false){
      const set=equipmentSets.find(row=>row.tier===tier&&
        (row.role===role||!row.role&&row.armorClass===armorClasses[role])&&(!route||route===row.route));
      const slots=['head','body','feet','weapon','neck','ring1'].filter(slot=>!partial||slot!=='neck');
      return equipmentAppearance(Object.fromEntries(slots.map(slot=>{
        const id=set.parts.find(id=>gearTemplate(id).slot===slot&&(!gearTemplate(id).role||gearTemplate(id).role===role));
        return [slot,{id,rarity:set.rarity,tier,level:60}];
      })),role);
    }
    function frame(role,facing,action,cel,appearance,{only=true,reduced=true,time=1150,rage=null}={}){
      ctx.clearRect(0,0,144,120);
      rims=0;actorTrails=[];activeRole=role;trace=null;usedOriginal=false;
      // Isolate the native outfit from the independently tested Samurai blades and scenery effects.
      paintHero(ctx,role,72,103,{facing,action,frame:cel,appearance,scale:1/(.93*heroBodyScale(role)),time,
        marker:false,shadow:false,reduced,mythicEffects:!only,rageEffects:!only,samuraiEffects:false,samuraiWeapons:false,rage});
      const pixels=ctx.getImageData(0,0,144,120).data;
      if(role.id==='jester'||hasReforgedHero(role.id)){
        if(pixels.filter((alpha,index)=>index%4===3&&alpha>110).length<650)
          throw Error('Incomplete procedural sprite '+role.id+' '+action);
        return pixels;
      }
      if(!trace)throw Error('Missing atlas cel for '+role.id+' '+action);
      const [a,b,c,d,width,height]=trace;
      const gaitSlice=role.id==='samurai'&&action==='walk'&&!reduced;
      if(Math.abs(a)!==1||b!==0||c!==0||d!==1||Math.abs(width-144)>1e-9||
        (gaitSlice?!(height>70&&height<=112):Math.abs(height-112)>1e-9))
        throw Error('Stretched base sprite');
      return ctx.getImageData(0,0,144,120).data;
    }
    let count=0;
    for(const role of heroRoles){
      const outfits=[1,2,3,4,5].map(tier=>style(role.id,tier));
      const forms=['pve','pvp'].map(route=>style(role.id,6,route));
      const incomplete=['pve','pvp'].map(route=>style(role.id,6,route,true));
      if(role.id==='jester'||hasReforgedHero(role.id)){
        for(let facing=0;facing<64;facing+=8){
          const idle=frame(role,facing,'idle',0);
          if(!frame(role,facing,'idle',0,outfits[4]).some((value,index)=>value!==idle[index]))
            throw Error('Missing procedural gear tint '+role.id+' '+facing);
          for(const [action,cel] of [['idle',0],['walk',2],['attack',2],['skill',3]]){
            for(const outfit of forms)frame(role,facing,action,cel,outfit,{only:false,reduced:false,rage:rageForms[role.id]});
            if(action!=='idle'&&!frame(role,facing,action,cel).some((value,index)=>value!==idle[index]))
              throw Error('Missing procedural action '+role.id+' '+facing+' '+action);
            count++;
          }
        }
        continue;
      }
      const originalWeapon=frame(role,8,'attack',2);
      const weaponTint=frame(role,8,'attack',2,{main:outfits[4].main});
      if((role.id!=='samurai'&&!weaponTint.some((value,index)=>index%4!==3&&Math.abs(value-originalWeapon[index])>2))||
          weaponTint.some((value,index)=>index%4===3&&value!==originalWeapon[index]))
        throw Error('Weapon tint does not preserve the source in '+role.id);
      for(let direction=0;direction<64;direction+=8){
        for(const [action,cel] of [['idle',0],['walk',2],['attack',2],['skill',3]]){
          const original=frame(role,direction,action,cel);
          for(const outfit of outfits){
            const dressed=frame(role,direction,action,cel,outfit);
            if(dressed.some((value,index)=>index%4===3&&value!==original[index]))
              throw Error('Changed silhouette for '+role.id+' '+direction+' '+action);
            if(!dressed.some((value,index)=>value!==original[index]))
              throw Error('Missing tint for '+role.id+' '+direction+' '+action);
          }
          for(const partial of incomplete){
            const unrestored=frame(role,direction,action,cel,partial);
            // Chrome can round premultiplied RGB differently after switching canvas backings.
            if(!usedOriginal||rims!==0||actorTrails.length!==0||
                unrestored.some((value,index)=>Math.abs(value-original[index])>(index%4===3?0:1)))
              throw Error('Partial mythic gear affected the original sprite '+role.id);
          }
          for(const [outfit,rage] of [[forms[0],null],[forms[1],null],[null,rageForms[role.id]],[forms[0],rageForms[role.id]]]){
            const shifted=frame(role,direction,action,cel,outfit,{rage});
            if(!usedOriginal||rims!==0||actorTrails.length!==0||
                shifted.some((value,index)=>Math.abs(value-original[index])>(index%4===3?0:1)))
              throw Error('A transformation covered original pixel detail '+[role.id,direction,action].join('/'));
          }
          count++;
        }
      }
      for(const form of forms){
        const body=frame(role,8,'idle',0,form);
        const glow=frame(role,8,'idle',0,form,{only:false,reduced:false,time:500});
        const pulse=frame(role,8,'idle',0,form,{only:false,reduced:false,time:1500});
        if(rims!==2||!glow.some((value,index)=>index%4===3&&body[index]===0&&value>12)||
            !glow.some((value,index)=>value!==pulse[index]))
          throw Error('Missing exterior pulse '+role.id);
        if(glow.some((value,index)=>body[index-index%4+3]===255&&value!==body[index]))
          throw Error('Glow changed an opaque sprite pixel '+role.id);
        frame(role,24,'walk',2,form,{only:false,reduced:false});
        const trails=role.id==='ninja'?4:3;
        if(rims!==(trails+1)*2||actorTrails.length!==trails||actorTrails.some(([x,y])=>x<=72||y>=103))
          throw Error('Missing echoes behind the moving sprite '+role.id);
        frame(role,24,'walk',2,incomplete[0],{only:false,reduced:false});
        if(rims!==0||actorTrails.length!==0)throw Error('Echoes continued after removing equipment '+role.id);
      }
    }
    const portrait=document.createElement('canvas');portrait.width=220;portrait.height=205;
    const spiritCtx=portrait.getContext('2d',{willReadFrequently:true});
    const drawSpirit=spiritCtx.drawImage.bind(spiritCtx);
    let atlasDraws=[];
    spiritCtx.drawImage=(image,...args)=>{
      if(args.length===8&&image.naturalWidth)atlasDraws.push([image.naturalWidth,args[0],args[1]]);
      return drawSpirit(image,...args);
    };
    function silhouette(role,action,frame){
      atlasDraws=[];
      spiritCtx.clearRect(0,0,220,205);
      for(const layer of ['back','front'])
        rageArt.paintRageAdornment(spiritCtx,rageForms[role],110,171,1200,{action,frame,layer});
      return {pixels:spiritCtx.getImageData(0,0,220,205).data,draws:atlasDraws};
    }
    for(const role of heroRoles){
      const idle=silhouette(role.id,'idle',0);
      const coverage=idle.pixels.filter((alpha,index)=>index%4===3&&alpha>65).length;
      if(['samurai','jester'].includes(role.id)?(idle.draws.length!==0||coverage<250):(!idle.draws.length||coverage<950))
        throw Error('Missing or incorrect rage art for '+role.id);
      if(['samurai','ninja','greatsword','archer'].includes(role.id)){
        const attack=silhouette(role.id,'attack',2);
        if(!attack.pixels.some((value,index)=>value!==idle.pixels[index]))throw Error('Avatar attack did not animate for '+role.id);
      }
      if(role.id==='greatsword'&&idle.draws.filter(([width,sx,sy])=>width===576&&sx===192&&sy===192).length!==6)
        throw Error('The weapon master must have six swords');
      if(role.id==='knight'&&idle.draws.filter(([width])=>width===768).length!==3)
        throw Error('Missing warhorse, saddle occlusion or Dullahan');
      if(role.id==='priest'&&idle.draws.filter(([width,sx,sy])=>width===576&&sx===384&&sy===0).length!==3)
        throw Error('The priest must have three pairs of wings');
    }
    const mountRole=heroRoles.find(role=>role.id==='knight');
    const spriteWidths=[];
    spiritCtx.drawImage=(image,...args)=>{
      if(args.length===8&&image.naturalWidth){
        const position=spiritCtx.getTransform();
        spriteWidths.push({width:image.naturalWidth,y:position.f,x:position.e});
      }
      return drawSpirit(image,...args);
    };
    for(const [action,first,second] of [['idle',100,750],['walk',100,210]]){
      for(const facing of [8,24,40,56]){
        const render=time=>{
          spriteWidths.length=0;spiritCtx.clearRect(0,0,220,205);
          paintHero(spiritCtx,mountRole,110,171,{rage:rageForms.knight,facing,time,action,gait:{bob:9}});
          const [,horse,rider,saddle,shield]=spriteWidths;
          if(JSON.stringify(spriteWidths.map(frame=>frame.width))!==JSON.stringify(facing>32?
            [768,768,1152,768]:[768,768,1152,768,1152]))throw Error('Mounted layer order changed at '+facing);
          if(saddle.y!==horse.y||shield&&shield.y!==rider.y)throw Error('Mounted foreground is misaligned');
          return {seat:rider.y-horse.y,y:rider.y,x:rider.x};
        };
        const a=render(first),b=render(second);
        if(Math.abs(a.seat-b.seat)>.01||Math.abs(a.y-b.y)<.1||Math.abs(a.x-b.x)>.01)
          throw Error('Rider and warhorse do not share the same '+action+' bob');
      }
    }
    if(!proof)return {count};
    const board=document.createElement('canvas');board.width=1200;board.height=86+heroRoles.length*193;
    const context=board.getContext('2d');
    context.fillStyle='#151a24';context.fillRect(0,0,board.width,board.height);
    context.fillStyle='#f3e1b8';context.font='bold 24px "Microsoft JhengHei", sans-serif';
    context.fillText('萬神紀元：刃與咒｜12 職化身與神話裝',20,33);
    context.font='15px "Microsoft JhengHei", sans-serif';
    const columns=[['原畫格',0,null,false],['T5 龍骨',5,null,false],['T6 獵神',6,'pve',false],
      ['T6 霸主',6,'pvp',false],['狂暴化身',0,null,true],['獵神＋狂暴',6,'pve',true]];
    for(const [index,[label]] of columns.entries())context.fillText(label,156+index*171,61);
    for(const [index,role] of heroRoles.entries()){
      const y=73+index*193,time=1450+index*113;
      context.fillStyle=index%2?'#1c2430':'#202a36';context.fillRect(12,y,1176,185);
      context.fillStyle='#f3e1b8';context.font='bold 15px "Microsoft JhengHei", sans-serif';context.fillText(role.name,20,y+56);
      const light=style(role.id,6,'pve').mythicLight;
      context.font='12px "Microsoft JhengHei", sans-serif';context.fillStyle=light.primary;context.fillText(light.name,20,y+78);
      context.fillStyle=rageForms[role.id].color;context.fillText(rageForms[role.id].name,20,y+96);
      for(const [column,[,tier,route,awakened]] of columns.entries()){
        const x=191+column*171,foot=y+159,appearance=tier?style(role.id,tier,route):null;
        const rage=awakened?rageForms[role.id]:null;
        const action=['samurai','archer'].includes(role.id)?'attack':'idle',frame=action==='attack'?2:0;
        const render={action,frame,facing:8,appearance,rage,scale:1.06,marker:false,time};
        if(rage){
          rageArt.paintRageGround(context,rage,x,foot,time);
          if(role.id!=='knight')rageArt.paintRageAdornment(context,rage,x,foot,time,{...render,layer:'back'});
        }
        paintHero(context,role,x,foot,render);
        if(rage&&role.id!=='knight')rageArt.paintRageAdornment(context,rage,x,foot,time,{...render,layer:'front'});
      }
    }
    return {count,sheet:board.toDataURL('image/png').split(',')[1]};
  },{assets:region,proof:Boolean(process.env.XUANCHAO_ARMOR_QA)});
  assert.equal(armorFrames.count,384);
  assert.deepEqual(armorErrors,[]);
  console.log('Original sprite pixels, both mythic routes, rage-only and stacked forms verified in 384 poses.');
  if(armorFrames.sheet)await writeFile(process.env.XUANCHAO_ARMOR_QA,Buffer.from(armorFrames.sheet,'base64'));
  await armorPage.close();

  const rts=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const rtsErrors=[];
  rts.on('pageerror',error=>rtsErrors.push(error.message));
  const epoch=1_800_000_000_000;
  await rts.clock.setFixedTime(new Date(epoch));
  await rts.goto(origin+'/');
  await rts.evaluate(async assets=>{
    const [{SaveManager},{createLayout},{getRegion}]=await Promise.all(
      ['map-save.js','map-layout.js','map-world.js'].map(file=>import(assets+file)));
    const manager=new SaveManager(localStorage);
    for(const [slot,name] of [[1,'領地手機實測'],[2,'帳號共用實測'],[3,'漫遊訪問實測']]){
      manager.create(slot,'knight',name);
      const session=manager.open(slot);
      if(slot===3){
        const gate=getRegion('pantheon-007'),guard=createLayout(gate).npcs.find(npc=>npc.id==='territory-guard');
        session.bind(()=>({currentZoneId:gate.id,gridX:guard.approach.x,gridY:guard.approach.y}));
      }
      session.storage.setItem('xuanchao-adventure-loot-v1',JSON.stringify({wallet:25000,bag:[]}));
      session.dismissTutorial();
    }
  },region);
  const readEstate=()=>rts.evaluate(()=>JSON.parse(localStorage.getItem('xuanchao-account-v1')).villageEstate);
  async function openAncient(slot){
    await rts.goto(origin+'/play/village?slot='+slot+'#play-'+slot);
    await rts.locator('#hud-drawer-toggle').tap();
    await rts.locator('#ancient-heroes-open').tap();
    await rts.locator('#village-rts').waitFor({state:'visible'});
  }
  await rts.goto(origin+'/play/village?no-estate=1#play-1');
  await rts.waitForFunction(()=>document.querySelector('#region-name').textContent.includes('潮汐港鎮'));
  await rts.keyboard.press('v');
  await rts.waitForFunction(()=>/尚未擁有村莊.*領地邊境守衛/.test(document.querySelector('#hint').textContent));
  assert.ok(await rts.locator('#village-rts').isHidden());
  await openAncient(1);
  await rts.getByLabel('古代英雄名錄').selectOption('ancient-1');
  await rts.locator('#village-ancient-summon').tap();
  await rts.getByText('關羽 · Lv.1',{exact:true}).waitFor();
  await rts.locator('[data-village-dock=affairs]').tap();
  assert.equal((await readEstate()).village,null);
  await rts.locator('#village-estate-buy-caravan-1').tap();
  await rts.getByText('已收購領地',{exact:true}).waitFor();
  const acquired=await readEstate();
  assert.ok(acquired.village.buildings.length>3&&acquired.village.units.length>1);
  assert.equal(acquired.ancient.hero.id,'ancient-1');
  await openAncient(2);
  await rts.getByText('關羽 · Lv.1',{exact:true}).waitFor();
  await rts.locator('[data-village-dock=affairs]').tap();
  await rts.locator('[data-village-tab=estate]').tap();
  assert.equal((await readEstate()).id,acquired.id);
  assert.equal(await rts.locator('#village-estate-buy-caravan-2').isDisabled(),true);
  await rts.locator('#village-estate-price').fill('1500');
  await rts.locator('#village-estate-list').tap();
  await rts.getByText('掛牌 1,500 潮紋幣',{exact:true}).waitFor();
  await rts.clock.setFixedTime(new Date(epoch+100_000));
  await rts.getByText('已出售領地',{exact:true}).waitFor();
  const sold=await readEstate();
  assert.equal(sold.village,null);
  assert.equal(sold.ancient.hero.id,'ancient-1');
  const rebuildAt=epoch+100_000+432_000_000;
  assert.equal(sold.villageRebuildCooldownUntil,rebuildAt);
  assert.match(await rts.locator('#village-rebuild-cooldown').textContent(),/5 天 0 小時 0 分/);
  assert.equal(await rts.locator('#village-found').isDisabled(),true);
  assert.equal(await rts.locator('#village-estate-buy-caravan-2').isDisabled(),true);
  await rts.goto(origin+'/play/village?cooldown=1#play-3');
  await rts.locator('#hud-drawer-toggle').tap();
  await rts.locator('.hud-navigation summary').tap();
  await rts.locator('#exit-select').selectOption('npc-territory-guard');
  await rts.locator('#route-exit').tap();
  await rts.locator('#village-rts[open]').waitFor();
  assert.equal(await rts.locator('#village-rts').getAttribute('data-relic-civilization'),'east');
  assert.equal(await rts.locator('#village-map-title').textContent(),'領地邊境入口');
  await rts.locator('#village-rebuild-cooldown').waitFor({state:'visible'});
  await rts.getByLabel('選擇領地').selectOption('caravan-2');
  assert.match(await rts.locator('.siege-power-assessment.power-warning').textContent(),/對方領地總軍力 [\d,]+ · 我方 [\d,]+/u);
  await rts.locator('#village-visit-target').tap();
  await rts.getByText('鳴砂戍團 · 中立',{exact:true}).waitFor();
  await rts.getByRole('button',{name:'購買',exact:true}).first().tap();
  await rts.waitForFunction(()=>JSON.parse(localStorage.getItem('xuanchao-save-slot-v2:3')).inventoryItems
    .some(item=>item.id==='academy_rune'));
  assert.equal(await rts.locator('#village-notice').textContent(),'操作已完成。');
  await rts.getByRole('button',{name:'返回訪問名冊'}).tap();
  await rts.getByRole('button',{name:'查看領地產權'}).tap();
  await rts.clock.setFixedTime(new Date(rebuildAt-1));
  await rts.waitForFunction(()=>document.querySelector('#village-rebuild-cooldown').textContent.includes('1 秒'));
  assert.equal(await rts.locator('#village-found').isDisabled(),true);
  await rts.clock.setFixedTime(new Date(rebuildAt));
  await rts.locator('#village-rebuild-cooldown').waitFor({state:'hidden'});
  await rts.locator('#village-found').tap();
  const founded=await readEstate();
  assert.equal(founded.village.age,0);
  assert.deepEqual(founded.village.buildings.map(b=>b.kind),['center']);
  assert.equal(founded.village.units.length,1);
  await rts.locator('#village-field[data-art="ready"]').waitFor();
  assert.ok(await rts.locator('#village-drawer').isHidden());
  assert.equal(await rts.locator('.village-dock button:visible').count(),4);
  assert.equal(await rts.locator('#village-next-step').getAttribute('data-stage'),'wood');
  for(const [width,height] of [[320,568],[390,844]]){
    await rts.setViewportSize({width,height});
    const bars=await Promise.all(['.village-hud','.village-dock'].map(selector=>rts.locator(selector).boundingBox()));
    assert.ok(bars[1].height<=48);
    assert.ok(bars.reduce((area,bar)=>area+bar.width*bar.height,0)<=width*height*.15,JSON.stringify(bars));
  }
  await rts.locator('#village-workers-toggle').tap();
  const workerPicker=rts.locator('#village-worker-2');
  assert.ok((await rts.locator('#village-drawer').boundingBox()).height<=844*.30+1);
  assert.ok((await workerPicker.boundingBox()).height>=44);
  assert.equal(await rts.locator('[id^=village-job-]').count(),0);
  await workerPicker.selectOption('wood');
  assert.equal(await rts.locator('#village-next-step').getAttribute('data-stage'),'house');
  await rts.clock.setFixedTime(new Date(rebuildAt+38_000));
  await rts.waitForFunction(()=>+document.querySelector('#village-wood').textContent>=35);
  await workerPicker.selectOption('stone');
  assert.equal((await readEstate()).village.units[0].job,'stone');
  await rts.clock.setFixedTime(new Date(rebuildAt+68_000));
  await rts.waitForFunction(()=>+document.querySelector('#village-stone').textContent>=9);
  await rts.locator('[data-village-dock=build]').tap();
  await rts.locator('#village-build-house').tap();
  assert.ok(await rts.locator('#village-drawer').isHidden());
  assert.match(await rts.locator('#village-next-step').textContent(),/點選空地建造居住房屋/);
  const villageBoard=rts.locator('#village-field'),villageView=await villageBoard.boundingBox();
  const villageZoom=await rts.evaluate(async assets=>(await import(assets+'map-village-rts-art.js')).villageOverviewZoom(390,true),region);
  await villageBoard.tap({position:{x:villageView.width/2-25*villageZoom,y:villageView.height*.48+112.5*villageZoom}});
  assert.ok((await readEstate()).village.buildings.some(building=>building.kind==='house'));
  await rts.clock.setFixedTime(new Date(rebuildAt+90_000));
  await rts.waitForFunction(()=>document.querySelector('#village-population').textContent.includes('村民 1/3'));
  await rts.locator('[data-village-dock=affairs]').tap();
  await rts.getByText(/^領地總軍力 [\d,]+$/u).waitFor();
  await rts.locator('[data-village-tab=expedition]').tap();
  assert.ok((await rts.getByLabel('遠征隊長').locator('option').count())>=2);
  assert.deepEqual(await rts.getByLabel('遠征時間').locator('option').allTextContents(),['2 小時','4 小時','8 小時']);
  assert.ok(await rts.getByRole('button',{name:'派遣遠征隊'}).isEnabled());
  await rts.locator('[data-village-tab=war]').tap();
  assert.match(await rts.locator('#village-contents').textContent(),/東亞幕府山城.*羅馬軍團要塞.*阿茲特克黑曜石神殿城/);
  await rts.locator('#village-leave').tap();
  const savedLocation=()=>rts.evaluate(()=>{
    const {currentZoneId,gridX,gridY}=JSON.parse(localStorage.getItem('xuanchao-save-slot-v2:3'));
    return [currentZoneId,gridX,gridY];
  });
  assert.equal((await savedLocation())[0],'pantheon-007');
  const beforeVillage=await savedLocation();
  await rts.locator('#hud-drawer-toggle').tap();
  assert.equal(await rts.locator('#hud-drawer > button').first().getAttribute('id'),'village-open');
  await rts.locator('#village-open').tap();
  await rts.locator('#village-rts[open]').waitFor();
  assert.equal(await rts.locator('#village-leave').textContent(),'返回冒險');
  assert.ok(await rts.locator('#village-drawer').isHidden());
  await rts.locator('#village-leave').tap();
  assert.deepEqual(await savedLocation(),beforeVillage);
  await rts.evaluate(async assets=>{
    const [{SaveManager},{getRegion},{createLayout}]=await Promise.all(
      ['map-save.js','map-world.js','map-layout.js'].map(file=>import(assets+file)));
    const zone=getRegion('core-bamboo'),layout=createLayout(zone);
    const points=Array.from({length:17*17},(_,i)=>({
      x:zone.spawn.x+(i%17)-8,y:zone.spawn.y+Math.floor(i/17)-8
    }));
    const at=points.find(({x,y})=>!layout.getCell(x,y).blocked&&!layout.isSafeArea(x,y)&&
      !zone.portals.some(point=>point.x===x&&point.y===y));
    if(!at)throw Error('Could not find an outdoor test tile');
    const slot=new SaveManager(localStorage).open(3);
    slot.bind(()=>({currentZoneId:zone.id,gridX:at.x,gridY:at.y}));
    slot.flush();
  },region);
  await rts.goto(origin+'/play/village?outdoor=1#play-3');
  await rts.waitForFunction(()=>document.querySelector('#region-name').textContent.includes('青苔淺灘'));
  await rts.locator('#combat-auto').tap();
  assert.equal(await rts.locator('#combat-auto').getAttribute('aria-pressed'),'true');
  await rts.keyboard.press('v');
  await rts.locator('#village-rts[open]').waitFor();
  const farmingLocation=await savedLocation();
  assert.equal(farmingLocation[0],'core-bamboo');
  assert.equal(await rts.locator('#combat-auto').getAttribute('aria-pressed'),'false');
  await rts.locator('#village-leave').tap();
  await rts.waitForFunction(()=>document.querySelector('#combat-auto').getAttribute('aria-pressed')==='true');
  assert.deepEqual(await savedLocation(),farmingLocation);
  assert.equal(await rts.locator('#combat-auto').getAttribute('aria-pressed'),'true');
  await rts.evaluate(async assets=>{
    const [{SaveManager},{mainTown},{createLayout}]=await Promise.all(
      ['map-save.js','map-world.js','map-layout.js'].map(file=>import(assets+file)));
    const slot=new SaveManager(localStorage).open(3),guard=createLayout(mainTown).npcs.find(npc=>npc.id==='guard');
    const key='xuanchao-adventure-loot-v1',loot=JSON.parse(slot.storage.getItem(key));
    slot.storage.setItem(key,JSON.stringify({...loot,hardRules:{...loot.hardRules,alignment:-4000}}));
    slot.bind(()=>({currentZoneId:mainTown.id,gridX:guard.approach.x,gridY:guard.approach.y}));
    slot.flush();
  },region);
  await rts.goto(origin+'/play/village?patrol=1#play-3');
  await rts.waitForFunction(()=>document.querySelector('#hardcore-hud').textContent.includes('紅名'));
  await rts.keyboard.press('v');
  assert.match(await rts.locator('#hint').textContent(),/紅名追擊尚未解除/);
  assert.ok(await rts.locator('#village-rts').isHidden());
  assert.deepEqual(rtsErrors,[]);
  await rts.close();
  if(process.env.XUANCHAO_VFX_QA){
    const liveFire=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
    const liveErrors=[];
    liveFire.on('pageerror',error=>liveErrors.push(error.message));
    await liveFire.addInitScript(()=>{
      Math.random=()=>.08;
      window.fireFrames={wheel:0,blast:0};
      const fill=CanvasRenderingContext2D.prototype.fill;
      CanvasRenderingContext2D.prototype.fill=function(...args){
        if(this.canvas.id==='scene'&&this.globalCompositeOperation==='lighter'){
          if(this.fillStyle==='#ff5216')window.fireFrames.wheel++;
          if(this.fillStyle==='#ff4b10')window.fireFrames.blast++;
        }
        return fill.apply(this,args);
      };
    });
    await liveFire.goto(origin+'/play/vfx#balance-sandbox/ninja/35/epic');
    const fireSkill=liveFire.getByRole('button',{name:'火遁・爆炎風魔手裏劍',exact:true});
    await fireSkill.waitFor();
    await liveFire.keyboard.press('Backquote');
    await liveFire.locator('[data-spawn="dummy"]').tap();
    await fireSkill.tap();
    await liveFire.waitForFunction(()=>window.fireFrames.wheel>0&&window.fireFrames.blast>0,undefined,{timeout:7000});
    assert.deepEqual(liveErrors,[]);
    await liveFire.close();
    const effectsPage=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
    const effectsErrors=[];
    effectsPage.on('pageerror',error=>effectsErrors.push(error.message));
    await effectsPage.goto(origin+'/qa/vfx');
    const stats=await effectsPage.evaluate(async assets=>{
      const {VFXManager,vfxCapacity}=await import(assets+'map-vfx-manager.js');
      const {loadHeroArt,loadSummonArt,paintHero}=await import(assets+'map-hero-art.js');
      const {getHeroRole,heroRoles,authoredHeroRows}=await import(assets+'map-hero-roles.js');
      const {skillsFor}=await import(assets+'map-hero-skills.js');
      const {mountSkillPreview}=await import(assets+'map-skill-preview.js');
      const {RenderBudget}=await import(assets+'map-render-viewport.js');
      const {HitFeedback}=await import(assets+'map-hit-feedback.js');
      await Promise.all([loadHeroArt(assets+'world-heroes.webp',authoredHeroRows),loadSummonArt(assets+'world-summoned-jiangshi.webp')]);
      const canvas=document.createElement('canvas');
      const w=390,h=844;
      canvas.style.cssText='width:390px;height:844px';
      document.body.replaceChildren(canvas);
      const ctx=canvas.getContext('2d',{alpha:false});
      const baseline=await new Promise(resolve=>{
        let first,last,count=0;
        const frame=now=>{
          first??=now;last=now;count++;
          if(now-first<850)requestAnimationFrame(frame);
          else resolve(Math.round((count-1)*1000/(last-first)*10)/10);
        };
        requestAnimationFrame(frame);
      });
      const project=(x,y)=>[w/2+(x+y)*28,h*.58+(y-x)*14];
      const samples=['samurai-1','berserker-6','taoist-1','mage-1','hexer-4','mage-2','archer-3','knight-3','ninja-2','alchemist-4','priest-2','greatsword-1'];
      const recipes=samples.map(sample=>{
        const [role,index]=sample.split('-');
        return {...skillsFor(role)[Number(index)-1],role};
      });
      const dark=ctx.createLinearGradient(0,0,0,h);
      dark.addColorStop(0,'#151829');dark.addColorStop(1,'#34251f');
      const meleeTargets=[{name:'潮間野豬'},{name:'白毛殭屍',element:'亡靈'},{name:'熔岩火蜥'}];
      async function measure({castCount,spacing,extraParticles}){
        const budget=new RenderBudget(),vfx=new VFXManager(),effects=[];
        const feedback=new HitFeedback();
        let started,last,burstAt=-spacing,round=0,peak=0;
        const frames=[],render=[];
        await new Promise(resolve=>{
          const frame=clock=>{
            started??=clock;const now=clock-started;
            const interval=last===undefined?16.7:clock-last;
            if(last!==undefined&&now>=1000)frames.push(clock-last);
            last=clock;
            const begun=performance.now();
            const resolution=budget.resolution(w,h,devicePixelRatio);
            if(canvas.width!==Math.round(w*resolution)){
              canvas.width=Math.round(w*resolution);canvas.height=Math.round(h*resolution);
            }
            ctx.setTransform(resolution,0,0,resolution,0,0);
            if(now-burstAt>=spacing){
              burstAt=now;
              for(let i=0;i<castCount;i++){
                const skill=recipes[(round*castCount+i)%recipes.length], origin={x:i*.92-2.6,y:-1+i*.4};
                const aim={x:origin.x+1.3,y:origin.y+2.3}, release=now+245, hitInterval=92;
                const pulses=Array.from({length:Math.min(6,skill.hits??1)},(_,index)=>({
                  at:release+70+index*hitInterval,index,targets:[aim,{x:aim.x+.55,y:aim.y-.49}],
                }));
                effects.push({...skill,origin,target:aim,aimTarget:aim,starts:now,release,flight:70,hitInterval,pulses,
                  ends:release+1060});
                vfx.emitAfterimages({spec:skill,origin,target:aim,visualDestination:aim,releaseAt:now},now,
                  {role:getHeroRole(skill.role),facing:8});
                if(extraParticles)vfx.burst(aim,now,'#ffbd78',extraParticles);
                feedback.hit(meleeTargets[i%meleeTargets.length],
                  {...aim,time:now,amount:40,origin,strikeType:'blade',confirmed:true,critical:i%2===0});
              }
              round++;
            }
            while(effects[0]?.ends<=now)effects.shift();
            vfx.sync(effects,[],[],now);
            ctx.fillStyle=dark;ctx.fillRect(0,0,w,h);
            const view={width:w,height:h,quality:vfx.renderQuality(budget.quality,effects.length)};
            vfx.collectLights(effects,null,project,now,view);
            vfx.paintLights(ctx);
            feedback.paintImpactGround(ctx,project,now,view);
            vfx.paintGround(ctx,effects,[],[],project,now,false,view.quality);
            vfx.paintAfterimages(ctx,project,now,paintHero,view.quality);
            vfx.paintLights(ctx,true);
            feedback.paintImpactAir(ctx,project,now,view);
            vfx.paintAir(ctx,effects,[],project,null,now,view);
            peak=Math.max(peak,vfx.particles.size+vfx.afterimages.size+vfx.contacts.size);
            const drawMs=performance.now()-begun;
            budget.observe(drawMs,interval);
            if(now>=1000)render.push(drawMs);
            if(now<4600)requestAnimationFrame(frame);else resolve();
          };
          requestAnimationFrame(frame);
        });
        const sum=frames.reduce((a,b)=>a+b,0), sorted=render.sort((a,b)=>a-b);
        return {fps:Math.round(frames.length*1000/sum*10)/10,p95Draw:Math.round(sorted[Math.floor(sorted.length*.95)]*10)/10,
          peak,limit:Object.values(vfxCapacity).reduce((a,b)=>a+b),longFrames:frames.filter(ms=>ms>34).length,quality:budget.quality};
      }
      const typical=await measure({castCount:3,spacing:880,extraParticles:0});
      const saturated=await measure({castCount:5,spacing:400,extraParticles:51});
      document.body.style.cssText='display:block;height:auto;min-width:0;overflow:auto;background:#14121c;padding:10px';
      const gallery=document.createElement('main');
      gallery.style.cssText='max-width:670px;margin:auto;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px';
      document.body.replaceChildren(gallery);
      const featured=new Set(['samurai-1','berserker-6','taoist-1','mage-1','hexer-4','mage-2','ninja-2','priest-2','greatsword-1']);
      for(const [index,sample] of samples.entries()){
        if(!featured.has(sample))continue;
        const skill=recipes[index], role=getHeroRole(skill.role);
        const card=document.createElement('section');
        card.style.cssText='overflow:hidden;border:1px solid #604758;border-radius:4px;background:#21192b;padding:4px';
        card.innerHTML='<h3></h3><canvas width="392" height="214"></canvas><span role="status" hidden></span><button data-replay-skill hidden></button><button data-close-skill-preview hidden></button>';
        card.querySelector('h3').style.cssText='margin:2px 4px 5px;font:700 12px system-ui;color:#ffe5bb';
        card.querySelector('canvas').style.cssText='display:block;width:100%;height:auto';
        gallery.append(card);
        const preview=mountSkillPreview(card,{manual:true});
        preview.show(role,skill,1);
        preview.renderAt(skill.windup-60);
        preview.renderAt(skill.windup+(sample==='ninja-2'?118:sample==='taoist-1'?170:sample==='mage-2'?262:125));
        if(sample==='ninja-2'){
          const impact=card.cloneNode(true);
          gallery.append(impact);
          const replay=mountSkillPreview(impact,{manual:true});
          replay.show(role,skill,1);
          impact.querySelector('h3').textContent='火遁・命中爆破';
          replay.renderAt(skill.windup-60);
          replay.renderAt(skill.windup+276);
        }
      }
      return {baseline,typical,saturated};
    },region);
    assert.deepEqual(effectsErrors,[]);
    assert.ok(stats.saturated.peak>=250&&stats.saturated.peak<=stats.saturated.limit,JSON.stringify(stats));
    assert.ok(stats.typical.p95Draw<16.7&&stats.saturated.p95Draw<16.7,JSON.stringify(stats));
    await effectsPage.locator('main').screenshot({path:process.env.XUANCHAO_VFX_QA});
    console.log('DPR 2 portrait Canvas VFX benchmark',JSON.stringify(stats));
    await effectsPage.close();
  }
  console.log('Production HTTP/PWA, mobile combat, transport and economy, and RTS mobile founding, diplomacy, academy and timed siege verified.');
}finally{
  await phone?.close();
  await browser?.close();
  await new Promise(resolve=>server.close(resolve));
}
