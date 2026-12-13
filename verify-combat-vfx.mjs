import assert from 'node:assert/strict';
import { ObjectPool } from './map-vfx-pool.js';
import { HitFeedback,hitFlashMs,hitstopMs,impactLimits,impactMaterial,isMeleeWeaponImpact } from './map-hit-feedback.js';
import { MonsterTier } from './map-monster-tiers.js';
import { ZoneSpawnRegistry } from './map-zone-spawn-registry.js';
import { isoTilemap } from './map-isometric-tilemap.js';
import { VFXManager,combatParticleCap,skillVFX,vfxCapacity } from './map-vfx-manager.js';
import { fireBlastRadius } from './map-skill-impact-art.js';
import { ClassVFXRegistry } from './map-class-vfx-registry.js';
import { ActionTimelineRunner } from './map-action-timeline-runner.js';
import { heroRoles } from './map-hero-roles.js';
import { additive,ground,groundScale } from './map-vfx-drawing.js';
import { castMotionOf, heroActionPhase } from './map-hero-cast-motion.js';
import { ProceduralActionAnimator } from './map-procedural-action-animator.js';
import { skillsFor } from './map-hero-skills.js';
import { basicContactDetails, buildBasicStrike, nextBasicComboStep } from './map-basic-strike.js';
import { strikeContact } from './map-strike-effects.js';
import { paintKnightCast,paintKnightFieldEffects } from './map-knight-fx.js';

assert.deepEqual(new Set(Object.keys(skillVFX).filter(id=>id!=='taoist-cast-2')),new Set(heroRoles.flatMap(role=>skillsFor(role).map(skill=>skill.id))));
for(const role of heroRoles){
  const profiles=[ClassVFXRegistry.basic(role.id),...skillsFor(role).map(skill=>ClassVFXRegistry.skill(skill.id))];
  assert.equal(profiles.length,['samurai','greatsword','berserker','jester','mage','ninja','alchemist','archer','priest','knight'].includes(role.id)?15:role.id==='taoist'?10:11);
  for(const profile of profiles)assert.ok(profile.ground&&profile.body&&profile.glow&&profile.clip);
}
{
  const project=(x,y)=>[160+(x+y)*10,120+(y-x)*5],hero={x:0,y:0};
  const calls=[];
  const c={globalAlpha:1,save(){},restore(){},beginPath(){},closePath(){},clip(){},translate(){},rotate(){},scale(){},transform(){},ellipse(){},
    moveTo(x,y){assert.ok(Number.isFinite(x)&&Number.isFinite(y));},
    lineTo(x,y){assert.ok(Number.isFinite(x)&&Number.isFinite(y));},fill(){calls.push(this.fillStyle);},stroke(){calls.push(this.strokeStyle);},
    arc(x,y,r){assert.ok(Number.isFinite(x+y+r)&&r>0);},
    createRadialGradient(){assert.fail('Knight low-power effects should use flat colors');}};
  const hit={x:3,y:1};
  const effect={origin:hero,target:hit,direction:{x:1,y:0},points:[hit],flight:210,guardianSpent:5,shieldImpact:{x:1.9,y:0}};
  for(const slot of [1,2,3,4,5,6,7]){
    calls.length=0;
    paintKnightCast(c,effect,ClassVFXRegistry.skill('knight-atk-'+slot),{elapsed:95},project,195,true);
    assert.ok(calls.length>0);
  }
  calls.length=0;
  paintKnightFieldEffects(c,[{id:'knight-sup-1'},{type:'knightDeadline'}],
    [{type:'knightRipple',at:hero,direction:{x:1,y:0},time:100,until:630,counter:true}],
    [{...hit,entries:[['root',{skillId:'knight-atk-2'}]]}],project,hero,8,200,true);
  for(const color of ['#effbff','#ff483d','#be78eb'])assert.ok(calls.includes(color),color);
}
const runner=new ActionTimelineRunner(), emitted=[];
const clip={id:'samurai-atk-6',role:'samurai',starts:100,release:220,ends:500,pulses:[{at:262,targets:[]}]};
for(const time of [98,101,219,220,224,261,262,400])runner.advance(clip,time,(phase,_line,at)=>emitted.push([phase,at]));
assert.deepEqual(emitted,[['anticipation',100],['release',220],['contact',262]]);
assert.equal(groundScale,.5);
const drawing={save(){},restore(){},translate(){},scale(x,y){assert.deepEqual([x,y],[1,.5]);}};
ground(drawing,5,10,ctx=>assert.equal(ctx,drawing));
additive(drawing,ctx=>assert.equal(ctx.globalCompositeOperation,'lighter'));

