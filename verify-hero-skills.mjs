import assert from 'node:assert/strict';
import { passiveEffectsFor,passivesFor,skillsFor,taoistSummon } from './map-hero-skills.js';
import { taoistFormationPoint,taoistHopHeight } from './map-taoist-followers.js';
import { taoistGuardLabelHeight } from './map-taoist-jiangshi-art.js';
import { autoRotation } from './map-auto-combat.js';
import { rageDamageBonus } from './map-rage-awakening.js';
import { activeCompanionBoon, createEnemyStatusState, createHeroSkills,createTaoistBond } from './map-hero-skill-combat.js';
import { heroProfile, heroXpAt, statLayoutVersion } from './map-hero-progression.js';
import { heroRoles } from './map-hero-roles.js';
import { heroDirections, heroHeadingOf } from './map-hero-art.js';
import { monsterAttributes } from './map-monster-stats.js';
import { createAfflictions,counterFor } from './map-hero-afflictions.js';
import { buildBasicStrike,heroHitChance } from './map-basic-strike.js';
import { skillConditions } from './map-skill-conditions.js';

const samurai=skillsFor('samurai');
assert.equal(samurai.find(skill=>skill.id==='samurai-sup-2').buff.value,.28);
assert.equal(samurai.find(skill=>skill.id==='samurai-atk-5').hits,8);
assert.equal(passivesFor('samurai')[0].mods.penetration,.20);
assert.equal(rageDamageBonus('samurai'),.14);
assert.equal(rageDamageBonus('ninja'),.30);
const curses=[0,1,3,4].map(index=>skillsFor('hexer')[index]);
const rotation={role:'hexer',bossFight:true,fighting:true,hp:1,mp:1,liveSummons:0,canCleanse:()=>false};
assert.deepEqual(autoRotation(curses,rotation),[0,1,3]);
assert.deepEqual(autoRotation(curses,{...rotation,marked:true,targetStatus:type=>type==='poison'}),[0,2,1,3]);
assert.deepEqual(autoRotation(curses,{...rotation,marked:true,targetStatus:()=>true}),[2,0,1,3]);

