import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createCombat} from './map-combat.js';
import {poiseLimit} from './map-combat-mechanics.js';
import {createLootStore} from './map-loot.js';
import {getHeroRole} from './map-hero-roles.js';
import {getRegion} from './map-world.js';
import {createLayout} from './map-layout.js';
import {monsterAttributes} from './map-monsters.js';
import {movementFactor} from './map-hero-movement.js';
import {backlashForms,rampageDuration} from './map-backlash-rampage.js';
import {productionBrowser} from './qa-production-browser.mjs';

const region=getRegion('core-crypt'),baseLayout=createLayout(region),origin={x:24,y:40};
const area={
  ...baseLayout,
  getCell:()=>({blocked:false,terrain:'grass',height:0}),
  isSafeArea:(x,y)=>x>=36||y>=42.5,
  sanctuaryAt:()=>null,
};
const monster=(id,x,y,patch={})=>({id,x,y,name:id,level:1,family:'sentinel',rank:'normal',aggro:false,
  attrs:{...monsterAttributes('sentinel',1,'normal'),hp:100_000},...patch});
function fixture(id,{allies=[],targets=[],strain=true,allowHostileTarget=()=>true}={}){
  const role=getHeroRole(id),loot=createLootStore();
  const strainByRole=new Map([[id,{value:strain?10000:0}]]);
  const fight=createCombat(region,area,0,null,loot,role,undefined,null,{
    strainByRole,random:()=>.95,alliesAt:()=>allies,allowHostileTarget,sandbox:{targets},
  });
  fight.player.hp=Math.round(fight.player.maxHp*.5);
  return {fight,loot,role,strainByRole};
}

for(const id of ['taoist','hexer']){
  const f=fixture(id);
  const {fight,role}=f;
  const {player,skills}=fight,base=player.profile;
  const before=player.hp;
  const hp=player.maxHp;
  fight.update(100,origin);
  const form=skills.rampageAt(100);
  assert.equal(form.name,backlashForms[id].name);
  assert.equal(form.ends-form.starts,rampageDuration);
  assert.equal(skills.strain,100);
  assert.equal(player.hp,before*3);
  assert.equal(player.maxHp,hp*3);
  assert.equal(skills.normalHealth(),before);
  for(const key of ['physicalPower','spellPower','armor','magicArmor'])assert.equal(player.profile[key],base[key]*3);
  assert.equal(poiseLimit(role,player.profile),poiseLimit(role,base)*3);
  assert.equal(movementFactor(player.profile),movementFactor(base)*1.25);
  for(const type of ['root','stun','silence']){
    assert.equal(skills.afflict({type,duration:1000},200,origin,25,{forced:true}),'immune');
  }
  skills.displace(origin,{x:23,y:40},200,3);
  assert.equal(skills.takeMove(220),null);
  assert.match(skills.cast(0,origin,300).error,/暴走/);
  assert.equal(fight.roll(300),false);
  fight.refreshStats();
  assert.equal(player.maxHp,hp*3);
  fight.update(6100,origin);
  assert.equal(skills.strain,50);
  skills.easeStrain(30);
  assert.equal(skills.strain,50);
  player.hp=51;
  skills.update(12100,origin);
  assert.equal(skills.rampageAt(12100),null);
  assert.equal(skills.strain,0);
  assert.equal(player.maxHp,hp);
  assert.equal(player.hp,17);
  assert.equal(player.profile.spellPower,base.spellPower);
}

