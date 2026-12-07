import assert from 'node:assert/strict';
import { ObjectPool } from './map-vfx-pool.js';
import { HitFeedback,hitFlashMs,hitstopMs } from './map-hit-feedback.js';
import { VFXManager,skillVFX,vfxCapacity } from './map-vfx-manager.js';
import { ClassVFXRegistry } from './map-class-vfx-registry.js';
import { ActionTimelineRunner } from './map-action-timeline-runner.js';
import { heroRoles } from './map-hero-roles.js';
import { additive,ground,groundScale } from './map-vfx-drawing.js';
import { castMotionOf } from './map-hero-cast-motion.js';
import { ProceduralActionAnimator } from './map-procedural-action-animator.js';
import { skillsFor } from './map-hero-skills.js';

assert.deepEqual(new Set(Object.keys(skillVFX)),new Set(heroRoles.flatMap(role=>skillsFor(role).map(skill=>skill.id))));
for(const role of heroRoles){
  const profiles=[ClassVFXRegistry.basic(role.id),...skillsFor(role).map(skill=>ClassVFXRegistry.skill(skill.id))];
  assert.equal(profiles.length,11);
  for(const profile of profiles)assert.ok(profile.ground&&profile.body&&profile.glow&&profile.clip);
}
const runner=new ActionTimelineRunner(), emitted=[];
const clip={id:'samurai-cast-2',role:'samurai',starts:100,release:220,ends:500,pulses:[{at:262,targets:[]}]};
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
const signature=new HitFeedback(), dragon=ClassVFXRegistry.skill('samurai-cast-1');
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
highlights.particles.each(339,entry=>{if(entry.start===340)sparks.push(entry);});
assert.equal(sparks.length,0);
highlights.particles.each(340,entry=>{if(entry.start===340)sparks.push(entry);});
assert.equal(sparks.length,14);
const samurai=getRole('samurai'), knight=getRole('knight');
function getRole(id){return heroRoles.find(role=>role.id===id);}
const echo=(role,id)=>({origin:action.origin,target:center,releaseAt:180,visualDestination:center,spec:{id,advance:2}});
highlights.emitAfterimages(echo(samurai,'samurai-cast-2'),250,{role:samurai,facing:8});
assert.equal(highlights.afterimages.size,6);
highlights.emitAfterimages({...echo(knight,'knight-cast-6'),visualBlocked:true},250,{role:knight,facing:8});
assert.equal(highlights.afterimages.size,6);
for(let i=0;i<15;i++)highlights.burst(center,350,'#bbcff5',75);
assert.equal(highlights.particles.size,vfxCapacity.particles);
assert.equal(Object.values(vfxCapacity).reduce((a,b)=>a+b),350);
highlights.sync([],[],[],3000);
assert.equal(highlights.particles.size+highlights.contacts.size+highlights.afterimages.size,0);

const animator=new ProceduralActionAnimator();
const project=(x,y)=>[x*24,y*12];
const test={time:0,releaseAt:100,impactAt:100,lock:280,origin:{x:0,y:0},target:{x:1,y:0},spec:skillsFor('greatsword')[0]};
test.clip=castMotionOf('greatsword',test.spec);
assert.deepEqual(animator.sample(100,test,project),{offsetX:6,offsetY:0});
assert.ok(animator.sample(99,test,project).offsetX< -2.9);
assert.ok(animator.sample(270,test,project).offsetX<1);
const quick={...test,clip:'draw'};
assert.deepEqual(animator.sample(100,quick,project),{offsetX:5,offsetY:0});
assert.equal(animator.sample(280,quick,project),null);
console.log('110 skill and 11 basic profiles, directional 4–10px shake, 30/52ms pose holds, delayed sparks, six echoes, 350 pooled VFX slots and reclamation verified.');

