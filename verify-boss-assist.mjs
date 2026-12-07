import assert from 'node:assert/strict';
import { bossAssistTarget,bossBurstScore,bossDangerWindows,bossDodgeRoute,bossInterruptSlots,nextBossHitDamage,threatenedOnRoute } from './map-boss-assist.js';
import { autoRotation,loadHuntPreferences } from './map-auto-combat.js';
import { balanceArena,makeSandboxBuild } from './map-balance-sandbox.js';
import { createCombat,monsterMoves,strikeCovers } from './map-combat.js';
import { getHeroRole } from './map-hero-roles.js';
import { skillsFor } from './map-hero-skills.js';
import { MonsterState } from './map-monster-ai.js';
import { monsterAttributes } from './map-monster-stats.js';
import { canStep } from './map-path.js';

const mob={hp:100,tier:'MAP_BOSS'};
assert.ok(bossAssistTarget(mob));
assert.ok(!bossAssistTarget({...mob,ai:{returning:true}}));
assert.ok(!bossAssistTarget({...mob,tier:'ELITE'}));
const tiles={getCell:(x,y)=>({blocked:x===3&&y===1})};
const bounds=({x,y})=>Math.abs(x)<9&&Math.abs(y)<9&&!(x===2&&y===-1);
const casts=['ring','pool','cone','line'].map(shape=>({
  mob,bar:'spell',starts:0,hitAt:1600,origin:{x:0,y:0},target:{x:0,y:0},dx:1,dy:0,
  move:{shape,size:3,width:.6,angle:Math.PI/5},
}));
for(const cast of casts){
  const origin={x:2,y:0},windows=bossDangerWindows([cast],[],0),speed=.0025,radius=.28;
  assert.ok(strikeCovers(cast,origin));
  const route=bossDodgeRoute({layout:tiles,origin,start:origin,now:0,speed,radius,windows,boss:cast.origin,canEnter:bounds});
  assert.ok(route?.length,cast.move.shape);
  let prior=origin;
  for(const tile of route){
    assert.ok(bounds(tile)&&canStep(tiles,prior.x,prior.y,tile.x,tile.y));
    prior=tile;
  }
  assert.deepEqual(threatenedOnRoute(windows,origin,route,0,speed,radius),[]);
}
const basic={...casts[0],bar:null,kind:'melee',hitAt:1000};
assert.equal(bossDangerWindows([basic],[],0).length,0);
const predicted=bossDangerWindows([basic,{...basic},{...casts[0],hitAt:1600}],[],0,{includeBasic:true});
const forecast=(cast,point)=>strikeCovers(cast,point)?25:0;
assert.equal(nextBossHitDamage(predicted,{x:0,y:0},[],0,.004,forecast),50);
assert.equal(nextBossHitDamage(predicted,{x:0,y:0},[{x:5,y:0}],0,.004,forecast),0);
const arenaStrike={...casts[0],hitAt:950,move:{shape:'ring',arena:true,size:12,shelter:1.5},shelters:[{x:2,y:0}]};
const arenaWindows=bossDangerWindows([arenaStrike],[{...casts[1],next:1950,ends:2800,interval:800}],0);
const retreat=bossDodgeRoute({layout:tiles,origin:{x:0,y:0},start:{x:0,y:0},now:0,speed:.0025,radius:.28,windows:arenaWindows,
  boss:{x:0,y:0},canEnter:bounds});
assert.ok(retreat?.length);
assert.deepEqual(threatenedOnRoute(arenaWindows,{x:0,y:0},retreat,0,.0025,.28),[]);
const pulses={...casts[2],hit:true,hitAt:850,pulsesDone:1,move:{...casts[2].move,pulses:3,pulseInterval:180}};
assert.deepEqual(bossDangerWindows([pulses,{...casts[1],cancelled:true}],[],900).map(hit=>hit.time),[1030,1210]);

