import assert from 'node:assert/strict';
import { createCombat,positionAt,strikeCovers } from './map-combat.js';
import { getHeroRole } from './map-hero-roles.js';
import { createHeroProgression,heroXpAt,statLayoutVersion,xpCurveVersion } from './map-hero-progression.js';
import { skillsFor } from './map-hero-skills.js';
import { skillConditions } from './map-skill-conditions.js';
import { MonsterAIController,MonsterState as State } from './map-monster-ai.js';
import { paintMonsterWarnings,paintMonsterCastBar } from './map-monster-art.js';

const region={id:'monster-ai-fixture',width:90,height:90,seed:712,district:1,theme:'ruins',kind:'field',
  grid:{x:0,y:0},spawn:{x:40,y:40},arrivals:[],portals:[]};
const layout={getCell:(x,y)=>({terrain:'grass',height:0,blocked:x<1||y<1||x>=89||y>=89}),isSafeArea:()=>false,
  bossAnchors:[{x:48,y:43}]};
const registry={resolve:()=>null,rovingAt:()=>({id:'leviathan',tier:'world',seed:1127,mapId:region.id})};
const start={x:40,y:40};
const hold=Infinity;
for(const [id,slot,name] of [['taoist',4,'天師鎮魔・三清斬邪符'],['hexer',9,'鬼缽鎮魂・幽冥禁錮'],
  ['mage',3,'風暴奧術・連鎖閃電'],['priest',4,'天罰・晨星聖光柱']]){
  const spec=skillsFor(getHeroRole(id)).find(item=>item.id===id+'-cast-'+slot);
  assert.equal(spec.name,name);
  assert.ok(skillConditions(spec).some(effect=>effect.type==='silence'));
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

function battle(id='knight',withBoss=false,alliesAt=()=>[]){
  const record=JSON.stringify({xp:heroXpAt(58),xpCurveVersion,statVersion:statLayoutVersion,spent:[]});
  const progression=createHeroProgression(withBoss?{getItem:()=>record}:undefined);
  const game=createCombat(region,layout,0,withBoss?registry:null,null,getHeroRole(id),progression,null,{random:()=>.09,alliesAt});
  game.update(0,start);
  for(const mob of game.units)mob.nextAction=hold;
  game.player.hp=game.player.maxHp=9000;
  return game;
}

function skill(game,hero,id,time,{lastHit=false}={}){
  const role=getHeroRole(id.split('-')[0]);
  game.setRole(role);
  const slot=skillsFor(role).findIndex(spec=>spec.id===id);
  const cast=game.castSkill(slot,hero,time);
  assert.equal(cast.error,undefined,id+' '+cast.error);
  const fx=game.skills.visuals.at(-1);
  const hitAt=(fx?.release??time+(cast.spec.windup??0))+(fx?.flight??0);
  const finish=hitAt+(lastHit?(cast.spec.hits-1)*fx.hitInterval:0)+1;
  const actor={...hero};
  if(cast.spec.meleeRush){
    game.update(fx.release-175,actor);
    const move=game.skills.takeMove(fx.release-175);
    if(move)Object.assign(actor,move);
  }
  for(let index=0;lastHit&&index<cast.spec.hits-1;index++)game.update(hitAt+index*fx.hitInterval+1,actor);
  game.update(finish,actor);
  return finish;
}

{
  const unit={home:{...start},...start,active:false,motionDistance:0};
  const ai=new MonsterAIController(unit,0);
  const actors=new Map([['knight',{name:'knight'}],['jiangshi',{name:'jiangshi'}]]);
  const find=id=>actors.get(id);
  ai.addThreat('knight',20);
  ai.addThreat('jiangshi',50);
  assert.equal(ai.target(1,find).name,'jiangshi');
  ai.taunt('knight',10);
  assert.equal(ai.threat.get('knight'),60);
  ai.addThreat('jiangshi',1200);
  assert.equal(ai.target(12009,find).name,'knight');
  assert.equal(ai.target(12010,find).name,'jiangshi');
  ai.returnHome(12100,start);
  assert.equal(ai.state,State.RETURN);
  assert.equal(ai.threat.size,0);
  assert.equal(ai.addThreat('knight',5),false);
}

{
  const game=battle();
  const [leader,peer,outside,other]=game.units.slice(0,4);
  const hero={x:42,y:40};
  for(const [mob,x,y,family] of [[leader,45,40,'beast'],[peer,47,40,'beast'],[outside,49,40,'beast'],[other,46,40,'wisp']]){
    Object.assign(mob,{x,y,home:{x,y},family,rangedAttack:null,step:null,attrs:{...mob.attrs,alert:mob===leader?3.5:.25}});
    mob.ai.reset(0);
  }
  game.update(100,hero);
  assert.equal(leader.ai.state,State.CHASE);
  assert.equal(peer.ai.state,State.CHASE);
  assert.equal(outside.active,false);
  assert.equal(other.active,false);
  game.select(leader);
  game.player.hp-=100;
  const threat=[...leader.ai.threat.keys()][0];
  game.drink(130);
  assert.equal(leader.ai.threat.get(threat),50);
  leader.hp-=1;
  leader.mp=0;
  leader.x=58;
  game.update(200,hero);
  assert.equal(leader.ai.state,State.RETURN);
  assert.ok(leader.step);
  assert.equal(leader.ai.threat.size,0);
  for(let time=260;time<6500 && leader.ai.returning;time+=60)game.update(time,hero);
  assert.equal(leader.ai.returning,false);
  assert.equal(leader.hp,leader.attrs.hp);
  assert.equal(leader.mp,leader.maxMp);
  assert.ok(dist(leader,leader.home)<.15);
}

{
  const game=battle();
  const mob=game.units[0],hero={x:40,y:40};
  for(const other of game.units){if(other===mob)continue;other.hp=0;other.respawn=Infinity;}
  Object.assign(mob,{x:46,y:40,home:{x:46,y:40},rangedAttack:{name:'測試咒彈',range:6.25,elemental:true},
    aggro:true,step:null,nextAction:0,nextSkill:Infinity});
  mob.ai.reset(0);
  game.update(100,hero);
  assert.equal(mob.cast?.kind,'rangedShot');
  assert.equal(mob.step,null);
  const hp=game.player.hp;
  game.update(mob.cast.hitAt,hero);
  assert.ok(game.player.hp<hp);
  assert.equal(mob.x,46);
  assert.ok(strikeCovers(mob.cast,hero,.25));
  assert.ok(!strikeCovers(mob.cast,{x:hero.x,y:hero.y+2},.25));
  Object.assign(mob,{x:41.8,y:40,home:{x:41.8,y:40},cast:null,rangedAttack:null,nextAction:0});
  mob.ai.reset(0);
  game.update(3000,hero);
  assert.equal(mob.cast?.kind,'melee');
}
{
  const game=battle();
  const mob=game.units.find(unit=>dist(unit,start)>8&&dist(unit,start)<17);
  mob.ai.reset(0);
  mob.attrs.alert=0;
  let sawPatrol=false;
  for(let time=200;time<=4600;time+=70){
    game.update(time,start);
    sawPatrol ||= mob.ai.state===State.PATROL;
    assert.ok(dist(positionAt(mob,time),mob.home)<=4.05);
    if(mob.step)assert.equal(mob.facing%4,0);
  }
  assert.ok(sawPatrol);
}

{
  const ally={player:{id:'party-healer',hp:200,maxHp:200},position:{...start}};
  const game=battle('knight',false,()=>[ally]);
  const monster=game.units[0];
  Object.assign(monster,{x:42,y:40,home:{x:42,y:40},step:null});
  game.update(15,start);
  game.allyHit(ally.player,monster,14,16);
  game.allyHealed(ally.player,18,17);
  assert.equal(monster.ai.threat.get('party-healer'),14+18*.5);
  assert.equal(game.aggroTarget(monster,start,17),ally.position);
  monster.x=55;
  game.update(18,start);
  assert.equal(monster.ai.state,State.RETURN);
  const hp=monster.hp;
  game.allyHit(ally.player,monster,14,19);
  assert.equal(monster.hp,hp);
}

function prepareBoss(id='knight'){
  const game=battle(id,true);
  const boss=game.units.find(mob=>mob.rovingId==='leviathan');
  assert.equal(boss.name,'玄潮深淵・骸骨龍王');
  const hero={x:boss.home.x+1.8,y:boss.home.y};
  game.update(20,hero);
  assert.equal(boss.active,false);
  const taunted=skill(game,hero,'knight-cast-4',50);
  assert.equal(boss.active,true);
  assert.equal(boss.ai.lockUntil,taunted-1+12001);
  game.select(boss);
  return {game,boss,hero,taunted};
}

function startPrimary(game,boss,hero,time){
  boss.nextAction=boss.nextSkill=time;
  game.update(time,hero);
  return boss.cast;
}

{
  const {game,boss,hero,taunted}=prepareBoss();
  const claw=startPrimary(game,boss,hero,taunted+200);
  assert.equal(claw.move.shape,'cone');
  assert.equal(claw.bar,'physical');
  assert.equal(boss.ai.state,State.CASTING);
  const inside={x:claw.origin.x+claw.dx*2,y:claw.origin.y+claw.dy*2};
  assert.ok(strikeCovers(claw,inside));
  assert.equal(strikeCovers(claw,{x:claw.origin.x-claw.dx*2,y:claw.origin.y-claw.dy*2}),false);
  boss.poise=1;
  const interrupted=skill(game,hero,'greatsword-atk-1',claw.starts+30,{lastHit:true});
  assert.equal(claw.cancelled,true);
  assert.equal(boss.cast,null);
  assert.equal(boss.poise,0);
  assert.ok(boss.poiseBrokenUntil>interrupted+2400&&boss.poiseBrokenUntil<=interrupted+3000);
  const effects=[];
  const ctx={save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},
    fill(){effects.push(this.fillStyle);},stroke(){},fillRect(_x,_y,w){effects.push([this.fillStyle,w]);},
    strokeText(){},fillText(name){effects.push(name);}};
  const project=(x,y)=>[(x+y)*24,(y-x)*12];
  paintMonsterWarnings(ctx,[claw],project,interrupted);
  assert.deepEqual(effects,[]);
  const breath=startPrimary(game,boss,hero,interrupted+3100);
  assert.equal(breath.kind,'corrosiveBreath');
  paintMonsterWarnings(ctx,[breath],project,breath.starts+500);
  paintMonsterCastBar(ctx,boss,180,360,breath.starts+500);
  assert.deepEqual(effects.slice(0,3),['#640c17a8','#f93535a1','腐蝕吐息']);
  assert.ok(effects.some(entry=>entry[0]==='#d286ff'&&entry[1]>0));
  game.update(breath.hitAt,hero);
  assert.equal(game.hazards.length,1);
  const afterBreath=game.player.hp;
  game.update(breath.hitAt+1000,hero);
  assert.ok(game.player.hp<afterBreath);
  const afterTick=game.player.hp;
  const out={x:hero.x+3.5,y:hero.y};
  game.update(breath.hitAt+2000,out);
  assert.equal(game.player.hp,afterTick);
}