const pool=new ObjectPool(2);
const first=pool.acquire({start:10,end:100});
pool.acquire({start:10,end:100});
assert.equal(pool.acquire({start:12,end:102}),null);
pool.each(100);
assert.equal(pool.size,0);
assert.ok(first===pool.acquire({start:110,end:120})||first===pool.acquire({start:110,end:120}));

{
  const regular=new VFXManager(),lowPower=new VFXManager(),hero={x:3,y:6};
  regular.offerSpiritPaper(hero,0,0,false,()=>.75);
  lowPower.offerSpiritPaper(hero,0,0,true,()=>.75);
  assert.equal(regular.particles.size,3);
  assert.equal(lowPower.particles.size,1);
  regular.particles.each(740,paper=>{
    assert.equal(paper.shape,'paperMoney');
    assert.equal(paper.end-paper.flight,1500);
  });
  regular.particles.each(2240);
  assert.equal(regular.particles.size,0);
  for(let i=0;i<vfxCapacity.particles;i++)regular.offerSpiritPaper(hero,3000,0,false,()=>.75);
  assert.equal(regular.particles.size,vfxCapacity.particles);
}

const hit=new HitFeedback(), target={hp:100};
const impact={x:3,y:4,time:100,origin:{x:2,y:4},actionStart:50,amount:15};
hit.hit(target,impact);
assert.ok(hit.pose(target,100+hitFlashMs-1).flash);
assert.equal(hit.pose(target,100+hitFlashMs).flash,false);
assert.deepEqual(hit.camera(110),{x:0,y:0});
hit.promote(target,100,50);
assert.equal(hit.pose(target,123).time,100);
assert.equal(hit.actorTime(100+hitstopMs-1,50),100);
assert.equal(hit.actorTime(100+hitstopMs,50),130);
assert.notEqual(hit.camera(110).x,0);
assert.deepEqual(hit.camera(110,true),{x:0,y:0});
assert.equal(hit.actorTime(120,50,true),120);
hit.hit({}, {...impact,condition:'poison'});
const signature=new HitFeedback(), dragon=ClassVFXRegistry.skill('samurai-atk-5');
assert.equal(dragon.stop,52);
signature.cast({id:dragon.id,origin:{x:0,y:0},target:{x:0,y:2}},100);
const released=signature.camera(100);
assert.ok(Math.abs(released.x-2*released.y)<1e-6);
assert.ok(Math.hypot(released.x,released.y)>=4);
for(const unit of [target,{hp:1}]){
  signature.hit(unit,{...impact,skillId:dragon.id,critical:true,actionStart:50,time:150});
  assert.equal(signature.pose(unit,201).time,150);
  assert.equal(signature.pose(unit,202).time,202);
}
assert.equal(signature.actorTime(201,50),150);
assert.equal(signature.actorTime(202,50),202);
assert.equal(signature.actorTime(175,50,true),175);
const shake=signature.camera(150,false,1.3);
assert.ok(Math.abs(Math.hypot(shake.x,shake.y)*1.3-10)<1e-6);
signature.hit(target,{...impact,skillId:dragon.id,actionStart:50,time:220});
assert.equal(signature.actorTime(251,50),251);

