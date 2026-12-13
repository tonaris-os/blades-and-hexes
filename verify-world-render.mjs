import {productionBrowser} from './qa-production-browser.mjs';
import assert from 'node:assert/strict';
import {createLayout} from './map-layout.js';
import {visibleGridBounds} from './map-render-viewport.js';
import {BiomeAtmosphere,dayLengthMs,daylightAt,environmentParticles} from './map-biome-light.js';
import {createPathSearch,findPath} from './map-path.js';
import {isoTilemap} from './map-isometric-tilemap.js';
import {getRegion,mainTown} from './map-world.js';
import {worldMapId,worldMapCount,worldBlocks} from './map-world-regions.js';
import {rebaseWorldPoint} from './map-camera.js';
import {WorldChunkStream,openBorderTarget} from './map-zone-manager.js';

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
    window.renderSamples=[];window.crossingSamples=[];
    window.requestAnimationFrame=callback=>raf(time=>{
      window.sceneDraw=false;
      const region=document.querySelector('#region-name'), before=region?.textContent;
      const started=performance.now();
      callback(time);
      const cpu=performance.now()-started;
      if(window.sceneDraw)window.renderSamples.push({time,cpu});
      if(window.crossingFrameTime===null&&before!==region?.textContent)window.crossingSamples.push(cpu);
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
      session.bind(()=>({currentZoneId:id,gridX:x,gridY:y,currentHP:10_000,currentMP:10_000,deathReport:null}));
      session.flush();
    },{assets,id:zone.id,x:zone.spawn.x,y:zone.spawn.y});
    await page.goto(origin+'/play/world?chapter='+index+'#play-1');
    await page.waitForFunction(name=>document.querySelector('#region-name')?.textContent===name,zone.name);
    await page.waitForFunction(()=>window.renderSamples.length>0,null,{timeout:15000}).catch(error=>{
      assert.deepEqual(errors,[],zone.name);throw error;
    });
    const started=await page.evaluate(()=>performance.now());
    for(const key of ['d','a']){
      await page.keyboard.down(key);await page.waitForTimeout(500);await page.keyboard.up(key);
    }
    const frames=await page.evaluate(start=>window.renderSamples.filter(frame=>frame.time>=start),started);
    assert.ok(frames.length>=3,zone.name+' rendered '+frames.length+' frames '+JSON.stringify(errors));
    const cpu=frames.map(frame=>frame.cpu).sort((a,b)=>a-b);
    measurements.push({zone:zone.name,samples:frames.length,p95Ms:Number(cpu[Math.ceil(cpu.length*.95)-1].toFixed(2))});
    if(index===0){
      await page.locator('#hud-drawer-toggle').tap();
      await page.locator('#atlas-toggle').tap();
      await page.locator('[data-atlas-tab=all]').tap();
      assert.equal(await page.locator('#atlas-results [data-region]').count(),201);
      await page.locator('#atlas-civilizations summary').tap();
      const atlas=page.locator('#mega-world-atlas');
      await atlas.waitFor();
      assert.equal(await page.locator('#atlas-culture option').count(),worldBlocks.length+1);
      assert.equal(await page.locator('#mega-atlas-region option').count(),201);
      await page.locator('[data-atlas-zoom=in]').tap();
      assert.equal(await atlas.getAttribute('data-zoom'),'0.35');
      await page.locator('[data-atlas-zoom=reset]').tap();
      assert.equal(await atlas.getAttribute('data-zoom'),'0.25');
      const browserInput=await page.context().newCDPSession(page);
      const rect=await atlas.boundingBox();
      const x=rect.x+rect.width/2,y=rect.y+rect.height/2;
      const touchPoints=spread=>[{x:x-spread,y,id:1},{x:x+spread,y,id:2}];
      await browserInput.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:touchPoints(22)});
      await browserInput.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:touchPoints(70)});
      await browserInput.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      assert.ok(Number(await atlas.getAttribute('data-zoom'))>.25);
      await browserInput.detach();
      await page.locator('#mega-atlas-region').selectOption(worldMapId(200));
      const details=page.locator('#atlas-culture-entries');
      assert.match(await details.textContent(),/萬神終焉祭壇.*自由 PvP/u);
      assert.match(await details.textContent(),/奧西里斯.*八岐大蛇.*維齊洛波奇特利/u);
      assert.equal(await details.getByRole('button',{name:'導航至區域'}).isEnabled(),false);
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
  const starter=getRegion(worldMapId(1));
  const frontier=maps.find(map=>Object.values(map.borders).some(gate=>getRegion(gate.to).block!==map.block));
  const farGate=Object.values(frontier.borders).find(gate=>getRegion(gate.to).block!==frontier.block);
  const crossings=[],seamFrames=[];
  async function startAtBorder(border,exit){
    const vectors={east:[1,1,'d'],west:[-1,-1,'a'],north:[1,-1,'w'],south:[-1,1,'s']};
    const [dx,dy,key]=vectors[exit.direction];
    const point={x:exit.x-dx,y:exit.y-dy};
    const neighbor=getRegion(exit.to), crossed=openBorderTarget(border,exit);
    const next=edgePoint=>rebaseWorldPoint(edgePoint,border,neighbor);
    const pieces=new WorldChunkStream(createLayout), terrain=pieces.load(border);
    const view=pieces.view(border,terrain,getRegion);
    assert.ok(view.visible(point).includes(neighbor));
    assert.equal(view.owner(crossed.x,crossed.y),neighbor);
    assert.deepEqual(view.local(neighbor,crossed.x,crossed.y),next({x:crossed.x,y:crossed.y}));
    await page.goto(origin);
    await page.evaluate(async ({assets,id,x,y})=>{
      const {SaveManager}=await import(assets+'map-save.js');
      const session=new SaveManager(localStorage).open(1);
      session.bind(()=>({currentZoneId:id,gridX:x,gridY:y,currentHP:10_000,currentMP:10_000,deathReport:null}));
      session.flush();
    },{assets,id:border.id,...point});
    await page.goto(origin+'/play/world?boundary='+border.id+'#play-1');
    await page.waitForFunction(name=>document.querySelector('#region-name')?.textContent===name,border.name);
    // Starting one cell from the line should represent a shoreline already on screen.
    await page.waitForFunction(()=>window.renderSamples.length>=6,null,{timeout:15000});
    await page.evaluate(()=>{
      const fade=document.querySelector('#map-fade');
      window.borderFadeShown=!fade.hidden;
      window.crossingFrameTime=null;
      new MutationObserver(()=>{window.crossingFrameTime=performance.now();}).observe(document.querySelector('#region-name'),{childList:true});
      new MutationObserver(()=>{window.borderFadeShown||=!fade.hidden;}).observe(fade,{attributeFilter:['hidden']});
    });
    return {point,key,dx,dy,neighbor,first:next({x:exit.x+dx,y:exit.y+dy})};
  }
  for(const [border,exit] of [[starter,starter.borders.east],[starter,starter.borders.south],[frontier,farGate]]){
    const {key,neighbor,first}=await startAtBorder(border,exit);
    const auto=page.locator('#combat-auto');
    const mobile=border===starter&&exit.direction==='east';
    const joystick=page.locator('#hero-joystick');
    let touch;
    if(mobile){
      await auto.tap();
      assert.equal(await auto.getAttribute('aria-pressed'),'true');
      touch=await page.context().newCDPSession(page);
      const candidates=await page.locator('#scene').evaluate(scene=>{
        const rect=scene.getBoundingClientRect();
        return [.36,.45,.53,.60,.65].flatMap(row=>[.13,.22,.30].map(col=>({
          x:rect.left+rect.width*col,y:rect.top+rect.height*row,id:1,
        }))).filter(({x,y})=>document.elementFromPoint(x,y)===scene);
      });
      let start;
      for(const point of candidates){
        await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
        if(await joystick.isVisible()){start=point;break;}
        await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      }
      assert.ok(start,JSON.stringify({screen:await page.locator('#region-name').textContent(),candidates,errors}));
      await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...start,x:start.x+50}]});
    }else await page.keyboard.down(key);
    try{
      await page.waitForFunction(name=>document.querySelector('#region-name')?.textContent===name,neighbor.name,{timeout:10000});
      await page.waitForFunction(at=>document.querySelector('#coordinates')?.textContent!==at,first.x+' · '+first.y,{timeout:3000});
      if(mobile){
        assert.ok(await joystick.isVisible());
        assert.equal(await auto.getAttribute('aria-pressed'),'true');
      }
    }finally{
      if(touch){await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await touch.detach();}
      else await page.keyboard.up(key);
    }
    const banner=page.locator('#world-border-banner');
    await banner.waitFor();
    assert.ok((await banner.textContent()).includes(neighbor.name));
    assert.equal(await page.evaluate(()=>window.borderFadeShown),false);
    crossings.push(border.number+'→'+neighbor.number);
    seamFrames.push(await page.evaluate(()=>{
      const at=window.crossingFrameTime;
      const frames=window.renderSamples.filter(frame=>frame.time>=at-130&&frame.time<=at+130);
      const handover=window.crossingSamples[0];
      return {samples:frames.length,transitionMs:handover===undefined?null:Math.round(handover*10)/10,
        maxMs:Math.round(Math.max(0,...frames.map(frame=>frame.cpu))*10)/10};
    }));
  }
  const {neighbor}=await startAtBorder(starter,starter.borders.east);
  await page.locator('#hud-drawer-toggle').tap();
  await page.locator('#atlas-toggle').tap();
  await page.locator('#atlas-civilizations summary').tap();
  await page.locator('#mega-atlas-region').selectOption(neighbor.id);
  await page.getByRole('button',{name:'導航至區域'}).tap();
  await page.waitForFunction(name=>document.querySelector('#region-name')?.textContent===name,neighbor.name,{timeout:10000});
  assert.equal(await page.evaluate(()=>window.borderFadeShown),false);
  console.log('Continuous walking:',crossings.join(', '),JSON.stringify(seamFrames));
  assert.deepEqual(errors,[]);
  console.log('Production terrain render for capital and historical docks, 201 atlas entries, mobile pinch, live world-boss roster, seamless border, atlas route and day/night verified.',JSON.stringify(measurements));
}finally{await browser.close();}
