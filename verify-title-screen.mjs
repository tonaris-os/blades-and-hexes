import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const bundledRuntime='C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright';
const {chromium}=createRequire(import.meta.url)(process.env.XUANCHAO_PLAYWRIGHT??bundledRuntime);
const preview=new URL('./玄潮群島-角色大廳試玩.html',import.meta.url).href;
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{
  for(const [label,viewport,reducedMotion] of [
    ['電腦',{width:1280,height:800},'no-preference'],
    ['直式',{width:390,height:844},'no-preference'],
    ['橫式',{width:844,height:390},'reduce'],
  ]){
    const page=await browser.newPage({viewport,reducedMotion});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(preview);
    await page.locator('#game-title-name').waitFor();
    assert.match(await page.title(),/^萬神紀元：刃與咒｜PANTHEON: BLADES & HEXES/);
    assert.equal(await page.locator('#game-title-name').textContent(),'萬神紀元：刃與咒');
    assert.equal(await page.locator('.title-english').textContent(),'PANTHEON: BLADES & HEXES');
    assert.equal(await page.locator('.title-tagline').textContent(),'歐亞美古文明交鋒之地，十一職秘術遠征');
    await page.waitForFunction(()=>document.querySelector('.title-art')?.naturalWidth>0);
    const canvas=page.locator('.title-effects');
    const frame=async()=>canvas.evaluate(layer=>{
      const pixels=layer.getContext('2d').getImageData(0,0,layer.width,layer.height).data;
      let opaque=0,hash=0;
      for(let index=0;index<pixels.length;index+=4){
        if(pixels[index+3])opaque++;
        hash=(Math.imul(hash,31)+pixels[index+3])>>>0;
      }
      return {hash,opaque};
    });
    const first=await frame();
    await page.waitForTimeout(430);
    const second=await frame();
    assert.ok(second.opaque>600,'the geometric seal and particles render on the canvas');
    if(reducedMotion==='reduce'){
      assert.equal(second.hash,first.hash);
      assert.equal(await page.locator('.title-blade').evaluate(node=>getComputedStyle(node,'::after').animationName),'none');
    }else assert.notEqual(second.hash,first.hash);
    const button=page.locator('#title-start'), bounds=await button.boundingBox();
    assert.ok(bounds.y>=0&&bounds.y+bounds.height<=viewport.height);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    if(process.argv.includes('--proof')&&label!=='橫式')
      await page.screenshot({path:'刃與咒-主標題'+label+'實測.png'});
    await button.click();
    assert.equal(await page.locator('#game-title').isVisible(),false);
    const paused=await frame();
    await page.waitForTimeout(180);
    assert.deepEqual(await frame(),paused,'the title stops rendering in character selection');
    if(label==='電腦'){
      await page.locator('#roster-import').click();
      assert.match(await page.locator('#save-transfer-title').textContent(),/^萬神紀元：刃與咒/);
      await page.locator('#save-transfer button[aria-label="關閉存檔備份"]').click();
      await page.locator('[data-slot="1"] .slot-card').click();
      await page.locator('#creation-name').fill('試劍者');
      await page.locator('#create-character-form button[type=submit]').click();
      await page.locator('#smart-guide').waitFor();
      assert.match(await page.locator('#smart-guide-action').textContent(),/第一本職業技能書/);
      assert.ok(await page.evaluate(()=>Boolean(localStorage.getItem('xuanchao-save-slot-v2:1'))));
    }else{
      await page.locator('#roster-back').click();
      await page.locator('#game-title').waitFor();
    }
    assert.deepEqual(errors,[]);
    console.log(label+' verified: title, background, animated or reduced-motion canvas, usable controls, and lobby navigation.');
    await page.close();
  }
}finally{await browser.close();}

