import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {createLayout} from './map-layout.js';
import {visibleGridBounds} from './map-render-viewport.js';
import {BiomeAtmosphere,dayLengthMs,daylightAt,environmentParticles} from './map-biome-light.js';
import {createPathSearch,findPath} from './map-path.js';
import {isoTilemap} from './map-isometric-tilemap.js';
import {getRegion} from './map-world.js';
import {carriageStationIds} from './map-carriage-stations.js';
import {heroXpAt,statLayoutVersion,xpCurveVersion} from './map-hero-progression.js';
import {skillsFor} from './map-hero-skills.js';

const before=process.argv.includes('--baseline'),proof=process.argv.includes('--proof');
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

const {chromium}=createRequire(import.meta.url)('C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright');
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
const initial=new URL('./玄潮群島-角色大廳試玩.html',import.meta.url).href;
const measurements=[], faults=[];
const skills=skillsFor('taoist');
const spellBar=[skills[0].id,skills.find(skill=>skill.summon).id,skills[4].id,skills[3].id];
const learnedSkills=Object.fromEntries(spellBar.map(id=>[id,{rank:1,practice:0}]));
let summonBattle;
function digest(samples,started,ended){
  const frames=samples.filter(entry=>entry.time>=started&&entry.time<=ended);
  const times=frames.map(entry=>entry.cpu).sort((a,b)=>a-b);
  const percentile=(values,p)=>Number((values[Math.min(values.length-1,Math.ceil(values.length*p)-1)]??0).toFixed(2));
  const gaps=frames.slice(1).map((entry,index)=>entry.time-frames[index].time).sort((a,b)=>a-b);
  return {fps:Number((frames.length*1000/(ended-started)).toFixed(1)),cpuP95:percentile(times,.95),
    intervalP95:percentile(gaps,.95),above50ms:gaps.filter(gap=>gap>50).length};
}
try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  page.on('pageerror',error=>{faults.push(error.message);console.error(error.message);});
  await page.addInitScript(()=>{
    const native=CanvasRenderingContext2D.prototype.setTransform;
    CanvasRenderingContext2D.prototype.setTransform=function(...args){
      if(this.canvas.id==='scene')window.sceneDraw=true;
      return native.apply(this,args);
    };
    const raf=window.requestAnimationFrame.bind(window);
    window.renderSamples=[];
    window.requestAnimationFrame=callback=>raf(time=>{
      window.sceneDraw=false;
      const started=performance.now();
      callback(time);
      if(window.sceneDraw)window.renderSamples.push({time,cpu:performance.now()-started});
    });
  });
  await page.goto(initial);
  async function toggleDaylight(mode){
    await page.keyboard.press('Backquote');
    await page.locator('#balance-daylight').selectOption(mode);
    await page.getByRole('button',{name:'關閉 GM 測試沙盒'}).click();
    await page.locator('#scene[data-light='+mode+']').waitFor();
  }
  for(const [i,id] of carriageStationIds.entries()){
    const zone=getRegion(id);
    await page.evaluate(({id,x,y,xp,statVersion,xpCurveVersion,hotbarSlots,learnedSkills})=>{
      localStorage.setItem('xuanchao-save-slot-v2:1',JSON.stringify({
        saveVersion:7,classId:'taoist',characterName:'沉瀾',exp:xp,currentZoneId:id,gridX:x,gridY:y,tutorialSeen:true,
        statVersion,xpCurveVersion,hotbarSlots,learnedSkills,
        baseStats:{spi:90,vit:24,int:33,dex:20},inventoryItems:[{id:'red_potion',quantity:24}]}));
    },{id,x:zone.spawn.x,y:zone.spawn.y,xp:heroXpAt(before?45:52),
      statVersion:statLayoutVersion,xpCurveVersion,hotbarSlots:spellBar,learnedSkills});
    await page.evaluate(()=>{location.hash='play-1';});
    await page.reload();
    await page.waitForFunction(name=>document.querySelector('#region-name')?.textContent===name,zone.name);
    await page.waitForTimeout(before?500:1050);
    if(i!==0)await page.keyboard.press('2');
    const start=await page.evaluate(()=>performance.now());
    for(const pair of [['d',760],['a',760],['w',760],['s',760]]){
      await page.keyboard.down(pair[0]);await page.waitForTimeout(pair[1]);await page.keyboard.up(pair[0]);
    }
    const {samples,end}=await page.evaluate(()=>({samples:window.renderSamples,end:performance.now()}));
    measurements.push({zone:zone.name,...digest(samples,start,end)});
    if(!before&&i===2){
      try{await page.waitForFunction(()=>document.querySelector('#hero-hud-effects')?.textContent.includes('殭屍 5 / 5'),undefined,{timeout:5000});}
      catch(error){console.error(await page.locator('#combat-mana').textContent(),await page.locator('#status').textContent());throw error;}
      await toggleDaylight('night');
      await page.locator('#combat-auto').tap();
      const started=await page.evaluate(()=>performance.now());
      await page.waitForTimeout(350);
      for(let cast=0;cast<5;cast++){await page.keyboard.press(cast%2?'4':'1');await page.waitForTimeout(1250);}
      const run=await page.evaluate(()=>({samples:window.renderSamples,end:performance.now(),pets:document.querySelector('#hero-hud-effects')?.textContent}));
      assert.match(run.pets,/殭屍 5 \/ 5/);
      summonBattle={zone:zone.name,summons:5,...digest(run.samples,started,run.end)};
      await page.locator('#combat-auto').tap();
      if(proof)await page.screenshot({path:'刃與咒-沉船墓灣夜間戰鬥.png'});
    }
    if(!before&&i===0){
      const brightness=()=>page.evaluate(()=>{
        const scene=document.getElementById('scene'), ctx=scene.getContext('2d');
        const data=ctx.getImageData(0,0,scene.width,scene.height).data;
        let sum=0,count=0;
        for(let i=0;i<data.length;i+=4*23){sum+=data[i]*.2126+data[i+1]*.7152+data[i+2]*.0722;count++;}
        return sum/count;
      });
      await toggleDaylight('day');const day=await brightness();
      await toggleDaylight('night');const night=await brightness();
      assert.ok(day>night*1.25,{day,night});
      if(proof)await page.screenshot({path:'刃與咒-潮汐港鎮夜景.png'});
    }
  }
  console.log(JSON.stringify({mode:before?'baseline':'optimized',measurements,summonBattle,faults},null,2));
  if(faults.length)process.exitCode=1;
}finally{await browser.close();}