const contact={confirmed:true,role:'greatsword',strikeType:'blade',amount:50,time:100,x:2,y:2,origin:{x:1,y:1}};
const mob={name:'潮間野豬',rank:'normal'};
const boss={name:'深海骸骨巨龍・奧西里斯',tier:MonsterTier.WORLD_BOSS};
const undead={name:'白毛殭屍',element:'亡靈'};
const monsters=Object.values(ZoneSpawnRegistry).flatMap(zone=>zone.normal);
const rock=monsters.find(species=>species.id.endsWith('-gargoyle'));
assert.equal(impactMaterial(monsters.find(species=>species.id.endsWith('-tentacle'))),'flesh');
assert.equal(impactMaterial(monsters.find(species=>species.id.endsWith('-boar'))),'flesh');
assert.equal(impactMaterial(boss),'undead');
assert.equal(impactMaterial(undead),'undead');
for(const material of monsters.filter(species=>species.impactMaterial==='mineral'))assert.equal(impactMaterial(material),'mineral');
for(const strikeType of ['blade','iai','shield','hammer','twin'])assert.ok(isMeleeWeaponImpact({...contact,strikeType}));
for(const invalid of [{confirmed:false},{actualAmount:0},{amount:'未命中'},{condition:'bleed'},{magic:true},
  {style:'hammerReturn',strikeType:'hammer'},{style:'boomerang',strikeType:'shield'},{strikeType:'point'},
  {style:'thunder',strikeType:'earth'},{style:'shuriken',strikeType:'twin'},{tomeReflection:true}])
  assert.ok(!isMeleeWeaponImpact({...contact,...invalid}));

function ink(){
  const drawn=[],positions=[];
  const ctx={globalAlpha:1,save(){},restore(){},scale(){},rotate(){},beginPath(){},moveTo(){},lineTo(){},
    quadraticCurveTo(){},closePath(){},ellipse(){},translate(){},
    fillRect(){},fill(){drawn.push({color:this.fillStyle,alpha:this.globalAlpha,blend:this.globalCompositeOperation});}};
  const projection=(x,y)=>{const point=isoTilemap.worldToScreen(x,y);positions.push(point);return point;};
  return {ctx,projection,drawn,positions};
}
function air(feedback,time){
  const trace=ink();
  feedback.paintImpactAir(trace.ctx,trace.projection,time);
  return trace;
}
function stains(feedback,time){
  const trace=ink();
  feedback.paintImpactGround(trace.ctx,trace.projection,time);
  return trace.drawn;
}
const lightHit=new HitFeedback({visualRandom:()=>0}), strongHit=new HitFeedback({visualRandom:()=>.9999});
lightHit.hit(mob,contact);
assert.equal(lightHit.pose(mob,100).x,2.6);
assert.notEqual(lightHit.pose(mob,112).x,2.6*(1-12/146)**2);
assert.equal(lightHit.pose(mob,112,true).x,0);
assert.equal(lightHit.pose(mob,149).flash,true);
assert.equal(lightHit.pose(mob,150).flash,false);
strongHit.hit(mob,{...contact,skillId:'samurai-atk-5',strikeType:'iai',style:'dragons',actor:false});
assert.equal(strongHit.pose(mob,100).x,4);
const lightTrace=air(lightHit,160), strongTrace=air(strongHit,160);
assert.equal(lightTrace.drawn.length,8);
assert.equal(strongTrace.drawn.length,35);
assert.deepEqual(new Set(lightTrace.drawn.map(entry=>entry.color)),new Set(['#a6202b','#6a1420','#d03536']));
const [hitX,hitY]=isoTilemap.worldToScreen(contact.x,contact.y);
const angle=([x,y])=>Math.atan2(y-hitY,x-hitX)*180/Math.PI;
assert.ok(Math.abs(angle(lightTrace.positions[0])+35)<.01);
assert.ok(Math.abs(angle(strongTrace.positions[0])-35)<.01);
assert.equal(stains(lightHit,550).length,8);
assert.ok(stains(lightHit,5050)[0].alpha<stains(lightHit,600)[0].alpha);
assert.equal(stains(lightHit,11_000).length,0);
assert.equal(air(lightHit,11_000).drawn.length,0);

const materialHit=new HitFeedback({visualRandom:()=>.5});
materialHit.hit(boss,contact);
assert.equal(materialHit.pose(boss,100).x,0);
assert.ok(materialHit.pose(boss,124).flash);
assert.ok(air(materialHit,150).drawn.some(entry=>entry.color==='#a6a59c'));
assert.ok(air(materialHit,150).drawn.some(entry=>entry.color==='#302039'));
assert.ok(stains(materialHit,650).every(entry=>entry.color==='#24202a'));
materialHit.setImpactMode('off');
assert.equal(stains(materialHit,660).length,0);
materialHit.hit(mob,{...contact,time:660});
assert.equal(air(materialHit,670).drawn.length,0);
assert.ok(materialHit.pose(mob,670).flash);
materialHit.setImpactMode('sparks');
materialHit.hit(mob,{...contact,time:700});
assert.ok(air(materialHit,720).drawn.length>0);
assert.ok(air(materialHit,720).drawn.every(entry=>entry.blend==='lighter'));
assert.equal(stains(materialHit,1300).length,0);
materialHit.setImpactMode('full');
materialHit.hit(rock,{...contact,time:1400});
assert.ok(air(materialHit,1450).drawn.some(entry=>entry.color==='#382d29'));
assert.ok(air(materialHit,1450).drawn.some(entry=>entry.blend==='lighter'));
assert.equal(stains(materialHit,2000).length,0);

