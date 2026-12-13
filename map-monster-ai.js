import { mythicRealms } from './map-monster-myths.js';
import { facingOf } from './map-monster-facing.js';

export const MonsterState = Object.freeze({
  IDLE:'IDLE', PATROL:'PATROL', CHASE:'CHASE',
  CASTING:'CASTING', ATTACK:'ATTACK', RETURN:'RETURN',
});

export const monsterArenaRadius=12;
export const patrolRadius=4;
export const socialRadius=3;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const aggroRules=Object.freeze({opening:150,quietMs:4000,decay:.96,melee:1.15,ranged:1.30,meleeRange:2.35,healing:.45});
const threatRoles={knight:1.8,greatsword:1.35,jester:.85,ninja:.85};
export const damageThreat=(amount,role,multiplier=1)=>Math.max(0,amount)*(threatRoles[role]??1)*multiplier;

export class MonsterAIController {
  state=MonsterState.IDLE;
  threatTable=new Map();
  threat=this.threatTable;
  threatTimes=new Map();
  currentTargetId=null;
  lockedId=null;
  lockUntil=0;
  patrolGoal=null;
  patrolAt=0;

  constructor(mob, now) {
    this.mob=mob;
    this.reset(now);
  }

  get returning(){return this.state===MonsterState.RETURN;}

  transition(state) {
    this.state=state;
    this.mob.active=[MonsterState.CHASE,MonsterState.CASTING,MonsterState.ATTACK].includes(state);
  }

  reset(now) {
    this.threat.clear();this.threatTimes.clear();this.currentTargetId=null;
    this.mob.threatTable=this.threatTable;this.mob.threatTarget=null;this.mob.threatSwitchUntil=0;
    this.now=now;
    this.lockedId=null;
    this.lockUntil=0;
    this.patrolGoal=null;
    this.mob.guardUntil=0;this.mob.guardAim=null;this.mob.ecologyReady=now+850;
    this.mob.supportReady=null;this.mob.techniqueReady=null;
    this.patrolAt=now+650+(this.mob.x*187+this.mob.y*101)%1700;
    this.transition(MonsterState.IDLE);
  }

  decay(now){
    this.now=Math.max(this.now,now);
    for(const [id,timing] of this.threatTimes){
      const from=Math.max(timing.last+aggroRules.quietMs,timing.decayed);
      if(now<=from)continue;
      const value=this.threat.get(id)*aggroRules.decay**((now-from)/1000);
      timing.decayed=now;this.threat.set(id,value);
    }
  }

  addThreat(id,amount=0,now=this.now){
    if(this.returning||id==null||!Number.isFinite(amount)||amount<0)return false;
    this.decay(now);
    const fresh=!this.mob.active;
    if(fresh||amount>0||!this.threat.has(id)){
      this.threat.set(id,(this.threat.get(id)??0)+amount+(fresh?aggroRules.opening:0));
      this.threatTimes.set(id,{last:now,decayed:now});
    }
    if(fresh)this.transition(MonsterState.CHASE);
    return fresh;
  }

  taunt(id,now,duration=12000){
    if(this.returning||id==null)return false;
    const fresh=this.addThreat(id,0,now);
    let maximum=0;
    for(const value of this.threat.values())maximum=Math.max(maximum,value);
    this.threat.set(id,maximum*1.2);
    this.threatTimes.set(id,{last:now,decayed:now});
    this.lockedId=id;this.lockUntil=now+duration;
    return fresh;
  }

