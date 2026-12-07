import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {heroRoles} from './map-hero-roles.js';
import {getRegion} from './map-world.js';

const bundled='C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright';
const {chromium}=createRequire(import.meta.url)(process.env.XUANCHAO_PLAYWRIGHT??bundled);
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-precise-memory-info']});
const preview=new URL('./玄潮群島-角色大廳試玩.html',import.meta.url).href;
const errorList=[];
const mobile=async width=>{
  const page=await browser.newPage({viewport:width,isMobile:true,hasTouch:true});
  page.on('pageerror',error=>errorList.push(error.message));
  return page;
};
const readAudio=page=>page.evaluate(async()=> (await import('@xuanchao/map-procedural-audio.js')).gameAudio.diagnostics());
const waitText=(page,id,value,timeout=8000)=>page.waitForFunction(({id,value})=>
  document.getElementById(id)?.textContent.includes(value),{id,value},{timeout});
async function layout(page){
  return page.evaluate(()=>{
    const game=document.querySelector('.game');
    const interactive='.hud-tools button, #minimap-toggle, [data-skill-slot], [data-auto-slot], .combat-actions button, .hud-navigation summary';
    const selectors=interactive+', .hero-hud, #encounter-hud, #new-player-guide, .field-messages, .game-shortcuts, #hero-joystick';
    const controls=[...new Set(game.querySelectorAll(selectors))].filter(node=>{
      const style=getComputedStyle(node), rect=node.getBoundingClientRect();
      return style.visibility!=='hidden'&&rect.width>1&&rect.height>1;
    });
    const label=node=>node.id||node.dataset.autoSlot&&'lock'+node.dataset.autoSlot||node.dataset.skillSlot&&'skill'+node.dataset.skillSlot||node.className;
    const pairs=[];
    for(const [i,a] of controls.entries())for(const b of controls.slice(i+1)){
      if(a.contains(b)||b.contains(a)||!a.matches(interactive)&&!b.matches(interactive))continue;
      const x=a.getBoundingClientRect(),y=b.getBoundingClientRect();
      const width=Math.min(x.right,y.right)-Math.max(x.left,y.left);
      const height=Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top);
      if(width>1&&height>1)pairs.push([label(a),label(b),Math.round(width),Math.round(height)]);
    }
    return {pairs,screen:[innerWidth,innerHeight],overflow:document.documentElement.scrollWidth>innerWidth};
  });
}
try{
  const page=await mobile({width:390,height:844});
  await page.goto(preview);await page.locator('#title-start').waitFor();
  // The title screen does not initialize a game scene until entering a character.
  await page.locator('#title-start').tap();
  await page.locator('[data-slot="1"] .slot-card').tap();
  for(const role of heroRoles){
    await page.locator('#creation-classes [data-class-id="'+role.id+'"]').tap();
    assert.equal(await page.locator('#creation-role-name').textContent(),role.name);
  }
  await page.locator('#creation-classes [data-class-id=taoist]').tap();
  await page.locator('#creation-name').fill('潮岬試聲');
  await page.locator('#create-character-form button[type=submit]').tap();
  await waitText(page,'new-player-count','1 / 5');
  await waitText(page,'region-name','潮汐港鎮');
  assert.equal((await readAudio(page)).state,'locked');
  await page.locator('#new-player-action').tap();
  await waitText(page,'new-player-count','2 / 5');
  await page.waitForFunction(async()=> (await import('@xuanchao/map-procedural-audio.js')).gameAudio.diagnostics().state==='running');
  const client=await page.context().newCDPSession(page);
  const touch=(type,x,y)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:0}]});
  await touch('touchStart',85,456);await touch('touchMove',119,418);
  await waitText(page,'new-player-count','3 / 5');await touch('touchEnd');
  await page.locator('#new-player-action').tap();
  await page.locator('#loot-dialog[open]').waitFor();
  await waitText(page,'new-player-count','4 / 5');
  await page.locator('#loot-dialog header button').first().tap();
  await page.locator('#new-player-action').tap();
  await waitText(page,'region-name','青苔淺灘',40000);
  await waitText(page,'new-player-count','5 / 5');
  await page.locator('#new-player-action').tap();
  await page.locator('#combat-attack').tap();
  await page.locator('#new-player-guide').waitFor({state:'hidden',timeout:25000});
  const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('xuanchao-save-slot-v2:1')));
  assert.equal((await stored()).tutorialStep,5);
  assert.equal((await stored()).tutorialSeen,true);
  if(await page.locator('#combat-attack').getAttribute('aria-pressed')==='true')await page.locator('#combat-attack').tap();
  const nav=await layout(page);assert.deepEqual(nav.pairs,[],JSON.stringify(nav));assert.equal(nav.overflow,false);

  const panel=page.locator('#hud-settings');
  await page.locator('#hud-settings-open').tap();
  await panel.locator('#audio-bgm').evaluate(input=>{input.value='27';for(const type of ['input','change'])input.dispatchEvent(new Event(type,{bubbles:true}));});
  await panel.locator('#audio-sfx').evaluate(input=>{input.value='0';for(const type of ['input','change'])input.dispatchEvent(new Event(type,{bubbles:true}));});
  await panel.locator('#audio-bgm-mute').check();
  assert.deepEqual((await stored()).audioSettings,{bgm:.27,sfx:0,bgmMuted:true,sfxMuted:false});
  assert.deepEqual(({tracks:0,scheduler:false}),(({tracks,scheduler})=>({tracks,scheduler}))(await readAudio(page)));
  await page.reload();
  await page.locator('#title-start').tap();
  await page.locator('[data-slot="1"] .slot-card').tap();
  await waitText(page,'region-name','青苔淺灘',12000);
  await page.locator('#hud-settings-open').tap();
  assert.equal(await panel.locator('#audio-bgm').inputValue(),'27');
  assert.equal(await panel.locator('#audio-sfx').inputValue(),'0');
  assert.equal(await panel.locator('#audio-bgm-mute').isChecked(),true);
  await panel.locator('header button').tap();

  for(const wide of [{width:320,height:568},{width:430,height:932},{width:844,height:390}]){
    await page.setViewportSize(wide);await page.waitForTimeout(170);
    const ranges=await layout(page);
    assert.deepEqual(ranges.pairs,[],JSON.stringify(ranges));assert.equal(ranges.overflow,false);
  }
  await page.setViewportSize({width:320,height:568});
  const dialogs=[['loot-open','loot-dialog'],['gear-open','character-equipment'],['tome-open','tome-library']];
  for(const [opener,id] of dialogs){
    await page.locator('#'+opener).tap();const dialog=page.locator('#'+id+'[open]');await dialog.waitFor();
    assert.ok(await dialog.evaluate(node=>node.getBoundingClientRect().height<innerHeight&&getComputedStyle(node).overflowY==='auto'));
    await dialog.locator('header button').first().tap();
    await dialog.waitFor({state:'hidden'});
  }

  const harbor=await mobile({width:320,height:568});
  await harbor.goto(preview);
  const town=getRegion('core-harbor');
  await harbor.evaluate(({spawn})=>{
    localStorage.setItem('xuanchao-save-slot-v2:2',JSON.stringify({saveVersion:7,classId:'knight',characterName:'潮汐',
      tutorialSeen:true,currentZoneId:'core-harbor',gridX:spawn.x,gridY:spawn.y}));
    location.hash='play-2';
  },town);
  await harbor.reload();await waitText(harbor,'region-name','潮汐港鎮');
  const townDialogs=[['research-open','research-lab'],['auction-open','auction-dialog']];
  for(const [opener,id] of townDialogs){
    await harbor.locator('#'+opener).tap();
    const dialog=harbor.locator('#'+id+'[open]');await dialog.waitFor();
    assert.ok(await dialog.evaluate(node=>node.getBoundingClientRect().height<innerHeight&&getComputedStyle(node).overflowY==='auto'));
    const close=dialog.locator('header button').first();
    assert.ok(await close.isVisible());
    await close.tap();await dialog.waitFor({state:'hidden'});
  }
  await harbor.locator('#bounty-open').tap();
  await harbor.locator('[data-bounty=NORMAL]').tap();
  await harbor.getByRole('button',{name:'關閉懸賞告示板'}).tap();
  await waitText(harbor,'field-quest','懸賞 0/10');
  await harbor.close();

  const bossPage=await mobile({width:320,height:568});
  await bossPage.goto(preview+'#balance-sandbox/knight/50/epic/world');
  await bossPage.locator('#encounter-hud[data-tier=WORLD_BOSS]').waitFor();
  let bossHUD=await layout(bossPage);assert.deepEqual(bossHUD.pairs,[],JSON.stringify(bossHUD));
  await bossPage.setViewportSize({width:844,height:390});
  await bossPage.waitForTimeout(200);
  bossHUD=await layout(bossPage);assert.deepEqual(bossHUD.pairs,[],JSON.stringify(bossHUD));
  await bossPage.close();

  const signals=await page.evaluate(async()=>{
    const {SynthVoices}=await import('@xuanchao/map-audio-voices.js');
    const {audioScoreFor,beatScore}=await import('@xuanchao/map-audio-score.js');
    const {playEffect}=await import('@xuanchao/map-audio-sfx.js');
    async function render(play){
      const context=new OfflineAudioContext(1,72000,24000);
      const voices=new SynthVoices(context);play(voices,context.destination);
      const samples=(await context.startRendering()).getChannelData(0);
      let energy=0,peak=0,hash=0;
      for(let i=0;i<samples.length;i++){
        const n=samples[i];energy+=n*n;peak=Math.max(peak,Math.abs(n));
        hash=(Math.imul(hash,31)+Math.round(n*100000))|0;
      }
      return {rms:Math.sqrt(energy/samples.length),peak,hash};
    }
    const biomes=['harbor','bamboo','crypt','lava','abyss'];
    const bgm=[];
    for(const dress of biomes)bgm.push(await render((voices,bus)=>{
      const score=audioScoreFor({core:{dress}});
      for(let i=0;i<3;i++)beatScore(voices,bus,score,i,.01+i*score.beat);
    }));
    const sfx=[];
    for(const id of ['greatblade','iai','shield','hammer','kunai','arrow','talisman','curse','flask','ice','holy','fire','thunder',
      'corpse','coins','epic','legendary','mythic','anvil','success','shattered','hoof','click','quest','level','lootBook','lootScroll'])
      sfx.push(await render((voices,bus)=>playEffect(voices,bus,.01,id,{impact:true})));
    for(const options of [{impact:false},{impact:true,melee:true},{impact:true,melee:true,critical:true}])
      sfx.push(await render((voices,bus)=>playEffect(voices,bus,.01,'iai',options)));
    return {bgm,sfx};
  });
  for(const list of Object.values(signals)){
    assert.ok(list.every(({rms,peak})=>Number.isFinite(rms)&&rms>.0001&&peak<1));
    assert.equal(new Set(list.map(({hash})=>hash)).size,list.length);
  }
  console.log('All 11 class choices, fresh touch onboarding through first combat, sound settings reload, four mobile viewports, five scrolling dialogs, boss HUD, and 35 unique native audio renders passed.');

  const lifecycle=await page.evaluate(async()=>{
    const {gameAudio}=await import('@xuanchao/map-procedural-audio.js');
    const {periodicTaskCount,visibleInterval}=await import('@xuanchao/map-runtime-clock.js');
    gameAudio.setSettings({bgm:.4,sfx:.65});await gameAudio.unlock();
    const baseline=periodicTaskCount();
    let peakTracks=0,peakVoices=0;
    for(let i=0;i<100;i++){
      const dispose=visibleInterval(()=>{},1000);dispose();
      gameAudio.enter({core:{dress:['harbor','bamboo','crypt','lava','abyss'][i%5]}});
      gameAudio.play('thunder');
      const state=gameAudio.diagnostics();
      peakTracks=Math.max(peakTracks,state.tracks);peakVoices=Math.max(peakVoices,state.voices);
    }
    gameAudio.setHidden(true);await new Promise(resolve=>setTimeout(resolve,100));
    return {baseline,tasks:periodicTaskCount(),peakTracks,peakVoices,parked:gameAudio.diagnostics()};
  });
  assert.ok(lifecycle.peakTracks>0&&lifecycle.peakTracks<=2);
  assert.ok(lifecycle.peakVoices>0&&lifecycle.peakVoices<=72);
  assert.equal(lifecycle.tasks,lifecycle.baseline);
  assert.deepEqual(lifecycle.parked,{state:'suspended',tracks:0,voices:0,scheduler:false});
  assert.deepEqual(errorList,[]);
  console.log('100 fast music region changes capped at',lifecycle.peakTracks,'tracks and',lifecycle.peakVoices,'voices. Hidden state closed all sources and stopped scheduling.');
}finally{await browser.close();}
