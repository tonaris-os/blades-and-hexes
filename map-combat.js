import { mythicRealms } from './map-monster-myths.js';
import { treasureBeast,treasureBeastChance,wildHuntZone } from './map-wilderness-hunt.js';
import { canStep,findPath,traceWalkable } from './map-path.js';
import { createMonsterPopulation, monsterAttributes, monsterChunkSize, monsterFamilies } from './map-monsters.js';
import { monsterBossAttributes } from './map-monster-stats.js';
import { facingVector } from './map-monster-facing.js';
import { monsterDeathMs } from './map-monster-sheets.js';
import { MonsterAIController, MonsterState, monsterArenaRadius, patrolRadius, socialRadius, eliteAffixes, rollEliteAffix, ecologyHaste,chooseEcologyAction,ecologyTimings,ecologyExplosion,damageThreat,aggroRules,fieldTechniques,locomotionType } from './map-monster-ai.js';
import { BossBehaviorProfile, dragonMoves, phaseOf, cultureBossMoves,kingdomBossMoves } from './map-boss-behavior.js';
import { placeWorldBoss } from './map-bosses.js';
import { MonsterTier,MonsterTierConfig,monsterTier,tierConfig,regionBossPoise,poiseBreakMs,poiseBreakDamage,WorldBossContributions,
  fieldDamageScale,limitSameLevelBurst,immovableMonster,bossFrenzy,bossLifeStealFactor,bossControlPoise,monsterLevelAdvantage,suppressedDamage,suppressedLevelGap } from './map-monster-tiers.js';
import { ZoneSpawnRegistry } from './map-zone-spawn-registry.js';
import { defaultCombatRole } from './map-hero-roles.js';
import { activeCompanionBoon,createHeroSkills } from './map-hero-skill-combat.js';
import { kumanPassive } from './map-hero-skills.js';
import { rampageDamage,rampageRadius } from './map-backlash-rampage.js';
import { createHeroProgression, pointsPerLevel } from './map-hero-progression.js';
import { basicStrikeType, strikeContact } from './map-strike-effects.js';
import { basicChainLength,isCloseCombat } from './map-action-timeline-runner.js';
import { attackCritMultiplier,automailRange,basicDamage,basicStrikeWeight, buildBasicStrike, nextSamuraiComboStep,heroHitChance,physicalHitChance } from './map-basic-strike.js';
import { attackAfflictions } from './map-hero-afflictions.js';
import { HitFeedback } from './map-hit-feedback.js';
import { conditionSpeed,defensePenalty,defenseReduction,heroBodyRadius,impactForce,lowHealthMultiplier,monsterBodyRadius,poiseLimit,swingImpactScale } from './map-combat-mechanics.js';

import { potionResearch,researchDamage } from './map-research.js';
import { hasReadiedShield,mitigateMythicPvp,mythicDefenseBypass,pvpRetaliation,weaponMonsterBonus } from './map-equipment-system.js';
import { aggression,playerKillPenalty } from './map-dev08.js';
import { tomeDamageBonus } from './map-universal-tomes.js';
import { attackRate,movementLoad } from './map-hero-movement.js';
import { deathSource,sanctuaryRecovery } from './map-sanctuary.js';
import { ancientHero,ancientLevel,ancientMaxHp,ancientCanFight } from './map-ancient-heroes.js';
import { practiceReward } from './map-skill-mastery.js';
import { RageGauge,rageForms,rageRules,rageDamageBonus } from './map-rage-awakening.js';
import { createBattleTalents } from './map-battle-talents.js';

import { conditionRaceMultiplier } from './map-monster-ecology.js';
import { nemesisCandidate } from './map-monster-nemesis.js';
import { createRegionalCombat } from './map-regional-combat.js';

export const monsterMoves = {
  ...dragonMoves,
  ...cultureBossMoves,
  ...kingdomBossMoves,
  melee: { name: '啃咬', shape: 'arc', range: 1.9, size: 2.2, windup: 370, recovery: 270, factor: .72 },
  rangedShot: { basic:true, ranged:true, shape:'line', width:.48, windup:800, recovery:470, factor:.65 },
  pool: { elemental: true, name: '潮漿爆裂', shape: 'pool', range: 4.4, size: 1.55, windup: 910, recovery: 540, factor: .76 },
  pounce: { name: '裂風撲擊', shape: 'line', range: 3, size: 3.35, width: .68, windup: 650, recovery: 470, factor: .74 },
  spike: { ranged: true, name: '破地殼刺', shape: 'line', range: 4.15, size: 4.7, width: .55, windup: 930, recovery: 570, factor: .82 },
  quake: { name: '崩岩重踏', shape: 'ring', range: 2.2, size: 2.8, windup: 1210, recovery: 690, factor: 1.02 },
  breath: { elemental: true, name: '龍息', shape: 'cone', range: 5.3, size: 6.1, width: .57, windup: 1510, recovery: 900, factor: 1.36 },
  frostBreath: { elemental: true, name: '霜噬龍息', shape: 'cone', range: 6.1, size: 7, width: .57, windup: 1520, recovery: 990, factor: 1.25 },
  hammerfall: { name: '斷碑地鳴', shape: 'ring', range: 2.8, size: 3.7, windup: 1390, recovery: 850, factor: 1.22 },
  renew: { name: '幽燈回魂', shape: 'ring', range: 5.2, size: 1.15, windup: 1150, recovery: 610, factor: .16 },
  dirge: { elemental: true, name: '魂燈禁域', shape: 'pool', range: 6, size: 2.4, windup: 1260, recovery: 960, factor: 1.17 },
  crownThorns: { ranged: true, name: '潮棘裂脊', shape: 'line', range: 5.3, size: 6.35, width: .96, windup: 1130, recovery: 870, factor: 1.13 },
  cinderRush: { elemental: true, name: '雙焰獵徑', shape: 'line', range: 4.4, size: 5.05, width: .83, windup: 1070, recovery: 730, factor: 1.14 },
};

const encounterMelee={...monsterMoves.melee,range:1.5,size:1.75};
const usesFieldReach=mob=>mob.rank!=='boss'&&!mob.master&&!mob.escortBandit&&!mob.localRival;
const meleeMove=mob=>usesFieldReach(mob)?monsterMoves.melee:encounterMelee;
const meleeNames = { wisp: '拍擊', beast: '啃咬', crawler: '鐵鉗夾擊', sentinel: '石拳重擊', drake: '龍爪' };
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const supplyReuseMs=1800;
const tile = point => ({ x: Math.round(point.x), y: Math.round(point.y) });
const pointKey = (x, y) => x + ',' + y;

export function positionAt(mob, now) {
  if (!mob.step) return mob;
  const { x, y, starts, ends } = mob.step;
  const part = Math.min(1, Math.max(0, (now - starts) / (ends - starts)));
  return { x: mob.x + (x - mob.x) * part, y: mob.y + (y - mob.y) * part };
}

export function strikeCovers(cast, point, radius=0) {
  const { move, origin, target, dx, dy } = cast;
  if (move.shape === 'pool' || move.shape === 'ring'){
    const gap=distance(move.shape==='pool'?target:origin,point);
    return gap<=move.size+radius&&(!move.inner||gap>=move.inner-radius);
  }
  const x = point.x - origin.x, y = point.y - origin.y;
  const along = x * dx + y * dy, side = Math.abs(y * dx - x * dy);
  if (move.shape === 'arc') return Math.hypot(x, y) <= move.size+radius && along >= -.14 * Math.hypot(x, y)-radius;
  if(move.shape==='cone'){
    const angle=move.angle??Math.PI/4;
    return Math.hypot(x,y)<=move.size+radius&&along>=-radius&&side*Math.cos(angle)-along*Math.sin(angle)<=radius;
  }
  const lengthGap=Math.max(0,-along,along-move.size);
  const width=move.shape==='line'?move.width:.24+Math.max(0,Math.min(move.size,along))*move.width;
  const widthGap=Math.max(0,side-width);
  return Math.hypot(lengthGap,widthGap)<=radius;
}

export const spreadRadius=(cast,time)=>cast.move.size*(.54+.46*Math.max(0,Math.min(1,(time-cast.starts)/(cast.ends-cast.starts))));

export function monsterPulseStrike(cast,index){
  const angle=Math.atan2(cast.dy,cast.dx)+(index/Math.max(1,cast.move.pulses-1)-.5)*(cast.move.pulseAngle??1.6);
  return {...cast,dx:Math.cos(angle),dy:Math.sin(angle)};
}

const lineClear=traceWalkable;

