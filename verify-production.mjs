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
  await page.locator('#hero-stats-open').tap();
  assert.match(await page.locator('[data-stat-milestone="vit"]').textContent(),/基礎 18.*每級 HP \+3.*下階 25/);
  await page.locator('#hero-stats form button').tap();
  await page.locator('#atlas-toggle').tap();
  await page.locator('#atlas-search').fill('無盡裂隙・第 1 層');
  await page.locator('[data-region="zone-01-town"]').tap();
  await page.waitForFunction(()=>document.getElementById('region-name').textContent==='無盡裂隙・第 1 層',undefined,{timeout:15000});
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
  console.log('Production HTTP, scoped refresh, real case-sensitive 404s, asset caching, PWA installability, offline title, mobile character creation and save reload, and desktop lobby verified.');
}finally{
  await phone?.close();
  await browser?.close();
  await new Promise(resolve=>server.close(resolve));
}
