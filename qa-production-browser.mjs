import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname } from 'node:path';

const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json'};
const origin='http://production.game.test';
const dist=new URL('./dist/',import.meta.url);

export async function productionBrowser(options){
  const html=await readFile(new URL('index.html',dist),'utf8');
  const assets=html.match(/src="([^"]+\/)map-preview\.js"/u)?.[1];
  if(!assets)throw Error('Build production before running the browser verification.');
  const {chromium}=createRequire(import.meta.url)(process.env.XUANCHAO_PLAYWRIGHT??'playwright');
  const browser=await chromium.launch({executablePath:process.env.XUANCHAO_CHROME});
  const page=await browser.newPage({serviceWorkers:'block',...options}),errors=[];
  page.on('pageerror',error=>errors.push(error.stack??error.message));
  await page.route(origin+'/**',async route=>{
    const {pathname}=new URL(route.request().url());
    const path=pathname==='/'||pathname.startsWith('/play/')?'index.html':decodeURIComponent(pathname.slice(1));
    const contentType=mime[extname(path)];
    if(!contentType||path.split('/').includes('..')){await route.fulfill({status:404});return;}
    try{await route.fulfill({body:await readFile(new URL(path,dist)),contentType});}
    catch{await route.fulfill({status:404});}
  });
  return {browser,page,assets,origin,errors};
}

// A saved character near a live, reachable field encounter for browser input tests.
export async function seedCombatSlot(page,assets,{slot=1,role,name,bag=[],training={},hotbar,level=5,reach=2}){
  return page.evaluate(async ({assets,slot,role,name,bag,training,hotbar,level,reach})=>{
    const [{SaveManager},{getRegion},{createLayout},{createMonsterPopulation},{heroXpAt,xpCurveVersion,statLayoutVersion},{traceWalkable}]=
      await Promise.all(['map-save.js','map-world.js','map-layout.js','map-monsters.js','map-hero-progression.js','map-path.js']
        .map(file=>import(assets+file)));
    const zone=getRegion('core-bamboo'),layout=createLayout(zone);
    const candidates=createMonsterPopulation(zone,layout).entry.filter(mob=>mob.rank==='normal');
    const diagonals=reach===2?[[1,1],[-1,-1]]:[[2,2],[-2,-2]];
    const offsets=[[reach,0],[0,reach],[-reach,0],[0,-reach],...diagonals];
    let at;
    for(const mob of candidates){
      at=offsets.map(([x,y])=>({x:mob.x+x,y:mob.y+y}))
        .find(point=>!layout.isSafeArea(point.x,point.y)&&traceWalkable(layout,point,mob)&&
          (reach===2||candidates.every(other=>Math.hypot(other.x-point.x,other.y-point.y)>2.45)));
      if(at)break;
    }
    if(!at)throw Error('Could not seed a live field encounter.');
    const saves=new SaveManager(localStorage);
    saves.create(slot,role,name);
    const session=saves.open(slot);
    session.bind(()=>({currentZoneId:zone.id,gridX:at.x,gridY:at.y}));
    session.storage.setItem('xuanchao-role-progress-v1-'+role,JSON.stringify({xp:heroXpAt(level),xpCurveVersion,statVersion:statLayoutVersion,spent:[]}));
    session.storage.setItem('xuanchao-adventure-loot-v1',JSON.stringify({wallet:3000,bag,training:{[role]:training}}));
    if(hotbar)session.storage.setItem('xuanchao-skill-loadout-v1-'+role,JSON.stringify({active:'hunt',bars:{hunt:hotbar}}));
    session.dismissTutorial();
    return zone.id;
  },{assets,slot,role,name,bag,training,hotbar,level,reach});
}
