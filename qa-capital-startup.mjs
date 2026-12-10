import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {productionBrowser} from './qa-production-browser.mjs';

const {browser,page,origin,assets,errors}=await productionBrowser({
  viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,
});
const samples=[];
try{
  await page.addInitScript(()=>{
    const transform=CanvasRenderingContext2D.prototype.setTransform,raf=window.requestAnimationFrame.bind(window);
    CanvasRenderingContext2D.prototype.setTransform=function(...args){
      if(this.canvas.id==='scene')window.paintedScene=true;
      return transform.apply(this,args);
    };
    window.capitalFrames=[];
    window.requestAnimationFrame=callback=>raf(at=>{
      window.paintedScene=false;
      const start=performance.now();
      callback(at);
      if(window.paintedScene)window.capitalFrames.push({at,cpu:performance.now()-start});
    });
  });
  await page.goto(origin);
  await page.evaluate(async assets=>{
    const {SaveManager}=await import(assets+'map-save.js');
    const manager=new SaveManager(localStorage);
    manager.create(1,'taoist','主城效能驗收');
    manager.open(1).dismissTutorial();
  },assets);
  for(let run=0;run<3;run++){
    await page.goto(origin+'/play/capital-performance?run='+run+'#play-1');
    await page.locator('#region-name').filter({hasText:'潮汐港鎮'}).waitFor();
    await page.waitForFunction(()=>window.capitalFrames.length);
    for(const key of ['d','a']){
      await page.keyboard.down(key);await page.waitForTimeout(1500);await page.keyboard.up(key);
    }
    samples.push(await page.evaluate(()=>{
      const firstFrame=window.capitalFrames[0];
      const warm=window.capitalFrames.filter(frame=>frame.at>=firstFrame.at+1200).map(frame=>frame.cpu).sort((a,b)=>a-b);
      return {firstFrame:firstFrame.cpu,warmP95:warm[Math.ceil(warm.length*.95)-1],
        warmFrames:warm.length,lowPower:document.getElementById('render-low-power').checked,
        fps:Number(document.getElementById('render-fps-cap').value)};
    }));
  }
  writeFileSync(process.argv[2]??'../PANTHEON_CAPITAL_PERF_AFTER.json',JSON.stringify({samples,errors},null,2));
  console.log(JSON.stringify(samples));
  assert.deepEqual(errors,[]);
  assert.ok(samples.every(sample=>sample.warmFrames>=10&&sample.lowPower&&sample.fps===30));
  assert.ok(samples.every(sample=>sample.firstFrame<=150),'The capital first-frame CPU budget is 150 ms.');
}finally{await browser.close();}