const hero={x:2,y:2};
function harness(role,{safe=()=>false,clear=()=>true,count=3,initialMp,strainByRole,profile,alliesAt,loadoutAt,rankAt,onBossControl,taoistBond,taoistFacing,followCastMovement=false,random=()=>.5}={}) {
  const player={hp:111,maxHp:210,level:20,profile};
  const monsters=Array.from({length:count},(_,i)=>({x:4.15+i*.16,y:2+(i%3-1)*.21,hp:10000,attrs:{armor:12},family:'wisp',rank:'normal'}));
  const hits=[], notices=[];
  const engine=createHeroSkills({player,roleAt:()=>role,selectedAt:()=>monsters[0],unitsAt:()=>monsters,
    positionAt:mob=>mob,safe,clear,initialMp,strainByRole,taoistBond,taoistFacing,alliesAt,loadoutAt,rankAt,onBossControl,random,notify(...args){notices.push(args);},hurt(mob,amount,time,color){ mob.hp-=amount;hits.push([mob,amount,time,color]); }});
  const actor={...hero};
  const run=(start,end,step=24)=>{
    for(let n=start;n<=end;n+=step){
      engine.update(n,followCastMovement?actor:hero);
      if(followCastMovement){const next=engine.takeMove(n);if(next)Object.assign(actor,next);}
    }
  };
  return {player,monsters,engine,hits,notices,run};
}
{
  const role=heroRoles.find(item=>item.id==='alchemist');
  const ranks=()=>1;
  const profile=heroProfile(role,undefined,undefined,ranks);
  const stand=buildBasicStrike(role,profile,hero,{x:hero.x+3,y:hero.y},100);
  const throwStrike=buildBasicStrike(role,profile,hero,{x:hero.x+3.01,y:hero.y},100);
  assert.equal(stand.strikeType,'automail');
  assert.equal(stand.hits,2);
  assert.equal(stand.flight,0);
  assert.ok(stand.followHit>stand.hitAt);
  assert.equal(throwStrike.fx,'flask');
  assert.ok(throwStrike.flight>0&&!throwStrike.followHit);

  const strainByRole=new Map([['alchemist',{value:0}]]);
  const alchemy=harness(role,{count:1,strainByRole,profile:{maxMp:100,karmaLimit:120,manaRegen:0}});
  const nova=alchemy.engine.cast(6,hero,100);
  const {impactAt,hitInterval}=alchemy.engine.motion;
  for(let i=0;i<4;i++)alchemy.engine.update(impactAt+i*hitInterval,hero);
  assert.equal(nova.spec.hits,4);
  assert.equal(alchemy.player.hp,108,'3% of current HP, rounded only once');
  assert.ok(strainByRole.get('alchemist').value>14&&strainByRole.get('alchemist').value<=15);
  const purge=alchemy.engine.cast(12,hero,2000);
  assert.equal(purge.spec.mp,0);
  alchemy.engine.update(2000+purge.spec.windup,hero);
  assert.equal(strainByRole.get('alchemist').value,0);
  assert.equal(alchemy.engine.mp,100);

  const tempo=harness(role,{count:1});
  for(const [i,slot] of [0,8,9,10].entries()){
    const time=100+i*2500;
    const {spec}=tempo.engine.cast(slot,hero,time);
    assert.ok(spec);
    tempo.run(time,time+1600);
  }
  const normal=skillsFor(role)[1].cooldown;
  const attack=tempo.engine.cast(1,hero,10500);
  assert.equal(attack.spec.cooldown,Math.round(normal*.85*.70));
  assert.equal(tempo.engine.specAt(1).cooldown,Math.round(normal*.85),'cooldown charge is consumed');
}
{
  const role=heroRoles.find(item=>item.id==='archer');
  const aimed=harness(role,{count:1,initialMp:80,random:()=>.98,profile:{attackType:'bow',maxMp:100,accuracyBonus:-.80}});
  const target=aimed.monsters[0];
  target.attrs.evasion=.75;
  const hit=aimed.engine.cast(1,hero,100);
  assert.equal(hit.spec.range,11);
  aimed.run(100,1200);
  assert.equal(aimed.hits.length,2,'the two seeking arrows bypass evasion');
  assert.equal(aimed.engine.status(target,'exposed',1200),.24);

  const wall=harness(role,{count:1,clear:(_from,to)=>to.x>=hero.x});
  assert.ok(wall.engine.cast(7,hero,100).spec);
  wall.engine.update(200,hero);
  assert.equal(wall.engine.takeMove(200),null,'the escape respects walls');
  assert.equal(wall.engine.buff('archerImmune',200),1);
  assert.equal(wall.engine.buff('speed',200),.20);
  assert.equal(wall.engine.buff('archerImmune',1400),0);
  assert.equal(wall.engine.buff('speed',1400),.20);
  const retreat=harness(role,{count:1});
  retreat.engine.cast(7,hero,100);
  retreat.engine.update(200,hero);
  const move=retreat.engine.takeMove(200);
  assert.equal(move.mode,'projectionBackstep');
  assert.ok(Math.abs(Math.hypot(move.x-hero.x,move.y-hero.y)-3)<1e-8);

  const ward=harness(role,{count:1});
  const guard=ward.engine.cast(10,hero,100);
  const release=100+guard.spec.windup;
  ward.engine.update(release,hero);
  assert.equal(ward.engine.shieldAt(release).value,50);
  assert.equal(ward.engine.buff('rangedGuard',release),.35);
  assert.equal(ward.engine.buff('rangedGuard',release+5000),0);
  assert.ok(ward.engine.cast(12,hero,1300).spec);
  ward.run(1300,2000);
  assert.equal(ward.engine.specAt(0).range,12.7);
  assert.equal(ward.engine.specAt(6).range,12);
  assert.equal(ward.engine.specAt(4).range,3.6);
  assert.equal(ward.engine.buff('rangedPower',2000),.26);
}
for(const role of heroRoles) {
  const loadout=skillsFor(role);
  assert.equal(loadout.length,['samurai','greatsword','berserker','jester','mage','ninja','alchemist','archer','priest','knight'].includes(role.id)?14:role.id==='taoist'?9:10);
  for(const [slot,skill] of loadout.entries()){
    const h=harness(role,{followCastMovement:['samurai','greatsword','berserker','alchemist','archer','priest','knight'].includes(role.id)});
    if(skill.consume||skill.requiresSummon){
      prepareTaoist(h.engine);
      assert.equal(h.engine.summons.length,1);
    }
    h.run(0,90);
    const start=skill.consume||skill.requiresSummon?1040:100;
    const mpBeforeCast=h.engine.mp;
    const result=h.engine.cast(slot,hero,start);
    assert.equal(result.spec?.name,skill.name,role.id+' '+JSON.stringify(result));
    assert.equal(h.engine.readyAt(slot),start+skill.cooldown);
    assert.equal(h.engine.mp,mpBeforeCast-skill.mp,skill.name);
    h.run(start,start+skill.windup);
    if(skill.power) assert.ok(h.hits.length>0||h.engine.motion.lock>start+skill.windup);
    h.run(start+skill.windup,start+skill.windup+Math.max(2400,(skill.hits??1)*112+240));
    if(skill.power) assert.ok(h.hits.length>=1,skill.name);
    if(skill.heal) assert.ok(h.player.hp>111,skill.name);
    if(skill.summon) assert.equal(h.engine.summons.length,skill.summon);
    if(skill.consume) assert.equal(h.engine.summons.length,0);
  }
}
{
  const afflictions=createAfflictions(()=>({}));
  const forced={forced:true};
  afflictions.apply({type:'armor',duration:1800,value:.14,stackMode:'stack',maxStacks:2},0,0,forced);
  afflictions.apply({type:'armor',duration:1800,value:.14,stackMode:'stack',maxStacks:2},200,0,forced);
  afflictions.apply({type:'armor',duration:1800,value:.12,stackMode:'stack',maxStacks:2},350,0,forced);
  assert.equal(afflictions.value('fracture',900),.26);
  assert.equal(afflictions.active(900).find(([type])=>type==='fracture')[1].stacks,2);
  assert.equal(afflictions.value('armor',2150),0);
  afflictions.apply({type:'accuracy',duration:1000,value:.18},2400,0,forced);
  afflictions.apply({type:'accuracy',duration:1000,value:.12,stackMode:'refresh'},3100,0,forced);
  assert.equal(afflictions.value('accuracy',3900),.12);
  assert.equal(afflictions.value('accuracy',4100),0);
  afflictions.apply({type:'poison',factor:.10,duration:2600,stackMode:'independent'},5000,100,forced);
  afflictions.apply({type:'poison',factor:.20,duration:2600,stackMode:'independent'},5600,100,forced);
  const ticks=[];
  afflictions.advance(6300,(_,damage)=>ticks.push(damage));
  assert.deepEqual(ticks,[10]);
  afflictions.advance(7050,(_,damage)=>ticks.push(damage));
  assert.deepEqual(ticks,[10,10,20]);
  assert.equal(afflictions.active(7700).find(([type])=>type==='poison')[1].damage,20);
  afflictions.apply({type:'root',duration:1200},7800,0,forced);
  afflictions.apply({type:'silence',duration:1200},7800,0,forced);
  afflictions.apply({type:'stun',duration:1200},7800,0,forced);
  afflictions.apply({type:'healBlock',duration:1200,value:1},7800,0,forced);
  assert.equal(afflictions.value('antiheal',7900),1);
  for(const action of ['move','skill','melee'])assert.equal(afflictions.can(action,7900),false);
  const priest=heroRoles.find(role=>role.id==='priest');
  assert.equal(afflictions.respond(counterFor(skillsFor(priest)[11]),7900).length,5);
  for(const action of ['move','skill','melee'])assert.equal(afflictions.can(action,7900),true);
  afflictions.respond(counterFor(skillsFor(priest)[13]),7990);
  assert.equal(afflictions.apply({type:'stun',duration:800},8000,0),'immune');
  const source={level:10,accuracyBonus:.1},mob={level:10,attrs:{evasion:.27}};
  assert.ok(heroHitChance(source,mob,true,false,{accuracy:.15})<heroHitChance(source,mob,true));
  assert.ok(heroHitChance(source,mob,true,false,{evasion:.15})>heroHitChance(source,mob,true));
  assert.equal(heroHitChance(source,mob,false,false,{accuracy:.15}),.85);
}
{
  const mage=heroRoles.find(role=>role.id==='mage');
  const frost=harness(mage);
  assert.ok(frost.engine.cast(1,hero,100).spec);
  frost.run(100,1150);
  assert.equal(frost.engine.status(frost.monsters[0],'root',1130),1);
  assert.equal(frost.engine.status(frost.monsters[0],'slow',1130),.48);
  assert.equal(frost.engine.status(frost.monsters[0],'slow',5800),0);
  const ninja=heroRoles.find(role=>role.id==='ninja');
  const knives=harness(ninja);
  assert.ok(knives.engine.cast(5,hero,100).spec);
  knives.run(100,1600);
  const poison=knives.engine.supportMarks(knives.monsters[0],1500).find(([type])=>type==='poison')[1];
  assert.equal(poison.stacks,3);
  assert.equal(new Set(poison.layers.map(entry=>entry.until)).size,3);
  assert.deepEqual(skillConditions({dot:[{type:'burn',duration:1000,factor:.1},{type:'bleed',duration:1200,factor:.2}]}).map(item=>item.type),['burn','bleed']);
  const warrior=heroRoles.find(role=>role.id==='greatsword');
  const leap=harness(warrior,{followCastMovement:true});
  const ultimate=leap.engine.cast(6,hero,100);
  assert.equal(ultimate.spec.hits,9);
  const finished=leap.engine.motion.lock;
  leap.run(100,finished,5);
  assert.equal(leap.hits.filter(([mob])=>mob===leap.monsters[0]).length,9);
  assert.equal(leap.engine.afflictions.value('backlash',finished),.10);
  assert.equal(leap.engine.selfCondition(finished)?.type,'backlash');
  assert.ok(leap.engine.respond({cleanse:'all'},finished,hero).includes('backlash'));
  assert.equal(leap.engine.afflictions.value('backlash',finished+1),0);
  const spell=harness(mage,{strainByRole:new Map([['mage',{value:90}]])});
  assert.match(spell.engine.cast(6,hero,100,{fighting:true}).error,/反噬/);
  assert.ok(spell.engine.cast(6,hero,100).spec);
  spell.run(100,1400);
  assert.ok(spell.player.hp<111);
  assert.equal(spell.hits.length,0);
  assert.equal(spell.engine.selfCondition(1350)?.type,'backlash');
  assert.equal(spell.engine.afflictions.can('skill',1350),false);
}
{
  const mage=heroRoles.find(role=>role.id==='mage'),base=skillsFor(mage)[0];
  const damage=type=>{
    const profile=heroProfile(mage,{xp:heroXpAt(20),statVersion:statLayoutVersion});
    const casting=[{...base,id:'debuff-test',style:'prayer',kind:'target',power:0,mp:0,windup:100,
      conditions:type?[{type,value:.55,duration:4000}]:[]},base];
    const trial=harness(mage,{profile,count:1,loadoutAt:()=>casting,random:()=>.2});
    trial.monsters[0].attrs={armor:240,magicArmor:240};
    assert.ok(trial.engine.cast(0,hero,100).spec);
    trial.run(100,650);
    assert.ok(trial.engine.cast(1,hero,700).spec);
    trial.run(700,1650);
    return trial.hits[0][1];
  };
  assert.equal(damage('armor'),damage(null));
  assert.ok(damage('magicArmor')>damage(null));
}
{
  const effects=createAfflictions(()=>({}),()=>0,{random:()=>.99});
  const stun={type:'stun',duration:2000};
  assert.equal(effects.apply(stun,100,0),'applied');
  assert.equal(effects.active(100)[0][1].duration,2000);
  assert.equal(effects.apply(stun,3500,0),'applied');
  assert.equal(effects.active(3500)[0][1].duration,1000);
  assert.equal(effects.apply(stun,8500,0),'immune');
  assert.deepEqual(effects.controlImmunities(8500),[['stagger',13500]]);
  assert.equal(effects.can('move',8500),true);
  assert.equal(effects.apply(stun,10000,0),'immune');
  assert.equal(effects.apply({type:'root',duration:1000},10000,0),'applied');
  assert.equal(effects.apply(stun,13500,0),'applied');
  assert.equal(effects.active(13500).find(([type])=>type==='stagger')[1].duration,2000);
  assert.equal(effects.apply(stun,23600,0),'applied');
  assert.equal(effects.active(23600)[0][1].duration,2000);
}
{
  const role=heroRoles.find(role=>role.id==='mage');
  const control={...skillsFor(role)[0],id:'test-control',kind:'target',style:'prayer',range:5,power:0,windup:100,stagger:0,
    debuff:['armor','magicArmor','attackSpeed','moveSpeed','accuracyBonus','evasion'].map(type=>({type,value:.4,duration:2400})),
    conditions:['stun','root'].map(type=>({type,duration:800}))};
  for(const tier of ['NORMAL','MAP_BOSS','REGION_BOSS','WORLD_BOSS']){
    const poise=[],h=harness(role,{count:1,loadoutAt:()=>[control],onBossControl:(_mob,type)=>{poise.push(type);return true;}});
    const target=h.monsters[0];
    target.tier=tier;
    const cast=h.engine.cast(0,hero,100);
    assert.ok(cast.spec);
    // Boss status pressure normally builds over several casts. Talent-driven soft effects use the same boss scaling.
    h.engine.update(h.engine.motion.impactAt,hero);
    for(const {type} of control.debuff){
      h.engine.applyTalentStatus(target,type,700,.4,2400);
      assert.equal(h.engine.status(target,type,800),tier==='NORMAL'?.4:.2);
    }
    for(const type of ['stagger','root'])assert.equal(h.engine.status(target,type,800),tier==='NORMAL'?1:0);
    assert.deepEqual(poise,tier==='NORMAL'?[]:['stagger','root']);
  }
  const combo={...skillsFor(role)[4],id:'test-combo',kind:'target',style:'prayer',range:5,windup:100,hits:1,
    debuff:null,dot:null,conditions:[],bonusAgainst:{condition:'armor',multiplier:1.25,label:'裂甲測試'}};
  const damage=(withCombo,marked)=>{
    const h=harness(role,{count:1,loadoutAt:()=>[withCombo?combo:{...combo,bonusAgainst:undefined}]});
    if(marked)h.engine.applyTalentStatus(h.monsters[0],'armor',90,.15,4000);
    assert.ok(h.engine.cast(0,hero,100).spec);
    h.engine.update(h.engine.motion.impactAt,hero);
    assert.equal(h.notices.some(([, ,notice])=>notice==='裂甲測試 ×1.25'),withCombo&&marked);
    return h.hits[0][1];
  };
  assert.equal(damage(true,false),damage(false,false));
  assert.ok(Math.abs(damage(true,true)-damage(false,true)*1.25)<=1);
}
function prepareTaoist(engine,at=0){
  engine.update(at-taoistSummon.summonInterval,hero);
  engine.update(at,hero);
}
const bond=createTaoistBond(),taoistRole=heroRoles.find(role=>role.id==='taoist');
const profile={attributes:{str:20,vit:15,agi:18,dex:11,int:22,spi:50},power:80,armor:44,magicArmor:60};
const tao=harness(taoistRole,{profile,taoistBond:bond});
assert.match(tao.engine.cast(1,hero,0).error,/需要/);
tao.engine.update(0,hero);
assert.equal(tao.engine.taoistSummonSeconds(0),5);
assert.equal(tao.engine.taoistSummonSeconds(-1),5);
tao.engine.update(4999,hero);
assert.equal(tao.engine.summons.length,0);
tao.engine.update(5000,hero);
assert.equal(tao.engine.summons.length,1,'Summon after five seconds without a hit');
const [firstPet]=tao.engine.summons;
assert.equal(firstPet.expires-firstPet.born,30*60*1000);
assert.equal(firstPet.maxHp,158);
assert.equal(firstPet.profile.magicArmor,45);
assert.deepEqual(firstPet.profile.attributes,{str:15,vit:11.25,agi:13.5,dex:8.25,int:16.5,spi:37.5});
for(const mob of tao.monsters)mob.active=true;
tao.run(5000,7300);
assert.ok(tao.hits.length>=1);
for(let time=10_000;time<=30_000;time+=5000)tao.engine.update(time,hero);
assert.equal(tao.engine.summonCapacity,6);
assert.equal(tao.engine.summons.length,6);
assert.equal(tao.engine.taoistSummonSeconds(30_000),null);
firstPet.hp=0;
tao.engine.update(32_000,hero);
tao.engine.update(36_999,hero);
assert.equal(tao.engine.summons.length,5);
tao.engine.update(37_000,hero);
assert.equal(tao.engine.summons.length,6);
assert.ok(!tao.engine.summons.includes(firstPet));
const transferred=harness(taoistRole,{profile,taoistBond:bond});
const arrival={x:9,y:10};
transferred.engine.update(38_000,arrival);
assert.deepEqual(transferred.engine.summons.map(({x,y})=>({x,y})),
  Array.from({length:6},(_,index)=>taoistFormationPoint(arrival,{x:1,y:0},index,()=>true)));
