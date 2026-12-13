import assert from 'node:assert/strict';
import { getRegion } from './map-world.js';
import { MonsterTier } from './map-monster-tiers.js';
import { createLayout } from './map-layout.js';
import { createCombat, monsterMoves, positionAt, strikeCovers } from './map-combat.js';
import { heroBodyRadius, actionTiming, poiseLimit } from './map-combat-mechanics.js';
import { createAfflictions } from './map-hero-afflictions.js';
import { skillsFor } from './map-hero-skills.js';
import { createHeroProgression, heroXpAt, statLayoutVersion } from './map-hero-progression.js';
import { getHeroRole } from './map-hero-roles.js';
import { lootItems } from './map-loot-catalog.js';
import { heroActionFrame } from './map-hero-art.js';
import { comboSwingFrame, skillStrikeType, strikeContact, strikePoseTime } from './map-strike-effects.js';
import { isMeleeWeaponImpact } from './map-hit-feedback.js';

const origin={x:25,y:40};
const region=getRegion('core-crypt'),layout=createLayout(region);
function arrange(role='archer'){
  const combat=createCombat(region,layout,0,null,null,getHeroRole(role),undefined,null,{random:()=>.01});
  combat.update(0,origin);
  const target=combat.units.find(mob=>combat.canAttackFrom(origin,mob)&&Math.hypot(origin.x-mob.x,origin.y-mob.y)>2);
  assert.ok(target);
  combat.select(target);
  return {combat,target};
}
{
  const {combat,target}=arrange();
  const hp=target.hp;
  combat.attack(origin,1);
  const strike=combat.heroStrike;
  assert.ok(strike.releaseAt>strike.time && strike.hitAt>strike.releaseAt);
  assert.equal(heroActionFrame(2,1,strike.releaseAt,strike.ends),0);
  assert.equal(heroActionFrame(strike.releaseAt,1,strike.releaseAt,strike.ends),4);
  assert.equal(combat.impacts.filter(hit=>hit.confirmed).length,0);
  combat.update(strike.hitAt-1,origin);
  assert.equal(target.hp,hp);
  combat.update(strike.hitAt+1,origin);
  assert.ok(target.hp<hp);
  const hit=combat.impacts.find(event=>event.confirmed);
  assert.equal(hit.role,'archer');
  assert.equal(hit.time,strike.hitAt+1);
  assert.ok(!isMeleeWeaponImpact(hit));
}
{
  const {combat,target}=arrange();
  combat.attack(origin,1);
  const strike=combat.heroStrike;
  const hp=target.hp;
  target.x+=40;target.step=null;
  combat.update(strike.hitAt+1,origin);
  assert.equal(target.hp,hp);
  assert.ok(combat.impacts.every(hit=>!hit.confirmed));
  assert.match(combat.status,/未命中/);
}
{
  const {combat,target}=arrange('hexer');
  const result=combat.castSkill(0,origin,10);
  assert.equal(result.spec.name,'南洋降頭・白骨死印');
  const movement=combat.skills.motion;
  assert.equal(movement.releaseAt-10,result.spec.windup);
  assert.strictEqual(combat.skills.status(target,'exposed',movement.releaseAt-2),0);
  combat.update(movement.releaseAt-1,origin);
  assert.ok(combat.impacts.every(event=>!event.confirmed));
  combat.update(movement.releaseAt+1,origin);
  assert.equal(combat.impacts.find(event=>event.confirmed)?.style,'bone');
}
{
  const role=getHeroRole('greatsword'), combat=createCombat(region,layout,0,null,null,role,undefined,null,{random:()=>.01});
  combat.update(0,origin);
  const target=combat.units.find(mob=>combat.canAttackFrom({x:mob.x-1,y:mob.y},mob));
  assert.ok(target);
  const attacker={x:target.x-1,y:target.y};
  combat.select(target);combat.attack(attacker,1);
  const strike=combat.heroStrike, ready=combat.player.attackReady, hp=target.hp;
  combat.update(strike.hitAt-1,attacker);
  assert.equal(combat.heroContact,null);
  assert.equal(target.hp,hp);
  combat.update(strike.hitAt+1,attacker);
  const hit=combat.impacts.find(entry=>entry.confirmed);
  assert.equal(hit.presentation.type,'blade');
  assert.ok(isMeleeWeaponImpact(hit));
  assert.equal(combat.heroContact.time,hit.time);
  assert.equal(strikePoseTime(hit.time+10,combat.heroContact,strike.time),hit.time);
  assert.equal(strikePoseTime(hit.time+10,combat.heroContact,strike.time+1),hit.time+10);
  assert.equal(strikePoseTime(hit.time+180,combat.heroContact,strike.time),hit.time+180);
  assert.equal(combat.player.attackReady,ready);
  assert.ok(target.hp<hp);
}
{
  const combat=createCombat(region,layout,0,null,null,getHeroRole('samurai'),undefined,null,{random:()=>.01});
  combat.update(0,origin);
  const target=combat.units.find(mob=>combat.canAttackFrom({x:mob.x-1,y:mob.y},mob));
  assert.ok(target);
  const attacker={x:target.x-1,y:target.y};
  target.hp=100000;
  for(let comboStep=1,time=1;comboStep<=4;comboStep++){
    combat.attack(attacker,time,target);
    const strike=combat.heroStrike;
    assert.equal(strike.comboStep,comboStep);
    combat.update(strike.hitAt,attacker);
    if(strike.followHit)combat.update(strike.followHit,attacker);
    const hits=combat.impacts.filter(hit=>hit.confirmed&&hit.actionStart===strike.time);
    assert.equal(hits.length,comboStep===3?2:1);
    assert.ok(hits.every(hit=>hit.strikeType==='iai'));
    if(comboStep===4){
      const contact=hits[0].time;
      assert.equal(combat.feedback.actorTime(contact+39,strike.time),contact);
      assert.ok(combat.feedback.actorTime(contact+41,strike.time)>contact);
    }
    time=combat.player.attackReady+1;
  }
  combat.attack(attacker,combat.heroStrike.ends+2201,target);
  assert.equal(combat.heroStrike.comboStep,1);
}
{
  const attacker={...origin}, dummy={x:origin.x+1,y:origin.y,id:'knight-sop',name:'劍盾木樁',family:'sentinel',rank:'normal',level:1,
    trainingDummy:true,attrs:{hp:100000,armor:0,magicArmor:0,alert:0}};
  const combat=createCombat(region,layout,0,null,null,getHeroRole('knight'),undefined,null,
    {random:()=>.01,sandbox:{targets:[dummy],rules:{invincible:true}}});
  combat.update(0,attacker);
  const target=combat.units[0];
  target.poiseMax=1000;target.poise=1000;
  const poise=[];
  for(let step=1,time=1;step<=5;step++){
    combat.attack(attacker,time,target);
    const strike=combat.heroStrike;
    assert.equal(strike.comboStep,(step-1)%4+1);
    const before=target.poise;
    combat.update(strike.hitAt,attacker);
    const hits=combat.impacts.filter(hit=>hit.confirmed&&hit.actionStart===strike.time);
    assert.equal(hits.length,1);
    poise.push(before-target.poise);
    if(step===4){
      const contact=hits[0].time;
      assert.equal(hits[0].presentation.actorStop,40);
      assert.equal(combat.feedback.actorTime(contact+39,strike.time),contact);
      assert.ok(combat.feedback.actorTime(contact+41,strike.time)>contact);
    }
    time=combat.player.attackReady+1;
  }
  assert.ok(poise[1]>=poise[0]+24,JSON.stringify(poise));
  combat.attack(attacker,combat.heroStrike.ends+2201,target);
  assert.equal(combat.heroStrike.comboStep,1);
}
{
  const regular=strikeContact('hammer',{total:18,index:4});
  const final=strikeContact('hammer',{total:18,index:17});
  assert.ok(final.finisher&&final.stop>0&&final.intensity>regular.intensity);
  assert.equal(regular.stop,0);
  assert.equal(strikeContact('hammer',{actor:false}).stop,0);
  assert.equal(skillStrikeType('taoist',{id:'taoist-cast-6',power:1}),'talisman');
  assert.equal(skillStrikeType('mage',{id:'mage-atk-2',power:1}),undefined);
  const motion={releaseAt:600,spec:{style:'blast',hits:18}};
  assert.equal(comboSwingFrame(599,motion),null);
  assert.notEqual(comboSwingFrame(605,motion),comboSwingFrame(725,motion));
}
for(const role of ['knight','ninja']){
  const combat=createCombat(region,layout,0,null,null,getHeroRole(role),undefined,null,{random:()=>.5});
  combat.update(0,origin);
  const target=combat.units.find(mob=>mob.hp&&mob.active&&Math.hypot(mob.x-origin.x,mob.y-origin.y)<12);
  assert.ok(target);
  for(const mob of combat.units)mob.nextAction=Infinity;
  Object.assign(target,{x:origin.x-.33,y:origin.y,active:true,step:null});
  const slot=7, result=combat.castSkill(slot,origin,10);
  assert.ok(result.spec);
  const time=10+result.spec.windup+30;
  const hp=combat.player.hp;
  target.level=combat.player.level;
  target.attrs={...target.attrs,attack:35,leash:100};
  target.cast={mob:target,kind:'melee',origin:{x:origin.x-.33,y:origin.y},dx:1,dy:0,move:monsterMoves.melee,hitAt:time,ends:time+200};
  combat.update(time,origin);
  const type=role==='knight'?'guardHit':'dodgeHit';
  const event=combat.skills.supportEffects.find(effect=>effect.type===type);
  assert.ok(event,role+' incoming attack must emit '+type);
  if(role==='knight'){
    const armor=Math.max(0,combat.player.profile.armor-target.attrs.armorBreak);
    const raw=35*monsterMoves.melee.factor*(1-armor/(armor+80+target.level*12))*(getHeroRole(role).resistance??1);
    assert.equal(event.amount,Math.max(2,Math.round(raw))-(hp-combat.player.hp));
  }else assert.equal(hp,combat.player.hp);
}
function arrangeCondition(role,random=()=>.5,{loadout,progression,loot}={}){
  const combat=createCombat(region,layout,0,null,loot,getHeroRole(role),progression,loadout?()=>loadout:null,{random});
  combat.update(0,origin);
  const target=combat.units.find(mob=>mob.hp&&mob.active&&mob.rank!=='boss'&&Math.hypot(mob.x-origin.x,mob.y-origin.y)<12);
  assert.ok(target);
  for(const mob of combat.units){
    mob.nextAction=Infinity;
    if(mob!==target){mob.hp=0;mob.respawn=Infinity;}
  }
  Object.assign(target,{x:origin.x-.32,y:origin.y,hp:900,rank:'normal',tier:MonsterTier.NORMAL,level:combat.player.level,active:true,cast:null,step:null,steadyUntil:0});
  target.attrs={...target.attrs,hp:1000,armor:18,leash:100,attack:90,statusSpirit:0};
  if(role==='hexer')combat.player.profile.attributes={...combat.player.profile.attributes,spi:30};
  combat.select(target);
  return {combat,target};
}
{
  const {combat,target}=arrangeCondition('hexer');
  target.family='wisp';target.hp=425;
  const spell=combat.castSkill(0,origin,10);
  const time=10+spell.spec.windup;
  target.nextAction=time;
  combat.update(time,origin);
  assert.equal(combat.skills.status(target,'antiheal',time),.30);
  assert.equal(target.cast.kind,'renew');
  const before=target.hp;
  combat.update(target.cast.hitAt,origin);
  assert.equal(target.hp-before,112);
}
{
  const {combat,target}=arrangeCondition('mage');
  target.step={x:origin.x+.32,y:origin.y,starts:0,ends:1000};
  const spell=combat.castSkill(11,origin,10);
  const time=10+spell.spec.windup;
  target.nextAction=time;
  target.nextSkill=Infinity;
  combat.update(time,origin);
  assert.equal(combat.skills.status(target,'root',time),1);
  assert.equal(target.step,null);
  assert.equal(target.cast.kind,'melee');
}
{
  const {combat,target}=arrangeCondition('priest');
  target.nextSkill=0;
  const spell=combat.castSkill(0,origin,10);
  const time=10+spell.spec.windup;
  target.nextAction=time;
  combat.update(time,origin);
  assert.equal(combat.skills.status(target,'silence',time),1);
  assert.equal(target.cast.kind,'melee');
}
{
  const {combat,target}=arrangeCondition('knight');
  const spell=combat.castSkill(0,origin,10);
  const time=combat.skills.motion.impactAt;
  target.nextAction=time;target.nextSkill=Infinity;
  combat.update(time,origin);
  assert.equal(combat.skills.status(target,'disarm',time),1);
  assert.equal(target.cast,null);
}
{
  const {combat,target}=arrangeCondition('alchemist');
  target.rank='boss';
  target.tier=MonsterTier.MAP_BOSS;
  target.poise=target.poiseMax=200;
  const spell=combat.castSkill(5,origin,10);
  const time=10+spell.spec.windup+80;
  combat.update(time,origin);
  assert.equal(combat.skills.status(target,'root',time),0);
  assert.ok(target.poise<target.poiseMax);
}
{
  const {combat,target}=arrangeCondition('samurai');
  const spell=combat.castSkill(0,origin,10);
  const first=10+spell.spec.windup;
  for(let i=0;i<2;i++)combat.update(first+i*112,origin);
  const hp=target.hp;
  combat.update(first+4010,origin);
  const ticks=combat.impacts.filter(impact=>impact.condition==='bleed');
  assert.equal(ticks.length,Math.floor(4*(1-target.attrs.debuffReduction)));
  assert.equal(hp-target.hp,ticks.reduce((sum,impact)=>sum+impact.amount,0));
  assert.equal(combat.skills.status(target,'bleed',first+4010),0);
}
{
  const {combat,target}=arrangeCondition('berserker');
  const spell=combat.castSkill(6,origin,10);
  const last=10+spell.spec.windup;
  combat.update(last-1,origin);
  assert.equal(combat.skills.selfCondition(last-1),null);
  combat.update(last,origin);
  assert.equal(combat.skills.selfCondition(last)?.value,.15);
  const hp=combat.player.hp;
  target.cast={mob:target,kind:'melee',origin:{x:origin.x-.32,y:origin.y},dx:1,dy:0,move:monsterMoves.melee,hitAt:last+1,ends:last+200};
  combat.update(last+1,origin);
  const armor=Math.max(0,combat.player.profile.armor-target.attrs.armorBreak);
  const expected=Math.round(90*monsterMoves.melee.factor*(1-armor/(armor+80+target.level*12))*1.15*(getHeroRole('berserker').resistance??1));
  assert.equal(hp-combat.player.hp,expected);
  assert.equal(combat.skills.selfCondition(last+2500),null);
}
{
  let roll=.5;
  const {combat,target}=arrangeCondition('ninja',()=>roll);
  const spell=combat.castSkill(1,origin,10);
  const time=combat.skills.visuals.at(-1).release+combat.skills.visuals.at(-1).flight+1;
  assert.ok(spell.spec);
  combat.update(time,origin);
  assert.equal(combat.skills.status(target,'blind',time),.28);
  const health=combat.player.hp;
  target.cast={mob:target,kind:'melee',origin:{x:origin.x-.32,y:origin.y},dx:1,dy:0,move:monsterMoves.melee,hitAt:time+20,ends:time+200};
  roll=.20;
  combat.update(time+20,origin);
  assert.equal(combat.player.hp,health);
  assert.match(combat.status,/落空/);
}
{
  const loot={skillProgress(_role,skill){return {rank:skill==='knight-pas-7'?5:1};}};
  const {combat,target}=arrangeCondition('knight',()=>.55,{loot});
  combat.player.hp=Math.floor(combat.player.maxHp*.29);
  landMonsterMove(combat,target,'melee',250);
  assert.ok(combat.player.hp>0&&combat.player.hp<combat.player.maxHp*.30);
  const active=combat.skills.boons(250).find(boon=>boon.type==='knightDeadline');
  assert.equal(active?.until,6250);
  assert.ok(combat.skills.buff('power',250)>=.45);
  assert.equal(combat.skills.buff('power',6250),0);
  assert.ok(combat.skills.guardianMarks>0);
}
function landMonsterMove(combat,target,kind,time){
  target.cast={mob:target,kind,origin:{x:origin.x-.32,y:origin.y},target:{...origin},dx:1,dy:0,
    move:monsterMoves[kind],hitAt:time,ends:time+200};
  combat.update(time,origin);
}
{
  const {combat,target}=arrangeCondition('knight');
  landMonsterMove(combat,target,'pool',100);
  assert.equal(combat.skills.afflictions.value('poison',100),1);
  const before=combat.player.hp;
  combat.update(4100,origin);
  const ticks=combat.impacts.filter(hit=>String(hit.amount).includes('中毒'));
  assert.equal(ticks.length,3);
  assert.equal(combat.skills.afflictions.value('poison',4100),0);
  assert.ok(combat.player.hp<before);
}
{
  const {combat,target}=arrangeCondition('knight');
  landMonsterMove(combat,target,'pool',100);
  assert.equal(combat.useSupply(lootItems.antidote,150),true);
  assert.equal(combat.skills.afflictions.value('poison',150),0);
  assert.equal(combat.useSupply(lootItems.antidote,151),false);
  landMonsterMove(combat,target,'pounce',400);
  assert.equal(combat.skills.afflictions.value('bleed',400),0);
  landMonsterMove(combat,target,'pounce',2151);
  assert.equal(combat.skills.afflictions.value('bleed',2151),1);
}
{
  const {combat,target}=arrangeCondition('priest');
  target.attrs.attack=35;target.attrs.focus=20;
  landMonsterMove(combat,target,'dirge',100);
  assert.equal(combat.skills.afflictions.value('silence',100),1);
  assert.equal(combat.skills.afflictions.value('antiheal',100),.30);
  assert.match(combat.castSkill(0,origin,120).error,/受到控制/);
  assert.equal(combat.castSkill(11,origin,130).spec.name,'神蹟・大淨化與魔力復甦');
  assert.equal(combat.skills.afflictions.value('silence',130),0);
  assert.equal(combat.skills.afflictions.value('antiheal',130),0);
  combat.update(140,origin);
  const miracle=combat.castSkill(13,origin,1400);
  assert.ok(miracle.spec,JSON.stringify(miracle));
  combat.update(1400+miracle.spec.windup,origin);
  landMonsterMove(combat,target,'quake',1900);
  assert.equal(combat.skills.afflictions.value('stagger',1900),0);
  landMonsterMove(combat,target,'quake',8000);
  assert.equal(combat.skills.afflictions.value('stagger',8000),1);
  assert.equal(combat.roll(8001),false);
  assert.equal(combat.roll(8900),true);
}
{
  const loot={skillProgress(_role,id){return {rank:id.includes('-pas-')?0:1};}};
  const {combat,target}=arrangeCondition('priest',()=>.2,{loot});
  target.attrs.attack=10000;
  const miracle=combat.castSkill(13,origin,20);
  assert.equal(miracle.spec.mp,18);
  combat.update(20+miracle.spec.windup,origin);
  combat.player.hp=5;
  landMonsterMove(combat,target,'melee',600);
  assert.equal(combat.player.hp,1+Math.round(combat.player.maxHp*.20));
  assert.equal(combat.skills.buff('priestMiracle',601),0);
  assert.equal(combat.skills.afflictions.protectedBy(601)[0][0],'ironBody');
  landMonsterMove(combat,target,'melee',950);
  assert.equal(combat.player.hp,0);
}
{
  const {combat,target}=arrangeCondition('priest');
  combat.player.profile={...combat.player.profile,passives:{controlResist:.20}};
  landMonsterMove(combat,target,'quake',100);
  const expiry=100+Math.round(850*.80*(1-combat.player.profile.vitalityReduction));
  assert.equal(combat.skills.afflictions.value('stagger',expiry-1),1);
  assert.equal(combat.skills.afflictions.value('stagger',expiry),0);
}
{
  const {combat,target}=arrangeCondition('knight');
  combat.castSkill(7,origin,50);
  combat.update(410,origin);
  landMonsterMove(combat,target,'frostBreath',800);
  assert.equal(combat.skills.afflictions.value('root',800),0);
  landMonsterMove(combat,target,'cinderRush',1100);
  assert.equal(combat.skills.afflictions.value('burn',1100),1);
  assert.ok(combat.skills.supportEffects.some(effect=>effect.type==='immunity'&&effect.blocked));
}
{
  const {combat,target}=arrangeCondition('knight');
  landMonsterMove(combat,target,'melee',100);
  const damaged=combat.player.hp;
  assert.equal(combat.toggleRest(200),false);
  combat.update(5099,origin);
  assert.equal(combat.player.hp,damaged);
  combat.update(6100,origin);
  const standing=combat.player.hp;
  assert.equal(standing-damaged,Math.floor(combat.player.profile.healthRegen));
  assert.equal(combat.toggleRest(6100),true);
  combat.update(7100,origin);
  assert.ok(combat.player.hp-standing>=Math.floor(combat.player.profile.restingHealthRegen));
  assert.equal(combat.player.resting,true);
  combat.update(7200,{x:origin.x+.1,y:origin.y});
  assert.equal(combat.player.resting,false);
}
{
  const {combat,target}=arrangeCondition('greatsword',()=>.01);
  const spell=combat.castSkill(0,origin,10);
  const hitAt=10+spell.spec.windup;
  const interval=combat.skills.motion.hitInterval;
  combat.update(hitAt,origin);
  assert.ok(combat.impacts.some(hit=>hit.confirmed&&hit.critical));
  assert.equal(combat.skills.status(target,'stagger',hitAt),0);
  combat.update(hitAt+interval,origin);
  assert.equal(combat.skills.status(target,'stagger',hitAt+interval),0);
  combat.update(hitAt+2*interval,origin);
  assert.equal(combat.skills.status(target,'stagger',hitAt+2*interval),1);
}
{
  const {combat,target}=arrangeCondition('greatsword',()=>.98);
  target.level=combat.player.level+15;
  const spell=combat.castSkill(0,origin,10);
  const hitAt=10+spell.spec.windup;
  combat.update(hitAt,origin);
  assert.equal(target.hp,900);
  assert.equal(combat.skills.status(target,'stagger',hitAt),0);
  assert.ok(combat.impacts.some(hit=>hit.amount==='未命中'));
}
{
  const {combat,target}=arrangeCondition('mage');
  const spell=combat.castSkill(3,origin,10);
  assert.ok(spell.spec);
  const motion=combat.skills.motion;
  landMonsterMove(combat,target,'quake',200);
  assert.equal(combat.skills.casting,false);
  assert.ok(combat.player.staggerUntil>200);
  assert.equal(combat.skills.takeMove(200)?.forced,true);
  combat.update(10+spell.spec.windup,origin);
  assert.equal(combat.impacts.filter(hit=>hit.confirmed&&hit.skillId===spell.spec.id).length,0);
  assert.equal(motion.releaseAt,10+spell.spec.windup);
}
{
  const {combat,target}=arrangeCondition('knight');
  const spell=combat.castSkill(7,origin,10);
  landMonsterMove(combat,target,'quake',150);
  assert.equal(combat.skills.casting,true);
  const release=10+spell.spec.windup;
  assert.equal(combat.skills.motion.lock,release+actionTiming(spell.spec,'guard').recovery);
  combat.update(release,origin);
  assert.equal(combat.skills.buff('guard',release),.60);
  assert.ok(combat.player.poiseLoad>0);
  combat.update(release+1800,origin);
  assert.ok(combat.player.poiseLoad<100);
}
{
  const cast={move:{shape:'line',width:.25,size:2},origin:{x:0,y:0},dx:1,dy:0};
  const edge={x:1,y:.51};
  assert.equal(strikeCovers(cast,edge,heroBodyRadius(getHeroRole('knight'))),true);
  assert.equal(strikeCovers(cast,edge,heroBodyRadius(getHeroRole('ninja'))),false);
}
{
  const state=createAfflictions(()=>({}));
  const stagger={type:'stagger',duration:1000};
  assert.equal(state.apply(stagger,0,10),'applied');
  assert.equal(state.apply(stagger,1600,10),'applied');
  assert.equal(state.value('stagger',2099),1);
  assert.equal(state.value('stagger',2100),0);
  assert.equal(state.apply(stagger,3200,10),'immune');
  assert.equal(state.apply({type:'root',duration:1000},3200,10),'applied');
  assert.equal(state.apply(stagger,12000,10),'applied');
  assert.equal(state.apply({type:'poison',duration:4000,factor:.30},14000,100),'applied');
  assert.equal(state.apply({type:'poison',duration:6500,factor:.20},14100,100),'kept');
  assert.equal(state.apply({type:'burn',duration:4000,factor:.20},14100,100),'applied');
  assert.equal(state.active(14200).find(([type])=>type==='poison')[1].damage,30);
  assert.equal(state.value('burn',14200),1);
}
{
  const {combat,target}=arrangeCondition('taoist');
  target.x=origin.x+2.3;
  target.y=origin.y;
  target.hp=target.attrs.hp=50000;
  combat.update(100,origin);
  combat.attack(origin,100,target);
  combat.update(1300,origin);
  combat.update(4999,origin);
  assert.equal(combat.skills.summons.length,0);
  combat.update(5000,origin);
  const [pet]=combat.skills.summons;
  assert.ok(pet);
  const playerId=[...target.ai.threat.keys()][0];
  target.ai.threat.set(playerId,0);
  let time=5040;
  for(;time<9400&&combat.aggroTarget(target,origin,time)===origin;time+=40)combat.update(time,origin);
  assert.equal(combat.aggroTarget(target,origin,time),pet);
  const before=pet.hp;
  target.cast={mob:target,kind:'pool',origin:{x:target.x,y:target.y},target:{x:pet.x,y:pet.y},
    dx:1,dy:0,move:{...monsterMoves.pool,size:.5},hitAt:time,ends:time+100};
  combat.update(time,origin);
  assert.ok(pet.hp<before);
  combat.player.maxHp=1400;
  combat.player.hp=240;
  const heal=combat.castSkill(8,origin,time+20);
  assert.ok(heal.spec);
  combat.update(time+20+heal.spec.windup,origin);
  assert.ok(combat.player.hp>240);
  assert.equal(combat.aggroTarget(target,origin,time+20+heal.spec.windup),origin);
}
{
  const role=getHeroRole('samurai'), defense=skillsFor(role).find(item=>item.parry);
  function duel(extraDex){
    const storage={getItem:()=>JSON.stringify({xpCurveVersion:2,statVersion:statLayoutVersion,xp:heroXpAt(15),
      spent:[0,0,0,extraDex,0,0]})};
    return arrangeCondition('samurai',()=>.5,{loadout:[defense],progression:createHeroProgression(storage)});
  }
  const one=duel(0), two=duel(12);
  for(const [battle,contactDelay,expectParry] of [[one,1490,true],[two,1510,false]]){
    const {combat,target}=battle;
    const result=combat.castSkill(0,origin,10);
    const release=10+result.spec.windup;
    assert.equal(combat.skills.visuals[0].release,release);
    combat.update(release,origin);
    const hp=combat.player.hp, foe=target.hp;
    landMonsterMove(combat,target,'melee',release+contactDelay);
    if(expectParry){
      assert.equal(combat.player.hp,hp);
      assert.ok(target.hp<foe);
      landMonsterMove(combat,target,'melee',release+contactDelay+5);
      assert.ok(combat.player.hp<hp);
    }else assert.ok(combat.player.hp<hp);
  }
  assert.ok(two.combat.skills.motion.releaseAt<one.combat.skills.motion.releaseAt);
}
{
  const state=createAfflictions(()=>({}),()=>.20,{resistChance:()=>.25,random:()=>.10});
  assert.equal(state.apply({type:'poison',duration:4000,factor:.20},10,100),'immune');
}
{
  function damage(id,low){
    const {combat,target}=arrangeCondition(id);
    if(low)combat.player.hp=Math.ceil(combat.player.maxHp*.18);
    const before=target.hp;
    combat.attack(origin,10,target);
    combat.update(combat.heroStrike.hitAt+1,origin);
    return before-target.hp;
  }
  assert.ok(damage('berserker',true)>damage('berserker',false)*1.25);
  assert.equal(damage('greatsword',true),damage('greatsword',false));
}
{
  for(const [role,remainsCasting] of [['knight',true],['berserker',true],['samurai',false],['ninja',false]]){
    const {combat,target}=arrangeCondition(role);
    assert.ok(combat.castSkill(0,origin,5).spec);
    landMonsterMove(combat,target,'pounce',75);
    assert.equal(combat.skills.casting,remainsCasting,role);
    assert.equal(Boolean(combat.skills.takeMove(75)?.forced),!remainsCasting,role);
  }
}
{
  const role=getHeroRole('samurai');
  const blade=skillsFor(role).find(item=>item.execute);
  const {combat,target}=arrangeCondition('samurai',()=>.5,{loadout:[blade]});
  target.hp=150;
  const cut=combat.castSkill(0,origin,10);
  combat.update(10+cut.spec.windup,origin);
  assert.equal(target.hp,0);
  assert.ok(combat.impacts.some(hit=>hit.amount==='居合處決'));
}
{
  const role=getHeroRole('berserker');
  const empower=skillsFor(role).find(item=>item.id==='berserker-sup-2');
  const {combat}=arrangeCondition('berserker',()=>.5,{loadout:[empower]});
  assert.equal(combat.rageView(100).value,0);
  const cast=combat.castSkill(0,origin,100);
  assert.equal(cast.spec.windup,0);
  combat.update(100,origin);
  assert.equal(combat.rageView(100).value,15);
  assert.equal(combat.skills.buff('power',8099),.28);
  assert.equal(combat.skills.buff('power',8100),0);
}
{
  const role=getHeroRole('berserker');
  const pull=skillsFor(role).find(item=>item.id==='berserker-atk-2');
  const {combat,target}=arrangeCondition('berserker',()=>.5,{loadout:[pull]});
  target.x=origin.x-1.8;
  const cast=combat.castSkill(0,origin,10);
  combat.update(10+cast.spec.windup,origin);
  assert.ok(target.step?.x>target.x);
  assert.equal(combat.skills.status(target,'burn',10+cast.spec.windup),0);
}
{
  const potion=lootItems.red_potion;
  const novice=arrangeCondition('alchemist').combat;
  const study=createHeroProgression({getItem:()=>JSON.stringify({
    xp:heroXpAt(20),xpCurveVersion:2,statVersion:statLayoutVersion,spent:[0,0,0,18,0,0],
  })});
  const expert=arrangeCondition('alchemist',()=>.5,{progression:study}).combat;
  for(const combat of [novice,expert]){
    combat.player.hp=15;
    assert.equal(combat.useSupply(potion,40),true);
    combat.player.hp=15;
    assert.equal(combat.useSupply(potion,750),false);
  }
  assert.ok(expert.player.supplyReady<novice.player.supplyReady);
  const time=expert.player.supplyReady;
  assert.equal(novice.useSupply(potion,time),false);
  assert.equal(expert.useSupply(potion,time),true);
}
{
  const progression=createHeroProgression({getItem:()=>JSON.stringify({
    xpCurveVersion:2,statVersion:statLayoutVersion,xp:heroXpAt(20),spent:[0,25,0,0,0,0],
  })});
  const {combat,target}=arrangeCondition('knight',()=>.5,{progression});
  const force=poiseLimit(getHeroRole('knight'),combat.player.profile)-1;
  function incoming(time){
    combat.player.poiseLoad=force;
    landMonsterMove(combat,target,'pounce',time);
  }
  const hp=combat.player.hp;
  assert.equal(combat.player.poiseShields,1);
  incoming(100);
  assert.ok(combat.player.hp<hp);
  assert.equal(combat.player.poiseShields,0);
  assert.equal(combat.skills.takeMove(100),null);
  incoming(650);
  assert.equal(combat.skills.takeMove(650)?.forced,true);
  combat.update(8660,origin);
  assert.equal(combat.player.poiseShields,1);
}
console.log('Protective skills verified on real incoming casts, antidote charges, immunity expiry, natural ticks and learned-duration math.');
console.log('Battle status checks passed for healing reduction, root vs melee, silence vs melee, disarm, boss immunity, bleed and backlash');
console.log('Confirmed melee and ranged impacts, miss handling, pose-only contact hold, alternating strikes and combo finish verified.');

