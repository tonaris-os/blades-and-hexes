import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { heroRoles } from './map-hero-roles.js';

const { chromium }=createRequire(import.meta.url)('C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright');
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
await page.addInitScript(()=>{
  window.drawLog=[];
  window.sawToxinSeal=false;
  window.sawIceBolt=false;
  const stroke=CanvasRenderingContext2D.prototype.stroke;
  CanvasRenderingContext2D.prototype.stroke=function(...args){
    if(this.canvas.id==='scene'&&this.globalCompositeOperation==='lighter'){
      if(this.strokeStyle==='#a0e951')window.sawToxinSeal=true;
      if(this.strokeStyle==='#adf2ff')window.sawIceBolt=true;
    }
    return stroke.apply(this,args);
  };
  const draw=CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
    if(args.length===8 && (image.naturalWidth===2688 || image.naturalWidth===960)){
      window.drawLog.push([this.canvas.id,image.naturalWidth,args[0],args[1]]);
      if(window.drawLog.length>600)window.drawLog.shift();
    }
    return draw.call(this,image,...args);
  };
});
try{
  await page.goto(pathToFileURL(resolve('玄潮群島-十一職成長試玩.html')).href,{timeout:80000});
  const choose=page.locator('#hero-roster-enter');
  await choose.waitFor({timeout:45000});
  const setRole=async (id)=>{
    if(!await choose.isVisible()) await page.locator('#hero-open').click();
    await page.locator('[data-role='+id+']').click();
  };
  const mode=page.locator('#hero-preview-motion');
  for(const role of heroRoles){
    await setRole(role.id);
    for(const action of ['attack','skill']){
      await mode.selectOption(action);
      await page.waitForFunction(([row,skill])=>window.drawLog.some(([canvas,width,sx,sy])=>
        canvas==='hero-roster-preview'&&width===2688&&sy===row*264&&(skill?sx>=1344:sx<1344)
      ),[role.row,action==='skill'],{timeout:5500});
    }
  }
  await setRole('taoist'); await choose.click();
  await page.waitForFunction(()=>document.querySelector('#combat-log').textContent.includes('造成'),{},{timeout:10000});
  await page.locator('#hero-skill-bar [data-skill-slot="2"][data-ready="true"]').click();
  try{await page.waitForFunction(()=>document.querySelector('#combat-mana').textContent.includes('殭屍 2'),null,{timeout:6500});}
  catch(error){console.error(await page.evaluate(()=>({mana:document.querySelector('#combat-mana').textContent,
    log:document.querySelector('#combat-log').textContent,skill:document.querySelector('[data-skill-slot="2"]').outerHTML})),errors);throw error;}
  await page.waitForFunction(()=>window.drawLog.some(([canvas,width,_x,sy])=>canvas==='scene'&&width===960&&sy===96*4));
  await page.screenshot({path:'戰鬥試玩-道士召喚.png'});
  await setRole('mage'); await choose.click();
  const attack=page.locator('#combat-attack');
  await attack.click();
  const snap=()=>window.sawIceBolt;
  await page.waitForFunction(snap);
  await page.screenshot({path:'戰鬥試玩-法師普攻特效.png'});
  await page.waitForFunction(()=>!document.querySelector('#combat-attack').disabled);
  await setRole('hexer');await choose.click();
  await page.locator('#hero-skill-bar [data-skill-slot="2"][data-ready="true"]').click();
  await page.waitForFunction(()=>window.sawToxinSeal);
  await page.waitForFunction(()=>!document.querySelector('#combat-target').hidden);
  const hud=await page.locator('.hero-hud').boundingBox(), target=await page.locator('.combat-target').boundingBox();
  assert.ok(hud.y+hud.height<=target.y);
  await page.screenshot({path:'戰鬥試玩-降頭師毒霧.png'});
  assert.deepEqual(errors,[]);
  console.log('All 11 classes render the new attack and windup atlases. Touch summons, mage hit FX and curse FX drawn in live combat.');
}finally {await browser.close();}

