import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import { balanceArena, balanceRandom, makeSandboxBuild } from './map-balance-sandbox.js';
import { createCombat, positionAt } from './map-combat.js';
import { CombatTelemetry } from './map-combat-telemetry.js';
import { heroRoles } from './map-hero-roles.js';
import { heroProfile } from './map-hero-progression.js';
import { EquipmentGenerator, equipmentSet, gearTemplate, handLocked, mythicPolymorph } from './map-equipment-system.js';
import { monsterAttributes, monsterBossAttributes } from './map-monster-stats.js';
import { coreBossType } from './map-bosses.js';
import { MonsterTier } from './map-monster-tiers.js';
import { AutoPotionManager, combatAutoSlots } from './map-auto-combat.js';
import { bossDangerWindows,bossDodgeRoute,bossInterruptSlots,bossBurstScore } from './map-boss-assist.js';
import { heroBodyRadius } from './map-combat-mechanics.js';
import { baseWalkTiles,movementFactor } from './map-hero-movement.js';
import { findPath,traceWalkable } from './map-path.js';
import { lootItems } from './map-loot-catalog.js';

const {region,layout}=balanceArena(),hero=region.spawn;
const duration=180000, stepMs=25, seeds=[28741,109219,304917],levels=[30,60,70];
const adjacent=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const tile=p=>({x:Math.round(p.x),y:Math.round(p.y)});
const possible=(x,y)=>!layout.getCell(x,y).blocked&&!layout.isSafeArea(x,y);
const place=[{x:hero.x+3,y:hero.y},{x:hero.x,y:hero.y+3},{x:hero.x-3,y:hero.y},
  {x:hero.x,y:hero.y-3},{x:hero.x+2,y:hero.y+1}].find(at=>traceWalkable(layout,hero,at,possible));