assert.equal(new Set(transferred.engine.summons).size,6);
transferred.engine.update(2030000,hero);
assert.equal(transferred.engine.summons.length,0);
transferred.engine.update(2_034_999,hero);
assert.equal(transferred.engine.summons.length,0);
transferred.engine.update(2_035_000,hero);
assert.equal(transferred.engine.summons.length,1);
assert.equal(taoistSummon.innate,true);
{
  let inSafety=false;
  const bond=createTaoistBond();
  const first=harness(taoistRole,{count:0,taoistBond:bond,safe:()=>inSafety});
  first.engine.update(0,hero);
  first.engine.update(2000,hero);
  const next=harness(taoistRole,{count:1,taoistBond:bond,safe:()=>inSafety});
  next.monsters[0].active=true;
  next.engine.update(4999,hero);
  assert.equal(next.engine.summons.length,0);
  next.engine.update(5000,hero);
  assert.equal(next.engine.summons.length,1,'Progress carries across field maps');
  inSafety=true;
  next.engine.update(9999,hero);
  assert.equal(next.engine.summons.length,1);
  assert.equal(next.engine.taoistSummonSeconds(9999),1);
  next.engine.update(10_000,hero);
  assert.equal(next.engine.summons.length,2,'Summoning continues inside a field sanctuary');
  next.engine.update(45_000,hero);
  assert.equal(next.engine.summons.length,3,'A stalled frame does not spawn a backlog');
  assert.equal(next.hits.length,0,'Companions cannot attack while their owner is in safety');
  const fresh=harness(taoistRole,{count:0,safe:()=>true});
  fresh.engine.update(0,hero);
  fresh.engine.update(5000,hero);
  assert.equal(fresh.engine.summons.length,1,'The first summon can also occur inside a sanctuary');
}
{
  let facing={x:1,y:0};
  const field=harness(taoistRole,{profile,count:0,taoistFacing:()=>facing});
  for(let time=0;time<=30_000;time+=5000)field.engine.update(time,hero);
  const pets=field.engine.summons;
  const verifyFormation=(owner,forward,lateral,minGap)=>{
    for(const [index,pet] of pets.entries()){
      const back=(owner.x-pet.x)*forward.x+(owner.y-pet.y)*forward.y;
      const side=(pet.x-owner.x)*lateral.x+(pet.y-owner.y)*lateral.y;
      assert.ok(Math.abs(back-(1.55+Math.floor(index/2)*1.48+(index%2?.28:0)))<=.16);
      assert.ok(Math.abs(side-(index%2?.84:-.84))<=.16);
      for(const other of pets.slice(index+1))assert.ok(Math.hypot(pet.x-other.x,pet.y-other.y)>=minGap);
    }
  };
  verifyFormation(hero,facing,{x:0,y:1},1.45);
  facing={x:0,y:1};
  const owner={x:5,y:6};
  const start=180000;
  field.engine.update(start,owner);
  assert.equal(taoistHopHeight(pets[0],start),0);
  field.engine.update(start+115,owner);
  assert.equal(taoistHopHeight(pets[0],start+115),13);
  const raised=taoistGuardLabelHeight(pets[0],start+115);
  const grounded=taoistGuardLabelHeight(pets[0],start+115,true);
  assert.ok(Math.abs(raised-grounded-13*taoistRole.bodyScale)<1e-6);
  field.engine.update(start+240,owner);
  assert.equal(taoistHopHeight(pets[0],start+240),0);
  for(let time=start+270;time<=start+2900;time+=30)field.engine.update(time,owner);
  // A settled hop can stop up to .15 tiles short at either position.
  verifyFormation(owner,facing,{x:-1,y:0},1.17);
  const corridor=pets.map((_,index)=>taoistFormationPoint(hero,{x:1,y:0},index,(_from,to)=>to.y===hero.y));
  assert.ok(corridor.every(point=>point.y===hero.y&&point.x<hero.x));
  assert.equal(new Set(corridor.map(point=>point.x)).size,6);
}
{
  const bond=createTaoistBond(),profile={power:40,attackSpeed:8,attributes:{spi:75}};
  const field=harness(taoistRole,{profile,taoistBond:bond,count:1});
  prepareTaoist(field.engine);
  const [pet]=field.engine.summons;
  const [target]=field.monsters;
  Object.assign(target,{x:pet.x+.5,y:pet.y,active:true});
  const firstAttack=pet.ready;
  field.engine.update(firstAttack,hero);
  assert.equal(field.hits.length,1);
  assert.equal(pet.ready,firstAttack+10000);
  field.engine.update(firstAttack+9999,hero);
  assert.equal(field.hits.length,1);
  field.engine.update(firstAttack+10000,hero);
  assert.equal(field.hits.length,2);

  const nextField=harness(taoistRole,{profile,taoistBond:bond,count:1});
  const arrivingAt=firstAttack+11000;
  nextField.engine.update(arrivingAt,hero);
  assert.equal(pet.ready,firstAttack+20000);
  pet.hp=0;
  nextField.engine.update(arrivingAt,hero);
  const earlier=new Set(nextField.engine.summons);
  nextField.engine.update(arrivingAt+5000,hero);
  const replacement=nextField.engine.summons.find(unit=>!earlier.has(unit));
  assert.ok(replacement);
  for(const unit of nextField.engine.summons)if(unit!==replacement)unit.ready=Infinity;
  assert.equal(replacement.ready,firstAttack+20000);
  Object.assign(nextField.monsters[0],{x:replacement.x+.5,y:replacement.y,active:true});
  nextField.engine.update(firstAttack+19999,hero);
  assert.equal(nextField.hits.length,0);
  nextField.engine.update(firstAttack+20000,hero);
  assert.equal(nextField.hits.length,1);
  for(let i=1;i<=22;i++){
    for(const unit of nextField.engine.summons)if(unit!==replacement)unit.ready=Infinity;
    nextField.engine.update(firstAttack+20000+i*10000,hero);
  }
  assert.equal(nextField.hits.length,23);
}
for(const [spi,milliseconds] of [[25,15000],[50,12000],[150,10000]]){
  const field=harness(taoistRole,{profile:{power:40,attributes:{spi}},count:1});
  prepareTaoist(field.engine);
  const [pet]=field.engine.summons;
  Object.assign(field.monsters[0],{x:pet.x+.5,y:pet.y,active:true});
  field.engine.update(pet.ready,hero);
  assert.equal(pet.ready-pet.attackAt,milliseconds);
}
const hexer=harness(heroRoles.find(role=>role.id==='hexer'));
hexer.engine.cast(0,hero,100);
hexer.run(100,780);
assert.equal(hexer.engine.status(hexer.monsters[0],'exposed',760),.28);
hexer.engine.cast(1,hero,800);
hexer.run(800,6990);
assert.equal(hexer.hits.filter(hit=>hit[0]===hexer.monsters[0]).length,7);
hexer.engine.cast(2,hero,7000);
hexer.run(7000,7930);
assert.equal(hexer.engine.status(hexer.monsters[0],'weaken',7800),.25);
assert.equal(hexer.engine.status(hexer.monsters[0],'slow',7800),.35);
{
  const role=heroRoles.find(role=>role.id==='knight'), toolkit=skillsFor(role);
  const [wall,pull,taunt,slam,barrier,fang]=[7,1,9,2,8,6].map(i=>toolkit[i]);
  assert.deepEqual([wall,pull,taunt,slam,barrier,fang].map(skill=>skill.id),['sup-1','atk-2','sup-3','atk-3','sup-2','atk-7'].map(id=>'knight-'+id));
  assert.equal(toolkit.filter(skill=>skill.category==='attack').length,7);
  assert.equal(toolkit.filter(skill=>skill.category==='support').length,7);
  assert.equal(passivesFor(role).length,7);
  assert.equal(passivesFor(role)[6].name,'死線的暴龍');
  assert.deepEqual(skillConditions(slam).map(({type,value,duration})=>[type,value,duration]),[['stagger',1,1300],['fracture',.20,5000]]);
  const rotation={role:'knight',fighting:true,hp:1,mp:1,canCleanse:()=>false};
  const loadout=[barrier,pull,taunt,slam,fang];
  assert.equal(autoRotation(loadout,{...rotation,knight:{pullTargets:2}})[0],1);
  assert.equal(autoRotation(loadout,{...rotation,knight:{pullTargets:2,followTaunt:true,marks:5}})[0],2);
  assert.equal(autoRotation(loadout,{...rotation,knight:{marks:5}})[0],3);
  assert.ok(!autoRotation(loadout,{...rotation,knight:{gathering:true,marks:2}}).includes(3));
  assert.ok(!autoRotation(loadout,{...rotation,knight:{marks:5},enabled:id=>id!==slam.id}).includes(3));

  const profile={armor:50,magicArmor:30,maxMp:500,spellPower:60};
  const h=harness(role,{count:2,profile});
  h.monsters[0].x=hero.x+2.7;
  h.monsters[1].x=hero.x-2;
  const wallCast=h.engine.cast(7,hero,100);
  const liveAt=100+wallCast.spec.windup;
  h.engine.update(liveAt,hero);
  assert.equal(h.engine.afflictions.apply({type:'stagger',duration:1000},liveAt,40),'immune');
  for(let i=0;i<3;i++)h.engine.knightContact(hero,h.monsters[0],liveAt+100+i*10,true);
  assert.equal(h.engine.guardianMarks,5);
  assert.deepEqual(h.hits.map(([target,damage])=>[target===h.monsters[0],damage]),[[true,80],[true,80],[true,80]]);
  h.engine.knightContact(hero,h.monsters[0],liveAt+3510,false);
  assert.equal(h.hits.length,3);
  const smash=h.engine.cast(2,hero,liveAt+3600);
  const smashAt=liveAt+3600+smash.spec.windup;
  h.engine.update(smashAt,hero);
  assert.equal(h.engine.guardianMarks,0);
  assert.equal(h.engine.visuals.at(-1).guardianSpent,5);
  assert.ok(h.engine.takeMove(smashAt).x>hero.x+1.5);
  assert.equal(h.engine.status(h.monsters[0],'fracture',smashAt),.20);

  const s=harness(role,{count:1,profile});
  const shield=s.engine.cast(8,hero,100);
  const shieldAt=100+shield.spec.windup;
  s.engine.update(shieldAt,hero);
  assert.equal(s.engine.shieldAt(shieldAt).value,Math.round(.25*s.player.maxHp+1.5*80));
  assert.equal(s.engine.absorbKnightShield(100,shieldAt),0);
  assert.equal(s.engine.shieldResistance(shieldAt),.15);
  assert.equal(s.engine.shieldAt(shieldAt+7000),null);
  const chain=s.engine.cast(1,hero,shieldAt+7050);
  const chainAt=shieldAt+7050+chain.spec.windup;
  s.engine.update(chainAt,hero);
  assert.equal(s.engine.knightRotation(chainAt).followTaunt,true);
  assert.equal(s.engine.status(s.monsters[0],'root',chainAt),1);
  assert.equal(s.engine.status(s.monsters[0],'root',chainAt+1800),0);
  const slash=s.engine.cast(6,hero,chainAt+2000);
  assert.equal(slash.spec.defensePower,1.4);
  const impact=s.engine.motion.impactAt;
  s.engine.update(impact,hero);
  assert.equal(s.engine.status(s.monsters[0],'exposed',impact),.25);
  assert.equal(s.engine.afflictions.value('backlash',impact),.10);
  assert.equal(s.engine.afflictions.value('backlash',impact+3000),0);
}
{
  const role=heroRoles.find(item=>item.id==='knight');
  const profile=heroProfile(role,{xp:heroXpAt(30)}, {},()=>1);
  function cross({prepared=false,roll=.1}={}){
    const h=harness(role,{count:1,profile,rankAt:()=>1,initialMp:100,random:()=>roll});
    if(prepared){
      assert.equal(h.engine.cast(7,hero,100).spec.id,'knight-sup-1');
      h.run(100,1000);
    }
    assert.equal(h.engine.cast(4,hero,1500).spec.id,'knight-atk-5');
    h.run(1500,2600);
    assert.equal(h.engine.knightRotation(2600).prepared,false);
    return h.hits.map(([,amount])=>amount);
  }
  assert.deepEqual(cross({roll:.999}),[],'ordinary swings can miss');
  assert.equal(cross({prepared:true,roll:.999}).length,2,'counter preparation guarantees both hits');
  const roll=.57;
  const basic=cross({roll}), empowered=cross({prepared:true,roll});
  assert.equal(basic.length,2);
  assert.ok(empowered.every((amount,i)=>Math.abs(amount-basic[i]*1.22)<=1));

  const bounce=harness(role,{count:3,profile,rankAt:()=>1,random:()=>.1});
  Object.assign(bounce.monsters[0],{x:hero.x+1,y:hero.y+4.5});
  Object.assign(bounce.monsters[1],{x:hero.x+4,y:hero.y});
  Object.assign(bounce.monsters[2],{x:hero.x+4.8,y:hero.y+2});
  assert.ok(bounce.engine.cast(0,hero,100,null,{x:hero.x+5,y:hero.y}).spec);
  bounce.run(100,1250);
  assert.deepEqual(bounce.hits.map(([mob])=>mob),bounce.monsters.slice(1));
  assert.equal(bounce.engine.status(bounce.monsters[1],'disarm',1250),1);

  const storm=harness(role,{count:2,profile,rankAt:()=>1});
  assert.equal(storm.engine.cast(5,hero,100).spec.id,'knight-atk-6');
  storm.run(100,1300);
  assert.equal(storm.hits.length,6);
  assert.equal(storm.player.hp,111+2*Math.round(210*.02));

  const tactics=harness(role,{count:1,profile,rankAt:()=>1});
  tactics.engine.cast(9,hero,100);
  tactics.run(100,800);
  assert.equal(tactics.engine.defenseMultiplier(800),1.20);
  tactics.engine.cast(8,hero,1100);
  tactics.run(1100,1800);
  assert.ok(Math.abs(tactics.engine.defenseMultiplier(1800)-1.32)<1e-9);
  const defense=profile.armor+profile.magicArmor;
  assert.equal(tactics.engine.shieldAt(1800).value,Math.round(210*.25+defense*1.20*1.5));
  tactics.engine.absorbKnightShield(2000,1810);
  assert.equal(tactics.engine.defenseMultiplier(1810),1.20);
  tactics.engine.afflict({type:'slow',duration:4000,value:.25},1900,hero,0,{forced:true});
  tactics.engine.cast(12,hero,2100);
  tactics.run(2100,2700);
  assert.equal(tactics.engine.buff('knightTempo',2700),.22);
  assert.equal(tactics.engine.afflictions.value('slow',2700),0);
  assert.equal(tactics.engine.afflictions.apply({type:'slow',duration:1000,value:.3},2700,30),'immune');
}
const knight=harness(heroRoles.find(role=>role.id==='knight'),{count:12});
knight.engine.cast(7,hero,100);
knight.run(100,600);
assert.equal(knight.engine.buff('guard',600),.60);
assert.equal(knight.engine.buff('guard',4100),0);
knight.engine.cast(9,hero,4200);
knight.run(4200,4750);
assert.equal(knight.monsters.filter(mob=>knight.engine.status(mob,'taunt',4750)).length,10);
assert.equal(knight.engine.supportEffects.filter(effect=>effect.type==='mark'&&effect.kind==='taunt').length,10);
assert.equal(knight.engine.supportEffects.find(effect=>effect.type==='range')?.radius,6.5);
const priestRole=heroRoles.find(role=>role.id==='priest');
const strainByRole=new Map([['priest',{value:55}]]);
const priest=harness(priestRole,{initialMp:50,strainByRole,profile:{maxMp:100,manaRegen:0}});
priest.player.hp=205;
priest.engine.cast(7,hero,100);
priest.engine.update(449,hero);
assert.equal(priest.engine.supportEffects.length,0);
priest.engine.update(450,hero);
assert.equal(priest.engine.supportEffects.find(effect=>effect.type==='heal')?.amount,5);
assert.equal(priest.player.hp,210);
priest.player.hp=90;
priest.engine.cast(10,hero,800);
priest.engine.update(1150,hero);
priest.engine.update(2149,hero);
assert.equal(priest.player.hp,90);
assert.equal(priest.engine.buff('statusResist',2149),.30);
priest.engine.update(2150,hero);
assert.equal(priest.player.hp,104);
priest.engine.update(6150,hero);
assert.equal(priest.player.hp,164);
assert.equal(priest.engine.supportState(6150).find(effect=>effect.type==='renew'),undefined);
assert.ok(priest.engine.supportEffects.some(effect=>effect.type==='fade'&&effect.kind==='renew'));
priest.engine.afflict({type:'poison',duration:4000},6200,hero,0,{forced:true});
assert.equal(priest.engine.cast(11,hero,6250).spec.mp,0);
priest.engine.update(6250,hero);
assert.equal(priest.engine.supportEffects.find(effect=>effect.type==='mana')?.amount,32);
assert.equal(priest.engine.afflictions.value('poison',6250),0);
assert.equal(strainByRole.get('priest').value,0);
const full=harness(priestRole);
full.player.hp=full.player.maxHp;
full.engine.cast(11,hero,100);
full.engine.update(100,hero);
assert.ok(!full.engine.supportEffects.some(effect=>effect.type==='heal'||effect.type==='mana'));
{
  const finale=harness(priestRole,{count:1,initialMp:100,profile:{maxMp:100,manaRegen:0}});
  const cast=finale.engine.cast(6,hero,100);
  const {hitInterval,impactAt}=finale.engine.motion;
  const finish=impactAt+hitInterval*3;
  for(let i=0;i<4;i++)finale.engine.update(impactAt+hitInterval*i,hero);
  assert.equal(cast.spec.mp,25);
  assert.equal(finale.engine.selfCondition(finish).type,'manaCost');
  assert.equal(finale.engine.specAt(0).mp,14.4);
  finale.engine.update(finish+2500,hero);
  assert.equal(finale.engine.specAt(0).mp,12);
}
const ranks=harness(heroRoles.find(role=>role.id==='mage'));
const [minorBoss,elite,ordinary]=ranks.monsters;
minorBoss.rank='boss';elite.rank='elite';
elite.attrs=monsterAttributes('sentinel',20,'elite');
ranks.engine.cast(11,hero,100);
ranks.engine.update(450,hero);
assert.equal(ranks.engine.status(minorBoss,'root',450),0);
const eliteRootEnds=450+Math.round(2000*(1-elite.attrs.debuffReduction));
assert.equal(ranks.engine.status(elite,'root',eliteRootEnds-1),1);
assert.equal(ranks.engine.status(elite,'root',eliteRootEnds),0);
assert.equal(ranks.engine.status(ordinary,'root',2449),1);
assert.equal(ranks.engine.status(ordinary,'root',2450),0);
ranks.engine.cast(2,hero,3500);
ranks.run(3500,4380,5);
assert.equal(ranks.engine.status(ordinary,'silence',4380),1);
assert.equal(ranks.engine.status(elite,'silence',4380),1);
assert.equal(ranks.engine.status(minorBoss,'silence',4380),0);
const blocked=harness(heroRoles[0],{clear:()=>false});
assert.match(blocked.engine.cast(0,hero,100).error,/視線/);
const headings=new Set();
for(let n=0;n<64;n++){
  const angle=n*Math.PI/32, x=Math.cos(angle), y=Math.sin(angle);
  headings.add(heroHeadingOf(x/2-y,x/2+y));
}
assert.equal(headings.size,heroDirections);
const bossCurse=harness(heroRoles.find(role=>role.id==='hexer'),{count:1});
Object.assign(bossCurse.monsters[0],{rank:'boss',bossTier:'world'});
const firstMark=bossCurse.engine.cast(0,hero,100);
bossCurse.engine.update(100+firstMark.spec.windup,hero);
assert.equal(bossCurse.engine.status(bossCurse.monsters[0],'exposed',900),0);
const secondMark=bossCurse.engine.cast(0,hero,6200);
bossCurse.engine.update(6200+secondMark.spec.windup,hero);
assert.equal(bossCurse.engine.status(bossCurse.monsters[0],'exposed',7000),.14);

