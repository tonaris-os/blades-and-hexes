import assert from 'node:assert/strict';
import { heroRoles } from './map-hero-roles.js';
import { skillsFor,starterSkillsFor } from './map-hero-skills.js';
import { productionBrowser } from './qa-production-browser.mjs';

const mobile=process.argv.includes('--mobile');
const {browser,page,assets,origin,errors}=await productionBrowser({
  viewport:mobile?{width:390,height:844}:{width:1280,height:900},isMobile:mobile,hasTouch:mobile,
});
try{
  await page.goto(origin);
  await page.locator('#title-start').click();
  await page.locator('[data-slot="1"] .slot-card').click();
  assert.equal(await page.locator('#creation-classes [data-class-id]').count(),12);
  const facing=page.locator('#creation-facing'),headings=new Set();
  for(let i=0;i<8;i++){
    headings.add(await facing.textContent());
    await page.locator('#creation-rotate').click();
  }
  assert.equal(headings.size,8);
  await page.locator('#creation-walk').click();
  assert.equal(await page.locator('#creation-walk').getAttribute('aria-pressed'),'true');
  for(const role of heroRoles){
    await page.locator('#creation-classes [data-class-id="'+role.id+'"]').click();
    await page.locator('#creation-skill').click();
    const preview=page.locator('#creation-demo');
    await preview.waitFor();
    const name=await preview.locator('h3').textContent();
    assert.ok(skillsFor(role).some(skill=>skill.name===name),role.name+' showed '+name);
    await preview.locator('[data-close-skill-preview]').click();
  }
  const taoist=heroRoles.find(role=>role.id==='taoist');
  await page.locator('#creation-classes [data-class-id=taoist]').click();
  assert.match(await page.locator('#creation-passive').textContent(),/最多 6 隻.*75% 六圍.*兩列跳躍/);
  await page.locator('#creation-name').fill('招式試煉');
  await page.locator('#create-character-form button[type=submit]').click();
  await page.locator('#smart-guide-action').waitFor();
  await page.locator('#hero-skill-open').click();
  const book=page.locator('#hero-skill-book');
  await book.waitFor();
  assert.equal(await book.locator('[data-configure-slot]').count(),7);
  assert.match(await book.locator('#skill-book-count').textContent(),/已習得 2 \/ 9/);
  for(const skill of starterSkillsFor(taoist)){
    const tab=book.locator('[data-skill-category="'+skill.category+'"]');
    await tab.click();
    assert.equal(await book.locator('[data-skill-id="'+skill.id+'"]').getAttribute('data-learned'),'true');
  }
  await book.locator('[data-skill-category=support]').click();
  assert.equal(await book.locator('[data-skill-id="taoist-cast-2"]').count(),0);
  await book.locator('[data-skill-category=passive]').click();
  const innate=book.locator('[data-skill-id="taoist-cast-2"]');
  assert.equal(await innate.getAttribute('data-learned'),'true');
  assert.match(await innate.textContent(),/初始習得/);
  assert.match(await innate.textContent(),/最多 6 隻.*75% 六圍.*兩列跳躍/);
  assert.equal(await innate.locator('[data-assign-skill]').count(),0);
  const active=skillsFor(taoist).find(skill=>skill.category==='attack');
  await book.locator('[data-skill-category=attack]').click();
  await book.locator('[data-preview-skill="'+active.id+'"]').click();
  assert.equal(await page.locator('#skill-preview h3').textContent(),active.name);

  // Advance every shared preview renderer through its complete cast, including summoned prerequisites.
  const outcome=await page.evaluate(async assets=>{
    const {mountSkillPreview}=await import(assets+'map-skill-preview.js');
    const {heroRoles}=await import(assets+'map-hero-roles.js');
    const {skillsFor}=await import(assets+'map-hero-skills.js');
    const panel=document.createElement('section');
    panel.innerHTML='<canvas width="370" height="218"></canvas><h3></h3><span role="status"></span>'+
      '<button data-replay-skill></button><button data-close-skill-preview></button>';
    const preview=mountSkillPreview(panel,{manual:true}),results=[];
    for(const role of heroRoles){
      for(const skill of skillsFor(role)){
        preview.show(role,skill,1);
        for(const time of [260,640,1210,2100,8000])preview.renderAt(time);
        results.push({id:skill.id,result:panel.querySelector('[role=status]').textContent});
        preview.stop();
      }
    }
    return results;
  },assets);
  assert.equal(outcome.length,135);
  assert.deepEqual(outcome.filter(({result})=>!result||/無法|不足|沒有|尚未/u.test(result)),[]);
  for(const id of ['mage-cast-3','archer-cast-3'])
    assert.match(outcome.find(entry=>entry.id===id).result,/命中木樁 4／4/,id);
  assert.match(outcome.find(({id})=>id==='greatsword-atk-3').result,/直接命中 8 次.*命中木樁 2／4/);
  assert.match(outcome.find(({id})=>id==='greatsword-atk-7').result,/直接命中 9 次.*自身過載/);
  assert.match(outcome.find(({id})=>id==='samurai-atk-5').result,/直接命中 8 次.*命中木樁 1／4/);
  assert.match(outcome.find(({id})=>id==='samurai-sup-5').result,/淨化/);
  assert.match(outcome.find(({id})=>id==='knight-cast-4').result,/嘲諷/);
  assert.match(outcome.find(({id})=>id==='knight-cast-9').result,/虛弱/);
  assert.deepEqual(errors,[]);
  console.log('Production creation, eight headings, 12 signature previews, two starters, seven slots and 135 cast previews verified.');
}finally{await browser.close();}
