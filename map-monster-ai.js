import { facingOf } from './map-monster-facing.js';

export const MonsterState = Object.freeze({
  IDLE:'IDLE', PATROL:'PATROL', CHASE:'CHASE',
  CASTING:'CASTING', ATTACK:'ATTACK', RETURN:'RETURN',
});

export const monsterArenaRadius=12;
export const patrolRadius=4;
export const socialRadius=3;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

export class MonsterAIController {
  state=MonsterState.IDLE;
  threat=new Map();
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
    this.threat.clear();
    this.lockedId=null;
    this.lockUntil=0;
    this.patrolGoal=null;
    this.patrolAt=now+650+(this.mob.x*187+this.mob.y*101)%1700;
    this.transition(MonsterState.IDLE);
  }

  addThreat(id, amount=0) {
    if(this.returning||id==null)return false;
    const fresh=!this.mob.active;
    this.threat.set(id,(this.threat.get(id)??0)+amount);
    if(fresh)this.transition(MonsterState.CHASE);
    return fresh;
  }

  taunt(id, now) {
    if(this.returning)return false;
    const fresh=this.addThreat(id);
    let maximum=0;
    for(const value of this.threat.values())maximum=Math.max(maximum,value);
    this.threat.set(id,maximum*1.2);
    this.lockedId=id;
    this.lockUntil=now+12000;
    return fresh;
  }

  target(now, lookup) {
    if(now>=this.lockUntil||!lookup(this.lockedId))this.lockedId=null;
    if(this.lockedId!==null)return lookup(this.lockedId);
    let foe=null, maximum=-Infinity;
    for(const [id,value] of this.threat) {
      const actor=lookup(id);
      if(!actor){this.threat.delete(id);continue;}
      if(value>maximum){maximum=value;foe=actor;}
    }
    return foe;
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
    if(this.state!==MonsterState.CASTING||!cast||cast.hit||now>cast.hitAt)return false;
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