{
  const profileWith=(role,key)=>heroProfile(role,{xp:heroXpAt(35),statVersion:statLayoutVersion,
    spent:Array.from({length:6},(_,index)=>index===key?20:0)});
  const alchemist=heroRoles.find(role=>role.id==='alchemist');
  const slot=skillsFor(alchemist).findIndex(skill=>skill.id==='alchemist-atk-4');
  function bottle(key){
    const thrown=harness(alchemist,{count:1,profile:profileWith(alchemist,key)});
    const cast=thrown.engine.cast(slot,hero,100);
    const impact=thrown.engine.motion.impactAt;
    thrown.engine.update(impact,hero);
    return {time:cast.spec.windup,impact:thrown.hits[0][1],
      corrosion:thrown.engine.status(thrown.monsters[0],'magicArmor',impact)};
  }
  const baseline=bottle(-1), dexterous=bottle(3), intelligent=bottle(4);
  assert.ok(dexterous.time<baseline.time&&dexterous.impact>baseline.impact);
  assert.equal(intelligent.time,baseline.time);
  assert.equal(intelligent.corrosion,.20);

  const hexer=heroRoles.find(role=>role.id==='hexer');
  const expert=harness(hexer,{count:1,profile:profileWith(hexer,5)});
  Object.assign(expert.monsters[0],{rank:'boss',bossTier:'world'});
  const mark=expert.engine.cast(0,hero,100);
  expert.engine.update(100+mark.spec.windup,hero);
  assert.equal(expert.engine.status(expert.monsters[0],'exposed',800),.14);
}

