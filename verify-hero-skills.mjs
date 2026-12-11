import assert from 'node:assert/strict';
import { passivesFor,skillsFor,taoistSummon } from './map-hero-skills.js';
import { taoistHopHeight } from './map-taoist-followers.js';
import { autoRotation } from './map-auto-combat.js';
import { rageDamageBonus } from './map-rage-awakening.js';
import { createEnemyStatusState, createHeroSkills,createTaoistBond } from './map-hero-skill-combat.js';
import { heroProfile, heroXpAt, statLayoutVersion } from './map-hero-progression.js';
import { heroRoles } from './map-hero-roles.js';
import { heroDirections, heroHeadingOf } from './map-hero-art.js';
import { monsterAttributes } from './map-monster-stats.js';
import { createAfflictions,counterFor } from './map-hero-afflictions.js';
import { heroHitChance } from './map-basic-strike.js';
import { skillConditions } from './map-skill-conditions.js';

const samurai=skillsFor('samurai');
assert.equal(samurai.find(skill=>skill.id==='samurai-cast-7').buff.value,.45);
assert.equal(samurai[0].hits,9);
assert.equal(passivesFor('samurai')[0].mods.penetration,.22);
assert.equal(rageDamageBonus('samurai'),.14);
assert.equal(rageDamageBonus('ninja'),.30);
const curses=[0,1,3,4].map(index=>skillsFor('hexer')[index]);
const rotation={role:'hexer',bossFight:true,fighting:true,hp:1,mp:1,liveSummons:0,canCleanse:()=>false};
assert.deepEqual(autoRotation(curses,rotation),[0,1,3]);
assert.deepEqual(autoRotation(curses,{...rotation,marked:true,targetStatus:type=>type==='poison'}),[0,2,1,3]);
assert.deepEqual(autoRotation(curses,{...rotation,marked:true,targetStatus:()=>true}),[2,0,1,3]);

