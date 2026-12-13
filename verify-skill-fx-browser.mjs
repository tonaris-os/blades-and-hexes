import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const {chromium}=createRequire(import.meta.url)(process.env.XUANCHAO_PLAYWRIGHT??'playwright');
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
const cases=[
  ['taoist',1,'道士',585],['greatsword',1,'雙手劍戰士',685],['samurai',1,'武士',650],['knight',2,'騎士',550],
  ['mage',1,'法師',535],['hexer',2,'降頭師',620],['priest',1,'晨星審判官・白金聖座',530],['alchemist',2,'鋼之鍊金術師',580],
  ['archer',7,'無限劍制・投影魔弓使',560],['berserker',3,'雙斧狂戰士',710],['ninja',4,'忍者',380],['jester',4,'道化師',510],
];
const file=pathToFileURL(resolve('玄潮群島-十一職成長試玩.html')).href;
try{
  await page.goto(file,{timeout:35000});
  await page.locator('#hero-roster-enter').click();
  const panel=page.locator('#skill-preview');
  const shots=[];
  for(const [role,position,title,delay] of cases){
    await page.locator('#hero-open').click();
    await page.locator('[data-role="'+role+'"]').click();
    await page.locator('#hero-roster-enter').click();
    await page.locator('#hero-skill-open').click();
    await page.locator('#hero-skill-book [data-skill-category="attack"]').click();
    const selector='[data-preview-skill="'+role+(['samurai','greatsword','berserker','jester','mage','ninja','alchemist','archer','priest','knight'].includes(role)?'-atk-':'-cast-')+position+'"]';
    if(await page.locator(selector).count()===0)await page.getByRole('button',{name:'輔助',exact:true}).click();
    await page.locator(selector).click();
    await panel.waitFor();
    const skill=await panel.locator('h3').textContent();
    assert.ok(skill);
    await page.waitForTimeout(delay);
    const image=await panel.locator('canvas').evaluate(node=>node.toDataURL());
    shots.push({title,skill,image});
    assert.notEqual(image,'data:,');
    await page.getByRole('button',{name:'關閉技能冊'}).click();
  }
  assert.equal(new Set(shots.map(s=>s.image)).size,12);
  console.log('All 12 public mobile skill previews rendered from the combat engine.');
  const verification=await page.evaluate(async()=>{
    const {heroRoles}=await import('@xuanchao/map-hero-roles.js');
    const {skillsFor,taoistSummon}=await import('@xuanchao/map-hero-skills.js');
    const {createHeroSkills}=await import('@xuanchao/map-hero-skill-combat.js');
    const {paintSkillEffects}=await import('@xuanchao/map-skill-fx.js');
    const canvas=document.createElement('canvas');canvas.width=360;canvas.height=195;
    const ctx=canvas.getContext('2d'), render=(t,e)=>{
      ctx.clearRect(0,0,360,195);
      paintSkillEffects(ctx,e,(x,y)=>[91+(x+y)*32,146+(y-x)*12],t,{x:0,y:0});
      return ctx.getImageData(0,0,360,195).data.some((n,i)=>i%4===3&&n>0);
    };
    let total=0, timed=0;
    const issue=[];
    for(const role of heroRoles){
      for(const skill of skillsFor(role)){
        const foe={x:Math.min(.86,skill.range*.42)||.3,y:Math.min(.83,skill.range*.23)||.3,hp:10000,attrs:{armor:10},level:24,family:'wisp',rank:'normal'};
        const hero={x:0,y:0}, player={hp:90,maxHp:220,level:24,profile:{maxMp:350,spellPower:60}};
        const skills=[skill,skillsFor(role).find(s=>s.summon)];
        const hits=[];
        const engine=createHeroSkills({player,roleAt:()=>role,selectedAt:()=>foe,unitsAt:()=>[foe],safe:()=>false,clear:()=>true,positionAt:x=>x,
          loadoutAt:()=>skills,hurt(mob,n,time){hits.push(time);mob.hp-=n;},notify(){}});
        if(skill.requiresSummon||skill.consume){
          if(role.id==='taoist'){
            engine.update(-taoistSummon.summonInterval,hero);
            engine.update(0,hero);
          }else engine.cast(1,hero,0);
          for(let time=0;time<2000;time+=20)engine.update(time,hero);
          engine.visuals.length=0;
          hits.length=0;
          for(const pet of engine.summons)pet.ready=Infinity;
        }
        engine.update(2000,hero);
        const cast=engine.cast(0,hero,2000);
        if(cast.error){issue.push([skill.name,cast.error]);continue;}
        const effect=engine.visuals.at(-1), begin=effect.release-25;
        let hasPixels=render(begin,[effect]);
        if(effect.pulses.length)issue.push([skill.name,'premature hit']);
        const until=Math.min(effect.ends-15,effect.release+(skill.hits??1)*112+570);
        for(let t=2000;t<until;t+=25){
          engine.update(t,hero);
          const move=engine.takeMove(t);
          if(move)Object.assign(hero,{x:move.x,y:move.y});
          if(t>=effect.release&&t%125===0)hasPixels=render(t,[effect])||hasPixels;
        }
        if(!hasPixels)issue.push([skill.name,'no pixels']);
        if(effect.pulses.length&&effect.pulses[0].at<effect.release+effect.flight)issue.push([skill.name,'before arrival']);
        if(skill.power&&effect.pulses.length&&hits.includes(effect.pulses[0].at))timed++;
        total++;
      }
    }
    return {total,timed,issue};
  });
  assert.deepEqual(verification.issue,[]);
  assert.equal(verification.total,159);
  assert.ok(verification.timed>65);
  assert.deepEqual(errors,[]);
  console.log(verification);
  const board=await browser.newPage({viewport:{width:756,height:1324}});
  await board.setContent('<!doctype html><meta charset="utf-8"><style>body{margin:12px;background:#101816;color:#f9e4ba;font:16px "Microsoft JhengHei",sans-serif}h1{font-size:24px;margin:3px 0 12px}main{display:grid;grid-template-columns:1fr 1fr;gap:12px}figure{margin:0;background:#1d2923;border:1px solid #716042;border-radius:6px;overflow:hidden}figcaption{padding:4px 8px;font-size:14px}img{display:block;width:100%;height:170px;object-fit:cover}</style><h1>刃與咒｜12 職業技能特效</h1><main></main>');
  await board.evaluate(shots=>{
    for(const item of shots){
      const figure=document.createElement('figure'), cap=document.createElement('figcaption'), image=new Image();
      cap.textContent=item.title+' · '+item.skill;image.src=item.image;
      figure.append(cap,image);document.querySelector('main').append(figure);
    }
  },shots);
  await board.locator('img').last().evaluate(img=>img.decode());
  await board.screenshot({path:process.env.XUANCHAO_SKILL_FX_PROOF??'玄潮群島-十一職2D技能實測.png',fullPage:true});
}finally{await browser.close();}