{
  const role=heroRoles.find(item=>item.id==='mage'), slot=6;
  function meteor(dex){
    const profile=heroProfile(role,{xp:heroXpAt(35),statVersion:statLayoutVersion,spent:[0,0,0,dex,0,0]});
    const h=harness(role,{count:1,profile});
    const cast=h.engine.cast(slot,hero,100);
    assert.equal(h.engine.motion.releaseAt,100+cast.spec.windup);
    return cast.spec.windup;
  }
  assert.equal(meteor(0),Math.round(720*.96));
  assert.equal(meteor(25),Math.round(720*.76));
}

const cursedState=new Map([['hexer',{value:96}]]);
const strained=harness(heroRoles.find(role=>role.id==='hexer'),{strainByRole:cursedState});
assert.match(strained.engine.cast(0,hero,100,{fighting:true}).error,/反噬值過高/);
const risk=strained.engine.cast(0,hero,110);
strained.engine.update(110+risk.spec.windup,hero);
assert.equal(strained.player.hp,333);
assert.equal(strained.engine.status(strained.monsters[0],'exposed',900),0);
assert.equal(strained.engine.afflictions.value('fear',900),0);
assert.equal(strained.engine.rampageAt(900).role,'hexer');
assert.equal(strained.engine.strain,100);

function summonWithSpi(spi){
  const state=new Map();
  const h=harness(heroRoles.find(role=>role.id==='taoist'),{strainByRole:state,profile:{attributes:{spi,int:12}}});
  prepareTaoist(h.engine,28_500);
  state.get('taoist').value=84;
  h.engine.update(29600,hero);
  return h;
}
const weakRitual=summonWithSpi(8), strongRitual=summonWithSpi(28);
assert.equal(weakRitual.player.hp,strongRitual.player.hp);
assert.ok(weakRitual.engine.summons.every(pet=>!pet.frenzyUntil));
assert.ok(strongRitual.engine.summons.every(pet=>!pet.frenzyUntil));
assert.equal(strongRitual.engine.summons[0].maxHp,weakRitual.engine.summons[0].maxHp);