const hero={x:2,y:2};
function harness(role,{safe=()=>false,clear=()=>true,count=3,initialMp,strainByRole,profile,alliesAt,loadoutAt,onBossControl,taoistBond,taoistFacing,random=()=>.5}={}) {
  const player={hp:111,maxHp:210,level:20,profile};
  const monsters=Array.from({length:count},(_,i)=>({x:4.15+i*.16,y:2+(i%3-1)*.21,hp:10000,attrs:{armor:12},family:'wisp',rank:'normal'}));
  const hits=[], notices=[];
  const engine=createHeroSkills({player,roleAt:()=>role,selectedAt:()=>monsters[0],unitsAt:()=>monsters,
    positionAt:mob=>mob,safe,clear,initialMp,strainByRole,taoistBond,taoistFacing,alliesAt,loadoutAt,onBossControl,random,notify(...args){notices.push(args);},hurt(mob,amount,time,color){ mob.hp-=amount;hits.push([mob,amount,time,color]); }});
  const run=(start,end,step=24)=>{
    for(let n=start;n<=end;n+=step) engine.update(n,hero);
  };
  return {player,monsters,engine,hits,notices,run};
}
for(const role of heroRoles) {
  const loadout=skillsFor(role);
  assert.equal(loadout.length,role.id==='taoist'?9:10);
  for(const [slot,skill] of loadout.entries()){
    const h=harness(role);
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
  assert.equal(afflictions.respond(counterFor(skillsFor(priest)[8]),7900).length,5);
  for(const action of ['move','skill','melee'])assert.equal(afflictions.can(action,7900),true);
  assert.equal(afflictions.apply({type:'stun',duration:800},8000,0),'immune');
  const source={level:10,accuracyBonus:.1},mob={level:10,attrs:{evasion:.27}};
  assert.ok(heroHitChance(source,mob,true,false,{accuracy:.15})<heroHitChance(source,mob,true));
  assert.ok(heroHitChance(source,mob,true,false,{evasion:.15})>heroHitChance(source,mob,true));
  assert.equal(heroHitChance(source,mob,false,false,{accuracy:.15}),.85);
}
{
  const mage=heroRoles.find(role=>role.id==='mage');
  const frost=harness(mage);
  assert.ok(frost.engine.cast(0,hero,100).spec);
  frost.run(100,1150);
  const [,mark]=frost.engine.supportMarks(frost.monsters[0],1130).find(([type])=>type==='attackSpeed');
  assert.equal(mark.stacks,2);
  assert.equal(mark.value,.20);
  assert.equal(frost.engine.status(frost.monsters[0],'attackSpeed',5800),0);
  const ninja=heroRoles.find(role=>role.id==='ninja');
  const knives=harness(ninja);
  assert.ok(knives.engine.cast(5,hero,100).spec);
  knives.run(100,1600);
  const poison=knives.engine.supportMarks(knives.monsters[0],1500).find(([type])=>type==='poison')[1];
  assert.equal(poison.stacks,3);
  assert.equal(new Set(poison.layers.map(entry=>entry.until)).size,3);
  assert.deepEqual(skillConditions({dot:[{type:'burn',duration:1000,factor:.1},{type:'bleed',duration:1200,factor:.2}]}).map(item=>item.type),['burn','bleed']);
  const warrior=heroRoles.find(role=>role.id==='greatsword');
  const leap=harness(warrior);
  assert.ok(leap.engine.cast(3,hero,100).spec);
  leap.run(100,1300);
  assert.equal(leap.engine.afflictions.value('armor',1250),.14);
  assert.equal(leap.engine.selfCondition(1250)?.type,'fracture');
  assert.ok(leap.engine.respond({cleanse:'all'},1250,hero).includes('fracture'));
  assert.equal(leap.engine.afflictions.value('armor',1251),0);
  const berserker=heroRoles.find(role=>role.id==='berserker');
  const hammer=harness(berserker);
  assert.ok(hammer.engine.cast(3,hero,100).spec);
  hammer.run(100,1550);
  assert.equal(hammer.player.hp,103);
  assert.equal(hammer.engine.afflictions.value('moveSpeed',1500),.18);
  const spell=harness(mage,{strainByRole:new Map([['mage',{value:90}]])});
  assert.match(spell.engine.cast(1,hero,100,{fighting:true}).error,/反噬/);
  assert.ok(spell.engine.cast(1,hero,100).spec);
  spell.run(100,1400);
  assert.ok(spell.player.hp<111);
  assert.equal(spell.hits.length,0);
  assert.equal(spell.engine.selfCondition(1350)?.type,'backlash');
  assert.equal(spell.engine.afflictions.can('skill',1350),false);
}
{
  const mage=heroRoles.find(role=>role.id==='mage'),base=skillsFor(mage)[4];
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
  const control={...skillsFor(role)[3],id:'test-control',kind:'target',style:'prayer',range:5,power:0,windup:100,stagger:0,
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
transferred.engine.update(38_000,{x:9,y:10});
assert.ok(transferred.engine.summons.every(pet=>pet.x<9&&Math.hypot(pet.x-9,pet.y-10)<3.7));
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
  const verifyFormation=(owner,forward,lateral)=>{
    for(const [index,pet] of pets.entries()){
      const back=(owner.x-pet.x)*forward.x+(owner.y-pet.y)*forward.y;
      const side=(pet.x-owner.x)*lateral.x+(pet.y-owner.y)*lateral.y;
      assert.ok(Math.abs(back-(1.35+Math.floor(index/2)*1.1))<=.16);
      assert.ok(Math.abs(side-(index%2?.60:-.60))<=.16);
    }
  };
  verifyFormation(hero,facing,{x:0,y:1});
  facing={x:0,y:1};
  const owner={x:5,y:6};
  const start=180000;
  field.engine.update(start,owner);
  assert.equal(taoistHopHeight(pets[0],start),0);
  field.engine.update(start+115,owner);
  assert.equal(taoistHopHeight(pets[0],start+115),13);
  field.engine.update(start+240,owner);
  assert.equal(taoistHopHeight(pets[0],start+240),0);
  for(let time=start+270;time<=start+2900;time+=30)field.engine.update(time,owner);
  verifyFormation(owner,facing,{x:-1,y:0});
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
const knight=harness(heroRoles.find(role=>role.id==='knight'),{count:12});
knight.engine.cast(1,hero,100);
knight.run(100,600);
assert.equal(knight.engine.buff('guard',600),.55);
assert.equal(knight.engine.buff('guard',3500),0);
knight.engine.cast(3,hero,3600);
knight.run(3600,4150);
assert.equal(knight.monsters.filter(mob=>knight.engine.status(mob,'taunt',4150)).length,10);
assert.equal(knight.engine.supportEffects.filter(effect=>effect.type==='mark'&&effect.kind==='taunt').length,10);
assert.equal(knight.engine.supportEffects.find(effect=>effect.type==='range')?.radius,6.5);
const priest=harness(heroRoles.find(role=>role.id==='priest'),{initialMp:50});
priest.player.hp=205;
priest.engine.cast(0,hero,100);
priest.engine.update(449,hero);
assert.equal(priest.engine.supportEffects.length,0);
priest.engine.update(450,hero);
assert.equal(priest.engine.supportEffects.find(effect=>effect.type==='heal')?.amount,5);
assert.equal(priest.player.hp,210);
priest.player.hp=90;
priest.engine.cast(6,hero,800);
for(let time=800;time<=5150;time+=50)priest.engine.update(time,hero);
assert.equal(priest.player.hp,149);
assert.equal(priest.engine.supportState(5150).find(effect=>effect.type==='renew'),undefined);
assert.ok(priest.engine.supportEffects.some(effect=>effect.type==='fade'&&effect.kind==='renew'));
priest.engine.cast(8,hero,5200);
priest.engine.update(5550,hero);
assert.equal(priest.engine.supportEffects.find(effect=>effect.type==='mana')?.amount,25);
const full=harness(heroRoles.find(role=>role.id==='priest'));
full.player.hp=full.player.maxHp;
full.engine.cast(8,hero,100);
full.engine.update(450,hero);
assert.ok(!full.engine.supportEffects.some(effect=>effect.type==='heal'||effect.type==='mana'));
const ranks=harness(heroRoles.find(role=>role.id==='mage'));
const [minorBoss,elite,ordinary]=ranks.monsters;
minorBoss.rank='boss';elite.rank='elite';
elite.attrs=monsterAttributes('sentinel',20,'elite');
ranks.engine.cast(3,hero,100);
ranks.engine.update(450,hero);
assert.equal(ranks.engine.status(minorBoss,'root',450),0);
const eliteRootEnds=450+Math.round(1750*(1-elite.attrs.debuffReduction));
assert.equal(ranks.engine.status(elite,'root',eliteRootEnds-1),1);
assert.equal(ranks.engine.status(elite,'root',eliteRootEnds),0);
assert.equal(ranks.engine.status(ordinary,'root',2199),1);
assert.equal(ranks.engine.status(ordinary,'root',2200),0);
ranks.engine.cast(2,hero,3500);
ranks.engine.update(3970,hero);
assert.equal(ranks.engine.status(ordinary,'silence',3970),1);
assert.equal(ranks.engine.status(elite,'silence',3970),1);
assert.equal(ranks.engine.status(minorBoss,'silence',3970),0);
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
  const slot=skillsFor(alchemist).findIndex(skill=>skill.throwable&&skill.dot);
  function bottle(key){
    const thrown=harness(alchemist,{count:1,profile:profileWith(alchemist,key)});
    const cast=thrown.engine.cast(slot,hero,100);
    const impact=thrown.engine.motion.impactAt;
    thrown.engine.update(impact,hero);
    return {time:cast.spec.windup,impact:thrown.hits[0][1],
      dot:thrown.engine.supportMarks(thrown.monsters[0],impact).find(([type])=>type==='burn')[1].damage};
  }
  const baseline=bottle(-1), dexterous=bottle(3), intelligent=bottle(4);
  assert.ok(dexterous.time<baseline.time&&dexterous.impact>baseline.impact);
  assert.ok(intelligent.dot>baseline.dot&&intelligent.time===baseline.time);

  const hexer=heroRoles.find(role=>role.id==='hexer');
  const expert=harness(hexer,{count:1,profile:profileWith(hexer,5)});
  Object.assign(expert.monsters[0],{rank:'boss',bossTier:'world'});
  const mark=expert.engine.cast(0,hero,100);
  expert.engine.update(100+mark.spec.windup,hero);
  assert.equal(expert.engine.status(expert.monsters[0],'exposed',800),.14);
}

{
  const role=heroRoles.find(item=>item.id==='mage'), slot=1;
  function meteor(dex){
    const profile=heroProfile(role,{xp:heroXpAt(35),statVersion:statLayoutVersion,spent:[0,0,0,dex,0,0]});
    const h=harness(role,{count:1,profile});
    const cast=h.engine.cast(slot,hero,100);
    assert.equal(h.engine.motion.releaseAt,100+cast.spec.windup);
    return cast.spec.windup;
  }
  assert.equal(meteor(0),Math.round(780*.96));
  assert.equal(meteor(25),Math.round(780*.76));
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
  const hex=attach('hexer',90,1), ninja=attach('ninja',35,7);
  const venom=hex.cast(0,hero,100);
  hex.update(100+venom.spec.windup,hero);
  assert.equal(hex.status(target,'poison',700),1);
  assert.ok(ninja.cast(0,hero,740).spec);
  const arrival=ninja.visuals.at(-1).release+ninja.visuals.at(-1).flight;
  ninja.update(arrival,hero);
  const active=ninja.supportMarks(target,1300).filter(([type])=>type==='poison');
  assert.equal(active.length,1);
  assert.equal(active[0][1].skillId,venom.spec.id);
  ninja.update(1800,hero);
  hex.update(1800,hero);
  assert.deepEqual(ticks.map(tick=>tick.id),['hexer']);
  ninja.cancelRole();
  assert.equal(hex.status(target,'poison',1800),1);
}
{
  const role=heroRoles.find(item=>item.id==='alchemist');
  const alch=harness(role,{count:1});
  const mob=alch.monsters[0];
  mob.x=30;
  const trap=alch.engine.cast(7,hero,100);
  assert.ok(trap.spec.trapDuration);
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
    assert.ok(h.engine.cast(0,hero,100).spec);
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
  function aura(spi){
    const auraPower=(spi-8)*.014;
    const h=harness(role,{count:1,profile:{auraPower}});
    h.monsters[0].x=hero.x+5.35;
    const horn=h.engine.cast(8,hero,100);
    h.engine.update(100+horn.spec.windup,hero);
    return h.engine.status(h.monsters[0],'weaken',700);
  }
  assert.equal(aura(8),0);
  assert.ok(aura(25)>.21);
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
  const nearby={player:near.player,position,skills:near.engine};
  const caster=harness(role,{alliesAt:()=>[nearby,nearby,{player:remote.player,position:{x:hero.x+8,y:hero.y},skills:remote.engine}]});
  caster.player.hp=caster.player.maxHp;
  const heal=caster.engine.cast(0,hero,100,{fighting:true});
  caster.engine.update(100+heal.spec.windup,hero);
  assert.equal(near.player.hp,111+Math.ceil(210*.34));
  assert.equal(remote.player.hp,111);
  near.engine.afflict({type:'confusion',duration:3000},950,position,10);
  const clean=caster.engine.cast(8,hero,1000);
  const time=1000+clean.spec.windup;
  caster.engine.update(time,hero);
  assert.equal(near.engine.afflictions.value('confusion',time),0);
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
    const h=harness(role,{count:1,profile:heroProfile(role,record(agi))});
    const cast=h.engine.cast(4,hero,100);
    const motion=h.engine.motion;
    h.run(100,motion.lock,5);
    assert.equal(h.hits.length,cast.spec.hits);
    assert.ok(Math.abs(h.hits[1][2]-h.hits[0][2]-motion.hitInterval)<5);
    return motion.hitInterval;
  });
  assert.ok(rates[1]<rates[0]);
}
console.log('109 castable skills, summon duration and attack, poison ticks, debuffs, ward, ten-target taunt, blocked LOS, and 64 movement headings verified.');