const water=new HitFeedback({canStain:()=>false});
water.hit(mob,contact);
assert.equal(stains(water,800).length,0);
const crowded=new HitFeedback({visualRandom:()=>0});
for(let time=100;time<=2100;time+=500){
  for(let i=0;i<20;i++)crowded.hit(mob,{...contact,critical:true,time});
  assert.equal(air(crowded,time+10).drawn.length,impactLimits.airborne);
  stains(crowded,time+480);
}
assert.equal(stains(crowded,2800).length,impactLimits.decals);
assert.equal(stains(crowded,13_000).length,0);

const vfx=new VFXManager(), role='taoist', skill=skillsFor(role)[0];
const effect={...skill,role,starts:50,release:150,ends:920,pulses:[],origin:{x:0,y:0},aimTarget:{x:1,y:1}};
vfx.sync([effect],[],[],49);
assert.equal(vfx.particles.size,0);
vfx.sync([effect],[],[],50);
const windup=vfx.particles.size;
assert.ok(windup>0);
vfx.sync([effect],[],[],149);
assert.equal(vfx.particles.size,windup);
vfx.sync([effect],[],[],150);
assert.ok(vfx.particles.size>windup);
const afterRelease=vfx.particles.size;
vfx.sync([effect],[impact,impact],[],150);
assert.equal(vfx.particles.size,afterRelease);
assert.equal(vfx.floating.size,1);
vfx.sync([],[],[],1500);
assert.equal(vfx.floating.size+vfx.particles.size,0);

const center={x:2,y:3}, action={id:dragon.id,role:'samurai',starts:50,release:180,ends:1200,origin:{x:1,y:1},aimTarget:center,
  pulses:[{at:190,index:0,targets:[center]},{at:260,index:1,targets:[center]}]};
const highlights=new VFXManager();
highlights.sync([action],[],[],190);
assert.equal(highlights.contacts.size,1);
const sparks=[];
highlights.particles.each(259,entry=>{if(entry.start===260)sparks.push(entry);});
assert.equal(sparks.length,0);
highlights.sync([action],[],[],260);
highlights.particles.each(260,entry=>{if(entry.start===260)sparks.push(entry);});
assert.equal(sparks.length,8,'The second cut spawns impact sparks at contact');
const samurai=getRole('samurai'), knight=getRole('knight');
function getRole(id){return heroRoles.find(role=>role.id===id);}
const echo=(role,id)=>({origin:action.origin,target:center,releaseAt:180,visualDestination:center,spec:{id,advance:2}});
highlights.emitAfterimages(echo(samurai,'samurai-atk-6'),250,{role:samurai,facing:8});
assert.equal(highlights.afterimages.size,6);
highlights.emitAfterimages({...echo(knight,'knight-atk-4'),visualBlocked:true},250,{role:knight,facing:8});
assert.equal(highlights.afterimages.size,6);
for(let i=0;i<15;i++)highlights.burst(center,350,'#bbcff5',75);
assert.equal(highlights.particles.size,vfxCapacity.particles);
assert.equal(vfxCapacity.particles+impactLimits.airborne,combatParticleCap);
assert.equal(combatParticleCap,400);
assert.equal(highlights.renderQuality(2,1),0);
highlights.sync([],[],[],3000);
assert.equal(highlights.particles.size+highlights.contacts.size+highlights.afterimages.size,0);
assert.equal(highlights.renderQuality(2,1),2);

const fireball=ClassVFXRegistry.skill('ninja-atk-2');
const wheel={id:fireball.id,role:'ninja',starts:50,release:180,flight:104,ends:1100,hitInterval:110,
  origin:{x:1,y:1},aimTarget:center,radius:2.8,pulses:[{at:284,index:0,targets:[center]}]};
