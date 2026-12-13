import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {ClassGaitConfig, HeroGait, gaitDirection, gaitDirections} from './map-class-gait.js';
import {solveHeroLocomotion} from './map-hero-locomotion-rig.js';
import {heroRoles} from './map-hero-roles.js';
import {heroSpriteFrame} from './map-hero-art.js';
import {joystickDirection} from './map-hero-joystick.js';
import {createTaoistProcession} from './map-taoist-procession.js';

assert.equal(Object.keys(ClassGaitConfig).length,12);
const gaits=new Set();
const items={
  jester:[null,null],greatsword:[null,'greatsword'],samurai:['wakizashi','katana'],knight:['shield','sword'],
  berserker:['frostAxe','emberAxe'],ninja:['kunai','kunai'],archer:['bow',null],taoist:['talisman','peach'],
  hexer:['bowl','skull'],alchemist:[null,'flask'],mage:[null,'staff'],priest:['book','scepter'],
};
for(const role of heroRoles){
  const gait=new HeroGait();
  const config=ClassGaitConfig[role.id];
  gaits.add([config.strideFrequency,config.bodyBobAmp].join('/'));
  for(let index=0;index<8;index++){
    const pose=gait.advance(role,index*150,{heading:index*8,distance:1.14,moving:true});
    assert.equal(pose.index,index);
    assert.deepEqual(heroSpriteFrame(index*8,'walk',pose.walkFrame),{column:index,row:1+pose.walkFrame});
    const rig=solveHeroLocomotion(pose);
    assert.equal(rig.arms.length,2);
    assert.deepEqual(rig.arms.map(a=>a.type),items[role.id]);
    for(const gear of rig.items){
      const arm=rig.arms.find(a=>a.side===gear.side);
      assert.equal(gear.anchor,arm.hand);
      assert.ok(gear.anchor.x*gear.side>0);
      assert.deepEqual(gear.grip,rig.project(arm.hand));
      assert.ok([gear.tip.x,gear.tip.y,gear.depth].every(Number.isFinite));
      if(gear.kind==='shield')assert.equal(gear.front,index<5);
    }
  }
  const go=gait.advance(role,1310,{heading:56,distance:.7,moving:true});
  const midway=gait.advance(role,1370,{heading:56});
  assert.ok(midway.amp<go.amp&&midway.amp>0);
  assert.equal(Object.hasOwn(midway,'lean'),false);
  assert.equal(Object.hasOwn(midway,'twist'),false);
  assert.equal(midway.phase,go.phase);
  for(let time=1390;time<=2090;time+=20)gait.advance(role,time,{heading:56});
  const stop=gait.pose(2090);
  assert.equal(stop.amp,0);assert.equal(stop.index,7);
  assert.equal(gait.advance(role,2110,{heading:0,distance:4,moving:true,reduced:true}).amp,0);
  const before=gait.advance(role,2150,{heading:24,distance:1,moving:true});
  for(let time=2166;time<2440;time+=16){
    const locked=gait.advance(role,time,{heading:24,distance:.25,moving:true,combat:true});
    assert.equal(locked.phase,before.phase);assert.equal(locked.moving,false);
    assert.equal(locked.bob,0);assert.equal(locked.landingFoot,0);
  }
  const resumed=gait.advance(role,2456,{heading:24,distance:.5,moving:true});
  assert.ok(resumed.moving&&resumed.phase!==before.phase);
}
assert.equal(gaits.size,12);
assert.equal(ClassGaitConfig.greatsword.bodyBobAmp,2);
assert.equal(ClassGaitConfig.samurai.bodyBobAmp,1.65);
for(const id of ['samurai','berserker']){
  const gait=new HeroGait(),role=heroRoles.find(role=>role.id===id),plants=[];
  for(let n=0;n<40;n++){
    const pose=gait.advance(role,n*32,{distance:.11,moving:true,heading:24});
    if(pose.landingFoot)plants.push(pose.landingFoot);
  }
  assert.ok(plants.length>=3&&plants.slice(1).every((side,i)=>side===-plants[i]));
  assert.equal(gait.advance(role,1400,{distance:.8,moving:true,reduced:true}).landingFoot,0);
}
assert.equal(ClassGaitConfig.archer.bodyBobAmp,3.1);
assert.equal(joystickDirection(3,4),null);
for(let k=0;k<8;k++){
  const a=k*Math.PI/4;
  assert.deepEqual(joystickDirection(20*Math.cos(a),20*Math.sin(a)),
    {x:Math.round(Math.cos(a))+0,y:Math.round(Math.sin(a))+0});
  assert.equal(gaitDirection(k*8+1),k);
}
{
  const gait=new HeroGait();
  const dry=gait.advance({id:'mage'},0,{heading:16});
  const plant=solveHeroLocomotion({...dry,amp:1,phase:0}).items[0];
  const lift=solveHeroLocomotion({...dry,amp:1,phase:Math.PI}).items[0];
  assert.ok(plant.tail>lift.tail);
}
console.log('12 translation-only bob profiles, eased stops, and independent NPC rig hand attachments verified.');
{
  const rings=[],offerings=[],position={x:4,y:6};
  let now;
  const procession=createTaoistProcession({ring:()=>rings.push(now),paper:(at,time)=>offerings.push({at,time}),random:()=>.5});
  for(now=0;now<9000;now+=50)procession.update(now,true,()=>false,position);
  assert.deepEqual(rings,[0,1600,3200,4800,6400,8000]);
  assert.deepEqual(offerings.map(({time})=>time),Array.from({length:14},(_,index)=>index*650));
  assert.ok(offerings.every(({at})=>at===position));
  assert.equal(procession.call,null);
  procession.update(9000,true,()=>false,position);
  assert.equal(procession.call.text,'陰兵借道，生人迴避——');
  procession.update(9001,false,()=>false,position);
  assert.equal(procession.walking,false);
  procession.update(11_600,false,()=>false,position);
  assert.equal(procession.call,null);
  procession.reset();
  procession.update(12_000,true,()=>true,position);
  assert.equal(procession.call.text,'生人勿近——');
  procession.update(14_601,true,()=>true,position);
  assert.equal(procession.call,null,'Only one early warning during an uninterrupted walk');
  procession.reset();rings.length=0;
  for(const [time,onLanding] of [[0,false],[1600,false],[1680,true],[3280,false],[3400,false]]){
    now=time;
    procession.update(now,true,()=>false,position,onLanding);
  }
  assert.deepEqual(rings,[0,1680,3400]);
}
if(process.argv.includes('--unit'))process.exit();

