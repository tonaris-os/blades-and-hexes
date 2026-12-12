import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {kumanPassive,academyGate,academyOnly,skillsFor} from './map-hero-skills.js';
import {getHeroRole} from './map-hero-roles.js';
import {createHeroSkills} from './map-hero-skill-combat.js';
import {createKumanBond} from './map-kuman-thong.js';
import {createLootStore} from './map-loot.js';
import {SaveManager} from './map-save.js';
import {createVillage} from './map-village-rts.js';
import {VFXManager,vfxCapacity} from './map-vfx-manager.js';
import {productionBrowser,seedCombatSlot} from './qa-production-browser.mjs';

const role=getHeroRole('hexer');
const hero={x:18,y:18};
const target={x:24.7,y:18,hp:10_000,active:true,rank:'normal',attrs:{armor:12,magicArmor:20}};
const closer={...target,x:20.5};
function runtime({rank=1,bond=createKumanBond(),safe=()=>false,targets=[closer,target]}={}){
  const hit=[];
  const player={hp:400,maxHp:400,level:30,profile:{spellPower:100,armor:80,magicArmor:60,
    manaRegen:20,attributes:{int:40,spi:35}}};
  const engine=createHeroSkills({player,roleAt:()=>role,selectedAt:()=>targets.at(-1),unitsAt:()=>targets,
    positionAt:mob=>mob,safe,clear:()=>true,random:()=>.1,kumanBond:bond,
    rankAt:id=>id===kumanPassive.id?rank:1,notify:()=>{},hurt(...args){hit.push(args);}});
  return {engine,hit,bond};
}

assert.equal(academyGate(kumanPassive.id),2);
assert.equal(academyOnly(role,kumanPassive.id),true);
assert.equal(skillsFor(role).some(skill=>skill.id===kumanPassive.id),false);
const untrained=runtime({rank:0});
untrained.engine.update(0,hero);
untrained.engine.update(20_000,hero);
assert.equal(untrained.engine.kumanCount,0);
assert.equal(untrained.engine.kumanSummonSeconds(20_000),null);

const kit=runtime();
kit.engine.update(0,hero);
assert.equal(kit.engine.kumanSummonSeconds(0),5);
kit.engine.update(4999,hero);
assert.equal(kit.engine.kumanSummonSeconds(4999),1);
assert.equal(kit.engine.kumanCount,0);
kit.engine.update(5000,hero);
assert.equal(kit.engine.kumanSummonSeconds(5000),5);
assert.equal(kit.engine.kumanCount,1);
const [first]=kit.engine.summons;
assert.equal(first.expires,65_000);
assert.equal(first.maxHp,180);
assert.equal(first.profile.armor,36);
assert.equal(first.profile.magicArmor,27);
kit.engine.update(10_000,hero);
kit.engine.update(15_000,hero);
assert.equal(kit.engine.kumanCount,3);
assert.equal(new Set(kit.bond.pets.map(pet=>pet.orbit)).size,3);
for(const pet of kit.bond.pets)assert.ok(Math.abs(Math.hypot(pet.x-hero.x,pet.y-hero.y)-1.42)<.02);
first.hp=5;
kit.engine.update(19_999,hero);
assert.equal(first.hp,5);
kit.engine.update(20_000,hero);
assert.equal(kit.engine.kumanCount,3);
assert.equal(first.hp,first.maxHp);
assert.equal(first.expires,80_000);

const last=kit.engine.summons.at(-1);
last.hp=0;
kit.engine.update(20_100,hero);
assert.equal(kit.engine.kumanCount,2);
assert.ok(!kit.engine.summons.includes(last));
// Crossing before the next summon carries both living pets and the original deadline.
const arrival={x:40,y:40};
const safeTarget={...target,x:43,y:40};
const transferred=runtime({bond:kit.bond,safe:()=>true,targets:[safeTarget]});
transferred.engine.update(23_000,arrival);
assert.equal(transferred.engine.kumanCount,2);
assert.equal(transferred.engine.kumanSummonSeconds(23_000),2);
transferred.engine.update(24_999,arrival);
assert.equal(transferred.engine.kumanCount,2);
transferred.engine.update(25_000,arrival);
assert.equal(transferred.engine.kumanCount,3);
assert.equal(new Set(transferred.engine.summons.map(pet=>pet.orbit)).size,3);
assert.notEqual(transferred.engine.summons.find(pet=>pet.orbit===last.orbit),last);
for(const pet of transferred.engine.summons)assert.ok(Math.hypot(pet.x-arrival.x,pet.y-arrival.y)<1.6);
const walked={x:40.6,y:40.8};
for(let time=25_020;time<=25_500;time+=20)transferred.engine.update(time,walked);
for(const pet of transferred.engine.summons)assert.ok(Math.hypot(pet.x-walked.x,pet.y-walked.y)<1.6);
assert.equal(transferred.hit.length,0);
assert.ok(!transferred.engine.visuals.some(visual=>visual.style==='kumanOrb'));
const blink={x:55,y:39};
transferred.engine.update(25_520,blink);
for(const pet of transferred.engine.summons)assert.ok(Math.hypot(pet.x-blink.x,pet.y-blink.y)<1.6);
const expiredIds=new Set(transferred.engine.summons.map(pet=>pet.id));
transferred.engine.update(90_000,blink);
assert.equal(transferred.engine.kumanCount,1,'A stalled frame does not spawn a backlog');
assert.ok(!expiredIds.has(transferred.engine.summons[0].id));

