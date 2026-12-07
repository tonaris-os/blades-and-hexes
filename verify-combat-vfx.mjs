import assert from 'node:assert/strict';
import { ObjectPool } from './map-vfx-pool.js';
import { HitFeedback,hitFlashMs,hitstopMs } from './map-hit-feedback.js';
import { VFXManager,skillVFX } from './map-vfx-manager.js';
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
console.log('110 skill and 11 basic registry entries, 2:1 ground, Additive, bounded slot reuse, 50 ms flash, 30 ms hitstop and cast phase synchronization verified.');