{
  const {fight}=fixture('taoist');
  fight.update(20,origin);
  fight.update(240,{x:36,y:40});
  assert.equal(fight.skills.rampageAt(240),null);
  assert.equal(fight.skills.strain,0);
}
{
  const {fight}=fixture('hexer');
  fight.update(20,origin);
  const hp=fight.player.maxHp/3;
  fight.receiveRampageDamage(fight.player.hp,100,{name:'測試旅人'},origin);
  assert.equal(fight.skills.rampageAt(100),null);
  assert.equal(fight.skills.strain,0);
  assert.equal(fight.player.maxHp,hp);
  assert.equal(fight.player.hp,0);
}
{
  const target=monster('rival',origin.x+2.6,origin.y,{localRival:true,alignment:0,
    attrs:{...monsterAttributes('sentinel',1,'normal'),hp:1}});
  const close={position:{x:origin.x+1.5,y:origin.y},roleId:'priest',player:{hp:1,maxHp:1,level:1,profile:{armor:10}}};
  const protectedPlayer={position:{x:origin.x,y:origin.y+3},roleId:'mage',player:{hp:8,maxHp:8}};
  const {fight,loot}=fixture('taoist',{targets:[target,monster('wild',origin.x+5,origin.y)],allies:[close,protectedPlayer],
    allowHostileTarget:()=>false});
  fight.update(20,origin);
  assert.equal(fight.rampageAim(origin,20).point,close.position);
  assert.equal(fight.huntTarget(origin,20,()=>false,origin,1),close.player);
  assert.equal(fight.selected?.rampagePlayer,true);
  for(let at=40;at<2200;at+=30)fight.update(at,origin);
  assert.equal(close.player.hp,0);
  assert.equal(protectedPlayer.player.hp,8);
  assert.equal(loot.hardRules.alignment,-3000);
  assert.equal(fight.units.find(mob=>mob.id==='rival')?.hp??0,0);
  const away={x:26,y:40};
  const aim=fight.rampageAim(origin,2170);
  assert.equal(aim?.move,true);
  assert.equal(fight.selected?.id,'wild');
  for(let at=2210;at<3200;at+=30)fight.update(at,away);
  assert.ok(fight.impacts.some(hit=>hit.style==='rampageImpact'));
  assert.ok(fight.units.find(mob=>mob.id==='wild').hp<100_000);
}
{
  const loot=createLootStore(),role=getHeroRole('hexer');
  const peer={position:{x:origin.x+.12,y:origin.y},roleId:'priest',
    player:{hp:1,maxHp:1,level:1,alignment:0}};
  const fight=createCombat(region,area,0,null,loot,role,undefined,null,{
    strainByRole:new Map([['hexer',{value:10000}]]),random:()=>.95,alliesAt:()=>[peer],
  });
  for(let time=20;time<620;time+=20)fight.update(time,origin);
  assert.equal(peer.player.hp,0);
  assert.equal(loot.hardRules.alignment,-3000);
}
{
  const primary=monster('boss',origin.x+6,origin.y,{rank:'boss'});
  const splash=monster('wild',origin.x+6.6,origin.y+.5);
  const {fight}=fixture('hexer',{targets:[primary,splash],allowHostileTarget:()=>false});
  fight.update(1,origin);
  assert.equal(fight.rampageAim(origin,1).move,false);
  for(let time=20;time<1940;time+=20)fight.update(time,origin);
  for(const mob of fight.units){
    assert.ok(mob.hp<100_000);
    assert.ok(fight.skills.status(mob,'antiheal',1900)>0);
    assert.ok(fight.skills.status(mob,'poison',1900)>0);
  }
  assert.ok(fight.rampageEffects.some(effect=>effect.variant===1));
}
console.log('Backlash 12-second drain, combat stats, control immunity, safe/death cleanup, nearest targets, simulated-player alignment, and both special attacks verified.');

