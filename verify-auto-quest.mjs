import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {questApproaches,questArrivalRadius} from './map-auto-combat.js';
import {questArrivalAction,questGroups} from './map-quest-system.js';
import {MonsterTier,monsterTier} from './map-monster-tiers.js';
import {createCombat} from './map-combat.js';
import {createLayout} from './map-layout.js';
import {getRegion} from './map-world.js';
import {worldMapId} from './map-world-regions.js';
import {createPathSearch,pathSearchLimit} from './map-path.js';
import {questBoardingRule} from './map-transport-routes.js';
import {nearestQuestLanding} from './map-zone-manager.js';
const points=questApproaches({getCell:()=>({blocked:false})},{x:10,y:10},{x:0,y:0});
assert.ok(points.length&&points.every(p=>Math.hypot(p.x-10,p.y-10)<=questArrivalRadius));
assert.deepEqual(Object.keys(questGroups),['main','daily','side','weekly']);
assert.equal(questArrivalAction({event:'kill',route:{tier:MonsterTier.MAP_BOSS}}),'boss');
{
  const starter=getRegion(worldMapId(1)), layout=createLayout(starter), at=starter.spawn;
  const game=createCombat(starter,layout);
  // A fast zone transition can resume navigation before the first combat update.
  const mob=game.huntTarget(at,0,target=>monsterTier(target)===MonsterTier.NORMAL,at,Math.hypot(starter.width,starter.height));
  assert.ok(mob?.hp,'Starter hunt can select a live target before the first combat update');
  assert.equal(monsterTier(mob),MonsterTier.NORMAL);
}
assert.equal(questBoardingRule('core-harbor','pantheon-181',{level:24}),'permit');
assert.equal(questBoardingRule('pantheon-003','pantheon-181',{level:24}),'permit');
assert.equal(questBoardingRule('core-harbor','pantheon-181',{level:24,pass:true}),'');
assert.equal(questBoardingRule('core-harbor','pantheon-181',{level:25}),'');
assert.equal(questBoardingRule('pantheon-052','pantheon-003',{alignment:-1,level:60,pass:true}),'red');
assert.equal(questBoardingRule('core-bamboo','pantheon-003',{alignment:-1,level:1}),'');
assert.equal(questBoardingRule('pantheon-049','core-crypt',{alignment:-1,level:21}),'');
assert.equal(questBoardingRule('pantheon-099','core-lava',{level:24}),'');
const sample={id:'demo',width:30,height:30,arrivals:[{x:9,y:9},{x:10,y:11},{x:2,y:2}],portals:[{x:10,y:12,to:'elsewhere'}],spawn:{x:14,y:14}};
assert.deepEqual(nearestQuestLanding(sample,{getCell:(x,y)=>({blocked:x===9&&y===9})},{x:10,y:10},at=>at.y!==11),{x:10,y:12});
{
  const size=85,layout={getCell:(x,y)=>({blocked:x<0||y<0||x>=size||y>=size||x===size-5&&y<size-1})};
  const search=limit=>{const p=createPathSearch(layout,{x:1,y:1},{x:size-3,y:1},()=>true,limit);
    p.advance(pathSearchLimit+1,Infinity,()=>0);return p;};
  assert.equal(search(4500).capped,true);
  assert.equal(search(pathSearchLimit).result.length,168);
}