  target(now,lookup){
    this.decay(now);
    const active=this.currentTargetId===null?null:lookup(this.currentTargetId);
    const forced=this.lockedId===null||now>=this.lockUntil?null:lookup(this.lockedId);
    if(!forced)this.lockedId=null;
    let chosen=forced??active,id=forced?this.lockedId:active?this.currentTargetId:null;
    let chosenValue=id==null?0:this.threat.get(id)??0,switched=false;
    if(!forced){
      let challenger=null,best=0,bestId=null;
      for(const [key,value] of this.threat){
        const actor=lookup(key);
        if(!actor){this.threat.delete(key);this.threatTimes.delete(key);continue;}
        if(!active||key!==this.currentTargetId){
          const threshold=actor.point&&distance(this.mob,actor.point)>aggroRules.meleeRange?aggroRules.ranged:aggroRules.melee;
          if((!active||value>chosenValue*threshold)&&(!challenger||value>best)){challenger=actor;best=value;bestId=key;}
        }
      }
      if(challenger){chosen=challenger;id=bestId;chosenValue=best;switched=Boolean(active);}
    }
    if(switched)this.mob.threatSwitchUntil=now+780;
    this.currentTargetId=id;
    this.mob.threatTarget=chosen?{id,point:chosen.point,name:chosen.name??chosen.unit?.name,value:chosenValue,taunted:Boolean(forced)}:null;
    return chosen;
  }

  settleStep(now) {
    const {step}=this.mob;
    if(!step||now<step.ends)return;
    Object.assign(this.mob,{x:step.x,y:step.y,step:null});
    this.mob.motionDistance+=step.distance;
  }

  stopStep(point, now) {
    if(!this.mob.step)return;
    const {x,y}=point, step=this.mob.step;
    this.mob.motionDistance+=step.distance*Math.max(0,Math.min(1,(now-step.starts)/(step.ends-step.starts)));
    Object.assign(this.mob,{x,y,step:null});
  }

  cancelCast(now) {
    if(!this.mob.cast)return;
    this.mob.cast.ends=now;
    this.mob.cast.cancelled=true;
    this.mob.cast=null;
  }

  returnHome(now, point) {
    this.cancelCast(now);
    this.stopStep(point,now);
    this.reset(now);
    this.transition(MonsterState.RETURN);
  }

  acceptInterrupt(type, now) {
    const cast=this.mob.cast;
    if(this.state!==MonsterState.CASTING||!cast||cast.bar==='red'||cast.hit||now>cast.hitAt)return false;
    if(cast.bar==='spell'&&this.mob.tier!=='NORMAL')return type==='silence';
    return ['stagger','knockback','petrify'].includes(type)||this.mob.tier==='NORMAL'&&type==='silence';
  }

  interrupt(now) {
    this.cancelCast(now);
    this.mob.nextAction=now+650;
    this.transition(MonsterState.CHASE);
  }

  direction(point, sectors=8) {
    const index=facingOf(point.x-this.mob.x,point.y-this.mob.y,this.mob.facing);
    return (Math.round(index/(32/sectors))*(32/sectors))%32;
  }

  patrol(now, random, reachable) {
    if(this.patrolGoal&&distance(this.mob,this.patrolGoal)<.13)this.finishPatrol(now,random);
    if(this.patrolGoal)return this.patrolGoal;
    if(now<this.patrolAt)return null;
    for(let attempt=0;attempt<8;attempt++) {
      const heading=random()*Math.PI*2, radius=1+random()*3;
      const point={x:Math.round(this.mob.home.x+Math.cos(heading)*radius),
        y:Math.round(this.mob.home.y+Math.sin(heading)*radius)};
      if(distance(point,this.mob.home)>patrolRadius||distance(point,this.mob)<.65||!reachable(point))continue;
      this.patrolGoal=point;
      this.transition(MonsterState.PATROL);
      return point;
    }
    this.finishPatrol(now,random);
    return null;
  }

  finishPatrol(now,random) {
    this.patrolGoal=null;
    this.patrolAt=now+1100+random()*1750;
    this.transition(MonsterState.IDLE);
  }
}


export const eliteAffixes=Object.freeze({
  molten:{label:'熔火',color:'#ff8a45'},
  swift:{label:'極速',color:'#9eeaff',haste:1.3},
  bulwark:{label:'堅壁',color:'#e3c587',defense:1.35,poise:1.35},
  vampiric:{label:'汲血',color:'#f583c3',leech:.12},
});

