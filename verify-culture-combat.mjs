import assert from 'node:assert/strict';
import { ClassVFXRegistry } from './map-class-vfx-registry.js';
import { demoStrikeRange,weaponStep } from './map-action-timeline-runner.js';
import { createHeroSkills } from './map-hero-skill-combat.js';
import { getHeroRole,heroRoles } from './map-hero-roles.js';
import { skillsFor } from './map-hero-skills.js';

assert.equal(heroRoles.length,11);
for(const role of heroRoles){
  assert.ok(ClassVFXRegistry.basic(role.id)?.clip);
  const skills=skillsFor(role);
  const expected=Array.from({length:10},(_,index)=>index+1).filter(index=>role.id!=='taoist'||index!==2);
  assert.equal(skills.length,expected.length);
  assert.equal(new Set(skills.map(skill=>skill.name)).size,expected.length);
  for(const [slot,skill] of skills.entries()){
    assert.equal(skill.id,role.id+'-cast-'+expected[slot]);
    assert.ok(skill.description);
    const vfx=ClassVFXRegistry.skill(skill.id);
    assert.ok(vfx?.body&&vfx.ground&&vfx.clip,skill.name);
  }
}
for(const role of ['greatsword','samurai','knight','berserker','ninja']){
  assert.equal(demoStrikeRange(role,{basic:true,range:1.6}),1.28);
  const swing={role,basic:true,time:0,releaseAt:400,ends:530};
  assert.ok(weaponStep(swing,400,36)>=18&&weaponStep(swing,400,36)<=26);
  assert.equal(weaponStep(swing,530,36),0);
}

function execute(roleId,slot,{wall=false,low=false}={}){
  const role=getHeroRole(roleId), dummy={x:2,y:0,hp:low?5:9999,rank:'normal',attrs:{hp:9999,armor:0}};
  const hero={x:0,y:0}, player={hp:100,maxHp:100,level:20,profile:{maxMp:100,spellPower:100}};
  const steps=[],hits=[];
  const cast=createHeroSkills({player,roleAt:()=>role,selectedAt:()=>dummy,unitsAt:()=>[dummy],positionAt:unit=>unit,
    safe:()=>false,clear:(_from,to)=>!wall||to.x<=dummy.x,notify:()=>{},
    hurt(target,amount,time){hits.push(time);target.hp=Math.max(0,target.hp-amount);}});
  const result=cast.cast(slot,hero,0);
  assert.ok(result.spec,result.error);
  for(let time=0;time<2500;time+=10){
    cast.update(time,hero);
    const step=cast.takeMove(time);
    if(step){steps.push(step);Object.assign(hero,step);}
  }
  return {dummy,steps,hits};
}
const orbit=execute('samurai',0);
assert.equal(orbit.hits.length,9);
assert.equal(orbit.steps.length,9);
assert.equal(new Set(orbit.steps.map(({x,y})=>x+':'+y)).size,8);
assert.ok(orbit.steps.every(step=>step.mode==='blink'));
assert.doesNotThrow(()=>execute('samurai',0,{low:true}));
const iai=execute('samurai',1,{low:true});
assert.equal(iai.dummy.hp,0);
assert.ok(iai.steps[0].x>iai.dummy.x);
assert.equal(execute('samurai',1,{wall:true}).steps.length,0);
const charge=execute('knight',5);
assert.ok(charge.steps[0].x>charge.dummy.x&&charge.steps[0].mode==='run');
assert.equal(charge.hits.length,1);
console.log('Verified 109 stable cast IDs and VFX profiles, five melee lunges, nine-step orbit, iai execution, wall collision and shield charge.');