{
  const enemyStatusState=createEnemyStatusState();
  const target={x:hero.x+1.2,y:hero.y,hp:10000,rank:'boss',bossTier:'small',attrs:{armor:10}};
  const ticks=[];
  const attach=(id,power,slot)=>{
    const role=heroRoles.find(entry=>entry.id===id);
    const profile={attackType:id==='hexer'?'magic':'physical',spellPower:power,statusHitBonus:.16,attributes:{spi:20,int:20}};
    const player={hp:200,maxHp:200,level:30,profile};
    return createHeroSkills({player,roleAt:()=>role,selectedAt:()=>target,unitsAt:()=>[target],
      positionAt:mob=>mob,safe:()=>false,clear:()=>true,loadoutAt:()=>[skillsFor(role)[slot]],enemyStatusState,
      notify(){},random:()=>.5,hurt(mob,amount,time,color,meta){if(meta.condition)ticks.push({id,amount,time});}});
  };
  const hex=attach('hexer',90,1), ninja=attach('ninja',35,5);
  const venom=hex.cast(0,hero,100);
  hex.update(100+venom.spec.windup,hero);
  assert.equal(hex.status(target,'poison',700),1);
  assert.ok(ninja.cast(0,hero,740).spec);
  const arrival=ninja.visuals.at(-1).release+ninja.visuals.at(-1).flight;
  ninja.update(arrival,hero);
  const active=ninja.supportMarks(target,1300).filter(([type])=>type==='poison');
  assert.equal(active.length,1);
  assert.ok(active[0][1].layers.some(layer=>layer.skillId===venom.spec.id));
  ninja.update(1800,hero);
  hex.update(1800,hero);
  assert.deepEqual(ticks.map(tick=>tick.id),['hexer']);
  ninja.cancelRole();
  assert.equal(hex.status(target,'poison',1800),1);
}
{
  const role=heroRoles.find(item=>item.id==='alchemist');
  const trap={...skillsFor(role)[3],id:'alchemist-test-trap',style:'acid',conditions:[{type:'root',value:1,duration:1400,guaranteed:true}],trapDuration:4500,volatile:true};
  const alch=harness(role,{count:1,loadoutAt:()=>[trap]});
  const mob=alch.monsters[0];
  mob.x=30;
  const result=alch.engine.cast(0,hero,100);
  assert.equal(result.spec.trapDuration,4500);
  const projectile=alch.engine.visuals.at(-1);
  const release=projectile.release+projectile.flight;
  alch.engine.update(release-1,hero);
  assert.equal(alch.engine.armedTraps,0);
  alch.engine.update(release,hero);
  assert.equal(alch.engine.armedTraps,1);
  assert.ok(alch.engine.strain>0);
  assert.equal(alch.hits.length,0);
  mob.x=hero.x+.6;
  alch.engine.update(release+900,hero);
  assert.equal(alch.engine.armedTraps,0);
  assert.ok(alch.hits.length);
  assert.equal(alch.engine.status(mob,'root',release+900),1);
}
{
  const role=heroRoles.find(item=>item.id==='hexer');
  function curseOverLevel(spi,level){
    const h=harness(role,{count:1,strainByRole:new Map([['hexer',{value:56}]]),
      profile:{attackType:'magic',attributes:{spi},statusHitBonus:(spi-8)*.01}});
    h.monsters[0].level=level;
    const curse=h.engine.cast(1,hero,100);
    h.engine.update(100+curse.spec.windup,hero);
    return h;
  }
  const settled=curseOverLevel(8,20), risky=curseOverLevel(8,48), disciplined=curseOverLevel(32,48);
  assert.ok(settled.hits.length&&disciplined.hits.length);
  assert.equal(risky.hits.length,0);
  assert.equal(risky.player.hp,settled.player.hp*3);
  assert.equal(risky.engine.rampageAt(650).role,'hexer');
  assert.equal(risky.engine.afflictions.value('poison',650),0);
  assert.equal(risky.engine.afflictions.value('fear',650),0);
  assert.equal(disciplined.engine.afflictions.value('poison',650),0);
}
{
  const role=heroRoles.find(item=>item.id==='alchemist');
  function arc(dex,level=23){
    const h=harness(role,{count:1,random:()=>.97,profile:{attackType:'magic',level:20,
      accuracyBonus:dex*.008,attributes:{dex}}});
    const mob=h.monsters[0];
    Object.assign(mob,{rank:'elite',level});
    assert.ok(h.engine.cast(3,hero,100).spec);
    const {release,flight}=h.engine.visuals.at(-1);
    h.engine.update(release+flight,hero);
    return h.hits.length;
  }
  assert.equal(arc(10),0);
  assert.equal(arc(22),1);
  assert.equal(arc(22,27),0);
}
{
  const role=heroRoles.find(item=>item.id==='knight');
  const h=harness(role,{count:2,profile:{auraPower:.24}});
  Object.assign(h.monsters[0],{x:hero.x+4.95,y:hero.y});
  Object.assign(h.monsters[1],{x:hero.x+5.05,y:hero.y});
  const horn=h.engine.cast(10,hero,100);
  h.engine.update(100+horn.spec.windup,hero);
  assert.equal(h.engine.status(h.monsters[0],'weaken',700),.22);
  assert.equal(h.engine.status(h.monsters[0],'slow',700),.25);
  assert.equal(h.engine.status(h.monsters[1],'weaken',700),0);
}
{
  const role=heroRoles.find(item=>item.id==='ninja');
  function fire(int){
    const profile=heroProfile(role,{xp:heroXpAt(35),statVersion:statLayoutVersion,spent:[0,0,0,0,int,0]});
    const h=harness(role,{count:1,profile});
    const cast=h.engine.cast(1,hero,100);
    const impact=h.engine.motion.impactAt;
    h.engine.update(impact,hero);
    const burn=h.engine.supportMarks(h.monsters[0],impact).find(([type])=>type==='burn')[1].damage;
    return {burn,impact:h.hits[0][1],windup:cast.spec.windup};
  }
  const steel=fire(0), flame=fire(16);
  assert.ok(flame.burn>steel.burn&&flame.impact>steel.impact);
  assert.equal(flame.windup,steel.windup);
}
{
  const role=heroRoles.find(item=>item.id==='priest');
  const near=harness(role), remote=harness(role);
  const position={x:hero.x+2,y:hero.y};
  const pet={...position,hp:30,maxHp:100,expires:30000};
  near.engine.summons.push(pet);
  const nearby={player:near.player,position,skills:near.engine};
  const caster=harness(role,{profile:{passives:{priestHealing:.20,shieldPower:.20}},
    alliesAt:()=>[nearby,nearby,{player:remote.player,position:{x:hero.x+8,y:hero.y},skills:remote.engine}]});
  caster.player.hp=caster.player.maxHp;
  near.engine.afflict({type:'blind',duration:3000},50,position,10,{forced:true});
  near.engine.afflict({type:'weaken',duration:3000},60,position,10,{forced:true});
  const heal=caster.engine.cast(7,hero,100,{fighting:true});
  caster.engine.update(100+heal.spec.windup,hero);
  assert.equal(near.player.hp,111+Math.ceil(210*.34*1.2));
  assert.equal(remote.player.hp,111);
  assert.equal(pet.hp,30+Math.ceil(100*.34*1.2));
  assert.equal(near.engine.afflictions.active(500).length,1);
  assert.ok(caster.engine.cast(9,hero,1000).spec);
  caster.engine.update(1500,hero);
  assert.equal(near.engine.buff('power',1500),.24);
  assert.equal(near.engine.buff('crit',1500),.15);
  assert.equal(remote.engine.buff('power',1500),0);
  assert.deepEqual(activeCompanionBoon(pet,1500),{power:.24,crit:.15,until:9500});
  assert.equal(caster.engine.companionAura(pet,hero),.15);
  assert.equal(caster.engine.companionAura({...pet,x:hero.x+18},hero),0);
  assert.ok(caster.engine.cast(8,hero,2100).spec);
  caster.engine.update(2500,hero);
  assert.equal(caster.engine.shieldAt(2500).value,45);
  assert.equal(caster.engine.absorbKnightShield(50,2500),5);
  assert.equal(caster.engine.buff('guard',2501),.36);

}
{
  const attributes=Object.fromEntries(heroRoles.filter(role=>['taoist','hexer'].includes(role.id)).map(role=>
    [role.id,heroProfile(role,{xp:heroXpAt(20),statVersion:statLayoutVersion,spent:[0,0,0,0,0,25]})]));
  for(const [id,slot,expected] of [['hexer',6,2]]){
    const role=heroRoles.find(row=>row.id===id);
    const h=harness(role,{profile:attributes[id]});
    const result=h.engine.cast(slot,hero,100);
    h.engine.update(100+result.spec.windup,hero);
    assert.equal(h.engine.summonCapacity,expected);
    assert.equal(h.engine.summons.length,expected);
    assert.equal(h.engine.summons.every(pet=>pet.familiar),id==='hexer');
  }
}
{
  const role=heroRoles.find(entry=>entry.id==='hexer');
  function useRite(spi){
    const h=harness(role,{profile:{attributes:{spi},karmaLimit:100+3*spi},strainByRole:new Map([['hexer',{value:112}]])});
    const cast=h.engine.cast(0,hero,100);
    h.engine.update(100+cast.spec.windup,hero);
    return h;
  }
  const weaker=useRite(5), stronger=useRite(30);
  assert.equal(weaker.player.hp,stronger.player.hp*3);
  assert.equal(weaker.engine.rampageAt(900).role,'hexer');
  assert.equal(stronger.engine.rampageAt(900),null);
  assert.equal(weaker.hits.length,0);
  assert.ok(stronger.hits.length);
}

{
  const role=heroRoles.find(entry=>entry.id==='samurai');
  const record=agi=>({xp:heroXpAt(32),statVersion:statLayoutVersion,spent:[0,0,agi,0,0,0]});
  const rates=[0,40].map(agi=>{
    const h=harness(role,{count:1,followCastMovement:true,profile:heroProfile(role,record(agi))});
    const cast=h.engine.cast(0,hero,100);
    const motion=h.engine.motion;
    h.run(100,motion.lock,5);
    assert.equal(h.hits.length,cast.spec.hits);
    assert.ok(Math.abs(h.hits[1][2]-h.hits[0][2]-motion.hitInterval)<5);
    return motion.hitInterval;
  });
  assert.ok(rates[1]<rates[0]);
}

{
  const role=heroRoles.find(entry=>entry.id==='samurai');
  const harnessFor=id=>{
    const spec=samurai.find(skill=>skill.id===id);
    return harness(role,{count:1,followCastMovement:true,loadoutAt:()=>[spec]});
  };
  const castAt=(fixture,at=100)=>{
    const result=fixture.engine.cast(0,hero,at);
    assert.ok(result.spec,result.error);
    return at+result.spec.windup;
  };
  const duet=harnessFor('samurai-atk-4'), first=castAt(duet);
  duet.run(first,first,1);
  assert.equal(duet.hits.length,1);
  assert.equal(duet.engine.status(duet.monsters[0],'fracture',first),.24);
  duet.run(first+5,first+450,5);
  assert.ok(duet.hits[1][1]>duet.hits[0][1]);
  const resolve=harnessFor('samurai-atk-7'), blast=castAt(resolve);
  resolve.run(blast,blast+500,5);
  assert.equal(resolve.engine.status(resolve.monsters[0],'exposed',blast+500),.25);
  assert.equal(resolve.engine.selfCondition(blast+500)?.label,'修羅過載');
  const speed=harnessFor('samurai-sup-3'), nimble=castAt(speed);
  speed.run(nimble,nimble,1);
  assert.equal(speed.engine.buff('evasion',nimble),.15);
  assert.equal(speed.engine.buff('samuraiSpeed',nimble+6999),.25);
  assert.equal(speed.engine.buff('samuraiSpeed',nimble+7000),0);
  const roar=harnessFor('samurai-sup-6'), shouted=castAt(roar);
  roar.run(shouted,shouted,1);
  assert.equal(roar.engine.status(roar.monsters[0],'weaken',shouted),.22);
  assert.equal(roar.engine.status(roar.monsters[0],'slow',shouted),.30);
  const guard=harnessFor('samurai-sup-7'), guarded=castAt(guard);
  guard.run(guarded,guarded,1);
  assert.equal(guard.engine.buff('guard',guarded),.35);
  assert.equal(guard.engine.afflictions.apply({type:'root',duration:1800},guarded+1,0),'immune');
}