for(const interruption of ['mage','greatsword',null]){
  const {game,boss,hero,taunted}=prepareBoss();
  const entry=taunted+50;
  boss.hp=Math.floor(boss.attrs.hp*.65);
  game.update(entry,hero);
  assert.equal(boss.phase,2);
  assert.equal(game.units.filter(mob=>mob.master===boss&&mob.hp).length,3);
  const roarAt=boss.roarAt;
  assert.equal(roarAt-entry,25000);
  boss.nextAction=roarAt;
  game.update(roarAt-1,hero);
  game.update(roarAt,hero);
  const roar=boss.cast;
  assert.equal(roar.kind,'worldRoar');
  assert.equal(roar.hitAt-roar.starts,3000);
  assert.equal(roar.bar,'spell');
  const updateAt=skill(game,hero,interruption==='greatsword'?'greatsword-atk-1':'greatsword-atk-2',roarAt+30,
    {lastHit:interruption==='greatsword'});
  if(interruption==='greatsword'){
    assert.ok(updateAt<roar.hitAt);
    assert.ok(roar.cancelled,'The third greatsword contact interrupts the spell');
    assert.equal(boss.cast,null);
  }else assert.equal(boss.cast,roar,'physical rush leaves the spell intact');
  if(interruption==='mage'){
    const time=skill(game,hero,'mage-cast-3',updateAt+80);
    assert.ok(time<roar.hitAt);
    assert.ok(roar.cancelled);
    assert.equal(game.skills.status(boss,'exposed',time),.125);
    assert.equal(game.hazards.length,0);
  }else if(!interruption){
    const before=game.player.hp;
    const far={x:boss.home.x+9,y:boss.home.y};
    game.update(roar.hitAt,far);
    assert.ok(before-game.player.hp>50);
    assert.equal(game.skills.afflictions.value('fear',roar.hitAt),1);
    assert.equal(game.skills.afflictions.value('weaken',roar.hitAt),.32);
  }
  boss.hp=Math.floor(boss.attrs.hp*.26);
  const enrageAt=roar.hitAt+1500;
  boss.nextSkill=enrageAt+10000;
  boss.nextAction=hold;
  game.update(enrageAt,hero);
  assert.equal(boss.phase,3);
  assert.equal(boss.enraged,true);
  assert.equal(boss.nextSkill-enrageAt,5600);
  assert.ok(game.units.filter(mob=>mob.master===boss).length<=3);
  const far={x:boss.home.x+13,y:boss.home.y};
  game.update(enrageAt+100,far);
  assert.equal(boss.ai.state,State.IDLE);
  assert.equal(boss.enraged,false);
  assert.equal(boss.hp,boss.attrs.hp);
  assert.equal(game.units.filter(mob=>mob.master===boss).length,0);
}