const store=new Map(), storage={getItem:key=>store.get(key),setItem:(key,value)=>store.set(key,value)};
const preferences=loadHuntPreferences(storage);
assert.equal(preferences.autoEngageBosses,false);
preferences.setAutoEngageBosses(true);
assert.equal(loadHuntPreferences(storage).autoEngageBosses,true);

const {region,layout}=balanceArena(),hero=region.spawn;
const role=getHeroRole('mage'),build=makeSandboxBuild(role,35,{rarity:'uncommon',enchant:0,tomeRank:0});
const skills=skillsFor(role),loadout=[skills[0],skills[2],skills[4]];
const spec={x:hero.x+1,y:hero.y,id:'boss-assist-target',name:'測試首領',rank:'boss',tier:'MAP_BOSS',family:'sentinel',level:35,
  attrs:monsterAttributes('sentinel',35,'small')};
const game=createCombat(region,layout,0,null,null,role,{profile:()=>build.profile},()=>loadout,
  {random:()=>.43,sandbox:{targets:[spec],rules:{invincible:true}}});
game.update(0,hero);
const boss=game.units.find(unit=>unit.id===spec.id);
game.select(boss);
game.attack(hero,1,boss);game.update(310,hero);
boss.nextSkill=boss.nextAction=Infinity;
const time=game.player.attackLockedUntil+50;
assert.ok(game.castSkill(0,hero,time).spec);
const priorMotion=game.skills.motion;
boss.cast={mob:boss,kind:'dirge',bar:'spell',move:monsterMoves.dirge,origin:boss.home,target:hero,starts:time,
  hitAt:time+340,ends:time+1300,dx:-1,dy:0,hit:false};
boss.ai.transition(MonsterState.CASTING);
const interrupt=boss.cast, permit=unit=>unit===boss;
assert.deepEqual(bossInterruptSlots(game.skills,loadout,()=>true,hero,boss,time+30),[]);
assert.ok(game.castSkill(1,hero,time+30,{permit,fighting:true,interrupt}).error);
assert.equal(game.skills.motion,priorMotion);
interrupt.hitAt=time+1700;interrupt.ends=time+2400;
game.player.attackLockedUntil=time+900;
assert.deepEqual(bossInterruptSlots(game.skills,loadout,id=>id!==loadout[1].id,hero,boss,time+45),[]);
assert.deepEqual(bossInterruptSlots(game.skills,loadout,()=>true,hero,boss,time+45),[1]);
assert.ok(game.castSkill(0,hero,time+45,{permit,fighting:true,interrupt}).error);
const counter=game.castSkill(1,hero,time+45,{permit,fighting:true,interrupt});
assert.equal(counter.spec.id,loadout[1].id);
assert.notEqual(game.skills.motion,priorMotion);
assert.ok(game.skills.interrupting(interrupt));
assert.ok(game.player.attackLockedUntil<=time+45);
for(let tick=time+60;tick<time+1530;tick+=20)game.update(tick,hero);
assert.equal(interrupt.cancelled,true);
assert.notEqual(boss.cast,interrupt);
const recovery=time+1500;
assert.equal(bossBurstScore(game.skills,2,hero,{...boss,poiseBrokenUntil:recovery+150},recovery),0);
assert.ok(bossBurstScore(game.skills,2,hero,{...boss,poiseBrokenUntil:recovery+3000},recovery)>0);
const order=autoRotation([loadout[0],loadout[2],{...loadout[1],id:'locked'}],{
  enabled:id=>id!=='locked',hp:.9,mp:.9,fighting:true,castingLocked:false,restrained:false,canCleanse:()=>false,
  activeBuff:()=>false,liveSummons:0,marked:true,role:role.id,bossFight:true,burstScore:slot=>slot===1?2:0,
});
assert.equal(order[0],1);
assert.ok(!order.includes(2));
console.log('Boss warning geometry, terrain and arena shelter, interrupt pre-emption and timing, enabled slots, burst window and persistent consent setting verified.');
