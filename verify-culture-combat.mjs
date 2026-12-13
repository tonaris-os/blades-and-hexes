import assert from 'node:assert/strict';
import { ClassVFXRegistry } from './map-class-vfx-registry.js';
import { buildBasicStrike } from './map-basic-strike.js';
import { monsterBodyRadius } from './map-combat-mechanics.js';
import { basicChainLength,demoStrikeRange,weaponStep } from './map-action-timeline-runner.js';
import { createHeroSkills } from './map-hero-skill-combat.js';
import { getHeroRole,heroRoles } from './map-hero-roles.js';
import { skillsFor } from './map-hero-skills.js';

assert.equal(heroRoles.length,12);
for(const role of heroRoles){
  assert.ok(ClassVFXRegistry.basic(role.id)?.clip);
  const skills=skillsFor(role);
  const expected=['samurai','greatsword','berserker','jester','mage','ninja','alchemist','archer','priest','knight'].includes(role.id)?['atk','sup'].flatMap(tag=>Array.from({length:7},(_,i)=>tag+'-'+(i+1))):
    Array.from({length:10},(_,i)=>i+1).filter(index=>role.id!=='taoist'||index!==2).map(index=>'cast-'+index);
  assert.equal(skills.length,expected.length);
  assert.equal(new Set(skills.map(skill=>skill.name)).size,expected.length);
  for(const [slot,skill] of skills.entries()){
    assert.equal(skill.id,role.id+'-'+expected[slot]);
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

function execute(roleId,slot,{wall=false,low=false,distance=2,auto=false,root=false,blockLunge=false,escape=false,land=true,leaveBeforeContact=false}={}){
  const role=getHeroRole(roleId), dummy={x:distance,y:0,hp:low?5:9999,rank:'normal',attrs:{hp:9999,armor:0}};
  const hero={x:0,y:0}, player={hp:100,maxHp:100,level:20,profile:{maxMp:100,spellPower:100}};
  const steps=[],hits=[];
  const cast=createHeroSkills({player,roleAt:()=>role,selectedAt:()=>dummy,unitsAt:()=>[dummy],positionAt:unit=>unit,
    safe:()=>false,clear:(_from,to)=>!wall||to.x<=dummy.x,canLunge:(_from,to)=>!blockLunge&&(!wall||to.x<=dummy.x),notify:()=>{},
    hurt(target,amount,time){hits.push(time);target.hp=Math.max(0,target.hp-amount);}});
  if(root)cast.afflictions.apply({type:'root',duration:1500},0,0,{forced:true});
  const result=cast.cast(slot,hero,0,auto?{fighting:true}:undefined);
  if(!result.spec)return {result};
  const effect=cast.visuals[0];
  let moving;
  for(let time=0;time<2500;time+=10){
    if(moving?.at<=time){Object.assign(hero,moving.step);moving=null;}
    cast.update(time,hero);
    const step=cast.takeMove(time);
    if(step){
      steps.push({...step,at:time});
      if(leaveBeforeContact)dummy.x=9;
      if(land&&step.duration)moving={step,at:time+step.duration};
      else if(land)Object.assign(hero,step);
    }
    if(escape&&hits.length===1)dummy.x=9;
  }
  return {result,dummy,steps,hits,effect};
}

for(const [slot,skill] of skillsFor('samurai').entries()){
  if(!skill.power){
    assert.ok(skill.kind==='self'&&skill.range===0||skill.kind==='selfRing'&&skill.range<=3.4);
    continue;
  }
  assert.equal(skill.kind,'target');
  assert.ok(skill.range>=2.2&&skill.range<=3.4&&skill.meleeContact);
  assert.equal(execute('samurai',slot,{distance:skill.range+.01,auto:true}).result.spec,undefined);
  const strike=execute('samurai',slot,{distance:skill.range-.04,auto:true});
  assert.equal(strike.result.spec.id,skill.id);
  assert.equal(strike.effect.flight,0);
  assert.ok(strike.steps.length);
  const contacts=strike.effect.pulses;
  assert.ok(contacts.every(({contactOrigin,targets})=>targets.every(target=>
    Math.hypot(target.x-contactOrigin.x,target.y-contactOrigin.y)<=1.8+monsterBodyRadius(strike.dummy))),
    skill.name+' hits only at blade contact');
  assert.equal(contacts.length,skill.hits??1);
}
const rooted=execute('samurai',2,{distance:3.2,root:true});
assert.match(rooted.result.error,/定身/);
const blocked=execute('samurai',2,{distance:3.2,blockLunge:true});
assert.match(blocked.result.error,/近戰位置/);
const running=execute('samurai',2,{distance:3.2,escape:true});
assert.equal(running.steps.length,1);
assert.equal(running.effect.pulses.length,1,'A target that escapes a combo must be out of hit range');

const warrior=getHeroRole('greatsword');
const warriorSkills=skillsFor(warrior);
assert.equal(warriorSkills.filter(skill=>skill.category==='attack').length,7);
assert.equal(basicChainLength(warrior.id),3);
const heavyBlows=[0,1,2].map(side=>buildBasicStrike(warrior,{passives:{}},{x:0,y:0},{x:1,y:0},0,0,side));
assert.deepEqual(heavyBlows.map(strike=>strike.bladeBeat),['sweep','rise','chop']);
assert.ok(heavyBlows[2].hitAt>heavyBlows[0].hitAt&&heavyBlows[2].ends>heavyBlows[1].ends);
for(const [slot,skill] of warriorSkills.entries()){
  if(!skill.power){assert.ok(skill.kind==='self'&&skill.range===0||skill.kind==='selfRing'&&skill.range<=3.4);continue;}
  assert.ok(skill.meleeRush&&skill.meleeContact&&skill.kind==='target'&&skill.range>=2.2&&skill.range<=3.4);
  for(const auto of [false,true]){
    assert.equal(execute(warrior.id,slot,{distance:skill.range+.01,auto}).result.spec,undefined);
    const strike=execute(warrior.id,slot,{distance:skill.range-.07,auto});
    assert.equal(strike.result.spec.id,skill.id);
    assert.equal(strike.effect.flight,0);
    assert.equal(strike.steps.length,skill.travel==='orbit'?skill.hits:1);
    const [dash]=strike.steps;
    assert.equal(dash.mode,'run');
    assert.equal(strike.hits.length,skill.hits??1);
    assert.ok(strike.hits[0]>=dash.at+dash.duration);
    assert.ok(strike.effect.pulses.every(pulse=>pulse.targets.every(target=>
      Math.hypot(target.x-pulse.contactOrigin.x,target.y-pulse.contactOrigin.y)<=1.8+monsterBodyRadius(strike.dummy))));
  }
}
assert.match(execute(warrior.id,1,{distance:3.2,root:true}).result.error,/定身/);
assert.match(execute(warrior.id,1,{distance:3.2,blockLunge:true}).result.error,/近戰位置/);
assert.equal(execute(warrior.id,1,{distance:3.2,land:false}).hits.length,0);
assert.equal(execute(warrior.id,1,{distance:3.2,leaveBeforeContact:true}).hits.length,0);

const axeHero=getHeroRole('berserker');
assert.equal(basicChainLength(axeHero.id),3);
assert.deepEqual([0,1,2].map(side=>buildBasicStrike(axeHero,{passives:{}},{x:0,y:0},{x:1,y:0},0,0,side).bladeBeat),
  ['axeLeft','axeRight','axeCross']);
for(const [slot,skill] of skillsFor(axeHero).entries()){
  if(skill.category!=='attack')continue;
  assert.ok(skill.range>=2.2&&skill.range<=3.4&&skill.meleeRush&&skill.meleeContact);
  assert.equal(execute(axeHero.id,slot,{distance:skill.range+.01,auto:true}).result.spec,undefined);
  const strike=execute(axeHero.id,slot,{distance:skill.range-.06,auto:true});
  assert.equal(strike.effect.flight,0);
  assert.equal(strike.steps[0].mode,'run');
  assert.equal(strike.effect.pulses.length,skill.hits??1,skill.name);
  assert.ok(strike.effect.pulses[0].at>=strike.steps[0].at+strike.steps[0].duration);
}
const swords=getHeroRole('samurai');
assert.equal(swords.attack,'二天一流・雙刀亂舞連斬');
const combo=[0,1,2].map(side=>buildBasicStrike(swords,{passives:{}},{x:0,y:0},{x:1,y:0},0,0,side));
assert.deepEqual(combo.map(strike=>strike.bladeBeat),['right','left','cross']);
assert.ok(combo.every(strike=>strike.flight===0));
const orbit=execute('samurai',4);
assert.equal(orbit.hits.length,8);
assert.equal(orbit.steps.length,8);
assert.equal(new Set(orbit.steps.map(({x,y})=>x+':'+y)).size,8);
assert.ok(orbit.steps.every(step=>step.mode==='blink'));
assert.doesNotThrow(()=>execute('samurai',4,{low:true}));
const iai=execute('samurai',5,{low:true});
assert.equal(iai.dummy.hp,0);
assert.ok(iai.steps[0].x>iai.dummy.x);
assert.equal(execute('samurai',5,{wall:true}).steps.length,0);
const charge=execute('knight',3);
assert.ok(charge.steps[0].x>charge.dummy.x&&charge.steps[0].mode==='run');
assert.equal(charge.hits.length,1);
console.log('Verified 159 cast IDs and VFX profiles, seven melee actions and seven tactical arts, root/wall/escape handling, eight-step orbit, iai execution and shield charge.');
