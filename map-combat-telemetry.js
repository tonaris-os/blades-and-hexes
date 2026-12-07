export const damageKinds=Object.freeze({basic:'普攻',skill:'主動技能',dot:'持續傷害',summon:'召喚物'});

export class CombatTelemetry {
  constructor(start=0){this.reset(start);}

  reset(start){
    this.start=start;
    this.damage={basic:0,skill:0,dot:0,summon:0};
    this.skills=new Map();
    this.hits=[];
    this.total=0;
    this.bossDamage=0;
    this.taken=0;
    this.prevented=0;
    this.manaSkills=0;
    this.manaRestored=0;
    this.firstDeath=null;
    this.peak=0;
    this.window={start:0,amount:0};
  }

  outgoing(time,amount,kind,skillId,mob){
    if(amount<=0)return;
    this.damage[kind]+=amount;
    this.total+=amount;
    if(mob?.rank==='boss')this.bossDamage+=amount;
    if(skillId){
      const skill=this.skills.get(skillId)??{damage:0,hits:0};
      skill.damage+=amount;skill.hits++;
      this.skills.set(skillId,skill);
    }
    this.hits.push({time,amount});
    this.window.amount+=amount;
    while(this.window.start<this.hits.length&&this.hits[this.window.start].time<=time-5000){
      this.window.amount-=this.hits[this.window.start++].amount;
    }
    this.peak=Math.max(this.peak,this.window.amount/5);
    if(this.window.start>=1024){
      this.hits=this.hits.slice(this.window.start);
      this.window.start=0;
    }
  }

  incoming(time,actual,prevented,hp){
    this.taken+=actual;
    this.prevented+=prevented;
    if(hp===0&&this.firstDeath===null)this.firstDeath=time;
  }

  mana(amount){
    if(amount<=0)return;
    this.manaSkills++;
    this.manaRestored+=amount;
  }

  snapshot(time,combat,windowMs=time-this.start){
    const elapsed=Math.max(0,time-this.start), lived=Math.max(0,(this.firstDeath??time)-this.start);
    const {hp,maxHp}=combat.player;
    const {mp,maxMp}=combat.skills;
    const hpRatio=hp/maxHp;
    const activeWindow=Math.max(1,windowMs/1000);
    const survivalScore=60*(this.firstDeath===null?1:Math.min(1,lived/Math.max(1,windowMs)))+25*hpRatio+
      15*(this.prevented+this.taken>0?this.prevented/(this.prevented+this.taken):0);
    return {
      totalDamage:this.total,averageDps:this.total/Math.max(.025,elapsed/1000),windowDps:this.total/activeWindow,peak5sDps:this.peak,bossDamage:this.bossDamage,
      damage:{...this.damage},breakdown:Object.fromEntries(Object.entries(this.damage).map(([kind,damage])=>[kind,this.total?damage/this.total:0])),
      skills:Object.fromEntries(this.skills),damageTaken:this.taken,damagePrevented:this.prevented,
      died:this.firstDeath!==null,survivalSeconds:lived/1000,survivalScore,hpPercent:hpRatio*100,
      mpPercent:mp/maxMp*100,mpEmpty:mp===0,manaSkillTriggers:this.manaSkills,manaRestored:this.manaRestored,
      elapsedSeconds:elapsed/1000,
    };
  }

  recentDps(time){
    const amount=this.hits.slice(this.window.start).reduce((sum,hit)=>hit.time>time-5000?sum+hit.amount:sum,0);
    return amount/Math.min(5,Math.max(1,(time-this.start)/1000));
  }
}

