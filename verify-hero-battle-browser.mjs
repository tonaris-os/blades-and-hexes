import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {heroRoles} from './map-hero-roles.js';
import {productionBrowser,seedCombatSlot} from './qa-production-browser.mjs';

function trackAtlas(){
  window.actorCels=[];
  window.jiangshiAtlases={wild:0,guard:0};
  const draw=CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
    const w=image.naturalWidth,h=image.naturalHeight;
    if(args.length===8&&(((w===864&&h===1232||w===1152&&h===112)&&args[2]===144&&args[3]===112)||
        (w===2080&&h===384&&args[2]===104&&args[3]===96))){
      window.actorCels.push([this.canvas.id,w,args[0],args[1]]);
      if(window.actorCels.length>800)window.actorCels.shift();
      if(this.canvas.id==='scene'&&w===2080){
        if(image.src?.endsWith('/world-summoned-jiangshi.webp'))window.jiangshiAtlases.wild++;
        if(image.src?.endsWith('/world-taoist-jiangshi.webp'))window.jiangshiAtlases.guard++;
      }
    }
    return draw.call(this,image,...args);
  };
}

const mobile={viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'};
const {chromium}=createRequire(import.meta.url)(process.env.XUANCHAO_PLAYWRIGHT??
  'C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright');
const rosterBrowser=await chromium.launch({executablePath:process.env.XUANCHAO_CHROME??'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{
  const page=await rosterBrowser.newPage(mobile),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(trackAtlas);
  await page.goto(new URL('./玄潮群島-十一職成長試玩.html',import.meta.url).href,{timeout:45000});
  await page.locator('#hero-roster-enter').waitFor();
  const mode=page.locator('#hero-preview-motion');
  for(const role of heroRoles){
    await page.locator('[data-role='+role.id+']').tap();
    for(const facing of [8,56]){
      await page.locator('#hero-facing').fill(String(facing));
      for(const action of ['attack','skill']){
        await page.evaluate(()=>{window.actorCels.length=0;});
        await mode.selectOption(action);
        const expected=role.id==='samurai'?[1152,0,facing/8]:[864,role.row,facing>32?5:2];
        await page.waitForFunction(([atlas,row,column])=>window.actorCels.some(([canvas,width,sx,sy])=>
          canvas==='hero-roster-preview'&&width===atlas&&sx===column*144&&sy===row*112),expected);
      }
    }
  }
  assert.deepEqual(errors,[]);
}finally{await rosterBrowser.close();}

const {browser,page,origin,assets,errors}=await productionBrowser(mobile);
try{
  await page.addInitScript(()=>{Math.random=()=>.09;});
  await page.addInitScript(trackAtlas);
  await page.goto(origin);
  const tests=[
    {role:'taoist',name:'召喚測試',slot:1,skill:'taoist-cast-4',cast:'天師鎮魔・三清斬邪符'},
    {role:'mage',name:'冰晶測試',slot:2,cast:null},
    {role:'hexer',name:'毒霧測試',slot:3,skill:'hexer-cast-2',cast:'五毒瘴氣・腐屍毒霧'},
    {role:'samurai',name:'居合測試',slot:4,skill:'samurai-cast-2',cast:'神速居合・一閃'},
  ];
  for(const test of tests){
    const learned=test.skill?{training:{[test.skill]:{rank:1}},hotbar:[test.skill]}:{};
    await seedCombatSlot(page,assets,{...test,...learned});
    await page.goto(origin+'/play/actors?slot='+test.slot+'#play-'+test.slot);
    await page.locator('#combat-attack').waitFor();
    assert.equal(await page.locator('#hero-nameplate').textContent(),test.name);
    if(test.cast){
      const button=page.locator('[data-skill-slot="1"]');
      assert.equal(await button.getAttribute('aria-label'),test.cast);
      await button.tap();
      await page.waitForFunction(()=>Number(document.querySelector('[data-skill-slot="1"] .skill-time').textContent)>0);
    }else{
      const starter=await page.locator('[data-skill-slot="1"]').getAttribute('aria-label');
      assert.equal(starter,'極寒冰槍・碎晶貫穿');
      await page.locator('#combat-attack').tap();
    }
    if(test.role==='taoist'){
      await page.waitForFunction(()=>document.querySelector('#combat-mana').textContent.includes('下次召喚'));
      await page.waitForFunction(()=>document.querySelector('#combat-mana').textContent.includes('殭屍 1 / 6'),
        undefined,{timeout:12000});
    }else if(test.role==='samurai'){
      await page.waitForFunction(()=>window.actorCels.some(([canvas,width])=>canvas==='scene'&&width===1152));
      await page.waitForFunction(()=>document.querySelector('#combat-target-hp')?.value<1);
    }else{
      const target=page.locator('#combat-target');
      await target.waitFor();
      const [hud,foe]=await Promise.all([page.locator('.hero-hud').boundingBox(),target.boundingBox()]);
      assert.ok(hud.y+hud.height<=foe.y+1);
      await page.waitForFunction(row=>window.actorCels.some(([canvas,width,x,y])=>
        canvas==='scene'&&width===864&&x%432===288&&y===row*112),heroRoles.find(role=>role.id===test.role).row);
    }
  }
  const whiteJiangshiMap=await page.evaluate(async assets=>{
    const [{SaveManager},{getRegion},{createLayout},{createMonsterPopulation},{traceWalkable},{worldMapId}]=await Promise.all(
      ['map-save.js','map-world.js','map-layout.js','map-monsters.js','map-path.js','map-world-regions.js'].map(file=>import(assets+file)));
    for(const number of [1,2,3]){
      const zone=getRegion(worldMapId(number)),layout=createLayout(zone);
      const enemies=createMonsterPopulation(zone,layout).entry.filter(mob=>mob.name==='湘西白毛殭屍');
      for(const enemy of enemies){
        const at=[[3,0],[-3,0],[0,3],[0,-3]].map(([dx,dy])=>({x:enemy.x+dx,y:enemy.y+dy}))
          .find(at=>!layout.isSafeArea(at.x,at.y)&&traceWalkable(layout,at,enemy));
        if(!at)continue;
        const saves=new SaveManager(localStorage);
        const session=saves.open(1);
        session.bind(()=>({currentZoneId:zone.id,gridX:at.x,gridY:at.y}));
        session.dismissTutorial();
        return zone.id;
      }
    }
    throw Error('Could not place a Taoist next to an actual Xiangxi jiangshi spawn.');
  },assets);
  await page.goto(origin+'/play/jiangshi?zone='+whiteJiangshiMap+'#play-1');
  await page.waitForFunction(()=>document.querySelector('#combat-mana')?.textContent.includes('殭屍 2 / 6'),
    null,{timeout:18000});
  await page.evaluate(()=>{window.jiangshiAtlases={wild:0,guard:0};});
  await page.waitForFunction(()=>window.jiangshiAtlases.wild>0&&window.jiangshiAtlases.guard>=2);
  if(process.env.XUANCHAO_JIANGSHI_CAPTURE)await page.screenshot({path:process.env.XUANCHAO_JIANGSHI_CAPTURE});
  assert.deepEqual(errors,[]);
  console.log('Eleven roles render front and rear attack and skill cels, including the dedicated Sengoku atlas. Live timed passive summoning, starter basic attack and learned curse verified.');
  console.log('Two Purple-Gold Corpse Guards and Xiangxi white-haired jiangshi use distinct sprite sheets in the same battle scene.');
}finally{await browser.close();}