export function rollEliteAffix(seed,id,birth=0){
  let hash=0x811c9dc5;
  for(const char of seed+'/'+id+'/'+birth)hash=Math.imul(hash^char.charCodeAt(0),0x01000193);
  hash=Math.imul(hash^(hash>>>16),0x85ebca6b);
  hash=Math.imul(hash^(hash>>>13),0xc2b2ae35);
  const roll=((hash^(hash>>>16))>>>0)/0x100000000;
  return roll<.4?Object.keys(eliteAffixes)[Math.floor(roll/.1)]:null;
}

export function ecologyHaste(mob){
  if(mob.affix==='swift')return eliteAffixes.swift.haste;
  return mob.fieldEcology&&mob.tier==='NORMAL'&&mob.attrs.archetype==='skirmisher'&&
    mob.hp<mob.attrs.hp*.30?1.25:1;
}

export const ecologyTimings=Object.freeze({charge:900,domain:1200,guard:3500,support:9000,burst:1100});
const realmConditions={
  fusoThunder:[{type:'stagger',duration:550}],qinSigil:[{type:'weaken',value:.18,duration:3200}],
  venomPool:[{type:'poison',factor:.19,duration:3500}],frostRift:[{type:'slow',value:.32,duration:3000}],
  gorgonEye:[{type:'root',duration:850}],solarVent:[{type:'burn',factor:.19,duration:3300}],
  abyssInk:[{type:'poison',factor:.17,duration:3500}],
};

export function chooseEcologyAction(mob,foe,time,{visible,canCast,disarmed,anchored}){
  const brain=mob.ecologyBrain,realm=mythicRealms[mob.myth?.nation];
  if(!brain||!realm)return null;
  const range=distance(mob,foe),ready=time>=(mob.ecologyReady??0),
    elemental=mob.damageType==='magical',cooldown=mob.tier==='ELITE'?6800:7600;
  const dx=(foe.x-mob.x)/(range||1),dy=(foe.y-mob.y)/(range||1);
  if(brain==='charger'&&ready&&visible&&!anchored&&!disarmed&&range>=2.2&&range<4)
    return {step:{x:mob.x-dx*(4.65-range),y:mob.y-dy*(4.65-range)},keepFighting:true};
  if(brain==='charger'&&ready&&visible&&!anchored&&!disarmed&&range>=4&&range<=7){
    return {kind:'ecologyCharge',cooldown,move:{name:'直線衝鋒',shape:'line',width:.66,
      size:range+.6,windup:ecologyTimings.charge,recovery:520,factor:.93,knockback:1.3,
      aimed:true,fixedWindup:true,elemental,color:'#f16e62'}};
  }
  if(brain==='ranged_sniper'){
    if(range<7&&!anchored)return {step:{x:mob.x-dx*2,y:mob.y-dy*2},keepFighting:true};
    if(range<=9&&visible&&(elemental?canCast:!disarmed)){
      return {kind:'rangedShot',move:{name:elemental?'凝聚元素彈':'瞄準狙擊',basic:true,ranged:true,
        shape:'line',width:.32,size:range+.28,windup:Math.round(290+range*62),
        recovery:410,factor:.62,elemental,aimed:true,projectile:mob.myth.projectile,
        launchAfter:260,color:realm.color}};
    }
  }
  if(brain==='aoe_caster'&&ready&&canCast&&visible&&range<=8.5){
    return {kind:'ecologyDomain',cooldown,move:{name:realm.spellName,shape:'pool',
      size:1.9,windup:ecologyTimings.domain,recovery:570,factor:.96,fixedWindup:true,
      elemental,field:realm.spell,color:realm.color,afflictions:realmConditions[realm.spell]}};
  }
  if(brain==='shield_bearer'&&ready&&range<=5&&visible){
    return {guard:{x:dx,y:dy},cooldown:10800};
  }
  if((brain==='support_summoner'||brain==='aoe_caster')&&range<4.4&&!anchored){
    return {step:{x:mob.x-dx*1.8,y:mob.y-dy*1.8},keepFighting:true};
  }
  return null;
}

