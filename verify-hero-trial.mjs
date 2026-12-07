import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { heroRoles } from './map-hero-roles.js';
import { skillsFor } from './map-hero-skills.js';

const {chromium}=createRequire(import.meta.url)('C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright');
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
const path=pathToFileURL(resolve('玄潮群島-十一職技能試玩.html')).href;
const mode=process.argv.includes('--mobile')?'mobile':'desktop';
const page=await browser.newPage({reducedMotion:'reduce',viewport:mode==='mobile'?{width:390,height:844}:{width:1280,height:900},
  isMobile:mode==='mobile',hasTouch:mode==='mobile'});
const errors=[];
page.on('pageerror',error=>{errors.push(error.message);console.error(error.message);});
await page.addInitScript(()=>{
  window.heroDraw=[];
  const draw=CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
    if(image.naturalWidth===864&&image.naturalHeight===1232&&args.length===8){
      window.heroDraw.push([this.canvas.id,args[0],args[1]]);
      if(window.heroDraw.length>200)window.heroDraw.shift();
    }
    return draw.call(this,image,...args);
  };
});
const button=page.locator('#hero-roster-enter');
const select=async id=>{
  if(!await page.locator('#hero-roster').isVisible()) await page.locator('#hero-open').click();
  await page.locator('[data-role='+id+']').click();
  await page.waitForFunction(()=>!document.querySelector('#hero-roster-enter').disabled);
};
try {
  await page.goto(path,{timeout:85000});
  await page.locator('#hero-roster').waitFor({timeout:35000});
  assert.equal(await page.locator('[data-role]').count(),11);
  const check=async(action,face,column,row)=>{
    await page.locator('#hero-preview-motion').selectOption(action);
    await page.locator('#hero-facing').evaluate((elem,value)=>{elem.value=value;elem.dispatchEvent(new Event('input'));window.heroDraw.length=0;},face);
    const [x,y]=[column*144,row*112];
    await page.waitForFunction(([x,y])=>window.heroDraw.some(draw=>draw[0]==='hero-roster-preview'&&draw[1]===x&&draw[2]===y),[x,y],{timeout:5000});
  };
  if(mode==='desktop'){
    for(const role of heroRoles){
      await select(role.id);
      await check('walk',33,4,role.row);
      await check('attack',62,5,role.row);
      await check('skill',17,2,role.row);
      await button.click();
      await page.waitForFunction(id=>document.querySelector('#hero-open').textContent===id,role.name);
      await page.waitForFunction(name=>document.querySelector('[data-skill-slot="1"]').getAttribute('aria-label')===name,skillsFor(role)[0].name);
      const actual=await page.locator('#hero-skill-bar button').evaluateAll(items=>items.map(el=>el.getAttribute('aria-label')));
      assert.deepEqual(actual,skillsFor(role).map(skill=>skill.name));
    }
  }
  await select('taoist');
  await check('skill',14,2,3);
  await button.click();
  await page.waitForFunction(()=>document.querySelector('#combat-mana').textContent.includes('殭屍 0'));
  const combatBar=page.locator('#hero-skill-bar');
  const mana=page.locator('#combat-mana');
  const log=page.locator('#combat-log');
  const hunt=page.locator('#exit-select');
  console.log('Start',await combatBar.locator('button').evaluateAll(bs=>bs.map(b=>[b.textContent,b.disabled])),await hunt.locator('option').allTextContents());
  if(await combatBar.locator('button').nth(1).isDisabled()) {
    await hunt.selectOption('encounter-0');
    await page.locator('#route-exit').click();
    await page.waitForFunction(()=>!document.querySelector('[data-skill-slot="2"]').disabled,null,{timeout:22000});
  }
  await combatBar.locator('button').nth(1).click();
  await page.waitForFunction(()=>document.querySelector('#combat-mana').textContent.includes('殭屍 2'));
  console.log('Summon',await mana.textContent(),await log.textContent());
  await page.screenshot({path:'skill-trial-'+mode+'-taoist.png'});
  await page.waitForFunction(()=>!document.querySelector('[data-skill-slot="3"]').disabled);
  await combatBar.locator('button').nth(2).click();
  await page.waitForFunction(()=>document.querySelector('#combat-mana').textContent.includes('殭屍 1'));
  console.log('Consume',await mana.textContent(),await log.textContent());
  await select('hexer');
  await button.click();
  await page.waitForFunction(()=>document.querySelector('#combat-role').textContent.includes('降頭師'));
  assert.match(await combatBar.textContent(),/五毒瘴氣・腐屍毒霧/);
  await combatBar.locator('button').nth(0).click();
  if((await log.textContent()).includes('沒有')) {
    await hunt.selectOption('encounter-0');
    await page.locator('#route-exit').click();
    await page.waitForTimeout(2000);
    await combatBar.locator('button').nth(0).click();
  }
  await page.waitForFunction(()=>document.querySelector('#combat-target-stats').textContent.includes('承傷提高'));
  console.log('Curse',await log.textContent());
  await page.waitForFunction(()=>!document.querySelector('[data-skill-slot="2"]').disabled);
  await combatBar.locator('button').nth(1).click();
  await page.waitForFunction(()=>document.querySelector('#combat-target-stats').textContent.includes('中毒'));
  await page.screenshot({path:'skill-trial-'+mode+'-hexer.png'});
  assert.deepEqual(errors,[]);
  console.log(mode,'button input, original role atlas and 64-heading slider, summoning, dismissal, curse and poison verified');
}finally {await browser.close();}