const fireFx=new VFXManager();
fireFx.sync([wheel],[],[],219);
const flyingKinds=new Set();
fireFx.particles.each(219,particle=>flyingKinds.add(particle.shape));
for(const kind of ['flame','smoke','spark'])assert.ok(flyingKinds.has(kind));
const fieldLight=(time,effects)=>{
  const samples=[],blends=[];
  const c={globalAlpha:1,save(){},restore(){},translate(x,y){samples.push([x,y]);},scale(){},
    createRadialGradient(){return {addColorStop(){}};},fillRect(){blends.push(this.globalCompositeOperation);}};
  fireFx.collectLights(effects,null,(x,y)=>isoTilemap.worldToScreen(x,y,{screenX:100,screenY:100}),time,
    {quality:2,width:390,height:844});
  fireFx.paintLights(c);
  assert.ok(blends.every(blend=>blend==='lighter'));
  return samples;
};
const [firstLamp]=fieldLight(219,[wheel]),[secondLamp]=fieldLight(242,[wheel]);
assert.ok(secondLamp[0]>firstLamp[0],'The light follows the flying wheel across the ground');
fireFx.sync([wheel],[],[],284);
let blast;
fireFx.contacts.each(284,contact=>{blast=contact;});
assert.equal(blast.kind,'fireStar');
assert.equal(blast.mark,'char');
assert.ok(Math.abs(blast.radius/(isoTilemap.halfWidth*Math.SQRT2)*2-2.8)<1e-9);
assert.ok(Math.abs(blast.radius-fireBlastRadius*2.8/2.5)<1e-9);
assert.ok(fieldLight(284,[wheel]).length>=1);
const fireCamera=new HitFeedback();
fireCamera.hit(mob,{...impact,skillId:fireball.id});
assert.ok(Math.abs(Math.hypot(fireCamera.camera(100).x,fireCamera.camera(100).y)-5)<1e-9);
const lightning=new HitFeedback(), flashes=[];
lightning.cast({id:'taoist-cast-1',origin:wheel.origin,target:center},100);
const viewportFlash={globalAlpha:1,save(){},restore(){},fillRect(...area){flashes.push({area,blend:this.globalCompositeOperation});}};
lightning.paintLightningFlash(viewportFlash,390,844,100);
lightning.paintLightningFlash(viewportFlash,390,844,106,true);
lightning.paintLightningFlash(viewportFlash,390,844,176);
assert.deepEqual(flashes,[{area:[0,0,390,844],blend:'screen'}]);
const falling={...wheel,id:'mage-atk-7',role:'mage',flight:0,pulses:[]};
const sky=new VFXManager();
sky.sync([falling],[],[],401);
assert.equal(sky.contacts.size,3,'Meteor columns occur at all three ground strikes even without an enemy');

const animator=new ProceduralActionAnimator();
const project=(x,y)=>[x*24,y*12];
const test={time:0,releaseAt:100,impactAt:100,lock:280,origin:{x:0,y:0},target:{x:1,y:0},spec:skillsFor('greatsword')[0]};
test.clip=castMotionOf('greatsword',test.spec);
assert.equal(animator.combatPose(99,test,project).stage,'anticipation');
assert.equal(animator.combatPose(100,test,project).stage,'active');
assert.ok(animator.combatPose(128,test,project).swing>.70);
assert.equal(animator.combatPose(185,test,project).stage,'recovery');
assert.deepEqual(animator.sample(128,test,project),{offsetX:0,offsetY:0});
assert.ok(animator.combatPose(279,test,project).rest>.95);
assert.equal(animator.combatPose(280,test,project),null);
const forms=Array.from({length:4},(_,side)=>buildBasicStrike(samurai,{passives:{}},{x:0,y:0},{x:1,y:0},1000,0,side));
assert.deepEqual(forms.map(form=>form.bladeBeat),['kesa','gyakufu','cross','jodan']);
for(const form of forms){
  const {time,releaseAt,activeUntil,ends,hitAt,comboStep}=form, span=ends-time;
  assert.ok(Math.abs((releaseAt-time)/span-.25)<1e-9);
  assert.ok(Math.abs((activeUntil-releaseAt)/span-.30)<1e-9);
  assert.ok(Math.abs((ends-activeUntil)/span-.45)<1e-9);
  assert.equal(heroActionPhase(form,hitAt).stage,'active');
  assert.equal(nextBasicComboStep('samurai',form,ends+2200),comboStep%4+1);
  assert.equal(nextBasicComboStep('samurai',form,ends+2201),1);
  const presentation=strikeContact('iai',{role:'samurai',comboStep,actor:true});
  assert.equal(presentation.actorStop,comboStep===4?40:0);
}
assert.ok(forms[2].followHit>forms[2].hitAt&&forms[2].followHit<forms[2].activeUntil);
const jodan=forms.at(-1), contactAt=jodan.hitAt, stop=new HitFeedback();
stop.hit(mob,{...contact,role:'samurai',strikeType:'iai',comboStep:4,time:contactAt,actionStart:jodan.time,
  presentation:strikeContact('iai',{role:'samurai',comboStep:4,actor:true})});