export function ecologyExplosion(mob){
  if(mob.ecologyBrain!=='exploder')return null;
  const poison=mob.elementId==='poison'||['lanna','egypt_abyss'].includes(mob.myth?.nation);
  return {name:poison?'裂體毒爆':'殘骸自爆',shape:'pool',size:2.65,factor:1.05,elemental:mob.damageType!=='physical',
    color:poison?'#94e16c':'#fa7653',field:poison?'venomPool':'solarVent',
    afflictions:poison?realmConditions.venomPool:realmConditions.solarVent};
}

export function locomotionType(mob){
  const rig=mob.myth?.rig;
  if(rig==='wing'||rig==='float'||mob.family==='wisp'||mob.family==='drake'&&!rig)return 'flight';
  if(rig==='serpent'||rig==='crawler'||mob.family==='crawler')return 'crawl';
  if(rig==='brute'||mob.race==='construct'||['crab','silt'].includes(mob.type?.familyKey))return 'heavy';
  if(rig==='beast'||mob.family==='beast'||mob.race==='beast')return 'quadruped';
  return 'biped';
}

const breakArmor=[{type:'fracture',value:.11,duration:3100}];
const quickBleed=[{type:'bleed',factor:.15,duration:3200}];
const eliteSlow=[{type:'slow',value:.27,duration:2800}];
export function fieldTechniques(mob){
  const realm=mythicRealms[mob.myth?.nation],brain=mob.ecologyBrain,elite=mob.tier==='ELITE';
  if(!realm||!brain)return null;
  const elemental=mob.damageType==='magical',offset=mob.myth.kit%5;
  const title=mob.myth.name+'・';
  const kind={charger:'charge',ranged_sniper:'volley',aoe_caster:'domain',shield_bearer:'bash',support_summoner:'aid'}[brain]??
    (elemental?'wisp':locomotionType(mob)==='quadruped'?'pounce':'cleave');
  const moves={
    charge:{name:elemental?'鬼焰衝鋒':'突襲衝鋒',range:7},
    domain:{name:realm.spellName,range:8.5},
    volley:{name:({kunai:'和風苦無連射',dart:'三連毒矢',frostArrow:'霜翎連矢',boneSpear:'骨矛齊射',orb:'幽冥鬼火彈'})[mob.myth.projectile]??'精準穿甲箭',
      shape:'line',ranged:true,range:9,size:9,width:.30,windup:890,recovery:770,factor:.34,pulses:3,pulseInterval:180,pulseAngle:.13,
      projectile:mob.myth.projectile,launchAfter:240,afflictions:mob.myth.projectile==='dart'?realmConditions.venomPool:breakArmor},
    bash:{name:'盾擊震盪',shape:'arc',range:2.2,size:2.35,windup:780,recovery:480,factor:.91,knockback:1.05,afflictions:breakArmor},
    aid:{name:'援護護盾・使魔契',range:7},
    pounce:{name:'野性撲咬',shape:'line',range:3.5,size:3.65,width:.54,windup:710,recovery:460,factor:.89,afflictions:quickBleed},
    cleave:{name:'裂甲重劈',shape:'arc',range:2.4,size:2.55,windup:775,recovery:450,factor:.91,afflictions:breakArmor},
    wisp:{name:'幽冥鬼火彈',shape:'line',range:7,size:7,width:.34,windup:830,recovery:500,factor:.88,
      projectile:mob.myth.projectile,launchAfter:320,afflictions:realmConditions[realm.spell]},
  };
  const primary={...moves[kind],name:title+moves[kind].name,kind,elemental,cooldown:kind==='aid'?9000:(elite?6000:7000)+offset*1000};
  if(!elite)return [primary];
  const nova=elemental||['nordic','lanna','egypt_abyss'].includes(mob.myth.nation);
  const second=nova?{name:title+(mob.myth.nation==='nordic'?'寒冰新星':'蠱咒星環'),shape:'ring',range:4.4,size:4.5,
    windup:1180,recovery:700,factor:1.14,afflictions:realmConditions[realm.spell]??eliteSlow,field:realm.spell,elemental,bar:'spell'}:
    {name:title+'旋風重斬',shape:'ring',range:3.3,size:3.55,windup:980,recovery:650,factor:1.18,afflictions:quickBleed};
  return [primary,{...second,kind:'signature',cooldown:10000-offset*1000}];
}