{
  const role=heroRoles.find(entry=>entry.id==='greatsword');
  const list=skillsFor(role);
  assert.equal(list.filter(skill=>skill.category==='attack').length,7);
  assert.equal(list.filter(skill=>skill.category==='support').length,7);
  assert.equal(passivesFor(role).length,7);
  const trial=(id,before)=>{
    const spec=list.find(skill=>skill.id===id);
    const fixture=harness(role,{count:1,followCastMovement:true,loadoutAt:()=>[spec]});
    before?.(fixture);
    assert.ok(fixture.engine.cast(0,hero,100).spec);
    const at=fixture.engine.motion.releaseAt;
    fixture.run(100,at-1,1);
    fixture.engine.update(at,hero);
    return {...fixture,at};
  };
  for(const [slot,key,value,duration] of [[1,'guard',.32,5000],[2,'power',.26,8000],
    [3,'greatswordSpeed',.24,7000],[6,'reflect',.28,5000]]){
    const t=trial('greatsword-sup-'+slot);
    assert.equal(t.engine.buff(key,t.at+duration-1),value);
    assert.equal(t.engine.buff(key,t.at+duration),0);
  }
  const taunt=trial('greatsword-sup-4');
  assert.equal(taunt.engine.status(taunt.monsters[0],'taunt',taunt.at+5999),1);
  assert.equal(taunt.engine.status(taunt.monsters[0],'weaken',taunt.at+5999),.22);
  const heal=trial('greatsword-sup-5',t=>t.engine.afflictions.apply({type:'fracture',value:.12,duration:8000},0,0,{forced:true}));
  assert.equal(heal.player.hp,153);
  assert.equal(heal.engine.afflictions.value('armor',heal.at),0);
  const ward=trial('greatsword-sup-7');
  assert.equal(ward.engine.shieldAt(ward.at).value,46);
  for(const type of ['stagger','root'])assert.equal(ward.engine.afflictions.apply({type,duration:1350},ward.at+5000,0),'immune');
}

{
  const role=heroRoles.find(entry=>entry.id==='berserker');
  assert.equal(passivesFor(role).length,7);
  const list=skillsFor(role);
  assert.deepEqual(list.filter(skill=>skill.category==='attack').map(s=>
    [s.mp,s.cooldown,s.range,s.power,s.hits??1,s.meleeRadius??0]),[
    [12,5400,2.6,1.85,2,0],[15,7200,2.9,1.75,3,2.9],[14,6400,3.4,2.05,2,0],
    [17,8200,3.1,2.15,1,3.1],[18,9500,2.6,2.25,1,0],[20,10500,2.8,2.45,5,0],[24,13500,3.2,3.10,1,3.2],
  ]);
  assert.deepEqual(list.filter(skill=>skill.category==='support').map(s=>[s.mp,s.cooldown]),[
    [11,9500],[18,13500],[13,10000],[14,11500],[15,12500],[15,11000],[17,14000],
  ]);
  for(const rank of [1,5])assert.deepEqual(passiveEffectsFor(role,()=>rank),{
    hp:56,basicPower:6,skillPower:6,armor:6,poiseRate:.15,criticalMitigation:.15,penetration:.18,healing:.15,
  });
  function trial(id){
    const spec=list.find(skill=>skill.id===id);
    return harness(role,{count:1,followCastMovement:true,loadoutAt:()=>[spec]});
  }
  function launch(fixture){
    const cast=fixture.engine.cast(0,hero,100);
    assert.ok(cast.spec,cast.error);
    const {releaseAt,hitInterval}=fixture.engine.motion;
    fixture.run(100,releaseAt+(cast.spec.hits??1)*hitInterval,1);
    return releaseAt;
  }
  const cleave=trial('berserker-atk-1');
  assert.ok(cleave.engine.cast(0,hero,100).spec);
  const cut=cleave.engine.motion.releaseAt;
  cleave.run(100,cut,1);
  assert.equal(cleave.hits.length,1);
  assert.equal(cleave.engine.status(cleave.monsters[0],'stagger',cut),0);
  cleave.run(cut+1,cut+145,1);
  assert.equal(cleave.hits.length,2);
  assert.equal(cleave.engine.status(cleave.monsters[0],'stagger',cut+145),1);
  assert.equal(cleave.engine.status(cleave.monsters[0],'bleed',cut+145),1);
  const flurry=list.find(skill=>skill.id==='berserker-atk-6');
  const criticals=[];
  const target={x:hero.x+1.2,y:hero.y,hp:5000,level:20,rank:'normal',attrs:{armor:0}};
  const weapon=createHeroSkills({
    player:{hp:150,maxHp:150,level:20,profile:{attackType:'physical',critical:.05,power:50,maxMp:110}},
    roleAt:()=>role,loadoutAt:()=>[flurry],selectedAt:()=>target,unitsAt:()=>[target],
    positionAt:mob=>mob,safe:()=>false,clear:()=>true,notify:()=>{},random:()=>.21,
    hurt(_mob,_amount,_time,_color,hit){criticals.push(hit.critical);},
  });
  assert.ok(weapon.cast(0,hero,100).spec);
  const at=weapon.motion.releaseAt, interval=weapon.motion.hitInterval;
  for(let i=0;i<5;i++)weapon.update(at+i*interval,hero);
  assert.deepEqual(criticals,[false,false,false,false,true]);
  const controls=[], charge=harness(role,{count:1,followCastMovement:true,
    loadoutAt:()=>[list.find(skill=>skill.id==='berserker-atk-3')],
    onBossControl:(_mob,type,_time,duration,poiseRate)=>{controls.push([type,duration,poiseRate]);return true;}});
  Object.assign(charge.monsters[0],{rank:'boss',tier:'MAP_BOSS'});
  launch(charge);
  assert.deepEqual(controls,[['stagger',800,.40]]);
  const drain=trial('berserker-atk-5');
  launch(drain);
  assert.equal(drain.player.hp,111+Math.round(drain.hits[0][1]*.25));
  const bossDrain=trial('berserker-atk-5');
  Object.assign(bossDrain.monsters[0],{rank:'boss',tier:'MAP_BOSS'});
  launch(bossDrain);
  assert.equal(bossDrain.player.hp,111+Math.round(bossDrain.hits[0][1]*.25*.4));
  const guard=trial('berserker-sup-1'), guarded=launch(guard);
  assert.equal(guard.engine.buff('poiseRate',guarded+4999),.20);
  assert.equal(guard.engine.buff('poiseRate',guarded+5000),0);
  const clean=trial('berserker-sup-5');
  clean.engine.afflictions.apply({type:'fracture',value:.15,duration:1900},100,0,{forced:true});
  const recovered=launch(clean);
  assert.equal(recovered,100);
  assert.equal(clean.player.hp,158);
  assert.equal(clean.engine.afflictions.value('armor',recovered),0);
  const frost=trial('berserker-atk-4'), frozen=launch(frost);
  assert.equal(frost.engine.status(frost.monsters[0],'fracture',frozen),.22);
  assert.equal(frost.engine.status(frost.monsters[0],'slow',frozen+4499),.35);
  assert.equal(frost.engine.status(frost.monsters[0],'slow',frozen+4500),0);
  const finish=trial('berserker-atk-7'), burst=launch(finish);
  assert.equal(finish.engine.status(finish.monsters[0],'exposed',burst),.24);
  assert.equal(finish.engine.afflictions.value('backlash',burst+2499),.15);
  assert.equal(finish.engine.afflictions.value('backlash',burst+2500),0);
  const ward=trial('berserker-sup-7'), warded=launch(ward);
  assert.equal(ward.engine.shieldAt(warded).value,46);
  for(const type of ['stagger','root','silence'])assert.equal(ward.engine.afflictions.apply({type,duration:1350},warded+150,0),'immune');
  assert.equal(ward.engine.afflictions.apply({type:'disarm',duration:400},warded+150,0),'applied');
  ward.engine.displace(hero,{x:1,y:2},warded+150,1);
  assert.equal(ward.engine.takeMove(warded+150),null);
  const primary={x:hero.x+1.3,y:hero.y,hp:5000,rank:'normal',attrs:{armor:0}};
  const mobs=[primary,...[1.7,2,2.89,2.91,3.09,3.11,3.19,3.21,4.99,5.01].map(distance=>
    ({...primary,x:hero.x,y:hero.y+distance}))];
  function area(id){
    const spec=list.find(skill=>skill.id===id);
    return createHeroSkills({player:{hp:130,maxHp:130,level:20},roleAt:()=>role,loadoutAt:()=>[spec],
      selectedAt:()=>primary,unitsAt:()=>mobs,positionAt:mob=>mob,safe:()=>false,clear:()=>true,notify:()=>{},hurt:()=>{}});
  }
  for(const [id,count] of [[2,4],[4,6],[7,8]]){
    const engine=area('berserker-atk-'+id);
    const result=engine.cast(0,hero,100);
    engine.update(100+result.spec.windup,hero);
    assert.equal(engine.visuals[0].pulses[0].targets.length,count);
  }
  const shout=area('berserker-sup-4');
  const shoutedAt=100+shout.cast(0,hero,100).spec.windup;
  shout.update(shoutedAt,hero);
  assert.equal(mobs.filter(mob=>shout.status(mob,'taunt',shoutedAt+7999)).length,8);
  assert.ok(mobs.every(mob=>shout.status(mob,'taunt',shoutedAt+8000)===0));
  assert.equal(shout.status(primary,'weaken',shoutedAt+5999),.22);
  assert.equal(shout.status(primary,'weaken',shoutedAt+6000),0);
}