const {chromium}=createRequire(import.meta.url)(process.env.XUANCHAO_PLAYWRIGHT??
  'C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright');
const browser=await chromium.launch({executablePath:process.env.XUANCHAO_CHROME??'C:/Program Files/Google/Chrome/Application/chrome.exe'});
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const errors=[];page.on('pageerror',error=>errors.push(error.message));
const url=pathToFileURL(resolve('玄潮群島-十一職成長試玩.html')).href;
try {
  await page.goto(url,{timeout:45000});
  await page.locator('#hero-roster').waitFor();
  const coverage=await page.evaluate(async ({samples,directions})=>{
    const {HeroGait}=await import('@xuanchao/map-class-gait.js');
    const {paintHero}=await import('@xuanchao/map-hero-art.js');
    const board=document.createElement('canvas');
    board.width=1028;board.height=90+samples.length*100;
    const c=board.getContext('2d');c.fillStyle='#1e2928';c.fillRect(0,0,board.width,board.height);
    c.fillStyle='#e6cf9c';c.font='bold 25px Microsoft JhengHei,sans-serif';c.fillText('刃與咒｜十二職八向步態',24,38);
    c.font='14px Microsoft JhengHei,sans-serif';
    for(let direction=0;direction<8;direction++)c.fillText(directions[direction],159+direction*105,75);
    const proof=document.createElement('canvas');
    proof.width=116;proof.height=103;
    const p=proof.getContext('2d');
    const result=[];
    for(let row=0;row<samples.length;row++){
      const role=samples[row];
      const top=85+row*99;
      c.fillStyle=row%2?'#273632':'#21302e';c.fillRect(13,top,1000,99);
      c.fillStyle='#e5dabd';c.font='15px Microsoft JhengHei,sans-serif';c.fillText(role.name,27,top+54);
      for(let direction=0;direction<8;direction++){
        const engine=new HeroGait();
        for(let n=0;n<18;n++)engine.advance(role,n*16,{distance:.105,moving:true,heading:direction*8});
        const first=engine.pose(280);
        p.clearRect(0,0,116,103);
        paintHero(p,role,58,87,{facing:direction*8,gait:first,marker:false});
        const pixels=p.getImageData(0,0,116,103).data.filter((_v,i)=>i%4===3&&_v>24).length;
        const image=proof.toDataURL();
        paintHero(c,role,166+direction*105,top+83,{facing:direction*8,gait:first,marker:false});
        p.clearRect(0,0,116,103);
        for(let n=18;n<35;n++)engine.advance(role,n*16,{distance:.136,moving:true,heading:direction*8});
        paintHero(p,role,58,87,{facing:direction*8,gait:engine.pose(544),marker:false});
        result.push({role:role.id,direction,pixels,changes:proof.toDataURL()!==image});
      }
    }

    for(const role of samples)for(let direction=0;direction<8;direction++){
      const sample=phase=>{
        p.clearRect(0,0,116,103);
        paintHero(p,role,58,86,{facing:direction*8,action:'walk',gait:{moving:true,phase,amp:1,bob:0},
          marker:false,shadow:false,samuraiEffects:false});
        return p.getImageData(23,58,70,39).data;
      };
      const raised=sample(Math.PI*.27), planted=sample(Math.PI*1.27);
      if(raised.filter((value,index)=>index%4===3&&value!==planted[index]).length<50)
        throw Error(role.id+' feet did not clearly alternate at heading '+direction);
    }

    return {result,image:board.toDataURL().split(',')[1]};
  },{samples:heroRoles,directions:gaitDirections});
  assert.equal(coverage.result.length,96);
  assert.ok(coverage.result.every(item=>item.pixels>800&&item.changes));
  if(process.argv.includes('--proof')){
    const {writeFile}=await import('node:fs/promises');
    await writeFile('玄潮群島-十一職八向步態.png',Buffer.from(coverage.image,'base64'));
  }
  await page.locator('[data-role=knight]').click();
  await page.locator('#hero-preview-motion').selectOption('walk');
  await page.locator('#hero-facing').fill('48');
  await page.locator('#hero-roster-enter').click();
  await page.locator('#hero-roster').waitFor({state:'hidden'});
  await page.locator('#scene').waitFor({state:'visible'});
  const coordinates=page.locator('#coordinates'), original=await coordinates.textContent();
  const stick=page.locator('#hero-joystick');
  assert.equal(await stick.isVisible(),false);
  const cdp=await page.context().newCDPSession(page);
  const x=76,y=Math.round(page.viewportSize().height*.60);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  await stick.waitFor({state:'visible'});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+28,y}]});
  await page.waitForFunction(initial=>document.getElementById('coordinates').textContent!==initial,original,{timeout:5000});
  const released=(await coordinates.textContent()).split(' · ').map(Number);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await stick.waitFor({state:'hidden'});
  // A released stick can finish the current diagonal tile at minimum movement speed.
  await page.waitForTimeout(1150);
  const stopped=await coordinates.textContent();
  assert.ok(stopped.split(' · ').map(Number).every((value,index)=>Math.abs(value-released[index])<=1));
  await page.waitForTimeout(350);
  assert.equal(await coordinates.textContent(),stopped);
  assert.deepEqual(errors,[]);
  console.log('96 directed gait poses rendered from the unified sprite atlases, with translation-only movement and a live mobile joystick stop.');
}finally{await browser.close();}

