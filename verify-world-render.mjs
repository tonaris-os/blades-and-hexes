import {productionBrowser} from './qa-production-browser.mjs';
import assert from 'node:assert/strict';
import {createLayout} from './map-layout.js';
import {visibleGridBounds} from './map-render-viewport.js';
import {BiomeAtmosphere,dayLengthMs,daylightAt,environmentParticles} from './map-biome-light.js';
import {createPathSearch,findPath} from './map-path.js';
import {isoTilemap} from './map-isometric-tilemap.js';
import {getRegion,mainTown} from './map-world.js';
import {worldMapId,worldMapCount} from './map-world-regions.js';

const proof=process.argv.includes('--proof');
const maps=Array.from({length:worldMapCount},(_,index)=>getRegion(worldMapId(index+1)));
assert.equal(maps.length,200);
assert.equal(new Set(maps.map(map=>map.id)).size,200);
assert.ok(maps.every(map=>map.portals.length&&map.portals.every(portal=>getRegion(portal.to))));
const shallowZone=getRegion('core-bamboo'), shallow=createLayout(shallowZone);
const walker=shallow.walks[0], ford={x:(walker[0].x+walker[1].x)/2,y:walker[0].y};
assert.equal(shallow.getCell(ford.x,ford.y).blocked,false);
assert.equal(shallow.getCell(ford.x,ford.y).shallow,true);
const bounds=visibleGridBounds({x:ford.x,y:ford.y,screenX:195,screenY:420},390,844);
for(const x of [0,390])for(const y of [0,844]){
  const point=isoTilemap.screenToWorld(x,y,{x:ford.x,y:ford.y,screenX:195,screenY:420});
  assert.ok(point.x>=bounds.fromX+2&&point.x<=bounds.toX-2&&point.y>=bounds.fromY+2&&point.y<=bounds.toY-2);
}
const route=createPathSearch(shallow,walker[0],walker[1]);
assert.equal(route.advance(1),false);
while(!route.done)route.advance(2);
assert.deepEqual(route.result,findPath(shallow,walker[0],walker[1]));
const limit=createPathSearch(shallow,walker[0],walker[1],()=>true,2);
limit.advance(30);assert.equal(limit.capped,true);assert.equal(limit.result,null);
assert.equal(daylightAt(0,'auto'),0);assert.equal(daylightAt(dayLengthMs/2,'auto'),1);
assert.equal(daylightAt(147000,'auto'),daylightAt(dayLengthMs+147000,'auto'));
const atmosphere=new BiomeAtmosphere();atmosphere.enter(shallowZone);
const stub={w:390,h:844,project:()=>[190,420]};
for(const actor of ['hero','npc','carriage']){
  atmosphere.track(actor,walker[0],shallow,100,stub);
  atmosphere.track(actor,ford,shallow,250,stub,actor==='carriage'?.66:.46);
}
let ripples=0;environmentParticles.each(300,particle=>{if(particle.kind==='ripple')ripples++;});
assert.equal(ripples,3);assert.equal(environmentParticles.size,15);
atmosphere.track('offscreen',ford,shallow,550,{...stub,project:()=>[-200,420]});
assert.equal(environmentParticles.size,15);
environmentParticles.each(2000);assert.equal(environmentParticles.size,0);
if(process.argv.includes('--unit')){
  console.log('Viewport padding, deferred and capped A*, day/night clock, walkable shallows and pooled ripples verified.');
  process.exit(0);
}

const {browser,page,assets,origin,errors}=await productionBrowser({
  viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,
});
const measurements=[];
try{
  await page.addInitScript(()=>{
    const set=CanvasRenderingContext2D.prototype.setTransform, raf=window.requestAnimationFrame.bind(window);
    CanvasRenderingContext2D.prototype.setTransform=function(...args){
      if(this.canvas.id==='scene')window.sceneDraw=true;
      return set.apply(this,args);
    };
    window.renderSamples=[];
    window.requestAnimationFrame=callback=>raf(time=>{
      window.sceneDraw=false;
      const started=performance.now();
      callback(time);
      if(window.sceneDraw)window.renderSamples.push({time,cpu:performance.now()-started});
    });
  });
  await page.goto(origin);
  await page.evaluate(async assets=>{
    const {SaveManager}=await import(assets+'map-save.js');
    const saves=new SaveManager(localStorage);
    saves.create(1,'taoist','世界渲染驗收');
    saves.open(1).dismissTutorial();
  },assets);
  const representative=[mainTown,...[1,51,101,200].map(number=>getRegion(worldMapId(number)))];
  for(const [index,zone] of representative.entries()){
    await page.evaluate(async ({assets,id,x,y})=>{
      const {SaveManager}=await import(assets+'map-save.js');
      const session=new SaveManager(localStorage).open(1);
      session.bind(()=>({currentZoneId:id,gridX:x,gridY:y}));
      session.flush();
    },{assets,id:zone.id,x:zone.spawn.x,y:zone.spawn.y});
    await page.goto(origin+'/play/world?chapter='+index+'#play-1');
    await page.waitForFunction(name=>document.querySelector('#region-name')?.textContent===name,zone.name);
    const started=await page.evaluate(()=>performance.now());
    for(const key of ['d','a']){
      await page.keyboard.down(key);await page.waitForTimeout(500);await page.keyboard.up(key);
    }
    const frames=await page.evaluate(start=>window.renderSamples.filter(frame=>frame.time>=start),started);
    assert.ok(frames.length>=3,zone.name+' rendered '+frames.length+' frames');
    const cpu=frames.map(frame=>frame.cpu).sort((a,b)=>a-b);
    measurements.push({zone:zone.name,samples:frames.length,p95Ms:Number(cpu[Math.ceil(cpu.length*.95)-1].toFixed(2))});
    if(index===0){
      await page.locator('#hud-drawer-toggle').tap();
      await page.locator('#atlas-toggle').tap();
      await page.locator('[data-atlas-tab=all]').tap();
      assert.equal(await page.locator('#atlas-results [data-region]').count(),201);
      await page.locator('#atlas-close').tap();
      async function brightness(mode){
        await page.keyboard.press('Backquote');
        await page.locator('#balance-daylight').selectOption(mode);
        await page.getByRole('button',{name:'關閉 GM 測試沙盒'}).click();
        await page.locator('#scene[data-light='+mode+']').waitFor();
        return page.locator('#scene').evaluate(scene=>{
          const data=scene.getContext('2d').getImageData(0,0,scene.width,scene.height).data;
          let sum=0,count=0;
          for(let i=0;i<data.length;i+=4*23){sum+=data[i]*.2126+data[i+1]*.7152+data[i+2]*.0722;count++;}
          return sum/count;
        });
      }
      const day=await brightness('day'),night=await brightness('night');
      assert.ok(day>night*1.25,JSON.stringify({day,night}));
      await brightness('day');
      if(proof)await page.screenshot({path:'刃與咒-潮汐港鎮日景.png'});
    }
  }
  assert.deepEqual(errors,[]);
  console.log('Production terrain render for capital and four cultures, 201 map entries and day/night verified.',JSON.stringify(measurements));
}finally{await browser.close();}