export function createCombat(region, layout, now = 0, registry = null, loot = null, heroRole = defaultCombatRole,
  progression=createHeroProgression(),loadoutFor=null,{random=()=>Math.random(),strainByRole=new Map(),taoistBond,kumanBond,heroFacing,taoistFacing,alliesAt=()=>[],ancientField,zoneManager=null,allowHostileTarget=()=>true,initialHp,initialMp,onLevel=()=>{},onDeath=()=>{},regional=null,onRegionalSignal=()=>{},onBossRespawn=()=>{},onTreasure=()=>{},onWorldSettlement=()=>{},participantId='local-player',sandbox=null,impactMode,rage=new RageGauge(),autoRage=()=>true,preparedPopulation=null,bindRage=true}={}) {
  const population=sandbox?{entry:sandbox.targets??[],targets:[],chunk:()=>[]}:preparedPopulation??createMonsterPopulation(region,layout);
  const telemetry=sandbox?.telemetry;
  let role = heroRole;
  function roleProfile(){return progression.profile(role,loot?.gear?.(role.id));}
  const loadState=()=>loot?.load?.state??'normal';
  const overloaded=()=>loadState()==='overloaded';
  const sheltered=point=>Boolean(point&&layout.sanctuaryAt?.(point.x,point.y));
  const recoveryRate=point=>(movementLoad[loadState()]?.recovery??1)*(sheltered(point)?sanctuaryRecovery:1);
  const profile=roleProfile();
  const player = { resting:false, poiseLoad:0, poiseShields:profile.poiseShieldMax, staggerUntil:0, hp:initialHp===undefined?profile.maxHp:Math.max(0,Math.min(profile.maxHp,initialHp)),maxHp:profile.maxHp,damageSerial:0, level:profile.level, profile, potions: 5,
    immuneUntil: 0, arrivalProtectedUntil:0, wardUntil: 0, wardReduction: .25,
    rollReady: 0, attackReady: 0, prayerReady: 0, supplyReady:0 };
  if(bindRage)rage.effects=()=>({rageGain:player.profile.passives?.rageGain??0});
  const chunks = new Map(), casts = [], impacts = [], hazards=[], reinforcements=new Set(), escortEnemies=new Set(), fallen=[];
  const feedback=new HitFeedback({impactMode,canStain(x,y){
    const tx=Math.round(x),ty=Math.round(y), cell=layout.getCell(tx,ty);
    return !cell.blocked&&!cell.shallow&&!['water','lava'].includes(cell.terrain)&&!layout.isSafeArea(tx,ty);
  }});
  const gates = new Set(region.portals.map(point => pointKey(point.x, point.y)));
  let selected=null, message=region.id==='core-bamboo'?'河童渡口有水虎河童、山魈彘妖與白毛殭屍。':
    '一般怪物會主動攻擊進入警戒範圍的旅人。',active=[],previousChunk='';
  let latestContact=null,lastHero=null,basicSequence=0;
  let rampageAttack=null,rampageFocus=null,rampageTargetView=null,rampageActive=false,nextRampageAttack=0,rampageSequence=0;
  const rampageEffects=[];
  let recentHeroStrike = null, pendingStrike = null, nextBossCheck = -Infinity, regeneration = null;
  const bossActors = { small: null, grand: null, world: null }, bossRecords = { small: null, grand: null, world: null };
  const safe = point => layout.isSafeArea(point.x, point.y);
  const talentEvents=[];
  let recoveryAfter=now, recoveryUpdated=now, recoveryCarry=0, combatRegenCarry=0, lifeStealCarry=0, poiseHitAt=-Infinity,poiseShieldsSpent=0;
  const playerId=Symbol('local-player');
  const contributorSinks=new Map();
  let worldSettlement=[];
  let actors=new Map();
  const masteryAwards=new Map();
  const grantsMastery=mob=>mob&&!sandbox&&!mob.localRival&&!mob.trainingDummy&&!mob.escortBandit&&!mob.master&&!mob.ai?.returning;
  function practiceHit(id,mob){
    if(!grantsMastery(mob))return false;
    masteryAwards.set(id,(masteryAwards.get(id)??0)+practiceReward(mob));
    return true;
  }
  const wilderness=!sandbox&&wildHuntZone(region);
  const load = (spec, time) => {
    const mob = { ...spec, home: { x: spec.x, y: spec.y }, hp: spec.attrs.hp, step: null,
      nextSkill: time + 700 + (spec.x * 187 + spec.y * 101) % 1350, nextAction: time,
      baseAttrs:spec.attrs,maxMp:spec.attrs.maxMp??Math.max(12,spec.attrs.focus*3),
      active: false, facing: 2, cast: null, respawn: 0, lastHit: -Infinity, motionDistance: 0, specialIndex: 0, lootLife: 0,
    };
    if(spec.ecologyElite&&zoneManager){
      const left=zoneManager.eliteReady(spec.ecologyElite)-(loot?.now?.()??Date.now());
      if(left>0){mob.hp=0;mob.respawn=time+left;}
    }
    mob.mp=mob.maxMp;
    mob.mpAt=time;
    mob.tier=monsterTier(spec);mob.locomotionType??=locomotionType(mob);
    mob.fieldSkills??=fieldTechniques(mob);
    if(wilderness&&mob.fieldEcology&&mob.tier===MonsterTier.ELITE)refreshEliteAffix(mob);
    if((!sandbox||sandbox.ecology)&&mob.type?.encounter)mob.cultureEncounter=mob.type.encounter;
    if(mob.damageType==='magical'&&!mob.rangedAttack&&mob.ecologyBrain!=='ranged_sniper')mob.rangedAttack={name:(mob.element??'元素')+'咒彈',range:6.65,elemental:true};
    mob.nemesis=wilderness&&Boolean(loot?.isNemesis?.(region.id,mob));
    mob.ai=new MonsterAIController(mob,time);
    if(mob.trialMechanic==='shield')mob.solarShield=Math.round(mob.hp*.35);
    if(!mob.trainingDummy&&(mob.attrs.poise||mob.rank==='boss'||mob.ecologyBrain==='shield_bearer')){
      mob.poiseMax=regionBossPoise(mob)*(eliteAffixes[mob.affix]?.poise??1);mob.poise=mob.poiseMax;mob.poiseBrokenUntil=0;
    }
    if(mob.tier===MonsterTier.WORLD_BOSS)mob.contributions=new WorldBossContributions();
    mob.behavior=BossBehaviorProfile[spec.type?.behavior];
    if(mob.behavior)Object.assign(mob,{phase:1,addsSpawned:0,addsRetryAt:0});
    return mob;
  };
  function refreshEliteAffix(mob){
    const birth=zoneManager?.eliteReady(mob.ecologyElite)||mob.lootLife;
    mob.affix=rollEliteAffix(region.seed,mob.id,birth);
    const defense=eliteAffixes[mob.affix]?.defense??1;
    mob.attrs=defense===1?mob.baseAttrs:{...mob.baseAttrs,armor:mob.baseAttrs.armor*defense,
      magicArmor:mob.baseAttrs.magicArmor*defense};
  }
  let entry = population.entry.map(spec => load(spec, now));
  const regionalCombat=createRegionalCombat(region,layout,regional,{now,wall:()=>loot?.now?.()??Date.now(),random,loot,safe,
    emit:onRegionalSignal,clear:(a,b)=>lineClear(layout,a,b),damage:regionalDamage,
    spawn(spec,time){
      const mob=load(spec,time);
      entry.push(mob);active.push(mob);previousChunk='';
    }});
  const anomaly=regionalCombat.current;
  const regionalCrit=()=>anomaly()?.critical??0;
  const regionalLeech=()=>anomaly()?.leech??1;
  const regionalBoon=regionalCombat.blessing;
  function regionalDamage(hazard,time,credited){
    const {kind,radius}=hazard;
    let affected=false;
    for(const mob of [...active]){
      const point=positionAt(mob,time);
      if(!mob.hp||mob.localRival&&(!credited||!mob.engaged)||mob.ai.returning||safe(point)||
        distance(point,hazard)>radius||!lineClear(layout,hazard,point))continue;
      const fraction=kind==='ward'?.065:kind==='pylon'?((mob.rank==='boss'||mob.localRival) ? .13 : .68):.11;
      const amount=Math.max(1,Math.round(mob.attrs.hp*fraction+(kind==='ward'?(player.profile.spellPower??0)*.32:0)));
      const loss=Math.min(amount,credited?mob.hp:mob.hp-1);
      if(loss<=0)continue;
      affected=true;
      hurt(mob,loss,time,kind==='pylon'?'#a8eafa':'#ffda9a',{origin:hazard,resolved:true,proc:true,magic:true,regionalEffect:kind});
      if(kind==='pylon'&&mob.hp){
        const type=hazard.element==='frost'?'root':'burn';
        skills.spreadTalentStatus(mob,[[type,{value:1,weight:2,until:time+(type==='root'?1700:3300),
          damage:type==='burn'?Math.round(amount*.11):0,color:'#ffae65',tick:(unit,dmg,at)=>{
            const loss=credited?dmg:Math.min(dmg,unit.hp-1);
            if(loss>0)hurt(unit,loss,at,'#ffae65',{condition:'burn',regionalEffect:'pylon',resolved:true,origin:hazard,magic:true});
          }}]],time);
      }
    }
    if(!credited&&lastHero&&!safe(lastHero)&&player.hp&&time>=player.immuneUntil&&distance(lastHero,hazard)<=radius&&
      lineClear(layout,hazard,lastHero)){
      keepFighting(time);
      const name=kind==='pylon'?'元素晶柱':kind==='storm'?'雷暴磁場':'地脈沸騰';
      const amount=takePlayerDamage(Math.max(1,Math.round(player.maxHp*(kind==='pylon'?.22:.09))),time,0,{kind:'monster',name});
      if(amount){player.damageSerial++;notify(lastHero,time,'−'+amount,'#ffc099');}
    }
    return affected;
  }
  let treasure=null,treasureSerial=0,nextSetLeech=0;
  const nearby=[{x:2,y:0},{x:0,y:2},{x:-2,y:0},{x:0,y:-2},{x:2,y:2},{x:-2,y:-2},{x:2,y:-2},{x:-2,y:2}];
  function removeTreasure(){
    treasure.hp=0;
    treasure.step=null;
    entry=entry.filter(unit=>unit!==treasure);
    active=active.filter(unit=>unit!==treasure);
    if(selected===treasure)selected=null;
    previousChunk='';treasure=null;
  }
  function tryTreasure(mob,time){
    if(!wilderness||treasure||!lastHero||mob.trainingDummy||random()>=treasureBeastChance*(anomaly()?.treasure??1))return;
    const origin=tile(lastHero);
    const at=nearby.map(({x,y})=>({x:origin.x+x,y:origin.y+y})).find(point=>
      !safe(point)&&!gates.has(pointKey(point.x,point.y))&&lineClear(layout,origin,point)&&
      !active.some(unit=>unit.hp&&distance(unit,point)<1));
    if(!at)return;
    treasure=load(treasureBeast(at,mob.level,time,'treasure-'+(++treasureSerial)),time);
    entry.push(treasure);active.push(treasure);
    onTreasure(treasure);
  }
  function fleeTreasure(mob,hero,time,occupied){
    if(mob.step)return;
    const angle=Math.atan2(mob.y-hero.y,mob.x-hero.x);
    for(const offset of [0,.8,-.8,1.6,-1.6,Math.PI]){
      const point={x:mob.x+Math.cos(angle+offset)*3,y:mob.y+Math.sin(angle+offset)*3};
      if(stepToward(mob,point,time,occupied))return;
    }
  }
  function takePlayerDamage(damage,time,prevented=0,source){
    const before=player.hp;
    if(skills.buff('jesterImmune',time)||skills.buff('ninjaImmune',time)){prevented+=damage;damage=0;}
    const afterShield=skills.absorbKnightShield(damage,time);
    prevented+=damage-afterShield;damage=afterShield;
    const invincible=sandbox?.rules?.invincible;
    const at=lastHero??region.spawn;
    const miracle=!invincible&&before>0&&damage>=before?skills.usePriestMiracle(at,time):0;
    if(miracle){prevented+=damage-before+1;damage=before-1;}
    if(!invincible)player.hp=Math.max(0,before-damage);
    const actual=before-player.hp;
    if(miracle)skills.priestRecover(at,time,miracle);
    telemetry?.incoming(time,actual,prevented,player.hp);
    if(actual>0&&player.hp&&lastHero&&source)talents.lastStand(time,lastHero);
    if(before>0&&!player.hp){
      skills.endRampage();
      if(!sandbox)onDeath(lastHero??region.spawn,source);
    }
    return actual;
  }
  const usesChunks=!sandbox&&!region.core;
  const columns=Math.ceil(region.width/monsterChunkSize), rows=Math.ceil(region.height/monsterChunkSize);
  const huntChunks=usesChunks?Array.from({length:columns*rows},(_,i)=>({x:i%columns,y:Math.floor(i/columns)})):[];
  function getChunk(x,y,time) {
    const key=pointKey(x,y);
    if(!chunks.has(key)) chunks.set(key,population.chunk(x,y).map(spec=>load(spec,time)));
    return chunks.get(key);
  }
  const notify = (point, time, amount, color) => impacts.push({ x:point.x, y:point.y, time, amount, color });
  let ancientActor=null,ancientCheck=0;
  function checkAncient(hero,time){
    if(!ancientField||time<ancientCheck)return null;
    ancientCheck=time+185;
    const saved=ancientField.read()?.hero, spec=ancientHero(saved?.id);
    if(!spec||saved.duty!=='follow'||!saved.hp||!player.hp){ancientActor=null;return null;}
    if(!ancientActor||ancientActor.heroId!==saved.id)
      ancientActor={id:'companion-'+saved.id,heroId:saved.id,x:hero.x,y:hero.y,role:spec.role,name:spec.name,ready:time+750};
    const actor=ancientActor,level=ancientLevel(saved);
    actor.hp=saved.hp;actor.maxHp=ancientMaxHp(saved);
    actor.profile={armor:level*1.4+4,magicArmor:level*1.15+4};actor.moving=false;
    if(safe(hero)){actor.visible=false;return null;}
    actor.visible=true;
    if(distance(actor,hero)>9)Object.assign(actor,{x:hero.x,y:hero.y});
    const enemy=active.filter(mob=>mob.hp&&!mob.ai.returning&&ancientCanFight(mob)&&!safe(mob)&&
      distance(hero,positionAt(mob,time))<=7&&lineClear(layout,hero,positionAt(mob,time)))
      .sort((a,b)=>Number(b.active)-Number(a.active)||distance(actor,a)-distance(actor,b))[0];
    const point=enemy?positionAt(enemy,time):hero, gap=distance(actor,point);
    if(gap>(enemy?spec.range:1.4)){
      const ratio=Math.min(1,.52/gap);
      const next={x:actor.x+(point.x-actor.x)*ratio,y:actor.y+(point.y-actor.y)*ratio};
      if(!safe(next)&&lineClear(layout,actor,next)){
        actor.heading=[next.x-actor.x,next.y-actor.y];Object.assign(actor,next);actor.moving=true;
      }
    }
    return enemy&&distance(actor,point)<=spec.range&&lineClear(layout,actor,point)?enemy:null;
  }
  function rememberActors(hero,time) {
    actors=new Map();
    if(player.hp&&!safe(hero))actors.set(playerId,{id:playerId,point:hero,unit:player,roleId:role.id,name:'你'});
    for(const ally of alliesAt()){
      if(ally.player?.hp&&ally.player!==player&&ally.position&&!safe(ally.position))
        actors.set(ally.player.id??ally.player,{id:ally.player.id??ally.player,point:ally.position,unit:ally.player,skills:ally.skills,name:ally.player.name??ally.name,escort:ally.escort===true,loot:ally.loot,roleId:ally.roleId});
    }
    for(const pet of skills.summons){
      if(pet.hp&&pet.expires>time&&!safe(pet))actors.set(pet.id,{id:pet.id,point:pet,unit:pet,pet:true,name:pet.kuman?'古曼童':pet.bonded?'紫金屍衛':pet.name??'使魔'});
    }
    if(ancientActor?.visible&&ancientActor.hp&&!safe(ancientActor))
      actors.set(ancientActor.id,{id:ancientActor.id,point:ancientActor,unit:ancientActor,ancient:true,roleId:ancientActor.role});
    for(const rival of active)if(rival.localRival&&rival.hp&&!safe(rival))
      actors.set(rival.id,{id:rival.id,point:positionAt(rival,time),unit:rival,rival:true,roleId:rival.role?.id??rival.roleId});
  }

  function actorId(unit){return !unit||unit===player?playerId:unit.id??unit;}

  function allowedActor(mob,id,now) {
    const actor=actors.get(id);
    return actor?.unit.hp&&actor.unit!==mob&&(!actor.rival||!mob.localRival)&&(!actor.escort||mob.escortBandit)&&(!actor.ancient||ancientCanFight(mob))&&
      !(actor.pet&&actor.unit.expires<=now)&&distance(mob.home,actor.point)<=monsterArenaRadius?actor:null;
  }

  function rally(mob,id,time) {
    const point=positionAt(mob,time);
    for(const peer of active){
      if(peer===mob||!peer.hp||peer.rank==='boss'||peer.family!==mob.family||peer.name!==mob.name&&mob.aggro===false||peer.master!==mob.master||peer.escortGroup!==mob.escortGroup)continue;
      if(distance(positionAt(peer,time),point)<=socialRadius&&distance(peer.home,point)<=monsterArenaRadius)
        peer.ai.addThreat(id,0,time);
    }
  }

  function recordThreat(mob,source,amount,time){
    const id=actorId(source);
    if(mob.ai.returning||mob.treasureBeast)return;
    const member=actors.get(id),actorRole=source===player?role.id:member?.roleId??source?.role??source?.classId;
    const loyalGuard=source?.bonded&&!source?.kuman;
    const fresh=mob.ai.addThreat(id,damageThreat(amount,actorRole,loyalGuard?1.8:1),time);
    if(fresh&&mob.rank==='boss'){
      mob.nextAction=time+165;
      mob.nextSkill=time+165;
    }
    if(fresh)rally(mob,id,time);
  }

  function skillThreat(kind,target,time,amount,skill,recipient=player,tauntDuration){
    if(!['heal','shield'].includes(kind)&&!allowHostileTarget(target))return;
    if(kind==='taunt'){
      if(target.ai.returning)return;
      const duration=tauntDuration??skill?.tauntDuration??skill?.taunt?.duration??skill?.conditions?.find(entry=>entry.type==='taunt')?.duration??12000;
      const fresh=target.ai.taunt(playerId,time,duration);
      if(fresh&&target.rank==='boss'){target.nextAction=time+165;target.nextSkill=time+165;}
      rally(target,playerId,time);
      return;
    }
    if(kind==='status'&&!target.ai.returning&&target.hp)recordThreat(target,player,0,time);
    if(kind==='heal'||kind==='shield')recordHealing(player,lastHero??target,amount,time,recipient);
  }

  function recordContribution(mob,source,kind,amount,finisher=false){
    if(!mob.contributions||source?.escort||!amount)return;
    const actor=actors.get(actorId(source));
    if(!source||source===player||actor?.pet){
      mob.contributions.add(participantId,role.id,kind,amount);
      if(finisher)mob.contributions.markFinisher(participantId);
      return;
    }
    if(!actor||actor.escort)return;
    mob.contributions.add(actor.id,actor.roleId??actor.unit.classId,kind,amount);
    if(finisher)mob.contributions.markFinisher(actor.id);
    if(actor.loot)contributorSinks.set(actor.id,actor.loot);
  }

  function recordHealing(source,sourcePoint,amount,time,recipient=source){
    if(!sourcePoint||!(amount>0)||safe(sourcePoint))return;
    for(const mob of active){
      if(!mob.hp||mob.ai.returning||!mob.active||!mob.ai.threatTable.has(actorId(recipient)))continue;
      if(distance(mob.home,sourcePoint)>monsterArenaRadius)continue;
      recordContribution(mob,source,'healing',amount);
      mob.ai.addThreat(actorId(source),amount*aggroRules.healing,time);
    }
  }

  function aggroTarget(mob,hero,time){
    if(!mob.hp||mob.ai.returning)return null;
    return mob.ai.target(time,id=>id===playerId&&player.hp&&!safe(hero)&&distance(mob.home,hero)<=monsterArenaRadius
      ?{id:playerId,point:hero,name:'你',unit:player}:allowedActor(mob,id,time))?.point??hero;
  }

  function counterMonster(mob,type,time) {
    if(!mob.ai.acceptInterrupt(type,time))return false;
    mob.ai.interrupt(time);
    skills.breakGuard(mob,time);
    const point=positionAt(mob,time),scale=tierConfig(mob).size;
    impacts.push({x:point.x,y:point.y,time,amount:'破招打斷！',color:'#ffdc83',height:66*scale+15});
    message=mob.name+'破招打斷！';
    return true;
  }

  function damageMonsterPoise(mob,loss,time){
    if(!mob.hp||!(mob.poise>0)||!(loss>0))return false;
    const boss=immovableMonster(mob);
    mob.poise=Math.max(0,mob.poise-Math.round(loss));
    if(!mob.poise){
      const at=positionAt(mob,time);
      mob.poiseBrokenUntil=time+(boss?poiseBreakMs:420);
      mob.guardUntil=0;
      if(mob.cast?.bar!=='red'&&(boss||mob.cast?.bar!=='spell'))mob.ai.interrupt(time);
      mob.ai.stopStep(at,time);
      notify(at,time,boss?'破防癱瘓！':'失衡','#ffe481');
    }
    return true;
  }

  function controlBossPoise(mob,type,time,duration,poiseRate=0){
    if(!immovableMonster(mob))return false;
    const talentBonus=role.id==='berserker'||role.id==='archer'?talents.bossPoise(mob,{skillId:'control'}):0;
    const bonus=(player.profile.gear?.bossPoise??0)+talentBonus;
    const changed=damageMonsterPoise(mob,bossControlPoise(duration,bonus)*(1+poiseRate)*(1+(player.profile.guild?.poise??0)),time);
    if(changed)notify(positionAt(mob,time),time,'控制轉為削韌','#ffe481');
    return changed;
  }

  function talentTarget(mob,time,origin){
    if(!mob.hp||mob.ai.returning||!allowHostileTarget(mob))return false;
    const target=positionAt(mob,time);
    return !safe(target)&&!safe(origin)&&lineClear(layout,origin,target);
  }
  function showTalent(kind,origin,target,time,label,motion){
    if(talentEvents.length>=64)talentEvents.shift();
    talentEvents.push({kind,origin:{x:origin.x,y:origin.y},target:{x:target.x,y:target.y},time,color:rageForms[role.id].color,...motion});
    if(label)notify(target,time,label,kind==='execute'?'#ff535b':rageForms[role.id].color);
  }
  const talents=createBattleTalents({player,roleAt:()=>role,rankAt:id=>loot?.skillProgress?.(role.id,id)?.rank??0,gauge:rage,regionalLeech,
    skills:()=>skills,units:()=>active,pointAt:positionAt,canHit:talentTarget,random,hit:hurt,show:showTalent,
    hasShield:()=>hasReadiedShield(loot?.gear?.(role.id)),
  });
  function awaken(hero,time){
    if(!hero||!player.hp||safe(hero)||skills.rampageAt(time)||overloaded()||!rage.activate(time))return false;
    skills.hastenCooldowns(time,1-(1-rageRules.cooldown)*(1-(player.profile.passives?.rageCooldown??0)));
    showTalent('awaken',hero,hero,time,rageForms[role.id].name);
    return true;
  }

  function damageSelf(damage,time,source){
    if(source&&player.arrivalProtectedUntil>time)return 0;
    const loss=source&&lastHero?talents.incoming(null,damage,time,lastHero,false,false):damage;
    return takePlayerDamage(loss,time,damage-loss,source);
  }

  const skills = createHeroSkills({player, roleAt:()=>role, selectedAt:()=>selected, unitsAt:()=>active,
    positionAt,safe,clear:(a,b)=>lineClear(layout,a,b),
    canLunge:(a,b)=>lineClear(layout,a,b,(x,y)=>!safe({x,y})&&!gates.has(pointKey(x,y))),canTarget:allowHostileTarget,hurt,notify,random,initialMp,talents,
    regionalCrit,regionalLeech,regionalBoon,onRegionalStrike:(time,covers)=>regionalCombat.strike(time,covers),
    onRampage(form,time){
      if(rampageAttack){
        rampageAttack.effect.ends=time;
        rampageAttack=null;
      }
      rampageFocus=rampageTargetView=null;
      rampageActive=Boolean(form);
      if(!form)return;
      stand();
      pendingStrike=recentHeroStrike=latestContact=null;
      nextRampageAttack=time;
      rampageSequence=0;
    },
    onHeavy:(mob,time,actionStart)=>feedback.promote(mob,time,actionStart),
    onRelease:(effect,time)=>feedback.cast(effect,time),
    ancientAlly:()=>ancientActor?.visible&&ancientActor.hp?{
      player:ancientActor,position:ancientActor,companion:true,
      onHeal:amount=>ancientField.write(ancientActor.heroId,{hp:Math.ceil(amount)}),
    }:null,
    onPurge(mob,time){
      const removed=mob.skills?.dispelBuffs?.(time);
      const open=removed||mob.guardUntil>time||mob.solarShield>0;
      if(mob.guardUntil>time)mob.guardUntil=0;
      if(mob.solarShield>0)mob.solarShield=0;
      if(open)notify(positionAt(mob,time),time,'驅散增益','#fff0b6');
    },
    onThreat:skillThreat,onControl:counterMonster,onBossControl:controlBossPoise,onStrainHit:(_hero,time)=>keepFighting(time),strainByRole,taoistBond,kumanBond,heroFacing,taoistFacing,alliesAt,
    onPractice:practiceHit,
    onSupportPractice:(id,hero,time)=>practiceHit(id,active.find(mob=>mob.hp&&mob.active&&grantsMastery(mob)&&
      distance(hero,positionAt(mob,time))<=10)),
    strainZone:()=>region.kind==='dungeon',
    ...(loadoutFor?{loadoutAt:()=>loadoutFor(role)}:{}),
    overloaded,recoveryRate,sheltered,sandboxRules:sandbox?.rules,damageSelf,
    onManaSkill:amount=>telemetry?.mana(amount),rankAt:id=>loot?.skillProgress?.(role.id,id)?.rank??(id===kumanPassive.id?0:1),
  });

  function refreshProfile(mode) {
    const before=player.profile, after=skills.formProfile(roleProfile());
    player.poiseShields=Math.max(0,after.poiseShieldMax-poiseShieldsSpent);
    player.profile=after;
    player.level=after.level;
    player.maxHp=after.maxHp;
    if(mode==='role') player.hp=player.hp?Math.max(1,Math.floor(player.hp / before.maxHp * after.maxHp)):0;
    else if(mode==='level') player.hp=after.maxHp;
    else if(player.hp) player.hp=Math.min(after.maxHp,player.hp+after.maxHp-before.maxHp);
    skills.adjustMana(before.maxMp,mode);
  }

  function setBoss(tier, record, time) {
    const prior = bossRecords[tier];
    if (record?.seed === prior?.seed && record?.readyAt === prior?.readyAt && record?.id === prior?.id) return;
    bossRecords[tier] = record;
    const old = bossActors[tier];
    if (old) {
      old.hp=0;
      old.ai.cancelCast(time);
      old.ai.reset(time);
      old.step=null;
      clearBossEffects(old,time);
    }
    const homes = Object.entries(bossActors).flatMap(([key, unit]) => key !== tier && unit?.hp ? [unit.home] : []);
    const appear = placeWorldBoss(region, layout, record, [...entry, ...homes], region.core||tier==='small'?null:record?.id);
    bossActors[tier] = appear ? load(appear, time) : null;
    if(appear&&record.revivedAt&&(prior?.readyAt||!prior&&registry.time()-record.revivedAt<1800)&&
        [MonsterTier.REGION_BOSS,MonsterTier.WORLD_BOSS].includes(appear.tier))onBossRespawn(appear);
    previousChunk = '';
  }

  function syncBoss(time, immediate = false) {
    if (!registry || region.kind === 'settlement' || (!immediate && time < nextBossCheck)) return;
    nextBossCheck = time + 900;
    if(region.core){
      const slots=registry.coreSlots?.(region.id)??[];
      for(const key of Object.keys(bossActors))setBoss(key,slots.find(slot=>MonsterTierConfig[slot.tier].loot===key)??null,time);
      return;
    }
    const slot=registry.rovingAt?.(region.id);
    setBoss('small',registry.resolve(region.id),time);
    setBoss('grand', slot?.tier === 'grand' ? slot : null, time);
    setBoss('world', slot?.tier === 'world' ? slot : null, time);
  }
  syncBoss(now);

  function refresh(playerPoint, time) {
    const cx = Math.floor(playerPoint.x / monsterChunkSize), cy = Math.floor(playerPoint.y / monsterChunkSize);
    const current = pointKey(cx, cy);
    if (current === previousChunk) return;
    previousChunk = current;
    // Keep chasing enemies from the previous window until they have returned home.
    const kept = active.filter(mob => mob.active || mob.ai.returning);
    const window = [...entry, ...Object.values(bossActors).filter(Boolean), ...reinforcements, ...escortEnemies];
    for (let y = cy - 1; usesChunks&&y <= cy + 1; y++) {
      for (let x = cx - 1; x <= cx + 1; x++) {
        if(x>=0&&x<columns&&y>=0&&y<rows) window.push(...getChunk(x,y,time));
      }
    }
    active = [...new Set([...window, ...kept])];
  }

  function startCast(mob, kind, point, time, move) {
    move ??= { ...meleeMove(mob), name: mob.type?.melee ?? meleeNames[mob.family] };
    if(mob.damageType&&mob.damageType!=='hybrid')move={...move,elemental:mob.damageType==='magical',
      bar:move.bar==='red'?'red':move.basic?null:mob.damageType==='magical'?'spell':'physical'};
    const origin = move.arena?{...mob.home}:{ x: mob.x, y: mob.y }, target = { x: point.x, y: point.y };
    mob.facing = mob.ai.direction(target,32);
    const bar=kind==='melee'?null:move.bar??(move.elemental||kind==='renew'?'spell':'physical');
    const haste=1+(mob.attrs.attackSpeed??0);
    const enrage=mob.enraged?mob.behavior.enrage.attackSpeed:1;
    const pace=conditionSpeed(skills.status(mob,'attackSpeed',time))*ecologyHaste(mob);
    const speed=kind==='melee'?Math.max(haste,enrage):1;
    const recoverySpeed=bar==='spell'?1+(mob.attrs.castRecoverySpeed??0):speed===1?haste:speed;
    const windup=move.fixedWindup?move.windup:move.windup/(speed*(move.basic||kind==='melee'?pace:ecologyHaste(mob)));
    const recovery=move.recovery/(recoverySpeed*pace);
    const range=distance(origin,target)||1;
    const { x: dx, y: dy } = (move.aimed||kind==='rangedShot'&&mob.damageType)?{x:(target.x-origin.x)/range,y:(target.y-origin.y)/range}:facingVector(mob.facing);
    mob.ai.transition(bar?MonsterState.CASTING:MonsterState.ATTACK);
    mob.cast = { kind, move, bar, origin, target, dx, dy, starts: time,
      hitAt: time + windup+(kind==='ecologyCharge'?230:0), ends: time + windup + recovery, mob, hit: false };
    if(kind==='ecologyCharge')mob.cast.chargeAt=time+windup;
    if(move.shelter){
      const offsets=[[4,0],[-4,0],[0,4],[0,-4],[3,3],[-3,-3]];
      mob.cast.shelters=offsets.map(([x,y])=>({x:Math.round(origin.x+x),y:Math.round(origin.y+y)}))
        .filter(at=>!layout.getCell(at.x,at.y).blocked&&!safe(at)).slice(0,3);
      if(!mob.cast.shelters.length)mob.cast.shelters.push({...target});
    }
    mob.nextAction=mob.cast.ends+Math.max(100,mob.attrs.interval-move.windup)/(Math.max(1,enrage/haste)*pace);
    mob.actionPace=pace;
    if (kind !== 'melee'&&!move.basic) {
      mob.mp=Math.max(0,mob.mp-mob.maxMp*.12);
      if(kind!=='worldRoar')mob.specialIndex++;
      const dexterity = (mob.attrs.dex??0)/(mob.attrs.tierMultiplier??1);
      mob.nextSkill=mob.cast.ends+Math.max(2650,6050-dexterity*48)*(mob.enraged?mob.behavior.enrage.cooldown:1)*(bossFrenzy(mob) ? .8 : 1);
    }
    casts.push(mob.cast);
  }

  function movementPace(mob,time){
    if(mob.ai.returning)return .47;
    const speed=mob.enraged?Math.max(1,mob.behavior.enrage.moveSpeed*mob.attrs.stride/mob.baseAttrs.stride):1;
    return (mob.active ? .79 : 1)/(speed*conditionSpeed(skills.status(mob,'slow',time))*ecologyHaste(mob));
  }

  function retimeStep(mob,time){
    const step=mob.step;
    if(!step?.pace||step.charge)return;
    const pace=movementPace(mob,time);
    if(step.pace===pace)return;
    const point=positionAt(mob,time), remaining=distance(point,step);
    mob.ai.stopStep(point,time);
    mob.step={...step,starts:time,ends:time+mob.attrs.stride*remaining*pace,distance:remaining,pace};
  }

  let pursuitRoutes=3;
  function stepToward(mob, goal, time, occupied) {
    if(!mob.ai.returning&&skills.status(mob,'root',time))return false;
    const goalTile = tile(goal);
    const start = tile(mob);
    const boundary=mob.ai.returning?Math.max(monsterArenaRadius+2,distance(mob,mob.home)+4):
      mob.ai.state===MonsterState.PATROL?patrolRadius+.5:monsterArenaRadius+1;
    const enter = (x, y) => !gates.has(pointKey(x, y)) && !layout.isSafeArea(x, y) &&
      distance({ x, y }, mob.home) <= boundary &&
      (mob.ai.returning||(x === start.x && y === start.y)||!occupied.has(pointKey(x, y)));
    const gap = distance(mob, goal);
    const stride = Math.min(.86, gap);
    const desired=mob.ai.direction(goal);
    const candidates = [0,-4,4,-8,8].map(offset => {
      const vector = facingVector(desired + offset);
      return { x: mob.x + vector.x * stride, y: mob.y + vector.y * stride };
    });
    let next = gap<=.86&&lineClear(layout,mob,goal,enter)?{x:goal.x,y:goal.y}:candidates.find(point => distance(point, goal) + .045 < gap && lineClear(layout, mob, point, enter));
    if (!next && pursuitRoutes>0 && time >= (mob.routeReady ?? 0) && gap > 1) {
      pursuitRoutes--;
      mob.routeReady = time + 475;
      const pathStep = findPath(layout,start,goalTile,enter,98)?.[0];
      if (pathStep && lineClear(layout, mob, pathStep, enter)) next = pathStep;
    }
    if(!next||distance(next,mob)<.01)return false;
    const length = distance(mob, next);
    const action=mob.active||mob.ai.returning?'chase':'walk';
    const pace=movementPace(mob,time);
    mob.step={...next,starts:time,ends:time+mob.attrs.stride*pace*length,distance:length,pace,action};
    mob.facing=mob.ai.direction(next);
    const reserve = tile(next);
    occupied.add(pointKey(reserve.x,reserve.y));
    if(mob.affix==='molten'&&!mob.ai.returning&&time>=(mob.nextTrail??0)){
      mob.nextTrail=time+900;
      moltenHazard(mob,mob,time,false);
    }
    return true;
  }

  function clearBossEffects(mob,time){
    for(let i=hazards.length-1;i>=0;i--)if(hazards[i].mob===mob)hazards.splice(i,1);
    for(const add of reinforcements){
      if(add.master!==mob)continue;
      add.hp=0;
      add.ai.cancelCast(time);
      add.ai.reset(time);
      reinforcements.delete(add);
    }
  }

  function beginReturn(mob,time){
    mob.ai.returnHome(time,positionAt(mob,time));
    skills.clearEnemyStatuses(mob);
    mob.contributions?.clear();
    if(mob.poiseMax){mob.poise=mob.poiseMax;mob.poiseBrokenUntil=0;}
    mob.frenzyAt=0;
    if(mob.cultureEncounter){
      clearBossEffects(mob,time);
      Object.assign(mob,{guardUntil:0,guardReady:undefined,ritualAt:undefined,illusionsSpawned:0,totem:null,totemSummoned:false});
    }
    if(mob.behavior){
      clearBossEffects(mob,time);
      mob.phase=1;
      mob.enraged=false;
      mob.attrs=mob.baseAttrs;
      mob.maxMp=mob.attrs.maxMp??mob.maxMp;
      mob.roarAt=null;
      mob.addsSpawned=0;
      mob.addsRetryAt=0;
      mob.solarShield=0;mob.solarShieldTriggered=false;
    }
  }

  function summonGuard(mob,time,occupied){
    const spec=mob.behavior.adds;
    const slots=[];
    for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++){
      const point={x:Math.round(mob.x)+x,y:Math.round(mob.y)+y};
      const gap=distance(mob,point);
      if(gap>=1.3&&gap<=4.2&&distance(mob.home,point)<monsterArenaRadius&&
        !occupied.has(pointKey(point.x,point.y))&&!gates.has(pointKey(point.x,point.y))&&
        !safe(point)&&lineClear(layout,mob,point))slots.push(point);
    }
    const foe=mob.ai.target(time,id=>allowedActor(mob,id,time));
    slots.sort((a,b)=>distance(mob,a)-distance(mob,b));
    let count=0;
    for(const point of slots.slice(0,spec.count-mob.addsSpawned)){
      const level=Math.max(1,mob.level-5);
      const add=load({...point,id:mob.id+'-skeleton-'+mob.addsSpawned++,master:mob,
        rank:'normal',level,attrs:monsterAttributes(spec.family,level,'normal'),
        type:{sheet:'boss-general',size:.75,melee:'碎骨劍擊'},name:spec.name,family:spec.family,color:spec.color,element:spec.element},time);
      count++;
      if(foe)add.ai.addThreat(foe.id);
      occupied.add(pointKey(point.x,point.y));
      reinforcements.add(add);
      active.push(add);
    }
    if(count)notify(mob,time,'召喚 '+count+' 隻'+spec.name,'#e1bdff');
    mob.addsRetryAt=time+600;
  }

  function updateBossPhase(mob,time,occupied){
    if(bossFrenzy(mob)){
      if(!mob.frenzyAt){
        mob.frenzyAt=time||1;
        const end=Math.max(time,mob.cast?.ends??time);
        mob.nextSkill=end+Math.max(0,mob.nextSkill-end)*.8;
        if(mob.roarAt>time)mob.roarAt=time+(mob.roarAt-time)*.8;
        notify(mob,time,'低血狂暴！','#ff775d');
      }
      const elapsed=Math.max(0,time-mob.frenzyAt);
      mob.frenzyAt=time||1;
      if(mob.poise>0&&time-mob.lastHit>=1200)
        mob.poise=Math.min(mob.poiseMax,mob.poise+mob.poiseMax*.12*elapsed/1000);
    }else mob.frenzyAt=0;
    const profile=mob.behavior;
    if(!profile||mob.ai.returning||!mob.active)return;
    const next=phaseOf(profile,mob.hp/mob.attrs.hp);
    if(next>=2&&mob.phase===1&&profile.roar)mob.roarAt=time+profile.roar.interval;
    if(next>=2&&profile.adds&&mob.addsSpawned<profile.adds.count&&time>=mob.addsRetryAt)summonGuard(mob,time,occupied);
    if(next<=mob.phase)return;
    mob.phase=next;
    if(mob.attrs.tierMultiplier&&mob.type){
      mob.attrs=monsterBossAttributes(mob.type,mob.level,mob.bodyTier,next);
      if(sandbox)mob.attrs.hp=mob.baseAttrs.hp;
      mob.maxMp=mob.attrs.maxMp;
    }
    if(profile.shieldShare&&next>=2&&!mob.solarShieldTriggered){
      mob.solarShieldTriggered=true;mob.solarShield=Math.round(mob.attrs.hp*profile.shieldShare);
      notify(mob,time,'黑曜石獻祭護盾','#ffce79');
    }
    if(next===3){
      mob.enraged=true;
      mob.nextSkill=time+Math.max(0,mob.nextSkill-time)*profile.enrage.cooldown;
      notify(mob,time,'狂暴！','#ff775d');
    }
  }

  function healMonster(mob,amount,time){
    const healed=Math.min(mob.attrs.hp-mob.hp,Math.round(amount*(1-skills.status(mob,'antiheal',time))));
    if(healed>0)mob.hp+=healed;
    return healed;
  }

  function monsterLeech(mob,damage,time){
    const rate=eliteAffixes[mob.affix]?.leech;
    if(rate&&mob.hp&&damage>0){
      const healed=healMonster(mob,damage*rate,time);
      if(healed)notify(mob,time,'汲血 +'+healed,'#f583c3');
    }
  }

  function monsterConditions(cast,fallback=[]){
    const authored=cast.move.afflictions??fallback;
    return cast.mob.affix==='swift'&&!cast.move.dot&&random()<.25?
      [...authored,{type:'slow',value:.22,duration:1800}]:authored;
  }

  function supportMonsters(mob,nearby,time,occupied,foe){
    const specialist=mob.ecologyBrain==='support_summoner';
    if((!specialist&&(!mob.fieldEcology||mob.ecologyBrain||mob.tier!==MonsterTier.NORMAL||mob.attrs.archetype!=='occult'))||
      mob.cast||skills.status(mob,'silence',time)||skills.status(mob,'confusion',time)||skills.status(mob,'stagger',time))return;
    if(specialist&&mob.supportReady===null)mob.supportReady=time+ecologyTimings.support;
    if(time<(mob.supportReady??0))return;
    const origin=positionAt(mob,time);
    let peer=null;
    for(const candidate of nearby){
      if(candidate===mob||!candidate.hp||!candidate.fieldEcology||!candidate.active||candidate.ai.returning||
        candidate.hp>=candidate.attrs.hp*.9||peer&&candidate.hp/candidate.attrs.hp>=peer.hp/peer.attrs.hp)continue;
      const at=positionAt(candidate,time);
      if(distance(origin,at)<=7&&lineClear(layout,origin,at))peer=candidate;
    }
    if(!peer){
      if(specialist&&summonEcologyMinions(mob,time,occupied,foe))mob.supportReady=time+ecologyTimings.support;
      return;
    }
    mob.supportReady=time+(specialist?ecologyTimings.support:10000);
    const healed=healMonster(peer,peer.attrs.hp*(specialist?.09:.075),time);
    if(specialist){
      peer.supportShield=Math.ceil(peer.attrs.hp*.08);peer.supportShieldUntil=time+3400;
      mob.supportLink={peer,until:time+750};
    }
    peer.supportGlowUntil=time+750;
    if(healed)notify(peer,time,'戰場支援 +'+healed,'#99edb9');
  }

  function summonEcologyMinions(mob,time,occupied,foe){
    const nation=mob.myth?.nation??mob.type?.bossRotation?.country,realm=mythicRealms[nation];
    if(!realm||[...reinforcements].some(unit=>unit.master===mob&&unit.hp))return false;
    const sites=cultureSites(mob,occupied).sort((a,b)=>distance(mob,a)-distance(mob,b)).slice(0,2);
    if(sites.length<2)return false;
    const cell=realm.minion, design=realm.designs[cell],family=['beast','crawler','wisp'][(mob.myth?.kit??1)%3];
    for(const [index,at] of sites.entries()){
      const level=Math.max(1,mob.level-3),attrs=monsterAttributes(family,level,'normal');
      attrs.hp=Math.max(8,Math.round(mob.attrs.hp*.12));
      attrs.attack*=.48;attrs.focus*=.48;
      const unit=load({...at,id:mob.id+'-bound-'+index,master:mob,ecologyExpires:time+12000,
        bodySize:'tiny',rank:'normal',level,family,attrs,damageType:'physical',race:cell===2&&nation==='egypt_abyss'?'insect':'spirit',
        name:'召喚・'+design.name,color:realm.color,myth:{kit:1,...mob.myth,...design,nation,cell,legacyArt:false},aggro:false},time);
      unit.ai.addThreat(foe.id);reinforcements.add(unit);active.push(unit);
      occupied.add(pointKey(at.x,at.y));
    }
    notify(mob,time,'喚出兩隻使魔','#99edb9');
    return true;
  }

  function beginEcologyExplosion(mob,point,time){
    const move=ecologyExplosion(mob);
    if(!move||safe(point))return;
    const hitAt=time+ecologyTimings.burst;
    const cast={mob,kind:'ecologyBurst',move,bar:'physical',origin:point,target:point,dx:1,dy:0,
      starts:time,hitAt,ends:hitAt+480,afterDeath:true,hit:false};
    casts.push(cast);
    hazards.push({...cast,next:hitAt,interval:ecologyTimings.burst+1,ends:hitAt});
  }

  function moltenHazard(mob,at,time,afterDeath){
    const point={x:at.x,y:at.y};
    if(safe(point))return;
    const move={name:afterDeath?'熔火・遺爆':'熔火・灼地',shape:'pool',size:afterDeath?3:1.12,
      factor:afterDeath?1.68:.29,elemental:true,color:'#f88554',
      afflictions:[{type:'burn',value:1,factor:.13,duration:3000}]};
    if(afterDeath){
      casts.push({mob,kind:'moltenBurst',move,bar:'physical',origin:point,target:point,dx:1,dy:0,
        starts:time,hitAt:time+1200,ends:time+1440,afterDeath:true,hit:false});
    }
    hazards.push({mob,kind:afterDeath?'moltenBurst':'moltenTrail',move,afterDeath,
      origin:point,target:point,starts:time,next:time+(afterDeath?1200:450),
      interval:afterDeath?1201:900,ends:time+(afterDeath?1200:2000)});
  }

  function cultureAdd(boss,point,time,kind,occupied){
    const totem=kind==='totem',family=totem?'sentinel':boss.family;
    const level=Math.max(1,boss.level-3);
    const attrs=monsterAttributes(family,level,'normal');
    attrs.hp=Math.max(30,Math.round(boss.attrs.hp*(totem?.075:.04)));
    const add=load({...point,id:boss.id+'-'+kind+'-'+(boss.illusionsSpawned??0),master:boss,
      bossMechanic:kind,rank:'normal',level,family,attrs,
      name:totem?'黑曜圖騰':'幻影・'+boss.name,color:totem?'#ffc852':'#baa2fc',
      element:totem?'火':boss.element,art:totem?undefined:boss.art,aggro:false},time);
    if(!totem){
      const foe=boss.ai.target(time,id=>allowedActor(boss,id,time));
      if(foe)add.ai.addThreat(foe.id);
    }
    occupied.add(pointKey(point.x,point.y));
    reinforcements.add(add);
    active.push(add);
    return add;
  }

  function cultureSites(mob,occupied){
    const slots=[], center=tile(mob);
    for(let y=-5;y<=5;y++)for(let x=-5;x<=5;x++){
      const at={x:center.x+x,y:center.y+y},key=pointKey(at.x,at.y);
      const gap=distance(mob,at);
      if(gap>=2&&gap<=6&&distance(mob.home,at)<monsterArenaRadius-1&&
        !safe(at)&&!occupied.has(key)&&!gates.has(key)&&lineClear(layout,mob,at))slots.push(at);
    }
    return slots.sort((a,b)=>distance(mob,b)-distance(mob,a));
  }

  function updateCultureEncounter(mob,foe,time,occupied){
    const encounter=mob.cultureEncounter;
    if(!encounter)return;
    if(encounter.block==='east'&&mob.hp<=mob.attrs.hp*.5&&(mob.illusionsSpawned??0)<2&&time>=(mob.ritualAt??0)){
      const count=2-(mob.illusionsSpawned??0);
      const sites=cultureSites(mob,occupied).reverse().slice(0,count);
      for(const point of sites){
        mob.illusionsSpawned=(mob.illusionsSpawned??0)+1;
        cultureAdd(mob,point,time,'illusion',occupied);
      }
      if(sites.length)notify(mob,time,'幻影分身 · 擊破可削韌','#dac3ff');
      mob.ritualAt=time+1200;
    }
    if(encounter.block==='europe'){
      mob.guardReady??=time+2400;
      if(time>=mob.guardReady&&!(mob.poiseBrokenUntil>time)){
        const length=distance(mob,foe)||1;
        mob.guardAim={x:(foe.x-mob.x)/length,y:(foe.y-mob.y)/length};
        mob.guardUntil=time+4000;
        mob.guardReady=time+14000;
        notify(mob,time,'重甲架盾 · 繞背或削韌','#c5edff');
      }
    }
    if(encounter.block==='america'){
      mob.ritualAt??=time+2200;
      if(time<mob.ritualAt)return;
      if(mob.totem?.hp){
        const healed=healMonster(mob,mob.attrs.hp*.02,time);
        if(healed)notify(mob,time,'太陽獻祭 +'+healed,'#ffd480');
        mob.ritualAt=time+3000;
      }else if(!mob.totemSummoned){
        const point=cultureSites(mob,occupied)[0];
        if(point){
          mob.totem=cultureAdd(mob,point,time,'totem',occupied);
          mob.totemSummoned=true;
          notify(mob,time,'太陽獻祭 · 擊碎黑曜圖騰','#ffd480');
        }
        mob.ritualAt=time+3000;
      }
    }
  }

  function guardedDamage(mob,loss,effect,at,time){
    if(!(mob.guardUntil>time)||effect.condition)return loss;
    const origin=effect.origin??lastHero;
    if(!origin)return loss;
    const front=(origin.x-at.x)*mob.guardAim.x+(origin.y-at.y)*mob.guardAim.y>=0;
    const heavy=effect.heavy||effect.armorBreak||(effect.bonusPoise??0)>=22||['hammer','earth'].includes(effect.strikeType);
    if(front&&!heavy)return loss*.35;
    mob.guardUntil=0;
    damageMonsterPoise(mob,mob.poiseMax*.35,time);
    notify(at,time,'重甲架勢破除','#e8f4ff');
    return loss;
  }

  function monsterHitPower({mob,move},time){
    const {attrs}=mob;
    const raw=move.elemental?attrs.focus*1.13:move.ranged?attrs.rangedAttack??attrs.attack:attrs.attack;
    return raw*(mob.nemesis?1.10:1)*(mob.totem?.hp?1.15:1)*(1-skills.status(mob,'weaken',time))*move.factor*(move.dot?(attrs.dotMultiplier??1)*(anomaly()?.dot??1):
      anomaly()?.damage??1);
  }

  function resolveMonsterHit(cast,time){
    const {mob,move}=cast;
    if(!mob.localRival&&!move.dot)regionalCombat.strike(time,p=>strikeCovers(cast,p,.25)&&lineClear(layout,cast.origin,p),false);
    const attrs=mob.attrs;
    const power=monsterHitPower(cast,time);
    const blind=move.arena?0:skills.status(mob,'blind',time);
    const accuracy=move.arena?0:skills.status(mob,'accuracy',time);
    for(const actor of actors.values()){
      const {point,unit,pet}=actor;
      if(actor.escort&&!mob.escortBandit||safe(point))continue;
      if(actor.ancient&&!ancientCanFight(mob))continue;
      if(!unit.hp||pet&&unit.expires<=time||time<(unit.arrivalProtectedUntil??0)||!move.arena&&time<(unit.immuneUntil??0))continue;
      const radius=pet ? .23 : unit===player ? heroBodyRadius(role) : .32;
      if(!strikeCovers(cast,point,radius)||!move.arena&&!lineClear(layout,cast.origin,point))continue;
      if(cast.shelters?.some(at=>distance(at,point)<=move.shelter)){
        if(unit===player)notify(point,time,'日蝕庇護','#ffdf8e');
        continue;
      }
      if(blind&&random()<blind){
        notify(mob,time,'攻擊落空','#d7c6f4');
        if(unit===player)message=mob.name+'因致盲而攻擊落空。';
        continue;
      }
      const advantage=unit===player?monsterLevelAdvantage(suppressedLevelGap(player.level,mob)):1;
      const critChance=Math.min(.8,(attrs.critical??0)*advantage+regionalCrit());
      let critical=false;
      const afflictions=unit===player?skills.afflictions:actor.skills?.afflictions;
      if(!move.elemental){
        const chance=physicalHitChance({level:mob.level,accuracyBonus:attrs.accuracyBonus},unit,false,
          {accuracy,evasion:(afflictions?.value('evasion',time)??0)-(unit===player?skills.buff('evasion',time)+talents.evasion(time):actor.skills?.buff('evasion',time)??0)});
        const roll=random();
        if(roll>=chance){
          if(unit===player){
            talents.dodge(time,point);
            if(player.profile.tomes?.dodgeMana)skills.restoreTomeMana(point,time,player.profile.tomes.dodgeMana);
            notify(point,time,'迴避','#ace7e9');
            message='迴避 '+mob.name+'的'+move.name;
          }
          continue;
        }
        critical=roll>=chance*(1-critChance);
      }else{
        if(accuracy&&random()<accuracy){notify(point,time,'未命中','#d0d1c9');continue;}
        if((advantage>1||regionalCrit())&&!move.dot)critical=random()<critChance;
      }
      const amount=power*(critical?attrs.criticalDamage:1);
      if(unit===player)hitPlayer(cast,time,point,amount,critical);
      else {
        const armor=move.elemental?unit.profile?.magicArmor:unit.profile?.armor;
        const defenseAura=pet||actor.ancient?skills.companionAura(point,lastHero):0;
        const fracture=defensePenalty(type=>afflictions?.value(type,time)??0,move.elemental);
        const reduction=defenseReduction((armor??0)*(1+defenseAura),mob.level,{fracture,armorBreak:move.elemental?0:attrs.armorBreak});
        const physical=move.elemental?1:1-(unit.profile?.physicalMitigation??0);
        const damage=Math.max(1,Math.round(amount*(pet?.72:1)*(1-reduction)*physical));
        const dealt=Math.min(damage,unit.hp);
        unit.hp-=dealt;
        monsterLeech(mob,dealt,time);
        if(actor.ancient)ancientField.write(unit.heroId,{hp:-Math.ceil(dealt),loyalty:dealt>unit.maxHp*.22?-2:0});
        else if(!pet)recordContribution(mob.master??mob,unit,'damageTaken',dealt);
        const hit={x:point.x,y:point.y,time,amount:damage,actualAmount:dealt,color:'#e5a48a',origin:cast.origin,height:55,critical};
        feedback.hit(unit,hit);
        impacts.push(hit);
        for(const effect of monsterConditions(cast))if(unit.hp)actor.skills?.afflict(effect,time,point,damage,
          {sourceSpi:attrs.statusSpirit,dotMultiplier:attrs.dotMultiplier});
      }
    }
  }

  function updateHazards(time){
    for(let i=hazards.length-1;i>=0;i--){
      const zone=hazards[i];
      if((!zone.mob.hp&&!zone.afterDeath)||zone.mob.ai.returning){hazards.splice(i,1);continue;}
      while(zone.next<=time&&zone.next<=zone.ends){
        const cast=zone.move.spread?{...zone,move:{...zone.move,size:spreadRadius(zone,zone.next)}}:zone;
        resolveMonsterHit(cast,time);
        zone.next+=zone.interval;
      }
      if(time>=zone.ends){
        if(zone.afterDeath){const warning=casts.find(cast=>cast.mob===zone.mob&&cast.afterDeath);if(warning)warning.hit=true;}
        hazards.splice(i,1);
      }
    }
  }

  function resolveMonsterCast(mob,time){
    const cast=mob.cast;
    if(!cast)return false;
    if(cast.move.pull&&!cast.pulled&&time>=cast.starts+(cast.hitAt-cast.starts)*.42){
      cast.pulled=true;
      for(const actor of actors.values()){
        if(!actor.unit.hp||safe(actor.point)||actor.unit.immuneUntil>time||
          distance(cast.origin,actor.point)>cast.move.size||!lineClear(layout,cast.origin,actor.point))continue;
        if(actor.unit===player||actor.pet)skills.pullToward(actor.unit,actor.point,cast.origin,time,cast.move.pull);
      }
    }
    if(cast.chargeAt!==undefined&&!cast.launched&&time>=cast.chargeAt){
      cast.launched=true;releaseEcologyCharge(mob,cast,cast.chargeAt);
    }
    if(!cast.hit&&time>=cast.hitAt){
      cast.hit=true;
      mob.ai.transition(MonsterState.ATTACK);
      if(cast.move.reinforce){
        const foe=mob.ai.target(time,id=>allowedActor(mob,id,time));
        if(foe)summonEcologyMinions(mob,time,new Set(active.filter(unit=>unit.hp).map(unit=>pointKey(Math.round(unit.x),Math.round(unit.y)))),foe);
      }
      if(cast.kind==='renew'){
        const healed=Math.min(mob.attrs.hp-mob.hp,Math.round(mob.attrs.hp*cast.move.factor*(1-skills.status(mob,'antiheal',time))));
        if(healed>0){mob.hp+=healed;notify(mob,time,'+'+healed+' HP','#a0ebba');}
      }else {
        if(cast.move.zone){
          const {duration,interval,factor}=cast.move.zone;
          hazards.push({...cast,kind:'poisonPool',starts:cast.hitAt,ends:cast.hitAt+duration,next:cast.hitAt+interval,
            interval,move:{...cast.move,factor,afflictions:[],dot:true}});
        }
        if(cast.move.pulses)cast.pulsesDone=0;
        else resolveMonsterHit(cast,time);
      }
    }
    if(cast.hit&&cast.move.pulses){
      const {pulses,pulseInterval}=cast.move;
      while(cast.pulsesDone<pulses&&time>=cast.hitAt+cast.pulsesDone*pulseInterval){
        resolveMonsterHit(monsterPulseStrike(cast,cast.pulsesDone),time);
        cast.pulsesDone++;
      }
    }
    if(time<cast.ends)return true;
    mob.cast=null;
    mob.ai.transition(MonsterState.CHASE);
    return false;
  }

  function releaseEcologyCharge(mob,cast,time){
    const occupied=active.filter(unit=>unit!==mob&&unit.hp&&distance(unit,cast.origin)<10);
    const enter=(x,y)=>!safe({x,y})&&!gates.has(pointKey(x,y))&&distance({x,y},mob.home)<=monsterArenaRadius+1;
    let end=null;
    for(let reach=cast.move.size-.85;reach>=.8;reach-=.45){
      const candidate={x:cast.origin.x+cast.dx*reach,y:cast.origin.y+cast.dy*reach};
      if(!lineClear(layout,cast.origin,candidate,enter)||occupied.some(unit=>distance(positionAt(unit,time),candidate)<.68)||
        lastHero&&distance(candidate,lastHero)<.9)continue;
      end=candidate;break;
    }
    if(end){const length=distance(mob,end);mob.step={...end,starts:time,ends:time+230,distance:length,pace:1,action:'chase',lift:2,charge:true};}
  }

  function castFieldTechnique(mob,foe,time,tactic,canCast){
    const range=distance(mob,foe);
    for(const [slot,technique] of mob.fieldSkills.entries()){
      if(technique.kind==='aid'||range>technique.range||time<(mob.techniqueReady?.[slot]??mob.ecologyReady)||
        technique.elemental&&!canCast||!technique.elemental&&skills.status(mob,'disarm',time))continue;
      const modeled=technique.kind==='charge'||technique.kind==='domain';
      if(modeled&&tactic?.kind!==(technique.kind==='charge'?'ecologyCharge':'ecologyDomain'))continue;
      if(!lineClear(layout,mob,foe))continue;
      const kind=modeled?tactic.kind:technique.kind==='volley'?'ecologyVolley':'ecologySignature';
      const move=modeled?{...tactic.move,name:technique.name}:{...technique,aimed:technique.shape==='line'};
      if(move.projectile)move.size=Math.min(move.size,range+.35);
      move.ecologyTelegraph=true;move.bar??=move.elemental?'spell':'physical';
      const times=mob.techniqueReady??=([]);times[slot]=time+technique.cooldown;
      startCast(mob,kind,foe,time,move);return true;
    }
    return false;
  }

  function chooseMonsterMove(mob,foe,time,occupied){
    if(mob.poiseBrokenUntil>time||skills.status(mob,'stagger',time)||skills.status(mob,'petrify',time)||skills.status(mob,'fear',time))return;
    const canCast=!skills.status(mob,'silence',time)&&!skills.status(mob,'confusion',time)&&mob.mp>=mob.maxMp*.12;
    const profile=mob.behavior;
    const roarDue=profile?.roar&&mob.phase>=2&&time>=mob.roarAt;
    if(canCast&&roarDue){
      while(mob.roarAt<=time)mob.roarAt+=profile.roar.interval*(bossFrenzy(mob) ? .8 : 1);
      mob.ai.stopStep(positionAt(mob,time),time);
      startCast(mob,profile.roar.move,foe,time,monsterMoves[profile.roar.move]);
      return;
    }
    if(mob.actionPace&&time<mob.nextAction){
      const pace=conditionSpeed(skills.status(mob,'attackSpeed',time))*ecologyHaste(mob);
      if(pace!==mob.actionPace){
        mob.nextAction=time+(mob.nextAction-time)*mob.actionPace/pace;
        mob.actionPace=pace;
      }
    }
    if(mob.step||time<mob.nextAction)return;
    const gap=distance(mob,foe);
    if(mob.ecologyBrain){
      const tactic=chooseEcologyAction(mob,foe,time,{visible:gap<=9.5&&lineClear(layout,mob,foe),canCast,
        disarmed:Boolean(skills.status(mob,'disarm',time)),anchored:Boolean(skills.status(mob,'root',time))});
      if(mob.fieldSkills&&castFieldTechnique(mob,foe,time,tactic,canCast))return;
      if(tactic?.move&&(!mob.fieldSkills||tactic.kind==='rangedShot')){
        if(tactic.cooldown)mob.ecologyReady=time+tactic.cooldown;
        startCast(mob,tactic.kind,foe,time,tactic.move);return;
      }
      if(tactic?.guard){
        mob.guardAim=tactic.guard;mob.guardUntil=time+ecologyTimings.guard;mob.ecologyReady=time+tactic.cooldown;
        mob.facing=mob.ai.direction(foe);mob.nextAction=time+350;return;
      }
      if(tactic?.step&&stepToward(mob,tactic.step,time,occupied))return;
    }
    const rotation=mob.type?.bossRotation;
    const ultimate=rotation&&mob.hp<=mob.attrs.hp*.42&&time>=(mob.ultimateReady??0)&&monsterMoves[rotation.ultimate];
    if(ultimate&&gap<=ultimate.range&&lineClear(layout,mob,foe)){
      mob.ultimateReady=time+19500;
      startCast(mob,rotation.ultimate,foe,time,ultimate);return;
    }
    const cycle=rotation?.moves??mob.type?.moves;
    const encounter=mob.cultureEncounter;
    const newMove=!rotation&&encounter&&mob.specialIndex%2===1?encounter.moves[Math.floor(mob.specialIndex/2)%encounter.moves.length]:null;
    const special=profile?.primary?null:newMove?{base:newMove}:cycle?.[Math.floor(mob.specialIndex/(encounter&&!rotation?2:1))%cycle.length];
    const kind=profile?.primary?.[mob.specialIndex%profile.primary.length]??special?.base??mob.type?.skill??
      (mob.attrs.archetype==='occult'?'pool':monsterFamilies[mob.family].skill);
    const base=monsterMoves[kind];
    const reach=usesFieldReach(mob)?1.18:1;
    const move={...base,bar:special?.bar??(mob.tier===MonsterTier.ELITE?'physical':base.bar),
      name:special?.name??base.name,size:base.size*(special?.areaScale??1)*reach,
      width:base.width===undefined?undefined:base.width*(special?.areaScale??1)*reach,
      windup:Math.round(base.windup*(special?.windupScale??1)),range:base.range*(special?.rangeScale??1)*reach};
    const ranged=mob.rangedAttack,melee=meleeMove(mob);
    const canShoot=ranged&&(ranged.elemental
      ?!skills.status(mob,'silence',time)&&!skills.status(mob,'confusion',time)
      :!skills.status(mob,'disarm',time));
    const roarSoon=mob.phase>=2&&mob.roarAt>time?mob.roarAt-time:Infinity;
    const visible=gap<=Math.max(move.range,melee.range,ranged?.range??0)&&lineClear(layout,mob,foe);
    if(canCast&&!mob.renewed&&(mob.trialMechanic==='renew'||mob.tier===MonsterTier.NORMAL&&mob.family==='wisp')&&
        mob.hp<=mob.attrs.hp*.45&&gap<=monsterMoves.renew.range&&lineClear(layout,mob,foe)){
      mob.renewed=true;
      startCast(mob,'renew',foe,time,mob.trialMechanic==='renew'?{...monsterMoves.renew,factor:.32,name:'永生回復詠唱'}:monsterMoves.renew);
    }else if(!mob.fieldSkills&&canCast&&visible&&time>=mob.nextSkill&&gap<=move.range&&move.windup+move.recovery<=roarSoon){
      startCast(mob,kind,foe,time,move);
    }else if(canShoot&&visible&&gap<=ranged.range){
      startCast(mob,'rangedShot',foe,time,{...monsterMoves.rangedShot,...ranged,projectile:mob.myth?.projectile,size:Math.min(ranged.range,gap+.45)});
    }else if(mob.damageType!=='magical'&&!skills.status(mob,'disarm',time)&&visible&&gap<=melee.range&&melee.windup+melee.recovery<=roarSoon){
      startCast(mob,'melee',foe,time);
    }else if(gap>1)stepToward(mob,foe,time,occupied);
  }


  function playerHitDamage(cast,time,power,critical=false){
    const {mob,move}=cast;
    const profile=player.profile;
    const itemGuard=time<player.wardUntil?player.wardReduction:0;
    const baseGuard=skills.buff('guard',time);
    const shieldBlock=cast.kind==='melee'||mob.damageType==='physical'&&baseGuard>0;
    const fixedGuard=skills.boons(time).some(entry=>entry.fixedGuard&&entry.value===baseGuard);
    const skillGuard=baseGuard&&shieldBlock&&!fixedGuard?Math.min(.9,baseGuard+profile.guardBonus):baseGuard;
    const ward=1-Math.max(itemGuard,skillGuard);
    const magic=move.elemental;
    const reduction=defenseReduction((magic?profile.magicArmor:profile.armor)*skills.defenseMultiplier(time),mob.level,
      {fracture:defensePenalty(type=>skills.afflictions.value(type,time),magic),armorBreak:magic?0:mob.attrs.armorBreak});
    const resistance=(role.resistance??1)*(1-(profile.passives.resist??0))*
      (1+skills.afflictions.value('backlash',time)+skills.afflictions.value('exposed',time));
    const adjusted=power*monsterLevelAdvantage(suppressedLevelGap(player.level,mob))*(1-reduction);
    const elemental=magic?1-profile.elementalResistance:1-(profile.physicalMitigation??0);
    const criticalGuard=critical?(profile.passives?.criticalMitigation??0):0;
    const damage=Math.max(2,Math.round(adjusted*ward*resistance*elemental*(1-(profile.gear?.mitigation??0))*(1-criticalGuard)));
    return {damage,itemGuard,skillGuard,adjusted,resistance};
  }

  function forecastPlayerHit(cast,point,time){
    if(sandbox?.rules?.invincible||player.arrivalProtectedUntil>time||sheltered(point)||(!cast.mob.hp&&!cast.afterDeath)||cast.cancelled)return 0;
    if(skills.buff('ninjaImmune',time))return 0;
    if(skills.buff('archerImmune',time)||!cast.move.arena&&(player.immuneUntil>time||skills.buff('dodge',time)||!lineClear(layout,cast.origin,point)))return 0;
    if(cast.shelters?.some(at=>distance(at,point)<=cast.move.shelter)||!strikeCovers(cast,point,heroBodyRadius(role)))return 0;
    const critical=suppressedLevelGap(player.level,cast.mob)&&!cast.move.dot&&cast.mob.attrs.critical>0?
      cast.mob.attrs.criticalDamage:1;
    const amount=playerHitDamage(cast,time,monsterHitPower(cast,time)*critical,critical>1).damage;
    const afterWard=talents.incoming(cast.mob,amount,time,point,!cast.move.elemental,cast.kind==='melee',true);
    return Math.max(0,Math.round(afterWard*(1-skills.shieldResistance(time)))-(skills.shieldAt(time)?.value??0));
  }

  function hitPlayer(cast,time,hero,power,critical){
    const {mob}=cast;
    if(sheltered(hero)||player.arrivalProtectedUntil>time)return;
    if(skills.buff('archerImmune',time)||skills.buff('jesterImmune',time)||skills.buff('ninjaImmune',time)||!cast.move.arena&&skills.buff('dodge',time)){
      skills.dodgeContact(hero,cast.origin,time);
      talents.dodge(time,hero);
      if(player.profile.tomes?.dodgeMana)skills.restoreTomeMana(hero,time,player.profile.tomes.dodgeMana);
      notify(hero,time,'迴避','#ace7e9');
      message='迴避 '+mob.name+'的'+cast.move.name;
      return;
    }
    rage.add(time,'received');
    const attacker=positionAt(mob,time);
    const parry=cast.kind==='melee'&&distance(hero,attacker)<=role.range+monsterBodyRadius(mob)&&
      skills.tryParry(hero,cast.origin,time);
    if(parry){
      const reduction=defenseReduction(mob.attrs.armor,player.level,
        {fracture:skills.status(mob,'fracture',time),armorBreak:player.profile.armorBreak,target:mob});
      const forcedCritical=parry==='samurai-sup-1';
      const critFactor=forcedCritical?attackCritMultiplier(player.profile,false):1;
      const counter=Math.max(1,Math.round(player.profile.power*(1-reduction)*.62*critFactor*(1+skills.status(mob,'exposed',time))));
      keepFighting(time);
      message='精準彈反 '+mob.name;
      notify(hero,time,'精準彈反','#c8edff');
      telemetry?.incoming(time,0,Math.max(2,Math.round(power)),player.hp);
      hurt(mob,counter,time,'#c8edff',{origin:hero,strikeType:basicStrikeType(role.id),skillId:parry,magic:false,critical:forcedCritical,critFactor});
      return;
    }
    const {damage:estimated,itemGuard,skillGuard,adjusted,resistance}=playerHitDamage(cast,time,power,critical);
    let damage=estimated;
    if(mob.localRival)damage=mitigateMythicPvp(player,player.profile.gear,time,damage);
    keepFighting(time);
    if(skillGuard>itemGuard)skills.guardContact(hero,cast.origin,time,Math.max(2,Math.round(adjusted*(1-itemGuard)*resistance))-damage);
    let blocked=false;
    damage=talents.incoming(mob,damage,time,hero,!cast.move.elemental,cast.kind==='melee',false,()=>{blocked=true;});
    skills.knightContact(hero,attacker,time,blocked||Boolean(!cast.move.elemental&&(skillGuard||itemGuard)));
    if(!damage){telemetry?.incoming(time,0,Math.round(power),player.hp);return;}
    const before=player.hp;
    const source={...deathSource(mob),nemesis:wilderness?nemesisCandidate(region.id,mob):null};
    const shielded=Boolean(skills.shieldAt(time));
    const taken=takePlayerDamage(damage,time,Math.max(0,Math.round(power)-damage),source);
    monsterLeech(mob,taken,time);
    recordContribution(mob.master??mob,player,'damageTaken',taken);
    if(player.hp<before)player.damageSerial++;
    const hit={...hero,time,amount:damage,actualAmount:before-player.hp,color:'#ff9a84',origin:cast.origin,
      style:cast.move.dot?'poison':undefined,condition:cast.move.dot?'poison':undefined,magic:cast.move.elemental,critical,
      heavy:cast.move.arena||['quake','hammerfall','pounce'].includes(cast.kind)};
    feedback.hit(player,hit);impacts.push(hit);
    if(shielded&&!taken)notify(hero,time,'生命護盾吸收','#c8edff');
    message = player.hp ? mob.name + '的' + cast.move.name + '造成 ' + taken + ' 傷害' : '你倒下了。請返回靈魂綁定的聖殿。';
    if(cast.move.dot)return;
    const reflect=(player.profile.tomes?.reflect??0)+skills.buff('reflect',time);
    if(reflect&&taken&&player.hp&&cast.kind==='melee'&&mob.hp){
      hurt(mob,Math.max(1,Math.round((before-player.hp)*reflect)),time,'#f5d5a2',{origin:hero,tomeReflection:true});
    }
    const swinging=recentHeroStrike?.ends>time||skills.motion?.lock>time;
    const pressure=impactForce(cast.kind,damage,Math.max(itemGuard,skillGuard))*swingImpactScale(role,swinging,mob);
    poiseHitAt=time;
    player.poiseLoad+=pressure;
    const broken=player.poiseLoad>=poiseLimit(role,player.profile,skills.buff('poiseRate',time));
    const windingUp=skills.casting&&time<(skills.motion?.releaseAt??0);
    const authored=monsterConditions(cast,attackAfflictions(cast.kind));
    const stagger=authored.find(effect=>effect.type==='stagger');
    const statusRoll={sourceSpi:mob.attrs.statusSpirit,dotMultiplier:mob.attrs.dotMultiplier,source,
      controlResist:mob.localRival?player.profile.gear?.pvpControl??0:0,
      controlDuration:mob.localRival?player.profile.gear?.pvpDuration??0:0};
    for(const effect of authored){
      if(effect!==stagger)skills.afflict(effect,time,hero,damage,statusRoll);
    }
    if(broken&&player.hp){
      player.poiseLoad=0;
      const warded=Boolean(skills.rampageAt(time))||skills.afflictions.protectedBy(time).some(([kind])=>kind==='control'||kind==='steadfast'||kind==='ironBody');
      const shielded=!warded&&player.poiseShields>0;
      if(shielded){
        player.poiseShields--;
        poiseShieldsSpent++;
        notify(hero,time,'霸體護盾','#ffe0a1');
      }
      const resisted=stagger&&!shielded&&skills.afflict(stagger,time,hero,damage,statusRoll)==='immune';
      if(!warded&&!shielded&&!resisted){
        player.staggerUntil=time+280;
        skills.interrupt(time,player.staggerUntil);
        if(['quake','hammerfall','pounce'].includes(cast.kind))
          skills.displace(hero,cast.origin,time,cast.kind==='hammerfall'?1.45:1.15);
        feedback.promote(player,time);
        notify(hero,time,'失衡','#ffda91');
      }
    }
    if(player.hp&&taken&&cast.move.knockback)skills.displace(hero,cast.origin,time,cast.move.knockback);
    if(player.hp&&windingUp&&!skills.casting)message+='，施法被打斷。';
    if((time<player.staggerUntil||!skills.afflictions.can('melee',time))&&pendingStrike&&time<pendingStrike.strike.releaseAt){
      recentHeroStrike.ends=time;pendingStrike=null;player.attackLockedUntil=Math.max(time,player.staggerUntil);
    }
  }

  function stand() {
    player.resting=false;
  }

  function keepFighting(time) {
    stand();
    recoveryAfter=time+5000;
    recoveryCarry=0;
  }

  function recoverNaturally(time) {
    const readyAt=sheltered(lastHero)?recoveryUpdated:recoveryAfter;
    const active=Math.max(0,Math.min(time,readyAt)-recoveryUpdated)/1000;
    const elapsed=Math.max(0,time-Math.max(readyAt,recoveryUpdated))/1000;
    recoveryUpdated=time;
    const tomeRegen=player.profile.tomes?.combatRegen??0;
    if(active&&tomeRegen&&player.hp&&player.hp<player.maxHp){
      combatRegenCarry+=Math.min(active,1)*tomeRegen*recoveryRate()*(1-skills.afflictions.value('antiheal',time));
      const whole=Math.floor(combatRegenCarry+1e-7);
      combatRegenCarry-=whole;
      player.hp=Math.min(player.maxHp,player.hp+whole);
    }else if(!active||!player.hp||player.hp===player.maxHp)combatRegenCarry=0;
    if(!player.hp||player.hp===player.maxHp||time<readyAt){
      recoveryCarry=0;
      return;
    }
    const rate=player.resting?player.profile.restingHealthRegen:player.profile.healthRegen;
    recoveryCarry+=Math.min(elapsed,1)*rate*recoveryRate(lastHero)*(1-skills.afflictions.value('antiheal',time));
    const whole=Math.floor(recoveryCarry+1e-7);
    recoveryCarry-=whole;
    player.hp=Math.min(player.maxHp,player.hp+whole);
  }

  function rampageActors(hero,time){
    const within=point=>point&&!safe(point)&&!sheltered(point)&&distance(hero,point)<=rampageRadius;
    const targets=[];
    for(const unit of active){
      if(!unit.hp||unit.ai.returning)continue;
      const point=positionAt(unit,time);
      if(within(point))targets.push({unit,point});
    }
    for(const ally of alliesAt()){
      const {player:unit,position:point}=ally;
      if(unit&&unit!==player&&unit.hp&&!ally.escort&&within(point))targets.push({unit,point,ally});
    }
    return targets.sort((a,b)=>distance(hero,a.point)-distance(hero,b.point));
  }

  function rampageCanHit(from,target,range){
    return distance(from,target.point)<=range+(target.ally?.player?heroBodyRadius({id:target.ally.roleId}):monsterBodyRadius(target.unit))&&
      lineClear(layout,from,target.point);
  }

  function rampageImpact(form,target,attack,time){
    const {unit,point,ally}=target;
    const {variant,origin}=attack.effect;
    const power=rampageDamage(form,player.profile,variant);
    const defense=ally?unit.profile??{}:unit.attrs;
    const reduce=(amount,magic)=>{
      const armor=magic?(defense.magicArmor??defense.armor??0):(defense.armor??0);
      const fracture=ally?0:defensePenalty(type=>skills.status(unit,type,time),magic);
      return amount*(1-defenseReduction(armor,player.level,{fracture,target:ally?null:unit}));
    };
    const loss=Math.max(1,Math.round(reduce(power.physical,false)+reduce(power.magic,true)));
    const effect={style:'rampageImpact',color:form.accent,magic:true,rampage:true,heavy:true,origin};
    if(!ally){
      hurt(unit,loss,time,form.color,effect);
      if(!unit.hp)return;
      if(form.role==='taoist')skills.applyTalentStatus(unit,'fracture',time,.31,4100);
      else skills.applyTalentStatus(unit,'antiheal',time,.62,4800);
      const poison=Math.max(1,Math.round((power.magic+power.physical)*.085));
      skills.spreadTalentStatus(unit,[['poison',{value:1,damage:poison,weight:2,until:time+4000,
        style:'rampageImpact',color:form.accent,tick:(mob,amount,stamp)=>{
          if(lastHero&&!safe(lastHero)&&!safe(positionAt(mob,stamp)))hurt(mob,amount,stamp,form.accent,
            {condition:'poison',magic:true,rampage:true,style:'rampageImpact',origin});
        }}]],time);
      return;
    }
    const before=unit.hp;
    const targetRules=ally.loot?.hardRules??ally.rules??unit;
    const conduct={alignment:targetRules.alignment??0,purpleUntil:targetRules.purpleUntil??0,level:unit.level??player.level};
    const realNow=loot?.now?.()??Date.now();
    if(ally.combat?.receiveRampageDamage)ally.combat.receiveRampageDamage(loss,time,player,point);
    else unit.hp=Math.max(0,unit.hp-loss);
    const dealt=before-unit.hp;
    if(dealt<=0)return;
    impacts.push({...point,...effect,time,amount:dealt,actualAmount:dealt,confirmed:true,role:role.id});
    loot?.settlePlayerConduct?.(rules=>{
      const marked=aggression(rules,conduct,realNow,{arena:Boolean(sandbox)});
      return unit.hp?marked:playerKillPenalty({...marked,level:player.level},conduct,{arena:Boolean(sandbox)});
    });
    if(unit.hp){
      const effects=[{type:'poison',factor:.085,duration:4000},
        form.role==='taoist'?{type:'fracture',value:.31,duration:4100}:{type:'antiheal',value:.62,duration:4800}];
      for(const affliction of effects)ally.skills?.afflict(affliction,time,point,dealt,{source:{kind:'player',name:form.name}});
    }
  }

  function advanceRampage(hero,time){
    for(let i=rampageEffects.length-1;i>=0;i--)if(rampageEffects[i].ends<=time)rampageEffects.splice(i,1);
    const form=skills.rampageAt(time);
    if(!form)return;
    const targets=rampageActors(hero,time);
    const focus=targets[0]??null;
    if(focus?.ally){
      const {unit,point}=focus;
      if(rampageFocus?.unit!==unit){
        rampageTargetView={id:unit.id??'rampage-player',name:unit.name??focus.ally.name??'旅人',rank:'normal',
          level:unit.level??player.level,attrs:{hp:unit.maxHp??unit.hp},rampagePlayer:true};
      }
      Object.assign(rampageTargetView,{x:point.x,y:point.y,hp:unit.hp});
    }else rampageTargetView=focus?.unit??null;
    rampageFocus=focus;
    if(rampageAttack){
      const attack=rampageAttack,{effect}=attack;
      const target=targets.find(candidate=>candidate.unit===attack.unit);
      if(!attack.released&&time>=effect.release){
        if(!target||!rampageCanHit(hero,target,form.range)){
          rampageAttack=null;effect.ends=time;return;
        }
        attack.released=true;
        effect.origin={...hero};
        effect.aim={...target.point};
        effect.impactAt=time+(effect.projectile?Math.max(110,distance(hero,target.point)*62):0);
        effect.ends=effect.impactAt+400;
      }
      if(attack.released&&effect.projectile&&target&&time<=effect.impactAt)effect.aim={...target.point};
      if(attack.released&&time>=effect.impactAt){
        rampageAttack=null;
        if(!target)return;
        if(!effect.projectile)effect.aim={...target.point};
        const radius=form.role==='hexer'?(effect.variant===0?1.7:2.15):effect.variant===0?.78:1.3;
        effect.hit=true;
        for(const entry of targets){
          if((entry===target||distance(entry.point,effect.aim)<=radius)&&
            lineClear(layout,effect.projectile?effect.aim:hero,entry.point))rampageImpact(form,entry,attack,time);
        }
      }
      return;
    }
    if(!rampageFocus||time<nextRampageAttack||!rampageCanHit(hero,rampageFocus,form.range))return;
    const variant=rampageSequence++%2;
    const effect={role:form.role,variant,color:form.color,accent:form.accent,origin:{...hero},aim:{...rampageFocus.point},
      starts:time,release:time+form.windup,impactAt:Infinity,ends:time+form.interval,projectile:form.role==='hexer'||variant===1};
    rampageAttack={effect,unit:rampageFocus.unit,released:false};
    rampageEffects.push(effect);
    nextRampageAttack=time+form.interval;
  }

  function update(time, hero) {
    pursuitRoutes=3;
    if(player.resting&&lastHero&&distance(lastHero,hero)>.001)stand();
    if(time-poiseHitAt>=8000){
      poiseShieldsSpent=0;
      player.poiseShields=player.profile.poiseShieldMax;
    }
    if(time-poiseHitAt>1150)player.poiseLoad=Math.max(0,player.poiseLoad-Math.max(0,Math.min(500,time-recoveryUpdated))*.026);
    lastHero={...hero};
    rage.advance(time);
    const priorHp=skills.normalHealth();
    syncBoss(time);
    if(treasure&&time>=treasure.expires)removeTreasure();
    refresh(hero, time);
    resolveAttack(time);
    skills.update(time, hero);
    regionalCombat.update(hero,time);
    talents.advance(time,hero);
    if(masteryAwards.size){
      loot?.addPractice?.(role.id,masteryAwards);
      masteryAwards.clear();
    }
    if(skills.normalHealth()<priorHp){player.damageSerial++;keepFighting(time);}
    if(priorHp&&!player.hp)message='你倒下了。請返回靈魂綁定的聖殿。';
    const livingHero=player.hp>0;
    if (regeneration) {
      const fraction = Math.min(1, (time - regeneration.start) / regeneration.duration);
      const amount = Math.floor(regeneration.total * Math.max(0, fraction));
      if(livingHero){
        const before=player.hp;
        const restored=(regeneration.carry??0)+(amount-regeneration.healed)*(1-skills.afflictions.value('antiheal',time));
        const whole=Math.floor(restored+1e-7);
        player.hp=Math.min(player.maxHp,player.hp+whole);
        regeneration.carry=restored-whole;
        skillThreat('heal',hero,time,player.hp-before);
      }
      regeneration.healed = amount;
      if (!livingHero || fraction >= 1) regeneration = null;
    }
    const ancientTarget=checkAncient(hero,time);
    rememberActors(hero,time);
    advanceRampage(hero,time);
    if(ancientTarget&&ancientActor.hp&&time>=ancientActor.ready){
      const spec=ancientHero(ancientActor.heroId),saved=ancientField.read().hero;
      const level=ancientLevel(saved),special=time>=(ancientActor.skillReady??0);
      ancientActor.ready=time+1080;
      ancientActor.castAt=time;ancientActor.special=special;
      ancientActor.heading=[ancientTarget.x-ancientActor.x,ancientTarget.y-ancientActor.y];
      if(special){
        ancientActor.skillReady=time+4600;notify({...ancientTarget},time,spec.skill,'#ffe2a2');
        if(spec.role==='knight')ancientTarget.ai.taunt(ancientActor.id,time,1800);
      }
      const power=Math.round((9+level*3.6+(saved?.medal??0)*4+(saved?.armament?.power??0))*(special?spec.power:1));
      hurt(ancientTarget,power,time,'#efc873',{sourceUnit:ancientActor,origin:ancientActor,ancient:true,
        resolved:true,magic:spec.range>4,strikeType:special?'holy':'blade'});
      if(!ancientTarget.hp)ancientField.write(ancientActor.heroId,{xp:Math.max(3,ancientTarget.level),merit:1,loyalty:1});
    }
    for(const actor of actors.values())if(actor.rival&&!actor.unit.engaged&&time>=(actor.unit.skirmishAt??0)){
      const rival=actor.unit, target=active.find(unit=>unit.hp>1&&!unit.master&&!unit.localRival&&!unit.trainingDummy&&
        unit.threatTarget?.id===rival.id&&distance(unit,rival)<=2.4&&lineClear(layout,rival,unit));
      if(target){
        rival.skirmishAt=time+1500;
        hurt(target,Math.min(target.hp-1,Math.max(1,Math.round(rival.attrs.attack*.52))),time,'#d7b6a0',
          {sourceUnit:rival,origin:rival,resolved:true,magic:false});
      }
    }
    for(const unit of reinforcements)if(unit.ecologyExpires!==undefined&&(!unit.master.hp||unit.ecologyExpires<=time)){
      unit.hp=0;unit.ai.cancelCast(time);reinforcements.delete(unit);
    }
    const local = active.filter(mob => distance(mob,hero)<30||mob.active||mob.ai.returning||mob.step);
    const occupied=new Set(local.filter(mob=>mob.hp).flatMap(mob=>
      [mob,...(mob.step?[mob.step]:[])].map(tile).map(point=>pointKey(point.x,point.y))));
    const heroTile=tile(hero);
    if(!talents.offense(time).phase)occupied.add(pointKey(heroTile.x,heroTile.y));
    for(const mob of local){
      if(!sandbox&&!mob.escortBandit&&!mob.hp&&!mob.master&&mob.rank!=='boss'&&time>=mob.respawn&&
          !occupied.has(pointKey(mob.home.x,mob.home.y))){
        Object.assign(mob,mob.home,{hp:mob.attrs.hp,mp:mob.maxMp,cast:null,step:null,mpAt:time,
          motionDistance:0,nextSkill:time+900,lootLife:mob.lootLife+1,nextAction:time,renewed:false,
          poise:mob.poiseMax,poiseBrokenUntil:0});
        if(wilderness&&mob.fieldEcology&&mob.tier===MonsterTier.ELITE){
          refreshEliteAffix(mob);
          mob.poiseMax=regionBossPoise(mob)*(eliteAffixes[mob.affix]?.poise??1);
          mob.poise=mob.poiseMax;
        }
        mob.ai.reset(time);
        occupied.add(pointKey(mob.x,mob.y));
      }
      if(!mob.hp)continue;
      mob.ai.settleStep(time);
      if(mob.poiseMax&&mob.poiseBrokenUntil&&time>=mob.poiseBrokenUntil){mob.poise=mob.poiseMax;mob.poiseBrokenUntil=0;}
      if(mob.trainingDummy||mob.treasureBeast||mob.trialMechanic)continue;
      if(mob.ai.returning)continue;
      if(distance(mob,mob.home)>monsterArenaRadius){beginReturn(mob,time);continue;}
      if(!mob.active&&mob.rank!=='boss'&&mob.aggro!==false){
        const intruder=[...actors.values()].find(actor=>allowedActor(mob,actor.id,time)&&
          (actor.id!==playerId||!skills.buff('ninjaStealth',time))&&
          distance(mob,actor.point)<=Math.max(mob.attrs.alert,mob.rangedAttack?.range??0,mob.ecologyBrain==='ranged_sniper'?9:mob.ecologyBrain==='aoe_caster'?8.5:mob.ecologyBrain==='charger'?7:0)&&lineClear(layout,mob,actor.point));
        if(intruder){
          mob.ai.addThreat(intruder.id,0,time);
          rally(mob,intruder.id,time);
        }
      }
    }
    for(const mob of local){
      if(!mob.hp||mob.trainingDummy)continue;
      if(mob.treasureBeast){fleeTreasure(mob,hero,time,occupied);continue;}
      if(mob.bossMechanic==='totem')continue;
      const foe=mob.active?mob.ai.target(time,id=>allowedActor(mob,id,time)):null;
      if(mob.active&&!foe)beginReturn(mob,time);
      if(mob.ai.returning){
        if(mob.step)continue;
        if(distance(mob,mob.home)<.13){
          Object.assign(mob,mob.home,{hp:mob.attrs.hp,mp:mob.maxMp,mpAt:time,nextAction:time,nextSkill:time+900,
            renewed:false,specialIndex:0,motionDistance:0});
          mob.ai.reset(time);
        }else stepToward(mob,mob.home,time,occupied);
        continue;
      }
      mob.mp=Math.min(mob.maxMp,mob.mp+(mob.attrs.mpRegen??mob.maxMp*.025)*Math.max(0,time-mob.mpAt)/1000);
      mob.mpAt=time;
      if(!mob.active){
        if(mob.step||distance(mob,hero)>18)continue;
        const goal=mob.ai.patrol(time,random,point=>lineClear(layout,mob,point,(x,y)=>
          !safe({x,y})&&!gates.has(pointKey(x,y))&&distance(mob.home,{x,y})<=patrolRadius+.5));
        if(goal&&!stepToward(mob,goal,time,occupied))mob.ai.finishPatrol(time,random);
        continue;
      }
      updateBossPhase(mob,time,occupied);
      updateCultureEncounter(mob,foe.point,time,occupied);
      supportMonsters(mob,local,time,occupied,foe);
      retimeStep(mob,time);
      if(!resolveMonsterCast(mob,time)&&mob.hp&&foe.unit.hp&&
        (foe.id!==playerId||immovableMonster(mob)||!skills.buff('ninjaStealth',time)))chooseMonsterMove(mob,foe.point,time,occupied);
    }
    updateHazards(time);
    if(!player.hp)rage.clear();
    else if(rage.value===rageRules.max&&!rage.active(time)&&autoRage())awaken(hero,time);
    while(talentEvents.length&&talentEvents[0].time<time-1200)talentEvents.shift();
    if(active.some(mob=>mob.master&&!mob.hp))active=active.filter(mob=>!mob.master||mob.hp);
    recoverNaturally(time);
    while (casts.length && casts[0].ends < time - 950) casts.shift();
    while (impacts.length && impacts[0].time < time - 820) impacts.shift();
  }

  function nearest(hero, range = 9) {
    return active.reduce((best, mob) => mob.hp && !mob.ai.returning && distance(mob, hero) < (best ? distance(best, hero) : range) ? mob : best, null);
  }

  const attackRange=()=>isCloseCombat(role)?1.42:role.range+(role.range>=5?player.profile.tomes?.range??0:0)+skills.rangedReach();

  function canAttackFrom(hero, mob) {
    return allowHostileTarget(mob) && !mob.ai.returning && !safe(hero) && !safe(mob) && distance(hero, mob) <= attackRange()+monsterBodyRadius(mob) && lineClear(layout, hero, mob);
  }

  function nearestBoss(hero,time,range,permit=()=>true) {
    return [...new Set([...Object.values(bossActors),...active.filter(mob=>mob.rank==='boss')])].filter(mob=>mob?.hp&&permit(mob)&&distance(positionAt(mob,time),hero)<=range)
      .sort((a,b)=>distance(a,hero)-distance(b,hero))[0]??null;
  }

  function huntTarget(hero,time,permits,anchor,radius) {
    let target=null, closest=Infinity;
    function consider(units) {
      for(const mob of units) {
        if(!mob.hp || !permits(mob))continue;
        const point=positionAt(mob,time), gap=distance(point,hero);
        if(gap<closest&&!safe(point)){
          target=mob;closest=gap;
        }
      }
    }
    // Navigation can select a target before the first update after a zone transition.
    if(!previousChunk)refresh(hero,time);
    if(skills.rampageAt(time))return rampageActors(hero,time)[0]?.unit??null;
    consider(active);
    if(!usesChunks)return target;
    const size=monsterChunkSize;
    function gapToChunk(point,{x,y}) {
      const dx=Math.max(x*size-point.x,0,point.x-(x+1)*size);
      const dy=Math.max(y*size-point.y,0,point.y-(y+1)*size);
      return Math.hypot(dx,dy);
    }
    const bounds=huntChunks.filter(chunk=>gapToChunk(anchor,chunk)<=radius)
      .map(chunk=>({...chunk,gap:gapToChunk(hero,chunk)})).sort((a,b)=>a.gap-b.gap);
    for(const chunk of bounds) {
      if(chunk.gap>=closest)break;
      consider(getChunk(chunk.x,chunk.y,time));
    }
    return target;
  }

  function attack(hero, time, requested) {
    if(skills.rampageAt(time))return null;
    if(overloaded()){message='背包超重，無法攻擊。';return null;}
    if (!player.hp || time < player.staggerUntil || time < player.attackReady || skills.casting || time < (skills.motion?.lock ?? 0)) return null;
    if(!skills.afflictions.can('melee',time)){message='受到控制，暫時無法普攻。';return null;}
    if (safe(hero)) { message = '這裡是安全區，請到野外迎戰。'; return null; }
    const mob = requested ?? (selected?.hp && distance(selected, hero) <= Math.max(12,attackRange()+1) ? selected : nearest(hero, Math.max(9, attackRange()+2.2)));
    if (!mob) { message = '附近沒有可攻擊的怪物。'; return null; }
    selected = mob;
    const struck = positionAt(mob, time);
    if (!canAttackFrom(hero,{...mob,x:struck.x,y:struck.y})) {
      message = '移到 ' + mob.name + ' 的 ' + attackRange().toFixed(2) + ' 格射程內，並保持視線暢通。';
      return mob;
    }
    keepFighting(time);
    const base=attackRate(player.profile), talent=talents.offense(time);
    const rate=(attackRate(player.profile,skills.speedStages(time))+skills.buff('haste',time))*
      (1+skills.buff('chakraSpeed',time)+skills.buff('chakraFlow',time)+skills.buff('alchemyHaste',time)+skills.buff('seraphHaste',time)+skills.buff('knightTempo',time))*
      (1+talent.attack)*(1+(regionalBoon(time)?.speed??0))*conditionSpeed(skills.afflictions.value('attackSpeed',time));
    const haste=rate-base;
    const side=nextBasicSide(time);
    recentHeroStrike=buildBasicStrike(role,player.profile,hero,struck,time,haste,side,role.id==='alchemist'&&rage.active(time));
    recentHeroStrike.stealth=talents.stealth(time);
    recentHeroStrike.enchantGlow=player.profile.gear?.glow;
    const baseRecovery=role.cooldown??450;
    const recovery=role.id!=='jester'&&!mob.localRival&&!mob.trainingDummy?630+.6*baseRecovery:baseRecovery;
    player.attackReady=Math.max(time+recovery/rate,recentHeroStrike.ends);
    player.attackLockedUntil=recentHeroStrike.ends;
    pendingStrike={mob,strike:recentHeroStrike};
    return null;
  }

  function nextBasicSide(time){
    return role.id==='samurai'?nextSamuraiComboStep(recentHeroStrike,time)-1:basicSequence++%basicChainLength(role.id);
  }

  function resolveAttack(time) {
    if(!pendingStrike||time<(pendingStrike.nextHit??pendingStrike.strike.hitAt))return;
    const {mob,strike,nextHit,pylon}=pendingStrike;
    if(pylon){pendingStrike=null;if(player.hp)regionalCombat.discharge(mob,time,true);return;}
    const followup=Boolean(strike.followHit&&nextHit);
    pendingStrike=strike.followHit&&!followup?{mob,strike,nextHit:strike.followHit}:null;
    if(!mob.hp||!player.hp||overloaded())return;
    const position=positionAt(mob,time);
    const allowed=(strike.automail?automailRange:attackRange())+(strike.flight?.9:.36)+monsterBodyRadius(mob);
    const attackName=strike.name??(strike.automail?'機械鎧・鋼刃連斬':role.attack);
    if(safe(position)||distance(strike.origin,position)>allowed||!lineClear(layout,strike.origin,position)){
      message=attackName+'未命中。';
      return;
    }
    const physical=player.profile.attackType!=='magic'||role.id==='alchemist';
    const accuracy=skills.afflictions.value('accuracy',time),evasion=skills.status(mob,'evasion',time);
    if(!(role.id==='knight'&&skills.knightBound(mob,time))&&(physical||accuracy||suppressedLevelGap(player.level,mob))&&
      random()>=heroHitChance(player.profile,mob,physical,strike.automail||role.distance==='近距離',{accuracy,evasion})){
      notify(position,time,'未命中','#d0d1c9');
      message=attackName+'未命中。';
      return;
    }
    const power=(1+skills.buff('power',time))*(1-skills.afflictions.value('weaken',time))*lowHealthMultiplier(role,player)-1;
    const magicDamage=player.profile.attackType==='magic'&&!strike.automail;
    const defense=magicDamage?(mob.attrs.magicArmor??mob.attrs.armor):mob.attrs.armor;
    const defenseFactor=1-mythicDefenseBypass(player.profile.gear,mob,monsterTier(mob)!==MonsterTier.NORMAL);
    const critDamage=skills.buff('critDamage',time)+talents.targetCritical(mob)+(talents.rangedCritical(strike.origin,position)?.35:0);
    const {loss:base,critical,magic}=basicDamage(player.profile,defense,{crit:skills.buff('crit',time)+talents.offense(time).critical+regionalCrit()+skills.magicFieldCrit(lastHero??strike.origin,time)+talents.spellTargetCritical(mob,time),throwing:role.id==='alchemist',
      physical:strike.automail,basePower:strike.automail?player.profile.thrownPower??player.profile.physicalPower??player.profile.power:player.profile.power,
      fracture:defensePenalty(type=>skills.status(mob,type,time),magicDamage),exposed:skills.status(mob,'exposed',time),power,random,target:mob,defenseFactor,critDamage});
    const bonus=tomeDamageBonus(player.profile.tomes,{basic:true,
      marked:Boolean(skills.status(mob,'exposed',time)||skills.status(mob,'fracture',time)),
      distance:distance(strike.origin,position),hpRatio:player.hp/player.maxHp});
    const hitWeight=basicStrikeWeight(strike,followup);
    const automailBonus=strike.automail?1+(player.profile.passives?.automailDamage??0):1;
    const loss=Math.round(base*bonus*(1+(player.profile.gear?.basicDamage??0)+(player.profile.passives?.basicDamage??0))*hitWeight*automailBonus);
    const color=critical?'#fff2a2':role.color;
    const critFactor=critical?attackCritMultiplier(player.profile,magic&&role.id!=='alchemist')+critDamage:1;
    const earned=hurt(mob,loss,time,color,{basic:true,critical,critFactor,stealth:strike.stealth,magic,origin:strike.origin,
      strikeType:followup&&!strike.automail&&!strike.comboStep?'blade':strike.strikeType,basicCombo:strike.side,comboStep:strike.comboStep,role:role.id,
      alchemyCast:role.id==='alchemist'?strike:null,archerCast:role.id==='archer'?strike:null,ranged:role.id==='archer',index:strike.automail||strike.comboStep===3?Number(followup):undefined,total:strike.automail||strike.comboStep===3?2:undefined,
      actionStart:strike.time,actor:!strike.flight,heavy:strike.comboStep===4||basicChainLength(role.id)===3&&strike.side===2});
    if(!earned)message=mob.hp?attackName+(critical?'爆擊 ':'命中 ')+mob.name+'，造成 '+loss+' 傷害':
      attackName+'擊倒 '+mob.name;
  }

  function yieldBasicAttack(time){
    if(pendingStrike&&time<pendingStrike.strike.releaseAt)pendingStrike=null;
    if(recentHeroStrike?.ends>time&&(!pendingStrike||!recentHeroStrike.flight))recentHeroStrike.ends=time;
    player.attackLockedUntil=Math.min(player.attackLockedUntil??0,time);
  }

  function hurt(mob, loss, time, color, effect={}) {
    if(!mob.hp||mob.ai.returning||(!effect.rampage&&!allowHostileTarget(mob)))return;
    if(effect.rampage&&(safe(positionAt(mob,time))||!lastHero||safe(lastHero)))return;
    if(effect.ancient&&!ancientCanFight(mob))return;
    if(mob.localRival&&(sheltered(lastHero)||sheltered(positionAt(mob,time))))return;
    if(!mob.treasureBeast&&distance(positionAt(mob,time),mob.home)>monsterArenaRadius){beginReturn(mob,time);return;}
    const struck=positionAt(mob,time),hitPoint={x:struck.x,y:struck.y};
    if(effect.sourceUnit&&(effect.ancient||skills.summons.includes(effect.sourceUnit))&&!effect.condition){
      const unit=effect.sourceUnit,blessing=activeCompanionBoon(unit,time);
      loss*=(1+skills.companionAura(unit,lastHero))*(1+(blessing?.power??0));
      if(blessing?.crit&&!effect.critical&&random()<blessing.crit){
        loss*=1.55;
        effect={...effect,critical:true,critFactor:1.55};
      }
    }
    if(!effect.rampage&&!effect.regionalEffect)({effect,loss}=talents.beforeHit(mob,loss,effect,hitPoint,time,lastHero));
    if(effect.condition){
      const racial=conditionRaceMultiplier(mob,effect.condition);
      if(!racial)return;
      if(effect.condition==='bleed')loss*=racial;
    }
    const derived=Boolean(effect.proc&&effect.scaled);
    const attackerLevel=effect.sourceUnit?.level??effect.sourceUnit?.profile?.level??(effect.resolved?null:player.level);
    const suppression=attackerLevel==null?0:suppressedLevelGap(attackerLevel,mob);
    if(effect.condition||effect.proc&&!derived||effect.sourceUnit&&!effect.resolved){
      const magic=effect.condition?effect.condition!=='bleed':effect.magic;
      const defense=magic?mob.attrs.magicArmor??mob.attrs.armor:mob.attrs.armor;
      const reduction=defenseReduction(defense,player.level,{fracture:defensePenalty(type=>skills.status(mob,type,time),magic),
        armorBreak:magic?0:player.profile.armorBreak,penetration:magic?player.profile.tomes?.magicPenetration:0,target:mob});
      const retained=effect.condition&&immovableMonster(mob)?Math.max(.55,1-reduction):1-reduction;
      loss*=retained*(1+skills.status(mob,'exposed',time));
    }
    const fieldHit=!effect.rampage&&!derived&&!mob.localRival&&!mob.trainingDummy&&!effect.resolved&&!effect.tomeReflection&&!effect.execute;
    if(fieldHit)
      loss*=fieldDamageScale(mob,effect.basic);
    keepFighting(time);
    const externalHit=effect.resolved&&effect.sourceUnit;
    if(mob.localRival&&!externalHit&&!mob.engaged){
      mob.engaged=true;
      loot?.settlePlayerConduct?.(rules=>aggression(rules,mob,loot.now()));
    }
    const research=externalHit?effect.sourceUnit.profile?.research:player.profile.research;
    const gearBonus=externalHit?effect.sourceUnit.profile?.gear:player.profile.gear;
    const advanced=!mob.localRival&&monsterTier(mob)!==MonsterTier.NORMAL;
    if(!externalHit&&!effect.condition&&!effect.sourceUnit&&!effect.tomeReflection&&!effect.proc&&
      (!effect.magic||mob.race&&!effect.skillId)){
      const gear=loot?.gear?.(role.id), material=weaponMonsterBonus(gear,role.id,region,mob);
      const arrowBonus=weaponMonsterBonus(gear,role.id,region,mob,true);
      const silver=arrowBonus>material&&role.id==='archer'&&effect.ranged!==false&&loot?.spendSilverArrow?.();
      loss=Math.round(loss*(1+(silver?arrowBonus:material)));
    }
    if(mob.localRival&&!externalHit&&!effect.proc){
      loss*=1+pvpRetaliation(gearBonus,player,time);
      loss+=(player.profile.power+player.profile.spellPower)*.5*(gearBonus?.pvpTrueDamage??0)/(effect.total??1);
    }
    if(!derived)loss*=researchDamage(research,mob)*(advanced?1+(gearBonus?.bossDamage??0):1);
    if(advanced&&!externalHit&&!effect.sourceUnit&&!effect.proc){
      if(effect.condition==='bleed')loss*=1+(gearBonus?.samuraiBleedDamage??0);
      else if(!effect.condition&&(effect.basic||(effect.total>1&&effect.skillId?.startsWith('samurai-atk-'))))
        loss*=1+(gearBonus?.samuraiComboDamage??0);
    }
    if(fieldHit)loss=limitSameLevelBurst(loss,mob,player.level,effect.basic);
    if(!externalHit&&!effect.sourceUnit&&!effect.tomeReflection){
      if(rage.active(time)&&!derived)loss*=1+rageDamageBonus(role.id);
      if(effect.condition)loss*=talents.dotBonus(mob,time,effect.condition);
    }
    if(!derived&&!effect.regionalEffect){
      if(effect.condition)loss*=anomaly()?.dot??1;
      else if(effect.skillId||effect.magic===false)loss*=anomaly()?.damage??1;
    }
    if(wilderness&&!mob.localRival&&!mob.trainingDummy&&!derived)loss*=1+(loot?.huntProgress?.(region.id)?.blockBonus??0);
    if(effect.critical&&!derived&&gearBonus?.conditionCriticalDamage&&skills.supportMarks(mob,time).length)
      loss*=1+gearBonus.conditionCriticalDamage/Math.max(1,effect.critFactor??1);
    if(!derived&&mob.rank==='boss'&&mob.poiseBrokenUntil>time)loss*=poiseBreakDamage;
    if(!derived&&!externalHit)loss*=1+(player.profile.guild?.damage??0);
    loss=guardedDamage(mob,loss,effect,hitPoint,time);
    if(!effect.condition&&mob.supportShieldUntil>time&&mob.supportShield>0){
      const absorbed=Math.min(loss,mob.supportShield);mob.supportShield-=absorbed;loss-=absorbed;
      if(loss<=0){notify(hitPoint,time,'護盾吸收','#99edb9');return;}
    }
    const damageScale=suppressedDamage(suppression);
    const finalScale=derived?Math.min(1,damageScale/(effect.inheritedDamageScale??1)):damageScale;
    loss=effect.execute&&!suppression?mob.hp:Math.max(1,Math.round(loss*finalScale));
    if(mob.solarShield>0){
      const absorbed=Math.min(mob.solarShield,Math.floor(loss*.75));
      mob.solarShield-=absorbed;loss-=absorbed;
      if(!mob.solarShield)notify(hitPoint,time,mob.trialMechanic?'試煉護盾破碎':'黑曜護盾破碎','#ffdd9b');
    }
    const actualAmount=Math.min(mob.hp,loss);
    if(actualAmount>0&&effect.skillId&&!effect.condition&&!effect.resolved&&!effect.proc){
      if(!effect.sourceUnit)practiceHit(effect.skillId,mob);
      else if(effect.sourceUnit.mastery&&!effect.sourceUnit.mastery.used)
        effect.sourceUnit.mastery.used=practiceHit(effect.skillId,mob);
    }
    if(telemetry&&!externalHit)telemetry.outgoing(time,actualAmount,effect.condition?'dot':effect.sourceUnit?'summon':
      effect.skillId||effect.tomeReflection||effect.proc?'skill':'basic',effect.skillId,mob);
    recordThreat(mob,effect.sourceUnit??player,actualAmount,time);
    recordContribution(mob,effect.sourceUnit??player,'damage',actualAmount,actualAmount>=mob.hp);
    mob.hp = Math.max(0, mob.hp - loss);
    if(lastHero&&actualAmount>0&&effect.condition&&!externalHit&&gearBonus?.dotRestore&&player.hp&&time>=nextSetLeech){
      nextSetLeech=time+1000;
      skills.recoverTomeHealth(lastHero,time,Math.ceil(player.maxHp*gearBonus.dotRestore));
      skills.restoreTomeMana(lastHero,time,Math.ceil(skills.maxMp*gearBonus.dotRestore));
    }
    const heavy=effect.heavy||effect.critical||effect.strikeType==='hammer'||effect.strikeType==='earth';
    const bossBonus=talents.bossPoise(mob,effect);
    if(mob.hp&&mob.poise>0&&(heavy||effect.armorBreak||bossBonus||effect.bonusPoise||effect.poiseRate)){
      const poiseLoss=(heavy?22:0)+(effect.armorBreak?30:0)+(effect.bonusPoise??0)+Math.min(38,Math.floor(actualAmount*.10));
      const boss=mob.rank==='boss';
      damageMonsterPoise(mob,poiseLoss*(1+(boss?gearBonus?.bossPoise??0:0)+bossBonus)*(1+(effect.poiseRate??0))*(1+(externalHit?0:player.profile.guild?.poise??0)),time);
    }
    mob.lastHit = time;
    const pveDrain=advanced?gearBonus?.bossLifeSteal??0:0;
    const lifeSteal=(effect.magic===false?player.profile.tomes?.lifeSteal??0:0)+pveDrain;
    if(advanced&&!effect.condition&&!effect.sourceUnit&&!effect.proc&&lastHero&&gearBonus?.bossManaLeech)
      skills.restoreTomeMana(lastHero,time,actualAmount*gearBonus.bossManaLeech);
    if(lifeSteal&&!effect.condition&&!effect.sourceUnit&&!effect.proc&&lastHero&&player.hp<player.maxHp){
      lifeStealCarry+=actualAmount*lifeSteal*bossLifeStealFactor(mob)*(anomaly()?.leech??1);
      const restored=Math.floor(lifeStealCarry);
      lifeStealCarry-=restored;
      if(restored)skills.recoverTomeHealth(lastHero,time,restored);
    }else if(!lifeSteal||player.hp===player.maxHp)lifeStealCarry=0;
    const dx=effect.origin?hitPoint.x-effect.origin.x:0,dy=effect.origin?hitPoint.y-effect.origin.y:0;
    const screenX=dx+dy,screenY=(dy-dx)*.5, length=Math.hypot(screenX,screenY)||1;
    const presentation=strikeContact(effect.strikeType,{role:role.id,...effect});
    mob.recoil={x:screenX/length,y:screenY/length,intensity:presentation?.intensity??.75,hold:presentation?.stop??0};
    if(presentation?.stop)latestContact={...presentation,time,actionStart:effect.actionStart};
    const scale=tierConfig(mob).size;
    const impact={...hitPoint,time,amount:loss,actualAmount,color,confirmed:true,family:mob.family,role:role.id,
      height:Math.round(mob.rank==='boss'?60*scale:30*scale),...effect,presentation};
    feedback.hit(mob,impact);impacts.push(impact);
    if(!effect.rampage&&!effect.regionalEffect)talents.onHit(mob,actualAmount,{...effect,heavy},hitPoint,time,lastHero);
    if (!mob.hp) {
      if(!externalHit&&!effect.sourceUnit)talents.death(mob,hitPoint,time,lastHero);
      fallen.push({...mob,...hitPoint,step:null,cast:null,deathAt:time});
      if(fallen.length>64)fallen.shift();
      mob.ai.cancelCast(time);
      mob.ai.reset(time);
      mob.step=null;
      skills.clearEnemyStatuses(mob);
      if(mob.regionEvent){
        loot?.drop(mob,region.id,hitPoint,role.id,0,player.level,(from,to)=>canStep(layout,from.x,from.y,to.x,to.y),false,region);
        entry=entry.filter(unit=>unit!==mob);active=active.filter(unit=>unit!==mob);previousChunk='';
        if(selected===mob)selected=null;
        message='擊倒 '+mob.name+'。';return true;
      }
      if(mob.treasureBeast){
        loot?.drop(mob,region.id,hitPoint,role.id,0,player.level,(from,to)=>canStep(layout,from.x,from.y,to.x,to.y),false,region);
        removeTreasure();message='擊倒潮紋秘寶獸！';return true;
      }
      if(mob.localRival){
        loot?.settlePlayerConduct?.(rules=>playerKillPenalty({...rules,level:player.level},mob));
        entry=entry.filter(unit=>unit!==mob);
        if(selected===mob)selected=null;
        message='本機交鋒結束 · 正義值 '+(loot?.hardRules?.alignment??0);
        return false;
      }
      if(mob.master){
        reinforcements.delete(mob);
        const boss=mob.master;
        if(mob.bossMechanic==='illusion')damageMonsterPoise(boss,boss.poiseMax*.50,time);
        if(mob.bossMechanic==='totem'){
          boss.totem=null;
          damageMonsterPoise(boss,boss.poise,time);
          boss.poiseBrokenUntil=time+poiseBreakMs;
          notify(hitPoint,time,'圖騰粉碎 · 首領破韌','#ffd980');
        }
        return false;
      }
      if(mob.affix==='molten'){
        clearBossEffects(mob,time);
        if(mob.ecologyBrain!=='exploder')moltenHazard(mob,hitPoint,time,true);
      }
      if(mob.escortBandit)return false;
      if(mob.behavior||mob.cultureEncounter)clearBossEffects(mob,time);
      beginEcologyExplosion(mob,hitPoint,time);
      if (mob.rank === 'boss') {
        const defeated=mob.coreSlot?registry?.defeatCore(mob.coreSlot,mob.home):mob.rovingId?
          registry?.defeatRoving(mob.rovingId,region.id,mob.seed,mob.home):registry?.defeat(region.id,mob.seed,mob.home);
        syncBoss(time, true);
        if(registry && !defeated) return false;
      } else {
        const wait=tierConfig(mob).respawnMs;
        mob.respawn=time+wait;
        if(mob.ecologyElite)zoneManager?.defeatElite(mob.ecologyElite,loot?.now?.()??Date.now(),wait);
      }
      if(sandbox)return false;
      const blessed=loot?.recordAdventureKill?.(mob,region)??false;
      loot?.drop(mob,region.id,hitPoint,role.id,0,player.level,(from,to)=>
        !gates.has(pointKey(to.x,to.y))&&canStep(layout,from.x,from.y,to.x,to.y),blessed,region,(anomaly()?.loot??1)*(mob.affix?1.5:1));
      regionalCombat.onKill(mob,hitPoint,time);
      if(mob.contributions){
        const receipt=region.id+'-'+mob.id+'-'+(mob.coreSlot?.generation??0)+'-'+mob.seed;
        worldSettlement=mob.contributions.ranking().map(row=>{
          const sink=row.id===participantId?loot:contributorSinks.get(row.id);
          const result=sink?.awardWorldChest?.(receipt,row.chest,mob.level,{guildCredit:true});
          return {...row,receipt,level:mob.level,delivered:result?.status==='success'||result?.status==='already'};
        });
        onWorldSettlement(mob,worldSettlement);
        contributorSinks.clear();
        if(!worldSettlement.some(row=>row.id===participantId))return false;
      }
      loot?.recordBountyKill?.(mob,region.id);
      const localXp=wilderness?loot?.huntProgress?.(region.id)?.dropBonus??0:0;
      const revenge=!externalHit&&mob.nemesis?loot?.claimNemesis?.(region.id,mob):null;
      if(revenge?.status==='success'){
        mob.nemesis=false;
        notify(hitPoint,time,'復仇雪恥！經驗 ×2 · 強化粉末 ×'+revenge.dust,'#ff9b8c');
      }
      const earned=progression.award(role,mob,blessed,(1+localXp)*(1+(anomaly()?.xp??0))*(1+(player.profile.guild?.xp??0))*(revenge?.status==='success'?2:1)-1);
      tryTreasure(mob,time);
      if(earned.levels){
        refreshProfile('level');
        onLevel();
      }else player.profile=skills.formProfile(roleProfile());
      if(earned.xp){
        notify(hitPoint,time,'+'+earned.xp+' XP','#dbf3a2');
        message='擊倒 '+mob.name+'，經驗 +'+earned.xp+
          (earned.levels?'，升至 Lv.'+player.level+'，獲得 '+earned.levels*pointsPerLevel+' AP。':'。');
      }
      return earned.xp>0;
    }
  }

  function seconds(record) {
    return record?.readyAt ? Math.max(0, Math.ceil((record.readyAt - registry.time()) / 1000)) : 0;
  }

  return {
    player, targets: population.targets, casts, hazards, impacts, feedback, skills, update,forecastPlayerHit,
    threatView(mob){
      const target=mob?.threatTarget;
      if(!target)return null;
      const mine=mob.ai.threatTable.get(playerId)??0;
      return {name:target.name??'旅人',ratio:mine/Math.max(1,target.value),locked:target.id===playerId,taunted:target.taunted};
    },
    protectArrival(time){
      player.arrivalProtectedUntil=time+2000;
      player.immuneUntil=Math.max(player.immuneUntil,player.arrivalProtectedUntil);
    },
    regionalEvents:regionalCombat,
    interactRegional(prop,hero,time){
      if(!player.hp||skills.rampageAt(time))return {status:'blocked'};
      return regionalCombat.interact(prop,hero,time,target=>{
        if(overloaded()||skills.casting||!skills.afflictions.can('melee',time)||time<Math.max(player.attackReady,player.staggerUntil,skills.motion?.lock??0))return 'busy';
        recentHeroStrike=buildBasicStrike(role,player.profile,hero,target,time,0,nextBasicSide(time));
        pendingStrike={mob:target,strike:recentHeroStrike,pylon:true};
        player.attackReady=player.attackLockedUntil=recentHeroStrike.ends;
        return 'success';
      });
    },
    talentEvents,awaken,rageView:time=>rage.view(time,role.id),battleTempo(time){
      const tempo=talents.offense(time);
      return {...tempo,move:tempo.move+(regionalBoon(time)?.speed??0)+skills.buff('speed',time)+skills.buff('chakraSpeed',time)+skills.buff('chakraFlow',time)+skills.buff('alchemyHaste',time)+skills.buff('seraphHaste',time)+skills.buff('knightTempo',time)};
    },
    inCombat(time,point){
      return time<recoveryAfter||(skills.motion?.lock??0)>time||recentHeroStrike?.ends>time||
        active.some(mob=>mob.hp&&mob.active&&!mob.ai?.returning&&distance(positionAt(mob,time),point)<8);
    },
    get ancientActor(){return ancientActor?.visible&&ancientActor.hp?ancientActor:null;},
    get ancientWaiting(){return Boolean(ancientActor?.waiting);},
    inviteLocalRival(hero,time){
      if(sandbox||!player.hp||safe(hero)||(!region.core||region.id==='core-harbor')||entry.some(unit=>unit.localRival&&unit.hp))return false;
      const neighbors=[[2,0],[0,2],[-2,0],[0,-2],[2,1],[1,2]];
      const at=neighbors.map(([x,y])=>({x:Math.round(hero.x)+x,y:Math.round(hero.y)+y}))
        .find(point=>!safe(point)&&!layout.getCell(point.x,point.y).blocked&&lineClear(layout,hero,point)&&
          !active.some(unit=>unit.hp&&distance(unit,point)<1));
      if(!at)return false;
      const mob=load({...at,id:'local-rival-'+Math.floor(time),name:'白名旅人・本機模擬',family:'sentinel',rank:'normal',
        level:player.level,alignment:0,aggro:false,localRival:true,
        attrs:monsterAttributes('sentinel',player.level,'normal',{fieldTuning:false})},time);
      entry.push(mob);previousChunk='';refresh(hero,time);selected=mob;
      return true;
    },
    startCarriageAmbush(specs,escort,hero,time){
      if(!escort?.escort||!escort.player?.id||escortEnemies.size)return false;
      for(const spec of specs){
        const mob=load(spec,time);
        escortEnemies.add(mob);
        mob.ai.addThreat(escort.player.id,Math.max(8,spec.level*2));
        mob.nextAction=time+500;mob.nextSkill=time+1500;
      }
      previousChunk='';refresh(hero,time);
      selected=[...escortEnemies].sort((a,b)=>distance(a,hero)-distance(b,hero))[0]??null;
      return Boolean(selected);
    },
    observeCarriageTravel(hero,time){syncBoss(time);refresh(hero,time);},
    get escortRemaining(){return [...escortEnemies].filter(mob=>mob.hp>0).length;},
    clearCarriageAmbush(time){
      for(const mob of escortEnemies){
        mob.hp=0;mob.ai.cancelCast(time);skills.clearEnemyStatuses(mob);
      }
      for(const list of [casts,hazards])for(let i=list.length-1;i>=0;i--)if(escortEnemies.has(list[i].mob))list.splice(i,1);
      active=active.filter(mob=>!escortEnemies.has(mob));
      if(escortEnemies.has(selected))selected=null;
      escortEnemies.clear();
    },
    replaceTestTargets(specs,hero,time){
      if(!sandbox)return false;
      for(const mob of active)skills.clearEnemyStatuses(mob);
      skills.cancelRole();
      casts.length=hazards.length=impacts.length=0;
      reinforcements.clear();active=[];chunks.clear();previousChunk='';selected=null;
      recentHeroStrike=pendingStrike=latestContact=null;player.attackLockedUntil=0;
      entry=specs.map(spec=>load(spec,time));refresh(hero,time);
      return true;
    }, nearest, attack, canAttackFrom, huntTarget, nearestBoss,
    castSkill(slot,hero,time,auto,aimPoint) {
      const result=skills.cast(slot,hero,time,auto,aimPoint);
      if(!result.error){
        if(auto?.interrupt)yieldBasicAttack(time);
        stand();
      }
      if(result.unit) selected=result.unit;
      if(!auto || !result.error) message=result.error ?? '施放 ' + result.spec.name;
      return result;
    },
    yieldToDodge(time){
      skills.yieldAction(time);
      yieldBasicAttack(time);
    },
    toggleRest(time) {
      if(player.resting){stand();message='已起身。';return true;}
      if(!player.hp||time<recoveryAfter||time<(skills.motion?.lock??0)||!skills.afflictions.can('move',time)){
        message='脫離戰鬥並站穩後才可坐下。';
        return false;
      }
      player.resting=true;
      recoveryUpdated=time;
      message='坐下休息，生命回復加快。';
      return true;
    },
    stand,
    get units(){return active;},
    fallenMonsters(time){
      for(let i=fallen.length-1;i>=0;i--){
        const lifetime=fallen[i].ecologyBrain==='exploder'?ecologyTimings.burst+120:monsterDeathMs;
        if(time-fallen[i].deathAt>=lifetime)fallen.splice(i,1);
      }
      return fallen;
    },
    get loadedChunks(){return chunks.size;},
    rampageEffects,
    rampageAim(hero,time){
      const form=skills.rampageAt(time);
      if(!form||!rampageFocus)return null;
      return {unit:rampageFocus.unit,point:rampageFocus.point,reach:form.range,
        move:!rampageCanHit(hero,rampageFocus,form.range)&&(!rampageAttack||rampageAttack.released)};
    },
    receiveRampageDamage(loss,time,source,point){
      if(!player.hp||safe(point)||sheltered(point)||player.arrivalProtectedUntil>time||player.immuneUntil>time)return 0;
      const amount=takePlayerDamage(loss,time,0,{kind:'player',name:source?.name??'反噬暴走旅人'});
      if(amount){player.damageSerial++;keepFighting(time);}
      return amount;
    },
    get teammates(){return alliesAt().filter(ally=>ally.player?.hp&&ally.position).map(ally=>ally.position);},
    canPvPAt(from,to){return Boolean(zoneManager?.canPvP(layout,from,to)&&lineClear(layout,from,to));},
    aggroTarget,
    allyHit(source,mob,loss,time,effect={}){
      const actor=actors.get(actorId(source));
      if(!actor||actor.unit!==source||actor.pet||source===player||!source.hp||!active.includes(mob)||!Number.isFinite(loss)||loss<=0)return;
      return hurt(mob,loss,time,effect.color??'#e8c49d',{...effect,origin:actor.point,sourceUnit:source,resolved:true});
    },
    allyHealed(source,amount,time,recipient=player){
      const actor=actors.get(actorId(source));
      if(actor?.unit===source&&source!==player&&!actor.pet&&source.hp&&Number.isFinite(amount)&&amount>0)
        recordHealing(source,actor.point,amount,time,recipient);
    },
    get bossTarget() { return bossActors.small?.hp ? bossActors.small.approach : null; },
    get bossEngaged() { return !!bossActors.small?.active; },
    get bossSeconds() { return seconds(bossRecords.small); },
    get grandTarget() { return bossActors.grand?.hp ? bossActors.grand.approach : null; },
    get grandEngaged() { return !!bossActors.grand?.active; },
    get grandSeconds() { return seconds(bossRecords.grand); },
    get bossRoster(){return Object.entries(bossRecords).flatMap(([key,record])=>{
      if(!record)return [];
      const mob=bossActors[key];
      const tier=record.name?record.tier:monsterTier({bossTier:key});
      return [{tier,name:record.name??mob?.name??MonsterTierConfig[tier].label,point:mob?.home??record.previous,hp:mob?.hp??0,seconds:seconds(record)}];
    });},
    get worldSettlement(){return worldSettlement.slice();},
    get worldTarget() { return bossActors.world?.hp ? bossActors.world.approach : null; },
    get worldEngaged() { return !!bossActors.world?.active; },
    get worldSeconds() { return seconds(bossRecords.world); },
    get selected() {
      const target=rampageActive?rampageTargetView:selected;
      return target?.hp&&(!rampageActive||rampageFocus?.unit.hp)?target:null;
    },
    get status() { return message; },
    get heroStrike() { return recentHeroStrike; },
    get heroContact() { return latestContact; },
    select(mob) { selected = mob; },
    setRole(next) {
      if (role === next) return;
      skills.endRampage();
      stand();
      recoveryCarry=0;
      player.poiseLoad=0;player.staggerUntil=0;
      role = next;
      rage.clear();talents.clear();talentEvents.length=0;
      skills.cancelRole();
      refreshProfile('role');
      recentHeroStrike = pendingStrike = latestContact = null;
      player.attackLockedUntil=0;
    },
    refreshStats() {refreshProfile('stats');},
    wildlifeAt(time){return [...entry,...Object.values(bossActors).filter(Boolean)].filter(mob=>mob.hp||mob.respawn&&mob.respawn<=time);},
    enterFromBorder(previous,at,time){
      const state=previous.player;
      refreshProfile('stats');
      for(const key of ['poiseLoad','poiseShields','staggerUntil','damageSerial','immuneUntil','arrivalProtectedUntil',
        'wardUntil','wardReduction','rollReady','attackReady','attackLockedUntil','prayerReady','supplyReady','supplyDuration','potions'])player[key]=state[key];
      player.hp=Math.min(player.maxHp,state.hp);player.resting=false;
      feedback.inheritCamera(previous.feedback);
      rage.effects=()=>({rageGain:player.profile.passives?.rageGain??0});
      skills.enterFromTravel(previous.skills.travelState(),time);
      selected=null;previousChunk='';recoveryAfter=recoveryUpdated=time;
      recentHeroStrike=pendingStrike=latestContact=null;
      syncBoss(time);refresh(at,time);
    },
    pray(hero, time) {
      if(skills.rampageAt(time))return false;
      if(overloaded()){message='背包超重，無法施放技能。';return false;}
      if (!role.heal || !player.hp || player.hp === player.maxHp || time < player.prayerReady || !skills.afflictions.can('skill',time)) return false;
      const amount = Math.min(player.maxHp - player.hp,Math.ceil(player.maxHp*.34*player.profile.support*(1-skills.afflictions.value('antiheal',time))));
      player.hp += amount;
      skillThreat('heal',hero,time,amount);
      player.prayerReady = time + 4600;
      impacts.push({ ...hero, time, amount: '+' + amount, color: '#c1f5bc' });
      message = '治療祈禱恢復 ' + amount + ' 生命。';
      return true;
    },
    roll(time) {
      if(skills.rampageAt(time))return false;
      if (!player.hp || time < player.staggerUntil || time < player.rollReady || !skills.afflictions.can('move',time)) return false;
      stand();
      player.immuneUntil = Math.max(player.immuneUntil,time + 430);
      player.rollReady = time + 1430;
      message = '翻滾閃避';
      return true;
    },
    canDrink(kind,time){
      return Boolean(player.hp&&time>=player.supplyReady&&(kind==='hp'?player.hp<player.maxHp&&
        1-skills.afflictions.value('antiheal',time)>0:kind==='mp'&&skills.mp<skills.maxMp));
    },
    drinkFromBag(kind,item,hero,time){
      if(!this.canDrink(kind,time))return false;
      const ratio=item.effectData?.ratio??(kind==='hp' ? .45 : .35);
      skills.drinkPotion(kind,hero,time,ratio);
      if(item.id==='blue_potion'){
        player.attackReady=Math.min(player.attackReady,time);
        player.rollReady=Math.min(player.rollReady,time);
      }
      player.supplyDuration=Math.round(supplyReuseMs*(1-player.profile.supplyHaste));
      player.supplyReady=time+player.supplyDuration;
      message='喝下 '+item.name+'。';
      return true;
    },
    useSupply(item, time) {
      if(!player.hp||time<player.supplyReady)return false;
      if (item.id==='grand_heal_scroll'||item.effect === 'heal') {
        if (player.hp === player.maxHp) return false;
        const before=player.hp;
        const ratio = item.effectData?.ratio ?? (item.id==='grand_heal_scroll'?.35:item.id === 'herb_bundle' ? .25 : .45);
        player.hp = Math.min(player.maxHp, player.hp + Math.ceil(player.maxHp * ratio * (1+(player.profile.tomes?.potion??0)) * potionResearch(player.profile.research) * (1-skills.afflictions.value('antiheal',time))));
        skillThreat('heal',lastHero,time,player.hp-before);
      } else if(item.id==='sanctuary_scroll'){
        player.wardUntil=time+8000;
        player.wardReduction=.50;
      } else if(item.effect==='mana'){
        if(!lastHero)return false;
        return this.drinkFromBag('mp',item,lastHero,time);
      } else if (item.effect === 'focus') {
        if (time >= player.attackReady && time >= player.rollReady) return false;
        const boost = item.effectData?.milliseconds ?? Infinity;
        player.attackReady = Math.max(time, player.attackReady - boost);
        player.rollReady = Math.max(time, player.rollReady - boost);
      } else if (item.effect === 'ward') {
        if(item.id==='antidote'){
          if(time<(player.antidoteReady??0)||!lastHero)return false;
          skills.respond({cleanse:'wounds',ward:'wounds',duration:2000},time,lastHero);
          player.antidoteReady=time+Math.round(10000*(1-player.profile.supplyHaste));
        }
        player.wardUntil = time + (item.effectData?.seconds ?? 6) * 1000;
        player.wardReduction = item.effectData?.ratio ?? .25;
      } else if(item.effect==='classPower'){
        if(item.role!==role.id||overloaded())return false;
        skills.useClassSupply(time,role.color);
      } else if (item.effect === 'regeneration') {
        if (player.hp === player.maxHp || regeneration) return false;
        regeneration = { start: time, duration: item.effectData.seconds * 1000,
          total: Math.ceil(player.maxHp * item.effectData.ratio * potionResearch(player.profile.research)), healed: 0 };
      } else {
        return false;
      }
      player.supplyReady=time+Math.round(supplyReuseMs*(1-player.profile.supplyHaste));
      message = '使用了 ' + item.name;
      return true;
    },
    drink(time=performance.now()) {
      if (!player.hp || !player.potions || player.hp === player.maxHp || time<player.supplyReady) return;
      player.potions--;
      const before=player.hp;
      player.hp = Math.min(player.maxHp, player.hp + Math.ceil(player.maxHp * .45 * potionResearch(player.profile.research) * (1-skills.afflictions.value('antiheal',time))));
      player.supplyReady=time+Math.round(supplyReuseMs*(1-player.profile.supplyHaste));
      message = '喝下藥水，恢復生命。';
      skillThreat('heal',lastHero,time,player.hp-before);
    },
  };
}