const {chromium}=createRequire(import.meta.url)(process.env.XUANCHAO_PLAYWRIGHT??'C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright');
let browser;
try {
  browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  const page=await browser.newPage({viewport:{width:1280,height:900}}), errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
  await page.route('http://game.test/**',async route=>{try{const path=decodeURIComponent(new URL(route.request().url()).pathname).replace(/^\//,'')||'index.html';let body=await readFile(path);if(path==='map-preview.js')body=body.toString()+'\nexport {combat as testCombat,player as testPosition,gameClock as testClock,loot as testLoot,regionTransit as testTransit,region as testRegion,slotSession as testSession};';await route.fulfill({body,contentType:path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':path.endsWith('.html')?'text/html':'application/octet-stream'});}catch{await route.fulfill({status:404});}});
  await page.goto('http://game.test/index.html');
  await page.locator('#title-start').click();
  await page.locator('[data-slot="1"] .slot-card').click();
  await page.locator('#creation-classes [data-class-id=taoist]').click();
  await page.locator('#creation-name').fill('任務測試');
  await page.locator('#create-character-form button[type=submit]').click();
  await page.waitForFunction(async()=>{
    const state=await import('./map-preview.js');
    return state.testRegion?.id==='core-harbor'&&state.testSession?.data.currentHP>0&&!state.testTransit;
  });
  await page.locator('#quest-open').waitFor({state:'visible'});
  await page.locator('#quest-open').click();
  assert.equal(await page.locator('[data-quest-tab]').count(),4);
  await page.locator('[data-quest="main/campaign-001"]').getByRole('button',{name:'自動前往',exact:true}).click();
  await page.locator('#auto-navigation:not([hidden])').waitFor({timeout:10000}).catch(async error=>{
    console.error(await page.evaluate(()=>({journal:document.getElementById('quest-journal').open,nodes:Object.fromEntries(['hint','auto-navigation','quest-tracker','region-name','smart-guide'].map(id=>[id,{text:document.getElementById(id)?.innerText,hidden:document.getElementById(id)?.hidden}]))})));
    throw error;
  });
  assert.match(await page.locator('#auto-navigation [role=status]').getAttribute('title'),/任務/);
  await page.keyboard.press('Escape');
  await page.locator('#auto-navigation').waitFor({state:'hidden'});
  if(process.env.XUANCHAO_QUEST_ARRIVAL==='1'){
    await page.locator('#quest-tracker-action').click();
    await page.waitForFunction(()=>document.querySelector('#region-name').textContent.includes('河童渡口'),
      undefined,{timeout:90000});
    await page.waitForFunction(()=>document.querySelector('#combat-auto').getAttribute('aria-pressed')==='true',
      undefined,{timeout:45000});
    const credited=await page.evaluate(async()=>{
      const [{testLoot},{numberedCampaign}]=await Promise.all([import('./map-preview.js'),import('./map-campaign.js')]);
      const quest=numberedCampaign[0],step=quest.steps[0],before=testLoot.wallet;
      const remaining=step.count-testLoot.quests('main').current.campaign.marks[0];
      for(let i=0;i<remaining;i++)testLoot.recordBountyKill({id:step.match.species+'-ecology-0-'+i,tier:step.match.tier},quest.zone);
      return {next:testLoot.quests('main').current.campaign.next,gold:testLoot.wallet-before,reward:quest.reward.gold};
    });
    assert.deepEqual(credited,{next:2,gold:credited.reward,reward:credited.reward});
    await page.waitForFunction(()=>document.querySelector('#region-name').textContent.startsWith('002 '),
      undefined,{timeout:20000});
    await page.waitForFunction(()=>document.querySelector('#combat-auto').getAttribute('aria-pressed')==='true',
      undefined,{timeout:20000});
    await page.keyboard.press('Escape');
  }
  const start=await page.evaluate(async()=>{
    const [{SaveManager},{mainTown,getRegion},{createLayout},{createMonsterPopulation},{heroXpAt,xpCurveVersion},{questRows,cleanQuestState}]=
      await Promise.all(['map-save.js','map-world.js','map-layout.js','map-monsters.js','map-hero-progression.js','map-quest-system.js'].map(file=>import('./'+file)));
    const saves=new SaveManager(localStorage),target=getRegion('pantheon-003');
    const species=createMonsterPopulation(target,createLayout(target)).entry.find(mob=>mob.id==='exp-elite-3-tengu');
    const ship=createLayout(mainTown).facilities.find(facility=>facility.kind==='ship');
    const asQuest=(slot,questState,point,level)=>{
      saves.create(slot,'samurai','任務傳送驗收 '+slot);
      const session=saves.open(slot);
      session.bind(()=>({currentZoneId:mainTown.id,gridX:point.x,gridY:point.y}));
      session.storage.setItem('xuanchao-role-progress-v1-samurai',JSON.stringify({xp:heroXpAt(level),xpCurveVersion}));
      session.storage.setItem('xuanchao-adventure-loot-v1',JSON.stringify({wallet:500,bag:[{id:'return_scroll',quantity:2,rarity:'common',level:1}],questState}));
      session.dismissTutorial();
    };
    const moment=Date.parse('2026-12-08T12:00:00.000Z');
    const escortAt=Array.from({length:30},(_,i)=>moment+i*86400000).find(time=>
      questRows(cleanQuestState(null,time,18),'daily',{level:18}).find(row=>row.id==='commission').steps[0].event==='escort');
    const escort=cleanQuestState(null,escortAt,18);
    escort.daily.rows.commission={count:0,claimed:false};escort.tracked='daily/commission';
    asQuest(2,{campaign:{next:11},seen:['echo-3'],sides:{'echo-3':{count:0,claimed:false}},tracked:'side/echo-3'},mainTown.spawn,5);
    asQuest(3,{main:{first:2,next:2},tracked:'main/crossing'},ship.approach,18);
    // The daily reset will select the fixed escort day when this slot is first written.
    const escortSaves=new SaveManager(localStorage,{now:()=>escortAt});
    escortSaves.create(4,'samurai','護送驗收');
    const escortSession=escortSaves.open(4);
    escortSession.bind(()=>({currentZoneId:mainTown.id,gridX:ship.approach.x,gridY:ship.approach.y}));
    escortSession.storage.setItem('xuanchao-role-progress-v1-samurai',JSON.stringify({xp:heroXpAt(18),xpCurveVersion}));
    escortSession.storage.setItem('xuanchao-adventure-loot-v1',JSON.stringify({wallet:500,bag:[],questState:escort}));
    escortSession.dismissTutorial();
    const layout=createLayout(target);
    const expected=[...target.arrivals,...target.portals,target.spawn].filter(p=>!layout.getCell(p.x,p.y).blocked)
      .sort((a,b)=>Math.hypot(a.x-species.x,a.y-species.y)-Math.hypot(b.x-species.x,b.y-species.y))[0];
    return {source:mainTown.name,destination:target.name,monster:species?.name,escortAt,landing:{x:expected.x,y:expected.y}};
  });
  assert.equal(start.monster,'天狗劍豪');
  await page.goto('http://game.test/index.html?case=tengu#play-2');
  await page.locator('#quest-tracker-action').filter({hasText:'天狗劍豪'}).waitFor();
  await page.locator('#quest-open').click();
  assert.match(await page.locator('.campaign-summary h3').textContent(),/第 2 章.*011 \/ 200/);
  await page.locator('#quest-campaign-chapter').selectOption('1');
  assert.match(await page.locator('.campaign-chapter-status').textContent(),/10 \/ 10/);
  await page.locator('[data-quest="main/campaign-010"]').waitFor();
  await page.evaluate(()=>document.getElementById('quest-journal').close());
  await page.evaluate(async()=>{
    const scene=await import('./map-preview.js');
    const zone=document.getElementById('region-name');
    window.questVisited=[zone.textContent];
    new MutationObserver(()=>{
      window.questVisited.push(zone.textContent);
      if(!window.questLanded&&scene.testCombat){
        const {arrivalProtectedUntil,immuneUntil}=scene.testCombat.player;
        window.questLanded={position:{...scene.testPosition},arrivalProtectedUntil,immuneUntil,remaining:arrivalProtectedUntil-scene.testClock.now()};
      }
    }).observe(zone,{childList:true});
  });
  await page.locator('#quest-tracker-action').click();
  await page.waitForFunction(name=>document.getElementById('region-name').textContent===name,start.destination,{timeout:4000});
  const landing=await page.evaluate(()=>window.questLanded);
  assert.deepEqual(landing.position,start.landing);
  assert.equal(landing.immuneUntil,landing.arrivalProtectedUntil);
  assert.ok(landing.remaining>=1500&&landing.remaining<=2000,JSON.stringify(landing));
  await page.waitForFunction(monster=>document.getElementById('combat-auto').getAttribute('aria-pressed')==='true'&&
    document.getElementById('combat-target-name').textContent.includes(monster),start.monster,{timeout:55000}).catch(async error=>{
      const state=await page.evaluate(()=>({maps:window.questVisited,dialog:document.querySelector('dialog[open]')?.id,
        info:Object.fromEntries(['region-name','coordinates','hint','combat-log','combat-target-name','quest-tracker-action','auto-navigation'].map(id=>[id,document.getElementById(id)?.textContent])),
        save:JSON.parse(localStorage.getItem('xuanchao-save-slot-v2:2'))?.currentHP}));
      throw Error('Tengu navigation did not reach AUTO: '+JSON.stringify(state),{cause:error});
    });
  assert.deepEqual(await page.evaluate(()=>[...new Set(window.questVisited)]),[start.source,start.destination]);
  const direct=await page.evaluate(()=>JSON.parse(localStorage.getItem('xuanchao-save-slot-v2:2')));
  assert.equal(direct.currentZoneId,'pantheon-003');
  assert.equal(direct.gold,500);
  assert.equal(direct.inventoryItems.find(item=>item.id==='return_scroll').quantity,2);
  for(const [slot,time,name,kind] of [[3,Date.parse('2026-12-08T12:00:00.000Z'),'遠洋三桅帆船','arrive'],[4,start.escortAt,'護送馬車或帆船','escort']]){
    await page.clock.setFixedTime(new Date(time));
    await page.goto('http://game.test/index.html?case='+kind+'#play-'+slot);
    await page.locator('#quest-tracker-action').filter({hasText:name}).waitFor();
    await page.locator('#quest-tracker-action').click();
    await page.waitForFunction(()=>document.getElementById('region-name').textContent==='遠洋三桅帆船',undefined,{timeout:20000});
    assert.ok(await page.locator('#carriage-hud-title').isVisible());
  }
  assert.deepEqual(errors,[]);
  console.log('Verified quest cancellation, travel gates, 12000-node detour, nearest free landing in pantheon-003 with two seconds of protection, Tengu AUTO, and physical arrival/escort boarding.');
} finally {await browser?.close();}