function castSpirits(rank){
  const field=runtime({rank});
  field.engine.update(0,hero);
  let sawFlight=false,castAt;
  for(let time=5000;time<=6900;time+=20){
    field.engine.update(time,hero);
    const flight=field.engine.visuals.find(visual=>visual.style==='kumanOrb'&&visual.ends>time);
    if(flight){
      sawFlight=true;
      castAt??=time;
      assert.equal(flight.unit,target);
      assert.ok(Math.hypot(flight.origin.x-target.x,flight.origin.y-target.y)>6.5);
    }
  }
  assert.ok(sawFlight);
  assert.equal(field.hit.length,1);
  const [[victim,damage,impactAt,,effect]]=field.hit;
  assert.equal(victim,target);
  assert.ok(impactAt>castAt);
  assert.equal(effect.magic,true);
  assert.equal(effect.sourceUnit.kuman,true);
  return damage;
}
assert.ok(castSpirits(5)>castSpirits(1));
const blocked=runtime({targets:[{...target,x:30}]});
blocked.engine.update(0,hero);
for(let time=5000;time<9000;time+=50)blocked.engine.update(time,hero);
assert.equal(blocked.hit.length,0);

const bookData=new Map();
const saves=new SaveManager({getItem:key=>bookData.get(key)??null,setItem:(key,value)=>bookData.set(key,value),removeItem:key=>bookData.delete(key)});
saves.create(1,'hexer','降頭師測試');
const session=saves.open(1);
const village=createVillage(Date.now(),()=>.08);
village.age=1;
village.buildings[0].level=2;
village.buildings.push({id:village.seq++,kind:'academy',x:82,y:80,level:1,hp:100,work:0});
const materials=[{id:'academy_rune',rarity:'common',level:1,quantity:2},{id:'academy_boss',rarity:'rare',level:1,quantity:1}];
session.storage.setItem('xuanchao-adventure-loot-v1',JSON.stringify({wallet:1000,bag:materials}));
assert.equal(session.commitVillageFinance(village).status,'success');
let loot=createLootStore(session.storage,{accountVault:session,roleAt:()=>role.id});
assert.equal(loot.researchVillagePassive(role.id,kumanPassive.id).status,'academyLevel');
village.buildings.at(-1).level=2;
assert.equal(session.commitVillageFinance(village).status,'success');
loot=createLootStore(session.storage,{accountVault:session,roleAt:()=>role.id});
assert.deepEqual(loot.researchVillagePassive(role.id,kumanPassive.id),{status:'success',rank:1});
assert.equal(saves.inspect(1).data.learnedSkills[kumanPassive.id].rank,1);
assert.equal(loot.wallet,900);

const normal=new VFXManager(),lowPower=new VFXManager();
const hit={style:'kumanOrb',time:100,x:2,y:3,amount:45,actualAmount:45,confirmed:true,role:'hexer',magic:true,sourceUnit:{kuman:true}};
normal.sync([],[hit],[],100,null,false);
lowPower.sync([],[hit],[],100,null,true);
assert.ok(normal.particles.size>lowPower.particles.size&&lowPower.particles.size>0);
assert.ok(normal.particles.size<=vfxCapacity.particles);
console.log('Kuman Thong Lv.2 research, five-second timer, three-slot triangle, refresh, defeat/expiry, sanctuary transfer, spell range, rank damage, and pooled particles verified.');