console.log('Monster AI verified: patrol, social aggro, threat and taunt, return, matching red preview, both interrupt types, poison ticks, skeletal guards, arena roar, enrage, and reset.');


if(process.argv.includes('--mobile')){
  const {createRequire}=await import('node:module');
  const {resolve}=await import('node:path');
  const {pathToFileURL}=await import('node:url');
  const {chromium}=createRequire(import.meta.url)('C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright');
  const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.addInitScript(()=>{
      document.addEventListener('DOMContentLoaded',()=>{
        document.body.dataset.startRegion='core-abyss';
        document.body.dataset.startNearBoss='world';
      });
      window.monsterAIFrames={name:false,warning:false,fill:false,blue:false};
      const ctx=CanvasRenderingContext2D.prototype;
      const fill=ctx.fill, rect=ctx.fillRect, label=ctx.fillText;
      ctx.fill=function(...args){
        if(this.canvas.id==='scene'){
          const color=String(this.fillStyle);
          if(color.startsWith('rgba(100, 12, 23'))window.monsterAIFrames.warning=true;
          if(color.startsWith('rgba(249, 53, 53'))window.monsterAIFrames.fill=true;
        }
        return fill.apply(this,args);
      };
      ctx.fillRect=function(...args){
        if(this.canvas.id==='scene'&&this.fillStyle==='#58caff'&&args[2]>1)window.monsterAIFrames.blue=true;
        return rect.apply(this,args);
      };
      ctx.fillText=function(...args){
        if(this.canvas.id==='scene'&&args[0]==='龍爪順劈')window.monsterAIFrames.name=true;
        return label.apply(this,args);
      };
    });
    await page.goto(pathToFileURL(resolve('玄潮群島-十一職成長試玩.html')).href,{timeout:80000});
    await page.locator('[data-role=knight]').click({timeout:40000});
    await page.locator('#hero-roster-enter').click();
    await page.waitForFunction(()=>document.querySelector('#region-name').textContent==='深淵海溝・祭壇');
    const taunt=page.locator('#hero-skill-bar [data-skill-slot="4"]');
    assert.match(await taunt.getAttribute('aria-label'),/榮耀決鬥・騎士戰吼/);
    await taunt.click();
    try{
      await page.waitForFunction(()=>Object.values(window.monsterAIFrames).every(Boolean),null,{timeout:12000});
    }catch(error){
      console.error(await page.evaluate(()=>({frames:window.monsterAIFrames,combat:document.querySelector('#combat-log').textContent,
        target:document.querySelector('#combat-target').textContent})),errors);
      throw error;
    }
    assert.deepEqual(errors,[]);
    console.log('Mobile UI: engaged the altar world boss through Knight taunt, and saw the ground warning fill and blue cast bar.');
  }finally{await browser.close();}
}

