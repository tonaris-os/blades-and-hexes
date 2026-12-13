import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {heroRoles} from './map-hero-roles.js';
import {productionBrowser,seedCombatSlot} from './qa-production-browser.mjs';

function trackAtlas(){
  window.actorCels=[];
  window.jiangshiAtlases={wild:0,guard:0};
  window.taoistCelScales={owner:null,guard:null};
  window.spiritCels={imp:0,familiar:0};
  const fill=CanvasRenderingContext2D.prototype.fill;
  CanvasRenderingContext2D.prototype.fill=function(...args){
    if(this.canvas.id==='scene'&&this.fillStyle==='#e4d7c7')window.spiritCels.imp++;
    if(this.canvas.id==='scene'&&this.fillStyle==='#bbf8f5')window.spiritCels.familiar++;
    return fill.apply(this,args);
  };
  let sources;
  const draw=CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
    const w=image.naturalWidth??image.width,h=image.naturalHeight??image.height;
    if(args.length===8&&w===args[2]*8&&[args[3]*11,args[3]*3].includes(h)){
      sources??=new Map([...document.body.attributes].filter(attr=>attr.name.startsWith('data-hero-')&&attr.name.endsWith('-art'))
        .map(attr=>[attr.value.startsWith('data:')?attr.value:new URL(attr.value,location.href).href,attr.name.slice(10,-4)]));
      const id=sources.get(image.src);
      window.actorCels.push([this.canvas.id||this.canvas.parentElement?.id,id,args[0]/args[2],args[1]/args[3]]);
      if(window.actorCels.length>800)window.actorCels.shift();
      if(this.canvas.id==='scene'&&id==='taoist')window.taoistCelScales.owner=args[7]/112;
    }
    if(this.canvas.id==='scene'&&w===2080){
      if(image.src?.endsWith('/world-summoned-jiangshi.webp'))window.jiangshiAtlases.wild++;
      if(image.src?.endsWith('/world-taoist-jiangshi.webp')){
        window.jiangshiAtlases.guard++;
        window.taoistCelScales.guard=args[7]/96;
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
        await page.waitForFunction(({id,column,action})=>window.actorCels.some(([canvas,role,x,row])=>
          canvas==='hero-roster-preview'&&role===id&&x===column&&(action==='attack'?row===8:row===9)),
          {id:role.id,column:facing/8,action});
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
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.locator('#title-start').tap();
  await page.locator('#character-slots button').first().tap();
  for(const {id} of heroRoles){
    await page.locator('[data-class-id='+id+']').tap();
    await page.evaluate(()=>{window.actorCels.length=0;});
    await page.locator('#creation-skill').tap();
    const art=id==='alchemist'?'alchemist-transmute':id, frames=id==='alchemist'?[0,1]:[9,10];
    await page.waitForFunction(({art,frames})=>frames.every(frame=>window.actorCels.some(([place,role,,row])=>
      place==='creation-demo'&&role===art&&row===frame)),{art,frames});
    const rows=await page.evaluate(id=>window.actorCels.filter(([place,role])=>place==='creation-demo'&&role===id).map(([, , ,row])=>row),id);
    assert.ok(rows.every(row=>row===0||row>=7),id);
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto(origin);
  const tests=[
    {role:'taoist',name:'召喚測試',slot:1,skill:'taoist-cast-4',cast:'天師鎮魔・三清斬邪符'},
    {role:'mage',name:'冰晶測試',slot:2,skill:'mage-atk-1',cast:'一般攻擊魔法・貫穿光束',second:'mage-sup-6'},
    {role:'hexer',name:'毒霧測試',slot:3,skill:'hexer-cast-2',cast:'五毒瘴氣・腐屍毒霧',second:'hexer-cast-7',spirit:'imp'},
    {role:'samurai',name:'居合測試',slot:4,skill:'samurai-atk-6',cast:'居合奧義・雙龍斷界'},
  ];
  for(const test of tests){
    const hotbar=[test.skill,test.second].filter(Boolean);
    const training=Object.fromEntries(hotbar.map(id=>[id,{rank:1}]));
    await seedCombatSlot(page,assets,{...test,training,hotbar,level:test.second?22:5});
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
      assert.equal(starter,'一般攻擊魔法・貫穿光束');
      await page.locator('#combat-attack').tap();
    }
    if(test.role==='taoist'){
      await page.waitForFunction(()=>document.querySelector('#combat-mana').textContent.includes('下次召喚'));
      await page.waitForFunction(()=>document.querySelector('#combat-mana').textContent.includes('殭屍 1 / 6'),
        undefined,{timeout:12000});
    }else if(test.role==='samurai'){
      await page.waitForFunction(role=>window.actorCels.some(([canvas,id,,row])=>canvas==='scene'&&id===role&&row>=7),test.role);
      await page.waitForFunction(()=>document.querySelector('#combat-target-hp')?.value<1);
    }else{
      const target=page.locator('#combat-target');
      await target.waitFor();
      const [hud,foe]=await Promise.all([page.locator('.hero-hud').boundingBox(),target.boundingBox()]);
      assert.ok(hud.y+hud.height<=foe.y+1);
      await page.waitForFunction(id=>window.actorCels.some(([canvas,role])=>canvas==='scene'&&role===id),test.role);
    }
    if(test.spirit){
      const button=page.locator('[data-skill-slot="2"]');
      const label=test.spirit==='imp'?'巫靈替死・鬼影護盾':'大魔導・元素超載';
      assert.equal(await button.getAttribute('aria-label'),label);
      try{
        const cooling=()=>Number(document.querySelector('[data-skill-slot="2"] .skill-time').textContent)>0;
        for(let attempt=0;attempt<3&&!(await page.evaluate(cooling));attempt++){
          await page.locator('[data-skill-slot="2"][data-ready="true"]').tap();
          await page.waitForFunction(cooling,undefined,{timeout:1200}).catch(error=>{
            if(error.name!=='TimeoutError')throw error;
          });
        }
        assert.equal(await page.evaluate(cooling),true);
        await page.waitForFunction(kind=>window.spiritCels[kind]>0,test.spirit,{timeout:12000});
      }catch(error){
        const hud=await page.locator('#combat-log').textContent({timeout:1000}).catch(()=>null);
        throw Error(label+' did not paint in the live battle: '+JSON.stringify({hud,errors}),{cause:error});
      }
    }
  }
  const knightExposures=await page.evaluate(async assets=>{
    const [{paintHero},{getHeroRole},{buildBasicStrike},{ProceduralActionAnimator}]=await Promise.all(
      ['map-hero-art.js','map-hero-roles.js','map-basic-strike.js','map-procedural-action-animator.js'].map(file=>import(assets+file)));
    const knight=getHeroRole('knight'), animator=new ProceduralActionAnimator();
    const canvas=Object.assign(document.createElement('canvas'),{id:'knight-exposure',width:240,height:216});
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    const exposures=[];
    for(let col=0;col<8;col++)for(let side=0;side<4;side++){
      const angle=col*Math.PI/4, project=(x,y)=>[x,y];
      const strike=buildBasicStrike(knight,{passives:{}},{x:0,y:0},{x:Math.cos(angle)*32,y:Math.sin(angle)*32},0,0,side);
      for(const progress of [.18,.43,.69,.94]){
        const pose=animator.combatPose(progress*strike.ends,strike,project);
        ctx.clearRect(0,0,canvas.width,canvas.height);window.actorCels.length=0;
        paintHero(ctx,knight,120,158,{facing:col*8,action:'attack',combatPose:pose,marker:false,shadow:false});
        const draws=window.actorCels.filter(([canvas,id])=>canvas==='knight-exposure'&&id==='knight');
        const alpha=ctx.getImageData(0,0,canvas.width,canvas.height).data;
        let count=0, touchEdge=false;
        for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++)if(alpha[(y*canvas.width+x)*4+3]>6){
          count++;touchEdge||=x===0||y===0||x===canvas.width-1||y===canvas.height-1;
        }
        exposures.push({col,side,progress,draws,count,touchEdge});
      }
    }
    return exposures;
  },assets);
  assert.equal(knightExposures.length,128);
  for(const {col,side,progress,draws,count,touchEdge} of knightExposures){
    assert.equal(draws.length,side===3&&progress!==.94?2:1);
    assert.ok(draws.every(([, ,x,row])=>x===col&&row===draws[0][3]));
    assert.equal(draws[0][2],col);
    assert.ok([0,7,8].includes(draws[0][3]));
    if(progress===.94)assert.equal(draws[0][3],0);
    assert.ok(count>600&&!touchEdge);
  }
  console.log('Knight combat renders 128 guarded exposures across eight directions without overlapping shield cels.');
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
  const {scales,measurements}=await page.evaluate(async assets=>{
    const [{paintHero},{getHeroRole}]=await Promise.all(['map-hero-art.js','map-hero-roles.js'].map(file=>import(assets+file)));
    const canvas=Object.assign(document.createElement('canvas'),{width:160,height:122});
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    const height=(role,facing)=>{
      ctx.clearRect(0,0,160,122);
      paintHero(ctx,role,80,100,{facing,marker:false,shadow:false,reduced:true});
      const rgba=ctx.getImageData(0,0,160,122).data;
      let top=122,bottom=-1;
      for(let y=0;y<122;y++)for(let x=0;x<160;x++)if(rgba[(y*160+x)*4+3]>=128){
        top=Math.min(top,y);bottom=Math.max(bottom,y);break;
      }
      return {top,bottom,height:bottom-top+1};
    };
    return {scales:window.taoistCelScales,measurements:Array.from({length:8},(_,i)=>[
      height(getHeroRole('taoist'),i*8),height({id:'taoist-jiangshi'},i*8),
    ])};
  },assets);
  assert.ok(scales.owner>0&&Math.abs(scales.owner-scales.guard)<1e-9);
  for(const [owner,guard] of measurements){
    assert.ok(owner.height>=68&&guard.height>=68);
    assert.ok(Math.abs(owner.height-guard.height)<=4&&Math.abs(owner.bottom-guard.bottom)<=2,
      JSON.stringify({owner,guard}));
  }
  if(process.env.XUANCHAO_JIANGSHI_CAPTURE)await page.screenshot({path:process.env.XUANCHAO_JIANGSHI_CAPTURE});
  const heavy=await productionBrowser(mobile),heavyPage=heavy.page;
  try{
    await heavyPage.addInitScript(()=>{Math.random=()=>.09;});
    await heavyPage.addInitScript(trackAtlas);
    await heavyPage.goto(heavy.origin);
    const skill='greatsword-atk-2';
    await seedCombatSlot(heavyPage,heavy.assets,{role:'greatsword',name:'脈晶巨劍測試',training:{[skill]:{rank:1}},hotbar:[skill],reach:3});
    await heavyPage.goto(heavy.origin+'/play/actors#play-1');
    await heavyPage.locator('#combat-attack').waitFor();
    const start=await heavyPage.locator('#coordinates').textContent();
    const charge=heavyPage.locator('[data-skill-slot="1"]');
    assert.equal(await charge.getAttribute('aria-label'),'疾風迅雷・突進連斬');
    await charge.tap();
    await heavyPage.waitForFunction(from=>document.getElementById('coordinates').textContent!==from,start);
    await heavyPage.waitForFunction(()=>document.querySelector('#combat-target-hp')?.value<1);
    await seedCombatSlot(heavyPage,heavy.assets,{slot:2,role:'knight',name:'劍盾測試',level:5,reach:2});
    await heavyPage.goto(heavy.origin+'/play/knight#play-2');
    const attack=heavyPage.locator('#combat-attack');
    await attack.waitFor();
    await attack.tap();
    await heavyPage.waitForFunction(()=>window.actorCels.some(([place,role,,row])=>place==='scene'&&role==='knight'&&row===8));
    await heavyPage.waitForFunction(()=>document.querySelector('#combat-log')?.textContent.includes('盾護中線'));
    await heavyPage.locator('#hero-skill-open').evaluate(button=>button.click());
    await heavyPage.locator('#hero-skill-book [data-preview-basic]').tap();
    assert.equal(await heavyPage.locator('#skill-preview h3').textContent(),'聖殿劍盾・四式連擊');
    await heavyPage.waitForFunction(()=>document.querySelector('#skill-preview [role="status"]')?.textContent.includes('直接命中 4 次'));
    assert.deepEqual(heavy.errors,[]);
  }finally{await heavy.browser.close();}
  assert.deepEqual(errors,[]);
  console.log('All twelve creation signature demos use windup and release poses on a mobile viewport.');
  console.log('Twelve role-specific atlases render front and rear battle motions in the roster. Live timed passive summoning, starter basic attack, learned curse, Imp and elemental familiar verified.');
  console.log('Two adult-height Corpse Guards use a dedicated sprite sheet; all eight idle silhouettes share the Taoist scale and floor anchor.');
}finally{await browser.close();}