assert.equal(stop.actorTime(contactAt+39,jodan.time),contactAt);
assert.equal(stop.actorTime(contactAt+40,jodan.time),contactAt);
assert.ok(stop.actorTime(contactAt+55,jodan.time)>contactAt);
assert.equal(stop.actorTime(contactAt+102,jodan.time),contactAt+102);
assert.equal(stop.actorTime(contactAt+25,jodan.time,true),contactAt+25);
assert.ok(Math.hypot(...Object.values(stop.camera(contactAt)))>0);
const knightForms=Array.from({length:4},(_,side)=>buildBasicStrike(knight,{passives:{}},{x:0,y:0},{x:1,y:0},1000,0,side));
assert.deepEqual(knightForms.map(form=>form.bladeBeat),['shieldCut','shieldBash','shieldThrust','shieldChop']);
const stances=new Set();
for(const form of knightForms){
  const {time,releaseAt,activeUntil,ends,hitAt,comboStep}=form, span=ends-time;
  assert.ok(Math.abs((releaseAt-time)/span-.25)<1e-9);
  assert.ok(Math.abs((activeUntil-releaseAt)/span-.30)<1e-9);
  assert.ok(Math.abs((ends-activeUntil)/span-.45)<1e-9);
  assert.equal(nextBasicComboStep('knight',form,ends+2200),comboStep%4+1);
  assert.equal(nextBasicComboStep('knight',form,ends+2201),1);
  assert.equal(form.followHit,null);
  const contact=basicContactDetails(form,false);
  assert.equal(contact.bonusPoise??0,comboStep===2?24:0);
  const hit=strikeContact(contact.strikeType,contact);
  assert.equal(hit.actorStop,[14,24,16,40][comboStep-1]);
  assert.equal(hit.finisher,comboStep===4);
  const active=animator.combatPose(hitAt,form,project);
  assert.equal(active.stage,'active');
  assert.equal(active.rest,0);
  assert.equal(animator.combatPose(ends-1,form,project).frame,0);
  stances.add([active.rotation,active.lean,active.scaleY].join());
}
assert.equal(stances.size,4);
for(const role of heroRoles){
  const basic=buildBasicStrike(role,{passives:{}},{x:0,y:0},{x:2,y:1},10);
  for(const action of [basic,...skillsFor(role).map(spec=>({...test,spec,role:role.id,clip:castMotionOf(role,spec)}))]){
    const poses=[action.time+.1,action.releaseAt+1,(action.lock??action.ends)-1].map(time=>animator.combatPose(time,action,project));
    assert.deepEqual(poses.map(pose=>pose.stage),[action.releaseAt===action.time?'active':'anticipation','active','recovery']);
    assert.ok(poses.every(pose=>[pose.rotation,pose.scaleY,pose.aim].every(Number.isFinite)));
  }
}
console.log('Twelve role timelines and the four samurai and knight forms verified, including the 25/30/45 split and a 40ms confirmed finisher stop.');
console.log('159 skills and 12 basic profiles, moving ground light, 2.8-tile fire blast, 5px impact shake, lightning flash and 400 combat particles verified.');
console.log('35° melee spray, 8–18/25–35 drops per burst, material palettes, boss bracing, display modes and 96/120 resident caps verified.');