assert.ok(place);
const scenarios=[
  {id:'elite',tier:MonsterTier.ELITE,zone:null},
  {id:'map',tier:MonsterTier.MAP_BOSS,zone:'pantheon-085'},
  {id:'region',tier:MonsterTier.REGION_BOSS,zone:'pantheon-195'},
  {id:'world',tier:MonsterTier.WORLD_BOSS,zone:'pantheon-200',generation:1},
  {id:'live-195',tier:MonsterTier.REGION_BOSS,zone:'pantheon-195',live:true},
  ...[1,2,3].map(generation=>({id:'live-200-'+generation,tier:MonsterTier.WORLD_BOSS,zone:'pantheon-200',generation,live:true})),
];
const loadouts=new Map();
function standardBuild(role,level){
  const key=role.id+':'+level;
  if(loadouts.has(key))return loadouts.get(key);
  const epic=level===30,rank=epic?3:5;
  const build=makeSandboxBuild(role,level,{rarity:epic?'epic':'mythic',enchant:epic?6:15,tomeRank:3,seed:seeds[0]});
  const equipped=build.equipment,rankAt=()=>rank;
  if(!epic){
    const pieces=equipmentSet('t6_'+role.id+'_pve').parts;
    const random=balanceRandom(seeds[0]+role.row*127);
    for(const id of pieces){
      const part=gearTemplate(id);
      const slots=part.slot==='ring1'?['ring1','ring2']:[part.slot];
      for(const slot of slots){
        if(slot==='offhand'&&handLocked(equipped))continue;
        const piece=EquipmentGenerator.generate(id,level,'mythic',{random,role:role.id});
        equipped[slot]={...piece,enchant:15};
      }
    }
    assert.ok(mythicPolymorph(equipped,role.id),'Expected full T6 PvE set for '+role.id);
  }
  const profile=heroProfile(role,build.progression,{},rankAt,build.library,equipped,0,{},false,{levelCap:70});
  assert.equal(profile.level,level);
  const output={...build,rank,profile};
  loadouts.set(key,output);
  return output;
}
class TargetTelemetry extends CombatTelemetry {
  outgoing(time,amount,kind,skillId,mob){
    if(mob?.id==='benchmark-target')super.outgoing(time,amount,kind,skillId,mob);
  }
}
function targetFor(scenario,heroLevel,seedIndex){
  const {tier,zone,generation,live}=scenario;
  const rank=tier===MonsterTier.ELITE?'elite':'boss';
  const type=zone?coreBossType(zone,tier,generation):null;
  assert.ok(type||rank==='elite',scenario.id);
  const level=live?type.level:heroLevel;
  const eliteTypes=[['sentinel','bulwark'],['beast','skirmisher'],['wisp','occult']];
  const [family,archetype]=type?[type.family,type.archetype]:eliteTypes[seedIndex];
  const bodyTier=type?.worldOrder>1?'world'+type.worldOrder:({ELITE:'elite',MAP_BOSS:'small',REGION_BOSS:'grand',WORLD_BOSS:'world'})[tier];
  const attrs=type?monsterBossAttributes(type,level,bodyTier):monsterAttributes(family,level,tier,{archetype,mapNumber:level>=60?185:85});
  const spec={...place,id:'benchmark-target',name:type?.name??archetype,tier,rank,level,attrs,family,bodyTier,bossTier:bodyTier,mapNumber:type?.mapNumber,type: type?{...type,level}:undefined,
    element:type?.element??(family==='wisp'?'magic':'physical'),aggro:rank==='elite'};
  return spec;
}
function duel(role,level,scenario,seedIndex){
  const build=standardBuild(role,level), spec=targetFor(scenario,level,seedIndex);
  let pos={...hero}, time=0, route=[], moving=null, nextAction=0, movePlan=0, dodging=false;
  const telemetry=new TargetTelemetry(0);
  const loot={gear:()=>build.equipment,skillProgress:()=>({rank:build.rank}),load:{state:'normal',used:0,limit:100},
    addPractice(){},hardRules:{alignment:0}};
  const combat=createCombat(region,layout,0,null,loot,role,{profile:()=>build.profile},()=>build.loadout,
    {random:balanceRandom(seeds[seedIndex]),sandbox:{targets:[spec],rules:{},telemetry}});
  const potions={hp:12,mp:12};
  const auto=new AutoPotionManager({inventory:loot,preferences:{potions:{hp:60,mp:25}},use(kind,now){
    const item=lootItems[kind==='hp'?'high_red_potion':'high_blue_potion'];
    if(potions[kind]&&combat.drinkFromBag(kind,item,pos,now)){potions[kind]--;return true;}return false;
  }});
  combat.update(0,pos);
  const target=combat.units.find(unit=>unit.id===spec.id);
  const hpStart=target.hp;
  const {player,skills}=combat;
  let mpSpent=0,minMpPercent=100,casts=0;
  const castSkill=combat.castSkill.bind(combat);
  combat.castSkill=(...args)=>{
    const before=skills.mp;
    const result=castSkill(...args);
    if(result&&!result.error){
      casts++;
      mpSpent+=Math.max(0,before-skills.mp);
      minMpPercent=Math.min(minMpPercent,100*skills.mp/skills.maxMp);
    }
    return result;
  };
  const speed=()=>skills.afflictions.can('move',time)?baseWalkTiles*movementFactor(player.profile,'normal',
    skills.afflictions.value('slow',time),skills.speedStages(time),combat.battleTempo(time).move)/1000:0;

  function approach(){
    const at=tile(positionAt(target,time)),start=tile(pos);
    const options=adjacent.map(([x,y])=>({x:at.x+x,y:at.y+y}))
      .filter(p=>possible(p.x,p.y)&&distance(p,target.home)<11&&combat.canAttackFrom(p,target))
      .sort((a,b)=>distance(pos,a)-distance(pos,b));
    for(const dest of options){
      const path=findPath(layout,start,dest,possible,350);
      if(path?.length)return path;
    }
    return [];
  }
  function walk(){
    let remaining=stepMs*speed();
    while(remaining>0){
      if(!moving)moving=route.shift();
      if(!moving)return;
      const length=distance(pos,moving);
      if(length<=remaining){pos=moving;moving=null;remaining-=length;}
      else{
        pos={x:pos.x+(moving.x-pos.x)*remaining/length,y:pos.y+(moving.y-pos.y)*remaining/length};
        return;
      }
    }
  }
  while(time<duration){
    time+=stepMs;
    walk();
    combat.update(time,pos);
    minMpPercent=Math.min(minMpPercent,100*skills.mp/skills.maxMp);
    if(!target.hp||!player.hp)break;
    const pending=skills.casting?skills.motion?.spec:null;
    auto.tick({hp:player.hp,maxHp:player.maxHp,mp:skills.mp,maxMp:skills.maxMp,now:time,
      skipHp:Boolean(pending?.heal||pending?.renew),skipMp:Boolean(pending?.mana)});
    const dash=skills.takeMove(time);
    if(dash&&(dash.forced||speed()>0)){
      const to=tile(dash);
      if(traceWalkable(layout,pos,to,possible)){pos=to;moving=null;route=[];dodging=false;}
    }
    const boss=spec.rank==='boss';
    if(boss&&time>=movePlan&&speed()>0){
      movePlan=time+240;
      const windows=bossDangerWindows(combat.casts,combat.hazards,time);
      const start=tile(pos);
      const dodge=bossDodgeRoute({layout,origin:pos,start,now:time,speed:speed(),radius:heroBodyRadius,windows,boss:target,
        canEnter:p=>possible(p.x,p.y)&&distance(p,target.home)<11});
      if(dodge){
        combat.yieldToDodge(time);
        moving=null;route=distance(pos,start)>.02?[start,...dodge]:dodge;dodging=true;
      }
    }
    if(time<nextAction)continue;
    nextAction=time+210;
    combat.select(target);
    const permit=mob=>mob===target||mob.master===target, fighting=distance(target,pos)<=12;
    if(boss&&target.cast?.bar==='spell'&&!skills.interrupting(target.cast)){
      const interrupted=bossInterruptSlots(skills,build.loadout,()=>true,pos,target,time)
        .some(slot=>!combat.castSkill(slot,pos,time,{permit,fighting:true,interrupt:target.cast}).error);
      if(interrupted){moving=null;route=[];dodging=false;continue;}
    }
    if(dodging&&(moving||route.length))continue;
    dodging=false;
    if(moving||route.length)continue;
    const skillsInOrder=combatAutoSlots(combat,build.loadout,role,time,target,fighting);
    if(boss&&target.poiseBrokenUntil>time)skillsInOrder.sort((a,b)=>
      bossBurstScore(skills,b,pos,target,time)-bossBurstScore(skills,a,pos,target,time));
    if(skillsInOrder.some(slot=>!combat.castSkill(slot,pos,time,{permit,fighting}).error))continue;
    if(!combat.canAttackFrom(pos,target)){route=approach();continue;}
    if(time>=(skills.motion?.lock??0)&&time>=player.attackReady&&skills.afflictions.can('melee',time))
      combat.attack(pos,time,target);
  }
  const row=telemetry.snapshot(time,combat,duration);
  return {level,role:role.id,name:role.name,scenario:scenario.id,seed:seeds[seedIndex],target:spec.name,targetLevel:spec.level,
    targetHp:hpStart,remainingHp:target.hp,dps:row.averageDps,peak:row.peak5sDps,elapsed:row.elapsedSeconds,
    outcome:row.died?'death':!target.hp?'kill':'timeout',survival:row.survivalSeconds,
    hpPercent:row.hpPercent,damageTaken:row.damageTaken,prevented:row.damagePrevented,potionsHp:12-potions.hp,potionsMp:12-potions.mp,mpSpent,minMpPercent,endMpPercent:row.mpPercent,casts,manaSkillRestored:row.manaRestored,
    damageByKind:row.damage,skills:row.skills};
}
const rows=[];
for(const level of levels){
  const selected=scenarios.filter(s=>!s.live);
  for(const scenario of selected){
    for(const role of heroRoles)for(let seed=0;seed<seeds.length;seed++)rows.push(duel(role,level,scenario,seed));
    console.log(level,scenario.id,'sample',rows.length);
  }
}
writeFileSync(process.argv[2]??process.env.BALANCE_RESULTS??'../PANTHEON_HEALTH_COMBAT_AFTER.json',
  JSON.stringify({rows,duration,seeds,stepMs,place},null,2),'utf8');

const medianDps=(role,level,scenario='world')=>rows.filter(row=>row.role===role&&row.level===level&&row.scenario===scenario)
  .map(row=>row.dps).sort((a,b)=>a-b)[1];
assert.equal(rows.length,432);
assert.ok(rows.every(row=>row.outcome==='kill'&&Number.isFinite(row.dps)));
assert.ok(medianDps('samurai',70)>=11000&&medianDps('samurai',70)<=14500);
assert.ok(medianDps('hexer',30)>=950&&medianDps('hexer',30)<=1250);
for(const scenario of ['elite','map']){
  const dps=medianDps('knight',70,scenario);
  assert.ok(dps>=7500&&dps<=8500,'Knight Lv.70 '+scenario+' median DPS: '+dps);
}

const knightWorldDps=medianDps('knight',70);
assert.ok(knightWorldDps>=7500&&knightWorldDps<=9000,'Knight Lv.70 world median DPS: '+knightWorldDps);
console.log('432/432 kills; Knight Lv.70 world median DPS:',Math.round(knightWorldDps));