if(process.argv.includes('--browser')){
 const {browser,page,assets,origin,errors}=await productionBrowser({
   viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true,reducedMotion:'reduce',
 });
 try{
   const sceneModule=assets+'map-preview.js';
   await page.route(origin+sceneModule,async route=>{
     const body=await readFile(new URL('./dist'+sceneModule,import.meta.url),'utf8');
     await route.fulfill({contentType:'text/javascript',body:body+`
       export const inspectFollowers=()=>({zone:region.id,player,ids:sceneSummons().map(pet=>pet.id),
         offsets:sceneSummons().map(pet=>Math.hypot(pet.x-player.x,pet.y-player.y))});
       export function visitTestZone(id){
         const zone=getRegion(id);
         return transitTo(zone,zone.spawn,undefined,'驗證召喚物過圖');
       }`
     });
   });
   await page.addInitScript(()=>{Math.random=()=>.09;});
   await page.goto(origin);
   await seedCombatSlot(page,assets,{role:'hexer',name:'古曼童試戰',training:{[kumanPassive.id]:{rank:1},'hexer-cast-2':{rank:1}},hotbar:['hexer-cast-2']});
   await page.goto(origin+'/play/kuman#play-1');
   await page.waitForFunction(()=>document.querySelector('#combat-mana')?.textContent.includes('古曼童 0 / 3 · 下次召喚'));
   assert.equal(await page.locator('#render-low-power').isChecked(),true);
   await page.waitForFunction(()=>document.querySelector('#combat-mana')?.textContent.includes('古曼童 1 / 3 · 下次召喚'));
   await page.locator('#hero-skill-open').tap();
   await page.locator('[data-skill-category=passive]').tap();
   const passive=page.locator('[data-skill-id="hexer-passive-9"]');
   assert.equal(await passive.getAttribute('data-learned'),'true');
   assert.match(await passive.textContent(),/研究院 Lv\.2.*每 5 秒.*古曼童/);
   assert.equal(await passive.locator('[data-assign-skill]').count(),0);
   const paint=await page.evaluate(async assets=>{
     const {loadKumanArt,paintKuman,paintKumanProjectile}=await import(assets+'map-kuman-thong-art.js');
     await loadKumanArt(assets+'world-summoned-kuman-thong.webp');
     const canvas=Object.assign(document.createElement('canvas'),{width:180,height:120});
     const c=canvas.getContext('2d',{willReadFrequently:true});
     const originalGradient=c.createRadialGradient.bind(c);
     let gradients=0,glows=0;
     const drawImage=c.drawImage.bind(c);
     c.drawImage=(image,...args)=>{if(image.width===64&&image.height===64)glows++;return drawImage(image,...args);};
     c.createRadialGradient=(...args)=>{gradients++;return originalGradient(...args);};
     const pet={orbit:0,born:0,attackAt:1000,aim:{x:1,y:0},moving:true};
     const projectile={starts:1000,ends:1500,origin:{x:52,y:85},target:{x:104,y:85}};
     const project=(x,y)=>[x,y];
     paintKuman(c,pet,72,95,1200,{lowPower:true});
     paintKumanProjectile(c,projectile,project,1200,true);
     const rgba=c.getImageData(0,0,180,120).data;
     let filled=0,green=0;
     for(let i=0;i<rgba.length;i+=4){
       if(rgba[i+3]>100)filled++;
       if(rgba[i+1]>rgba[i]*1.30&&rgba[i+1]>rgba[i+2]*1.12&&rgba[i+3]>100)green++;
     }
     const low=gradients,lowGlow=glows;
     paintKuman(c,pet,72,95,1200,{lowPower:false});
     paintKumanProjectile(c,projectile,project,1200,false);
     return {filled,green,low,lowGlow,fullGlow:glows-lowGlow};
   },assets);
   assert.ok(paint.filled>350&&paint.green>40);
   assert.equal(paint.low,0);
   assert.equal(paint.lowGlow,0);
   assert.ok(paint.fullGlow>=3);
   const hexerVisit=await page.evaluate(async path=>{
     const scene=await import(path);
     const before=scene.inspectFollowers();
     return {before,entered:scene.visitTestZone('core-harbor'),after:scene.inspectFollowers()};
   },sceneModule);
   assert.ok(hexerVisit.entered&&hexerVisit.before.ids.length>0);
   assert.equal(hexerVisit.after.zone,'core-harbor');
   assert.deepEqual(hexerVisit.after.ids,hexerVisit.before.ids);
   assert.ok(hexerVisit.after.offsets.every(distance=>distance<=1.6));
   await page.waitForFunction(async ({path,ids})=>{
     const state=(await import(path)).inspectFollowers();
     return state.zone==='core-harbor'&&state.ids.length>ids.length&&ids.every(id=>state.ids.includes(id));
   },{path:sceneModule,ids:hexerVisit.before.ids},{timeout:8000});

   await page.goto(origin);
   await seedCombatSlot(page,assets,{slot:2,role:'taoist',name:'安全區陰兵'});
   await page.goto(origin+'/play/taoist#play-2');
   await page.waitForFunction(()=>document.querySelector('#combat-mana')?.textContent.includes('殭屍'));
   assert.ok(await page.evaluate(async path=>(await import(path)).visitTestZone('core-harbor'),sceneModule));
   await page.waitForFunction(async path=>{
     const state=(await import(path)).inspectFollowers();
     return state.zone==='core-harbor'&&state.ids.length>=2;
   },sceneModule,{timeout:15000});
   const taoistVisit=await page.evaluate(async path=>{
     const scene=await import(path);
     const before=scene.inspectFollowers();
     return {before,entered:scene.visitTestZone('core-bamboo')};
   },sceneModule);
   assert.ok(taoistVisit.entered);
   await page.waitForFunction(async ({path,ids})=>{
     const state=(await import(path)).inspectFollowers();
     return state.zone==='core-bamboo'&&ids.every(id=>state.ids.includes(id));
   },{path:sceneModule,ids:taoistVisit.before.ids});
   assert.deepEqual(errors,[]);
   console.log('390×844 mobile HUD, low-power effects, timed summoning for both companions in town, and safe-zone travel verified.');
 }finally{await browser.close();}
}
