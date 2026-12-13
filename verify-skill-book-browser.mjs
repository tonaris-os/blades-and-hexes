import assert from 'node:assert/strict';
import {bookForSkill} from './map-skill-mastery.js';
import {productionBrowser} from './qa-production-browser.mjs';

const touch=process.argv.includes('--mobile');
const {browser,page,assets,origin,errors}=await productionBrowser({
  viewport:touch?{width:390,height:844}:{width:1240,height:880},isMobile:touch,hasTouch:touch,reducedMotion:'reduce',
});
const click=target=>touch?target.tap():target.click();
async function open(id){
  const button=page.locator('#'+id);
  if(touch&&await button.evaluate(node=>Boolean(node.closest('#hud-drawer')))&&!await page.locator('#hud-drawer').isVisible())
    await page.locator('#hud-drawer-toggle').tap();
  await click(button);
}
const bookItem=(id,quantity=1)=>{
  const book=bookForSkill(id);
  return {id:book.id,rarity:book.rarity,level:book.level,quantity};
};
try{
  await page.goto(origin);
  await page.evaluate(async ({assets,bag})=>{
    const {SaveManager}=await import(assets+'map-save.js');
    const manager=new SaveManager(localStorage);
    manager.create(1,'mage','萬國研究所試讀');
    const session=manager.open(1);
    session.storage.setItem('xuanchao-adventure-loot-v1',JSON.stringify({wallet:3000,bag}));
    session.dismissTutorial();
  },{assets,bag:[bookItem('mage-atk-2',5),bookItem('samurai-atk-5'),
    bookItem('mage-pas-1'),{id:'academy_rune',rarity:'uncommon',level:1,quantity:3}]});

  const url=origin+'/play/academy';
  await page.goto(url+'#play-1');
  const book=page.locator('#hero-skill-book');
  const frost=book.locator('[data-skill-id="mage-atk-2"]');
  const passive=book.locator('[data-skill-id="mage-pas-1"]');
  const closeBook=async()=>{
    await click(book.getByRole('button',{name:'關閉技能冊'}));
    await book.waitFor({state:'hidden'});
  };
  await open('hero-skill-open');
  assert.match(await book.locator('#skill-book-count').textContent(),/已習得 2 \/ 14/);
  assert.equal(await book.locator('[data-configure-slot]').count(),7);
  assert.equal(await book.locator('[data-skill-id="mage-atk-1"]').getAttribute('data-learned'),'true');
  assert.equal(await frost.getAttribute('data-learned'),'false');
  await closeBook();

  await open('loot-open');
  const bag=page.locator('#loot-dialog'),use=bag.getByRole('button',{name:'使用技能書',exact:true});
  await click(bag.locator('[data-item^="skillbook_samurai-atk-5"]'));
  await click(use);
  await bag.getByText('這本技能書屬於其他職業。').waitFor();
  await click(bag.locator('[data-item^="skillbook_mage-atk-2"]'));
  await click(use);
  await bag.getByText('已領悟技能 Lv.1。').waitFor();
  for(let read=0;read<4;read++)await click(use);
  await click(bag.locator('form button').first());

  await open('hero-skill-open');
  assert.match(await book.locator('#skill-book-count').textContent(),/已習得 3 \/ 14/);
  assert.match(await frost.textContent(),/熟練度 10,000 \/ 10,000/);
  await click(frost.locator('[data-upgrade-skill]'));
  assert.match(await frost.textContent(),/Lv\.2/);
  await click(book.locator('[data-configure-slot="7"]'));
  await click(frost.locator('[data-assign-skill]'));
  assert.match(await book.locator('[data-configure-slot="7"]').textContent(),/暴風雪/);
  await click(book.locator('[data-skill-category="passive"]'));
  assert.match(await passive.textContent(),/角色 Lv\.1/);
  assert.equal(await passive.locator('[data-upgrade-skill]').count(),0);
  await closeBook();


  await open('research-open');
  const lab=page.locator('#research-lab[open]');
  await click(lab.locator('[data-research-page=passive]'));
  const research=lab.locator('[data-start-passive=mage-pas-1]');
  assert.equal(await research.isEnabled(),true);
  await click(research);
  assert.match(await lab.locator('#research-status').textContent(),/已研究 精靈魔導學識 Lv\.1/);
  await click(lab.locator('form button').first());
  await lab.waitFor({state:'hidden'});

  const saved=await page.evaluate(async assets=>{
    const {SaveManager}=await import(assets+'map-save.js');
    return new SaveManager(localStorage).inspect(1).data;
  },assets);
  assert.equal(saved.learnedSkills['mage-atk-2'].rank,2);
  assert.equal(saved.learnedSkills['mage-pas-1'].rank,1);
  assert.equal(saved.hotbarSlots[6],'mage-atk-2');
  assert.equal(saved.inventoryItems.find(item=>item.id==='academy_rune').quantity,2);
  assert.equal(saved.inventoryItems.find(item=>item.id==='skillbook_mage-pas-1').quantity,1);

  await page.goto(url+'?reload=1#play-1');
  await open('hero-skill-open');
  await click(book.locator('[data-skill-category="passive"]'));
  assert.match(await passive.textContent(),/Lv\.1/);
  assert.deepEqual(errors,[]);
  console.log('Starter skills, boss book study and rank upgrade, slot persistence, and academy-only passive research verified.');
}finally{await browser.close();}