{
  const role=heroRoles.find(entry=>entry.id==='jester');
  const list=skillsFor(role);
  assert.deepEqual(list.map(({mp,cooldown,range,radius})=>[mp,cooldown,radius??range]),[
    [11,5200,7.2],[13,6800,7],[18,8500,3.6],[16,7400,9.5],[15,7800,4.5],[17,8200,7.5],[24,13000,3.2],
    [12,8800,0],[16,12000,0],[13,9800,0],[14,12500,0],[14,12000,0],[15,10500,2.8],[17,13500,0],
  ]);
  assert.deepEqual(list.slice(0,7).map(skill=>[skill.power,skill.hits??1]),[[1.75,3],[1.35,1],[2.25,1],[2.15,1],[1.95,1],[2.1,4],[2.95,6]]);
  const profile={attackType:'bow',maxMp:200,manaRegen:0,spellPower:100,power:100,level:20,passives:{},accuracyBonus:1};
  const h=harness(role,{profile,initialMp:100,count:4});
  for(const [i,mob] of h.monsters.entries())Object.assign(mob,{x:4+i*.25,attrs:{hp:10000,armor:12}});
  assert.equal(h.engine.cast(10,hero,0).spec.id,'jester-sup-4');
  h.run(0,960,10);
  const next=h.engine.cast(5,hero,1000);
  assert.equal(next.spec.cooldown,6560);
  h.run(1000,2500,10);
  assert.equal(new Set(h.hits.slice(0,4).map(hit=>hit[0])).size,4);
  assert.ok(h.monsters.every(mob=>h.engine.status(mob,'exposed',2500)===.18));
  assert.equal(h.engine.cast(8,hero,2600).spec.id,'jester-sup-2');
  h.run(2600,3600,10);
  const priorMp=h.engine.mp;
  assert.equal(h.engine.cast(0,hero,3700).spec.mp,0);
  assert.equal(h.engine.mp,priorMp);
  h.run(3700,4990,10);
  assert.equal(h.engine.specAt(0).mp,11);
  assert.equal(h.engine.cast(7,hero,5000).spec.id,'jester-sup-1');
  h.run(5000,5000);
  assert.equal(h.engine.buff('jesterImmune',6199),1);
  assert.equal(h.engine.buff('jesterImmune',6200),0);
  assert.equal(h.engine.buff('guard',8999),.26);
  assert.equal(h.engine.buff('guard',9000),0);

  const net=harness(role,{profile,count:2});
  net.monsters[1].x=12;
  assert.equal(net.engine.cast(12,hero,0).spec.id,'jester-sup-6');
  net.run(0,1100,10);
  assert.equal(net.engine.status(net.monsters[0],'slow',1100),.42);
  assert.equal(net.engine.status(net.monsters[1],'slow',1100),0);
  net.monsters[1].x=4.4;
  net.run(1110,1800,10);
  assert.equal(net.engine.status(net.monsters[1],'weaken',1800),.22);
}


{
  const role=heroRoles.find(role=>role.id==='mage');
  const kit=skillsFor(role), profile={attackType:'magic',spellPower:100,maxMp:200,manaRegen:0};
  assert.equal(role.range,9);
  assert.equal(role.strike[0],0);
  assert.deepEqual(kit.slice(0,7).map(s=>[s.mp,s.cooldown,s.range,s.radius??0,s.power,s.hits??1]),[
    [11,4800,9.5,0,1.80,1],[17,7500,9.2,3,1.85,3],[18,7200,9.2,2.8,1.95,5],
    [19,8200,9,2.8,2.05,1],[16,8600,8.8,3.2,1.70,3],[20,9200,9.5,0,2.35,6],
    [25,13000,9.5,3.4,2.85,3],
  ]);
  assert.deepEqual(kit.slice(7).map(s=>[s.mp,s.cooldown]),[
    [13,9200],[16,12500],[0,12000],[12,9500],[14,10000],[16,13000],[18,14000],
  ]);
  assert.equal(kit[0].armor,.7);
  assert.deepEqual(kit[6].costEffects,[{type:'strain',value:14}]);
  assert.equal(kit[13].radius,4);
  assert.equal(passivesFor(role).length,7);

  const lightning=harness(role,{count:6,profile});
  assert.ok(lightning.engine.cast(2,hero,100).spec);
  lightning.run(100,1300,5);
  assert.equal(new Set(lightning.hits.map(([mob])=>mob)).size,5);
  assert.equal(lightning.hits.length,5);
  assert.equal(lightning.monsters.filter(mob=>lightning.engine.status(mob,'silence',1300)===1).length,5);
  const lone=harness(role,{count:1,profile});
  assert.ok(lone.engine.cast(2,hero,100).spec);
  lone.run(100,1300,5);
  assert.equal(lone.hits.length,1);
  assert.equal(lightning.hits[0][1],lone.hits[0][1]);

  const field=harness(role,{profile,initialMp:90});
  assert.ok(field.engine.cast(13,hero,100).spec);
  const fieldAt=field.engine.motion.impactAt;
  field.engine.update(fieldAt,hero);
  assert.equal(field.engine.mp,72);
  assert.equal(field.engine.magicFieldCrit(hero,fieldAt+99),.18);
  field.engine.update(fieldAt+1000,hero);
  assert.equal(field.engine.mp,78);
  const outside={x:hero.x+4.01,y:hero.y};
  assert.equal(field.engine.magicFieldCrit(outside,fieldAt+1000),0);
  field.engine.update(fieldAt+2000,outside);
  assert.equal(field.engine.mp,78);
  field.engine.update(fieldAt+3000,hero);
  assert.equal(field.engine.mp,84);
  assert.equal(field.engine.magicFieldCrit(hero,fieldAt+8000),0);

  const guard=harness(role,{profile});
  assert.ok(guard.engine.cast(12,hero,100).spec);
  const at=guard.engine.motion.impactAt;
  guard.engine.update(at,hero);
  assert.equal(guard.engine.shieldAt(at).value,Math.round(210*.15+200*.65));
  assert.equal(guard.player.hp,137);
  assert.equal(guard.engine.shieldAt(at+7000),null);

  const mana=harness(role,{profile,initialMp:40});
  mana.engine.afflictions.apply({type:'slow',value:.2,duration:5000},10,0,{forced:true});
  assert.equal(mana.engine.cast(9,hero,100).spec.mp,0);
  mana.engine.update(100,hero);
  assert.equal(mana.engine.mp,110);
  assert.equal(mana.engine.afflictions.value('slow',100),0);

  const cycle=harness(role,{profile});
  for(let i=0;i<4;i++){
    const start=100+i*5000;
    assert.equal(cycle.engine.cast(0,hero,start).spec.mp,11);
    cycle.engine.update(cycle.engine.motion.impactAt,hero);
  }
  assert.equal(cycle.engine.cast(0,hero,20100).spec.mp,0);
  cycle.engine.update(cycle.engine.motion.impactAt,hero);
  assert.equal(cycle.engine.mp,156);
  assert.equal(cycle.engine.specAt(0).mp,11);
}


{
  const role=heroRoles.find(item=>item.id==='ninja'), list=skillsFor(role);
  assert.deepEqual(list.slice(0,7).map(s=>[s.mp,s.cooldown,s.range,s.power,s.hits??1,s.radius??0]),[
    [12,5200,3.8,1.95,1,0],[15,6800,6.5,1.85,1,2.8],[18,8200,7.2,2.15,4,2.7],
    [16,7400,6.8,2.10,2,0],[19,8800,3.4,2.35,5,0],[14,7000,5.8,1.65,3,5.8],[25,13500,4.5,3.05,4,3.2],
  ]);
  assert.deepEqual(list.slice(7).map(s=>[s.mp,s.cooldown]),[
    [12,8500],[15,11500],[14,11000],[0,13000],[13,9500],[15,11000],[18,14000],
  ]);
  assert.equal(passivesFor(role).length,7);
  assert.equal(role.bodyScale,.92);
  const attacker={...hero};
  const profile={attackType:'physical',power:50,spellPower:60,maxMp:220,critical:0,evasion:0,attributes:{spi:8}};
  const victim={x:7,y:2,facing:0,hp:8000,rank:'normal',attrs:{armor:0,hp:8000}};
  const hits=[];
  let blocked=false;
  const engine=createHeroSkills({player:{level:10,hp:180,maxHp:180,profile},roleAt:()=>role,
    selectedAt:()=>victim,unitsAt:()=>[victim],positionAt:mob=>mob,safe:()=>false,clear:()=>true,canLunge:()=>!blocked,
    random:()=>.55,notify(){},hurt:(mob,amount,time,_color,effect)=>hits.push({amount,time,effect})});
  blocked=true;
  assert.match(engine.cast(3,attacker,100).error,/近戰位置/);
  blocked=false;
  assert.equal(engine.cast(3,attacker,100).spec.windup,0);
  engine.update(100,attacker);
  const blink=engine.takeMove(100);
  assert.equal(blink.mode,'blink');
  assert.ok(Math.hypot(blink.x-victim.x,blink.y-victim.y)<=1.8);
  Object.assign(attacker,blink);
  for(let time=105;time<=650;time+=5)engine.update(time,attacker);
  assert.deepEqual(hits.map(hit=>hit.effect.critical),[true,true]);
  assert.equal(engine.status(victim,'exposed',651),.22);
  const retreat=engine.cast(7,attacker,900);
  assert.equal(retreat.spec.windup,0);
  engine.update(900,attacker);
  assert.equal(engine.takeMove(900).mode,'blink');
  assert.equal(engine.buff('ninjaImmune',2299),1);
  assert.equal(engine.buff('ninjaImmune',2300),0);
  assert.ok(engine.supportEffects.some(effect=>effect.type==='ninjaDecoy'));
  assert.ok(engine.cast(13,attacker,2400).spec);
  const at=engine.motion.impactAt;
  engine.update(at,attacker);
  assert.equal(engine.shieldAt(at).value,43);
  for(const type of ['root','stagger','silence'])
    assert.equal(engine.afflictions.apply({type,duration:500},at+5,0),'immune');
}

console.log('159 castable skills, summon duration and attack, poison ticks, debuffs, ward, ten-target taunt, blocked LOS, and 64 movement headings verified.');

