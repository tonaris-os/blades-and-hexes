import assert from 'node:assert/strict';
import { productionBrowser } from './qa-production-browser.mjs';

const {browser,page,assets,origin,errors}=await productionBrowser({
  viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,
});
try {
  await page.goto(origin);
  const pixels=await page.evaluate(async assets=>{
    const {ScenePostProcessing,isWaterSurface,shorelineEdges,paintDirectionalShadow,
      setEnvironmentLight,paintSunlitSprite}=await import(assets+'map-post-processing.js');
    const {paintVolumeShafts,paintDappledCanopies,paintEnvironmentalBounce}=await import(assets+'map-biome-light.js');
    const {paintSceneShadow}=await import(assets+'map-scene-sprites.js');
    const buffer=document.createElement('canvas');buffer.width=buffer.height=180;
    const c=buffer.getContext('2d',{willReadFrequently:true}),post=new ScenePostProcessing();
    const start=mode=>{c.fillStyle='#282d36';c.fillRect(0,0,180,180);post.begin({w:180,h:180,quality:2,visualTime:720,...mode});};
    const pixel=(x,y)=>[...c.getImageData(x,y,1,1).data.slice(0,3)];
    start();
    const baseline=pixel(90,90);
    post.emit(90,90,31,'#ffd79a',.95);post.paintBloom(c);
    const bloom=pixel(100,90);
    const untouched=pixel(10,10);
    start();
    post.water(90,87,91,false);
    post.paintWater(c,1,'east');
    const waterBefore=pixel(90,93);
    post.paintReflections(c,()=>post.reflect(c,90,67,layer=>{
      layer.fillStyle='#fafbff';layer.fillRect(-44,-73,88,73);
    }));
    const waterAfter=pixel(90,93),dry=pixel(66,94),aboveFeet=pixel(90,62);
    start();
    paintSceneShadow(c,90,90,68);
    const shadow={core:pixel(90,91),rim:pixel(114,91),outside:pixel(135,91)};
    const grade=(block,daylight,rageColor)=>{
      start();post.paintGrade(c,{block,daylight,rageColor,rageStrength:1});return pixel(4,4);
    };
    const grades=['east','europe','america','abyss'].map(block=>grade(block,.82));
    const darkness=grade('abyss',.1),hit=grade('abyss',.1,'#ff5146');
    function channelSum(){
      const data=c.getImageData(0,0,180,180).data;
      const sum=[0,0,0];for(let i=0;i<data.length;i+=4)for(let j=0;j<3;j++)sum[j]+=data[i+j];
      return sum;
    }
    start();
    const plain=channelSum();
    paintVolumeShafts(c,721,{w:180,h:180,camera:{x:0,y:0}},1,'east',2,'forest');
    const rays=channelSum();
    start();
    paintVolumeShafts(c,721,{w:180,h:180,camera:{x:0,y:0}},0,'abyss',2,'temple');
    const underworld=channelSum();
    start();
    paintDappledCanopies(c,[{sx:72,sy:92,width:80,seed:37}],720,1,'east');
    const canopy=channelSum();
    start();
    paintDirectionalShadow(c,70,90,51,100,1);
    const castShadow=[pixel(61,90),pixel(100,99),pixel(140,95)];
    start();
    paintEnvironmentalBounce(c,[{sx:90,sy:90,kind:'crystal'}],.6,2);
    const bounce=pixel(90,88);
    const stoneCanvas=document.createElement('canvas');
    stoneCanvas.width=stoneCanvas.height=40;
    const paint=stoneCanvas.getContext('2d');paint.fillStyle='#626367';paint.fillRect(5,5,30,33);
    start();
    setEnvironmentLight(c,1);
    paintSunlitSprite(c,stoneCanvas,0,0,40,40,70,70,40,40);
    const lit=[pixel(75,80),pixel(85,85),pixel(74,80),pixel(102,103)];
    setEnvironmentLight(c,0);
    const shoreline=shorelineEdges({getCell(x,y){
      return {terrain:y<0?'grass':x>0?'plaza':'water',bridge:x<0?'x':null};
    }},0,0);
    start();post.water(90,90,177,true,0);post.paintWater(c,1,'east');const calm=channelSum();
    start();post.water(90,90,177,true,shoreline);post.paintWater(c,1,'east');const foam=channelSum();
    function disabled(mode){
      start(mode);post.water(90,90,7,false);post.paintWater(c,1,'east');
      post.paintReflections(c,()=>{throw Error('Disabled reflection pass ran');});
      post.emit(90,90,32,'#ffb244',1);post.paintBloom(c);
      post.paintGrade(c,{daylight:0,block:'abyss',hit:1,boss:1});
      return pixel(90,90);
    }
    return {baseline,bloom,untouched,waterBefore,waterAfter,dry,aboveFeet,shadow,grades,darkness,hit,
      plain,rays,underworld,canopy,castShadow,bounce,lit,shoreline,calm,foam,
      low:disabled({lowPower:true}),quiet:disabled({quiet:true}),
      wet:[isWaterSurface({terrain:'water'}),isWaterSurface({terrain:'forest',shallow:true}),isWaterSurface({terrain:'water',bridge:'x'})]};
  },assets);

  assert.ok(pixels.bloom[0]>pixels.baseline[0]+20);
  assert.deepEqual(pixels.untouched,pixels.baseline);
  assert.ok(pixels.waterAfter[0]>pixels.waterBefore[0]+16);
  assert.deepEqual(pixels.dry,pixels.baseline);
  assert.deepEqual(pixels.aboveFeet,pixels.baseline);
  assert.ok(pixels.shadow.core[0]<pixels.shadow.rim[0]&&pixels.shadow.rim[0]<pixels.shadow.outside[0]);
  assert.equal(new Set(pixels.grades.map(String)).size,4);
  assert.ok(pixels.hit[0]>pixels.darkness[0]);
  assert.deepEqual(pixels.low,pixels.baseline);
  assert.deepEqual(pixels.quiet,pixels.baseline);
  assert.deepEqual(pixels.wet,[true,true,false]);
  assert.ok(pixels.rays[0]>pixels.plain[0]+1000);
  assert.ok(pixels.underworld[2]>pixels.plain[2]+1000);
  assert.ok(pixels.canopy[0]<pixels.plain[0]-1000);
  assert.ok(pixels.castShadow[1][0]<pixels.castShadow[0][0]);
  assert.deepEqual(pixels.castShadow[2],pixels.baseline);
  assert.ok(pixels.bounce[2]-pixels.baseline[2]>pixels.bounce[0]-pixels.baseline[0]);
  assert.ok(pixels.lit[0][0]>pixels.lit[1][0]);
  assert.deepEqual(pixels.lit[2],pixels.baseline);
  assert.ok(pixels.lit[3][0]<pixels.lit[1][0]);
  assert.equal(pixels.shoreline,3);
  assert.ok(pixels.foam[0]>pixels.calm[0]);

  const zone=await page.evaluate(async assets=>{
    const [{SaveManager},{getRegion},{createLayout}]=await Promise.all(
      ['map-save.js','map-world.js','map-layout.js'].map(file=>import(assets+file)));
    const saves=new SaveManager(localStorage);
    saves.create(1,'knight','Post Processing');
    const session=saves.open(1),map=getRegion('core-bamboo'),board=createLayout(map);
    const [from,to]=board.walks[0];
    const at={x:Math.round((from.x+to.x)/2),y:from.y};
    session.bind(()=>({currentZoneId:map.id,gridX:at.x,gridY:at.y}));
    session.dismissTutorial();
    return map.name;
  },assets);
  await page.goto(origin+'/play/lighting#play-1');
  await page.waitForFunction(name=>document.querySelector('#region-name')?.textContent===name,zone);
  await page.evaluate(async assets=>{
    const {ScenePostProcessing}=await import(assets+'map-post-processing.js');
    const proto=ScenePostProcessing.prototype, begin=proto.begin, water=proto.water;
    globalThis.cinematicSample={};
    proto.begin=function(settings){
      begin.call(this,settings);
      globalThis.cinematicSample={enabled:this.active,quiet:settings.quiet,water:0};
    };
    proto.water=function(...args){
      globalThis.cinematicSample.water++;
      water.apply(this,args);
    };
  },assets);
  await page.waitForFunction(()=>globalThis.cinematicSample.enabled===false&&globalThis.cinematicSample.water===0);
  const glass=()=>page.locator('.hero-hud').evaluate(node=>getComputedStyle(node).backdropFilter);
  assert.equal(await glass(),'none');
  await page.locator('#hud-drawer-toggle').tap();
  await page.locator('#hud-settings-open').tap();
  await page.locator('#render-low-power').uncheck();
  await page.locator('#hud-settings form button').first().tap();
  await page.waitForFunction(()=>globalThis.cinematicSample.enabled&&globalThis.cinematicSample.water>0);
  assert.equal(await glass(),'blur(8px)');
  await page.locator('#power-idle-open').tap();
  await page.waitForFunction(()=>globalThis.cinematicSample.quiet&&!globalThis.cinematicSample.enabled&&globalThis.cinematicSample.water===0);
  assert.equal(await glass(),'none');
  assert.deepEqual(errors,[]);
  console.log('Bloom, water reflections and foam, sunlit sprite contours, directed shadows, canopy patches, tinted shafts, glass and both live power switches verified.');
} finally {
  await browser.close();
}