if(process.argv.includes('--browser')){
  const {browser,page,origin:site,assets,errors}=await productionBrowser({
    viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:3,
  });
  try{
    const sceneModule=assets+'map-preview.js';
    await page.route(site+sceneModule,async route=>{
      const body=await readFile(new URL('./dist'+sceneModule,import.meta.url),'utf8');
      await route.fulfill({contentType:'text/javascript',body:body+`
        import {monsterAttributes as testMonsterAttributes} from './map-monsters.js';
        let testOrigin,testMonster,previousHunt;
        export function triggerTestRampage(auto){
          enterBalanceArena(false);
          const form=heroRole.id==='taoist'?3.35:7.8;
          const point=Array.from({length:21},(_,i)=>i-10).flatMap(dx=>
            Array.from({length:21},(_,i)=>({x:player.x+dx,y:player.y+i-10})))
            .find(at=>{
              const gap=Math.hypot(at.x-player.x,at.y-player.y);
              return gap>form+1.1&&gap<10&&!layout.isSafeArea(at.x,at.y)&&traceWalkable(layout,player,at);
            });
          if(!point)throw Error('Missing a reachable distant rampage target.');
          combat.replaceTestTargets([{...point,id:'rampage-test',name:'暴走試戰木樁',family:'sentinel',rank:'normal',level:20,
            aggro:false,attrs:{...testMonsterAttributes('sentinel',20,'normal'),hp:1000000}}],player,gameClock.now());
          testOrigin={...player};testMonster=combat.units[0];
          if(auto)huntButton.click();
          previousHunt=huntAnchor;
          strainByRole.set(heroRole.id,{value:10000});
          requestFrame();
          return Boolean(previousHunt);
        }
        export function inspectTestRampage(){
          const now=gameClock.now(),form=combat.skills.rampageAt(now);
          return {form:form?.role??null,strain:combat.skills.strain,active:!!huntAnchor,sameHunt:huntAnchor===previousHunt,
            auto:huntButton.getAttribute('aria-pressed'),disabled:huntButton.disabled,selected:combat.selected?.id,
            moved:Math.hypot(player.x-testOrigin.x,player.y-testOrigin.y),hp:testMonster.hp,effects:combat.rampageEffects.length,
            status:combat.status};
        }
      `});
    });
    await page.goto(site);
    const paint=await page.evaluate(async assets=>{
      const [{paintBacklashForm,loadBacklashArt,paintBacklashAttack},{backlashForms},{mountStrainHud}]=await Promise.all(
        ['map-backlash-art.js','map-backlash-rampage.js','map-monster-ui.js'].map(file=>import(assets+file)));
      await Promise.all([
        loadBacklashArt('taoist',assets+'world-backlash-jiangshi-king.webp'),
        loadBacklashArt('hexer',assets+'world-backlash-krasue.webp'),
      ]);
      const update=mountStrainHud();
      const form={...backlashForms.hexer,starts:0,ends:12000};
      update('hexer',75,3000,form);
      const hud=document.querySelector('aside[data-rampage]');
      const label=hud.textContent,progress=hud.querySelector('progress').value;
      update('hexer',0,12000,null);
      const after=hud.hasAttribute('data-rampage');
      const canvas=Object.assign(document.createElement('canvas'),{width:350,height:270});
      const c=canvas.getContext('2d',{willReadFrequently:true});
      const count=()=>{
        const rgba=c.getImageData(0,0,canvas.width,canvas.height).data;
        let pixels=0;
        for(let i=3;i<rgba.length;i+=4)if(rgba[i]>95)pixels++;
        return pixels;
      };
      const results=[];
      for(const spec of Object.values(backlashForms)){
        c.clearRect(0,0,canvas.width,canvas.height);
        const form={...spec,starts:0,ends:12000};
        paintBacklashForm(c,form,135,150,470,{facing:8,moving:true,lowPower:true});
        const idle=count();
        c.clearRect(0,0,canvas.width,canvas.height);
        const attack={...form,variant:1,projectile:true,origin:{x:135,y:150},aim:{x:230,y:150},
          starts:50,release:300,impactAt:600,ends:1000,hit:false};
        paintBacklashForm(c,form,135,150,490,{facing:54,attack,lowPower:true});
        const cast=count();
        paintBacklashAttack(c,attack,(x,y)=>[x,y],490,true);
        results.push({idle,cast,projectile:count()});
      }
      return {label,progress,after,results};
    },assets);
    assert.match(paint.label,/反噬暴走中（剩餘 9 秒）/);
    assert.equal(paint.progress,75);
    assert.equal(paint.after,false);
    for(const art of paint.results){
      assert.ok(art.idle>1300&&art.cast>1300);
      assert.ok(art.projectile>art.cast);
    }
    console.log('Mobile HUD countdown, both transparent atlases, casting poses, and low-power projectiles verified.');
    for(const [role,auto] of [['taoist',true],['hexer',true],['hexer',false]]){
      await page.goto(site+'/play/backlash?role='+role+'&auto='+auto+'#balance-sandbox/'+role+'/20/epic');
      const triggered=await page.evaluate(async ({sceneModule,auto})=>{
        const scene=await import(sceneModule);
        window.inspectTestRampage=scene.inspectTestRampage;
        return scene.triggerTestRampage(auto);
      },{sceneModule,auto});
      assert.equal(triggered,auto,'starting AUTO state');
      await page.waitForFunction(()=>window.inspectTestRampage().form!==null);
      const start=await page.evaluate(()=>window.inspectTestRampage());
      assert.equal(start.form,role);
      assert.equal(start.auto,'true');
      assert.equal(start.disabled,true);
      assert.equal(start.selected,'rampage-test');
      assert.equal(start.sameHunt,true);
      await page.waitForFunction(()=>{const state=window.inspectTestRampage();return state.moved>=1&&state.hp<1000000&&state.effects>0;});
      await page.waitForFunction(()=>{const state=window.inspectTestRampage();return !state.form&&state.strain===0&&!state.disabled;});
      const resumed=await page.evaluate(()=>window.inspectTestRampage());
      assert.equal(resumed.strain,0);
      assert.equal(resumed.auto,String(auto));
      assert.equal(resumed.active,auto);
      assert.equal(resumed.sameHunt,true);
      assert.equal(resumed.disabled,false);
      if(auto){
        try{await page.waitForFunction(hp=>window.inspectTestRampage().hp<hp,resumed.hp,{timeout:10000});}
        catch(error){
          const state=await page.evaluate(()=>window.inspectTestRampage());
          throw new Error(role+' did not return to normal combat: '+JSON.stringify({resumed,state,errors}),{cause:error});
        }
      }
    }
    assert.deepEqual(errors,[]);
    console.log('Mobile Taoist and Hexer chase and strike, resume the same AUTO patrol, and restore manual control when AUTO started off.');
  }finally{await browser.close();}
}
