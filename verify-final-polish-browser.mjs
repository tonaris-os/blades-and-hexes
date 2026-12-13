import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {heroRoles} from './map-hero-roles.js';
import {getRegion} from './map-world.js';
import {worldMapId} from './map-world-regions.js';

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
async function tapHud(page,id){
  const button=page.locator('#'+id);
  if(await button.evaluate(node=>Boolean(node.closest('#hud-drawer')))&&!await page.locator('#hud-drawer').isVisible())
    await page.locator('#hud-drawer-toggle').tap();
  await button.tap();
}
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
      const cell=a.closest('.skill-cell');
      if(cell&&cell===b.closest('.skill-cell')&&a.matches('[data-skill-slot],[data-auto-slot]')&&b.matches('[data-skill-slot],[data-auto-slot]'))continue;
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
  await page.addInitScript(()=>{
    window.creationSprites=new Set();
    let sources;
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
      if(this.canvas.id==='creation-canvas'&&args.length===8&&image.naturalWidth===args[2]*8&&image.naturalHeight===args[3]*11){
        sources??=new Map([...document.body.attributes].filter(attr=>attr.name.startsWith('data-hero-'))
          .map(attr=>[attr.value,attr.name.slice(10,-4)]));
        window.creationSprites.add(sources.get(image.src));
      }
      return draw.call(this,image,...args);
    };
  });
  await page.goto(preview);await page.locator('#title-start').waitFor();
  // The title screen does not initialize a game scene until entering a character.
  await page.locator('#title-start').tap();
  await page.locator('[data-slot="1"] .slot-card').tap();
  for(const role of heroRoles){
    await page.locator('#creation-classes [data-class-id="'+role.id+'"]').tap();
    assert.equal(await page.locator('#creation-role-name').textContent(),role.name);
    await page.waitForFunction(id=>window.creationSprites.has(id),role.id);
  }
  await page.locator('#creation-classes [data-class-id=taoist]').tap();
  await page.locator('#creation-name').fill('潮岬試聲');
  await page.locator('#create-character-form button[type=submit]').tap();
  await waitText(page,'region-name','潮汐港鎮',25000);
  const guide=page.locator('#smart-guide-action');
  await waitText(page,'smart-guide-action','購買第一本職業技能書');
  await page.locator('#smart-guide-toggle').tap();
  await guide.waitFor({state:'hidden'});
  await page.locator('#smart-guide-toggle').tap();
  await guide.tap();
  await page.locator('#npc-dialog[open] #npc-shop').waitFor({timeout:26000});
  await waitText(page,'npc-reply','點左上指引可前往練功存錢。');
  await page.waitForFunction(async()=> (await import('@xuanchao/map-procedural-audio.js')).gameAudio.diagnostics().state==='running');
  await page.locator('#npc-close').tap();
  await waitText(page,'smart-guide-action','打怪存技能書費');
  await guide.tap();
  await waitText(page,'region-name','青苔淺灘',40000);
  await page.waitForFunction(()=>document.getElementById('combat-auto').getAttribute('aria-pressed')==='true',undefined,{timeout:30000});
  const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('xuanchao-save-slot-v2:1')));
  assert.equal((await stored()).currentZoneId,worldMapId(1));
  await page.locator('#combat-auto').tap();
  const nav=await layout(page);assert.deepEqual(nav.pairs,[],JSON.stringify(nav));assert.equal(nav.overflow,false);

  const panel=page.locator('#hud-settings');
  await tapHud(page,'hud-settings-open');
  await panel.locator('#audio-bgm').evaluate(input=>{input.value='27';for(const type of ['input','change'])input.dispatchEvent(new Event(type,{bubbles:true}));});
  await panel.locator('#audio-sfx').evaluate(input=>{input.value='0';for(const type of ['input','change'])input.dispatchEvent(new Event(type,{bubbles:true}));});
  await panel.locator('#audio-bgm-mute').check();
  assert.deepEqual((await stored()).audioSettings,{bgm:.27,sfx:0,bgmMuted:true,sfxMuted:false});
  assert.deepEqual(({tracks:0,scheduler:false}),(({tracks,scheduler})=>({tracks,scheduler}))(await readAudio(page)));
  await page.reload();
  await page.locator('#title-start').tap();
  await page.locator('[data-slot="1"] .slot-card').tap();
  await waitText(page,'region-name','青苔淺灘',25000).catch(async error=>{
    const snapshot=await page.evaluate(()=>({region:document.getElementById('region-name')?.textContent,
      openDialog:document.querySelector('dialog[open]')?.id,hash:location.hash,
      savedZone:JSON.parse(localStorage.getItem('xuanchao-save-slot-v2:1'))?.currentZoneId}));
    throw Error('Reload did not restore the saved field: '+JSON.stringify(snapshot),{cause:error});
  });
  await tapHud(page,'hud-settings-open');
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
    await tapHud(page,opener);const dialog=page.locator('#'+id+'[open]');await dialog.waitFor();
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
    await tapHud(harbor,opener);
    const dialog=harbor.locator('#'+id+'[open]');await dialog.waitFor();
    assert.ok(await dialog.evaluate(node=>node.getBoundingClientRect().height<innerHeight&&getComputedStyle(node).overflowY==='auto'));
    const close=dialog.locator('header button').first();
    assert.ok(await close.isVisible());
    await close.tap();await dialog.waitFor({state:'hidden'});
  }
  await tapHud(harbor,'bounty-open');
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
      'corpse','coins','epic','legendary','mythic','anvil','success','shattered','hoof','click','quest','level','lootBook','lootScroll','spiritBell'])
      sfx.push(await render((voices,bus)=>playEffect(voices,bus,.01,id,{impact:true})));
    for(const options of [{impact:false},{impact:true,melee:true},{impact:true,melee:true,critical:true}])
      sfx.push(await render((voices,bus)=>playEffect(voices,bus,.01,'iai',options)));
    return {bgm,sfx};
  });
  for(const list of Object.values(signals)){
    assert.ok(list.every(({rms,peak})=>Number.isFinite(rms)&&rms>.0001&&peak<1));
    assert.equal(new Set(list.map(({hash})=>hash)).size,list.length);
  }
  console.log('All 12 class choices, touch onboarding, saved sound settings, four viewports, five dialogs, boss HUD and distinct audio renders including the spirit bell passed.');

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
      gameAudio.playSpiritBell();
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
