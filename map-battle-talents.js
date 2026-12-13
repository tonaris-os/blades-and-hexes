import { MonsterTier,monsterTier,suppressedDamage,suppressedLevelGap,bossLifeStealFactor } from './map-monster-tiers.js';
import { isUnholyMonster } from './map-monster-stats.js';
import { knightDeadline,rageRules,rageForms } from './map-rage-awakening.js';

const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const rankScale=(rank,min,max)=>min+(max-min)*Math.max(0,rank-1)/4;
const elements={bolt:'雷',snow:'冰',fire:'火'};
const flammable=new Set(['poison','burn','bleed','exposed','fracture','weaken','slow','silence','antiheal']);
const castSource=effect=>effect.basic||effect.skillId;

export function createBattleTalents({player,roleAt,rankAt,gauge,skills,units,pointAt,canHit,hasShield,hit,show,random,regionalLeech=()=>1}) {
  const pending=[],rammed=new WeakMap();
  let cardRelease=0;
  let comboTarget=null,comboStacks=0,comboAt=-Infinity,crystalChargeUntil=0;
  let ward=0,wardUntil=0,lastElement=null,lastElementAt=0,resonanceReady=0,
    stealthUsed=-1,windUntil=0,previousPoint=null,advancedCritReady=0,advancedWardReady=0,advancedSkillReady=0,plagueReady=0,deadlineUntil=0;
  const role=()=>roleAt().id;
  const rank=(slot=1)=>rankAt(role()+(['samurai','greatsword','berserker','jester','mage','ninja','alchemist','archer','priest','knight'].includes(role())?'-pas-':'-passive-')+slot);
  const form=time=>gauge.active(time)?rageForms[role()]:null;
  const chance=(level,min,max)=>level>0&&random()<rankScale(level,min,max);
  const direct=effect=>!effect.proc&&!effect.sourceUnit&&!effect.condition&&!effect.tomeReflection&&!effect.resolved&&castSource(effect);
  const neighbors=(at,time,radius,except)=>units().filter(mob=>mob!==except&&canHit(mob,time,at)&&gap(at,pointAt(mob,time))<=radius)
    .sort((a,b)=>gap(at,pointAt(a,time))-gap(at,pointAt(b,time))).slice(0,5);
  function wardUp(amount,time,life) {
    if(wardUntil<=time)ward=0;
    ward=Math.min(player.maxHp*.52,ward+amount);
    wardUntil=Math.max(wardUntil,time+life);
  }

  function schedule(mob,amount,time,origin,kind,{magic=true,critical=false,onHit,skillId,radius=Infinity,scaled=true,inheritedDamageScale=1}={}) {
    if(amount<=0||pending.length>=48||!canHit(mob,time,origin))return;
    const target=pointAt(mob,time);
    pending.push({mob,amount,time,origin:{x:origin.x,y:origin.y},kind,magic,critical,onHit,skillId,radius,scaled,inheritedDamageScale});
    show(kind,origin,target,time,undefined,kind==='jesterEcho'?{mob,flight:time-cardRelease}:kind==='projectionEcho'?{mob,flight:150}:undefined);
  }

  function area(origin,amount,time,kind,options,except,radius=2.7) {
    for(const mob of neighbors(origin,time,radius,except))schedule(mob,amount,time,origin,kind,{...options,radius});
  }

  const deadline=time=>role()==='knight'&&deadlineUntil>time?deadlineUntil:0;
  function lastStand(time,at,damage=0){
    if(role()!=='knight'||!rank(7)||!player.hp||time<advancedWardReady)return;
    const shield=(skills().shieldAt?.(time)?.value??0)+(wardUntil>time?ward:0);
    if(player.hp-Math.max(0,damage-shield)>=player.maxHp*knightDeadline.threshold)return;
    advancedWardReady=time+knightDeadline.cooldown;
    deadlineUntil=time+knightDeadline.duration;
    wardUp(player.maxHp*.18,time,5000);
    skills().respond({cleanse:'all'},time,at,'knight');
    skills().showKnightDeadline(at,time,deadlineUntil);
  }

  function offense(time) {
    const active=form(time), berserk=role()==='berserker'&&rank()?Math.min(9,Math.floor((1-player.hp/player.maxHp)*10+1e-8))*.045:0;
    const wind=time<windUntil;
    const combo=role()==='samurai'&&time-comboAt<=4000&&comboTarget?.hp?comboStacks*.03:0;
    return {attack:(active?rageRules.attackSpeed:0)+berserk+(wind ? .12 : 0)+(deadline(time)?knightDeadline.power:0)+combo,combo,critical:(active?.critical??0)+berserk,berserk,
      move:(active?.moveSpeed??0)+(wind ? .12 : 0),phase:Boolean(active?.phase)};
  }

  function stealth(time){return role()==='ninja'?skills().ninjaCover?.(time)??null:null;}

  function beforeHit(mob,loss,effect,at,time,hero) {
    if(!direct(effect))return {loss,effect};
    if(role()==='archer'&&effect.ranged!==false){
      if((effect.origin??hero)&&rank()&&gap(effect.origin??hero,at)>5)loss*=1.12;
      loss*=1+skills().buff('rangedPower',time);
    }
    if(role()==='jester'&&rank(2)&&['root','slow','exposed'].some(type=>skills().status(mob,type,time)))loss*=1.18;
    if(role()==='samurai'&&rank(5)&&skills().status(mob,'bleed',time))loss*=1.18;
    if(role()==='greatsword'){
      if(rank(3)&&(skills().status(mob,'fracture',time)||skills().status(mob,'exposed',time)))loss*=1.16;
      if(effect.basic&&rank(2)&&time<crystalChargeUntil){
        crystalChargeUntil=0;
        loss*=1+rankScale(rank(2),.10,.16);
        show('blades',hero??at,at,time,'晶石共鳴');
      }
    }
    if(role()==='berserker'&&rank(3)&&(skills().status(mob,'bleed',time)||skills().status(mob,'burn',time)))loss*=1.16;
    if(role()==='ninja'&&hero){
      const opening=skills().consumeNinjaStealth?.(time)??false;
      const cover=effect.stealth??(opening?time:null);
      const ambush=rank()&&cover!=null&&cover!==stealthUsed;
      if(ambush)stealthUsed=cover;
      const critical=ambush&&random()<.32;
      if(critical){
        const execute=monsterTier(mob)===MonsterTier.NORMAL&&!mob.localRival&&!mob.trainingDummy&&
          !suppressedLevelGap(player.level,mob)&&mob.hp<mob.attrs.hp*.30;
        if(execute){
          show('execute',hero,at,time,'背刺斬殺');
          return {loss:mob.hp,effect:{...effect,critical:true,execute:true,heavy:true}};
        }
        loss*=2.8/(effect.critical?Math.max(1,effect.critFactor??1.55):1);
        effect={...effect,critical:true,critFactor:2.8};
        show('backstab',hero,at,time,'暗部背刺');
      }
      if(opening){
        const critFactor=player.profile.physicalCriticalDamage??player.profile.criticalDamage??1.55;
        loss*=1.40*(effect.critical?1:critFactor);
        if(!effect.critical)effect={...effect,critical:true,critFactor};
      }
    }
    return {loss,effect};
  }

  function onHit(mob,loss,effect,at,time,hero) {
    if(!hero||!player.hp||!loss||effect.proc)return;
    const id=role(), level=rank(), active=form(time);
    if(effect.sourceUnit){
      if(id==='taoist'&&level&&skills().summons.includes(effect.sourceUnit)){
        skills().restoreTomeMana(hero,time,rankScale(level,2,5));
        skills().easeStrain(rankScale(level,2,6));
      }
      return;
    }
    if(!direct(effect))return;
    gauge.add(time,effect.critical?'critical':'hit');
    const later=time+105;
    const inheritedDamageScale=suppressedDamage(suppressedLevelGap(player.level,mob));
    const option={magic:effect.magic,skillId:effect.skillId,inheritedDamageScale};
    if(id==='hexer'&&rank(5)&&time>=plagueReady){
      const curses=skills().supportMarks(mob,time).filter(([type])=>flammable.has(type));
      if(curses.length){
        plagueReady=time+4000;
        for(const target of neighbors(at,time,2.9,mob))skills().spreadTalentStatus(target,curses,time);
        show('miasma',at,at,time,'萬蠱傳染');
      }
    }
    if(id==='samurai'){
      const runtime=skills(), origin=effect.origin??hero;
      const leech=(rank(3)?rankScale(rank(3),.06,.10):0)+runtime.buff('meleeLeech',time);
      const healing=Math.round(loss*leech*bossLifeStealFactor(mob)*regionalLeech());
      if(healing>0)runtime.recoverTomeHealth(hero,time,healing);
      if(rank(6)){
        comboStacks=comboTarget===mob&&time-comboAt<=4000?Math.min(5,comboStacks+1):1;
        comboTarget=mob;comboAt=time;
      }
      const echo={...option,magic:false,radius:2.4};
      if(level&&effect.basic&&random()<.28)schedule(mob,loss*rankScale(level,.30,.50),later,origin,'inferno',echo);
      if(rank(2)&&effect.critical)schedule(mob,loss*.25,later,origin,'inferno',echo);
      if(rank(5)&&effect.critical&&mob.hp){
        const skillId='samurai-pas-5', damage=Math.max(1,Math.round(loss*rankScale(rank(5),.045,.075)));
        runtime.spreadTalentStatus(mob,[['bleed',{value:1,damage,weight:rank(5),stackMode:'stack',maxStacks:3,
          until:time+4000,style:'bleed',color:'#fb9aa9',skillId,
          tick:(target,amount,stamp)=>hit(target,amount,stamp,'#fb9aa9',{origin,proc:true,condition:'bleed',magic:false,skillId})}]],time);
      }
    }
    if(['greatsword','berserker'].includes(id)&&rank(5)&&effect.critical&&time>=advancedCritReady){
      advancedCritReady=time+2500;
      schedule(mob,loss*.32,later,effect.origin??hero,'blades',
        {...option,magic:false,radius:2.8,skillId:id+'-pas-5'});
    }
    if(id==='knight'){
      if(rank(2)&&effect.critical&&time>=advancedCritReady){
        advancedCritReady=time+2500;
        schedule(mob,loss*.28,later,hero,'holy',{...option,magic:false,skillId:'knight-pas-2'});
      }
      if(rank(6)&&effect.skillId?.startsWith('knight-atk-')&&time>=advancedSkillReady){
        const nearby=neighbors(at,time,2.7,mob);
        if(nearby.length){
          advancedSkillReady=time+3500;
          for(const foe of nearby)schedule(foe,loss*.24,later,at,'quake',{...option,magic:false,skillId:'knight-pas-6',radius:2.7});
        }
      }
    }
    const signature=['samurai','greatsword','berserker','jester','mage','ninja','alchemist','archer','priest','knight'].includes(id)?0:rank(5);
    if(signature&&chance(signature,.18,.30)){
      const amount=loss*rankScale(signature,.22,.38);
      const kind={knight:'holy',archer:'wind',taoist:'thunder',hexer:'miasma',alchemist:'alchemy',mage:'thunder',priest:'holy'}[id];
      if(kind){
        if(id==='archer'||id==='alchemist'||id==='mage')area(at,amount,later,kind,option,mob,2.4);
        else schedule(mob,amount,later,hero,kind,option);
      }
    }
    if(!['samurai','greatsword','berserker','jester','mage','ninja','alchemist','archer','priest','knight'].includes(id)&&rank(6)&&effect.critical&&time>=advancedCritReady){
      advancedCritReady=time+2500;
      schedule(mob,loss*rankScale(rank(6),.28,.48),later,hero,id==='taoist'?'thunder':id==='knight'||id==='priest'?'holy':'cleave',option);
    }
    if(id!=='priest'&&rank(8)&&effect.skillId&&time>=advancedSkillReady){
      advancedSkillReady=time+4000;
      area(at,loss*rankScale(rank(8),.22,.38),later,id==='hexer'?'miasma':id==='archer'?'wind':id==='priest'||id==='knight'?'holy':'alchemy',option,mob,2.7);
    }
    if(id==='berserker'&&rank(2)&&effect.basic&&random()<.26)
      schedule(mob,loss*rankScale(rank(2),.32,.50),later,hero,'cleave',{...option,magic:false,radius:2.8,skillId:'berserker-pas-2'});
    if(level){
      if(id==='greatsword'&&effect.basic&&random()<.28)
        schedule(mob,loss*rankScale(level,.37,.55),later,hero,'blades',
          {...option,magic:false,radius:2.8,skillId:'greatsword-pas-1'});
      if(id==='taoist'&&effect.rune&&chance(level,.25,.40))
        schedule(mob,loss*rankScale(level,.42,.68),later,at,'thunder',option);
      if(id==='berserker'&&effect.heavy&&mob.hp&&random()<.25){
        skills().applyTalentStatus(mob,'fracture',time,.15,3800);
        show('fracture',hero,at,time,'碎甲');
      }
    }
    if(id==='priest'&&rank(5)&&effect.skillId&&effect.magic&&effect.critical&&time>=advancedCritReady){
      advancedCritReady=time+2500;
      const runtime=skills();
      runtime.restoreTomeMana(hero,time,runtime.maxMp*.03);
      runtime.priestRecover(hero,time,.03);
    }
    if(id==='archer'){
      const runtime=skills(), origin=effect.origin??hero;
      if(rank(2)&&effect.critical){
        if(time>=windUntil)show('wind',hero,hero,time,'弦鳴・疾風');
        windUntil=time+2500;
      }
      if(rank(3)&&effect.basic&&random()<.28){
        const alternate=neighbors(at,time,3,mob).filter(other=>canHit(other,time,origin));
        for(let i=0;i<2;i++){
          const target=alternate[i]??(mob.hp?mob:alternate[0]);
          if(target)schedule(target,loss*.35,time+150+i*60,origin,'projectionEcho',{...option,magic:false,skillId:'archer-pas-3'});
        }
      }
      if(rank(5)&&mob.hp&&random()<.25){
        const skillId='archer-pas-5', amount=(player.profile.dotPower??player.profile.power)*.12*(1+(player.profile.passives?.dot??0));
        const damage=Math.max(1,Math.round(amount));
        runtime.spreadTalentStatus(mob,[['poison',{value:1,damage,weight:rank(5),stackMode:'independent',maxStacks:8,
          duration:4000,until:time+4000,style:'poison',color:'#9ceca6',skillId,
          tick:(target,loss,stamp)=>hit(target,loss,stamp,'#9ceca6',{origin,proc:true,condition:'poison',skillId,magic:false})}]],time);
      }
      if(active&&(effect.archerCast?!effect.archerCast.projectionEcho:effect.basic||effect.primary)){
        if(effect.archerCast)effect.archerCast.projectionEcho=true;
        const alternate=neighbors(at,time,3,mob).filter(other=>canHit(other,time,origin));
        for(let i=0;i<3;i++){
          const target=i&&alternate[i-1]|| (mob.hp?mob:alternate[0]);
          if(target)schedule(target,Math.max(1,loss*.12),time+155+i*52,origin,'projectionEcho',{...option,magic:false});
        }
      }
    }
    if(id==='alchemist'){
      if(rank(1)&&skills().supportMarks(mob,time).length&&random()<.30)
        area(at,loss*.32,later,'transmute',{...option,magic:true,skillId:'alchemist-pas-1'},mob,2.5);
      if(rank(5)&&effect.critical&&time>=advancedCritReady){
        advancedCritReady=time+2500;
        schedule(mob,loss*.28,later,at,'transmute',{...option,magic:true,skillId:'alchemist-pas-5'});
      }
    }
    if(id==='ninja'){
      if(rank(5)&&mob.hp&&random()<.25){
        const damage=Math.max(1,Math.round((player.profile.dotPower??player.profile.spellPower??player.profile.power)*.10));
        const skillId='ninja-pas-5',origin=effect.origin??hero;
        skills().spreadTalentStatus(mob,[['poison',{value:1,damage,weight:rank(5),stackMode:'independent',maxStacks:6,
          duration:4000,until:time+4000,style:'poison',color:'#a4ef8d',skillId,
          tick:(target,amount,stamp)=>hit(target,amount,stamp,'#a4ef8d',{origin,proc:true,condition:'poison',skillId,magic:true})}]],time);
      }
      if(rank(6)&&time>=advancedSkillReady&&mob.hp&&random()<.24){
        advancedSkillReady=time+2500;
        schedule(mob,loss*.32,later,at,'ninjaEcho',{...option,magic:false,skillId:'ninja-pas-6'});
      }
      if(active&&mob.hp&&(effect.basic||effect.ninjaCast&&!effect.ninjaCast.shadowEcho)){
        if(effect.ninjaCast)effect.ninjaCast.shadowEcho=true;
        schedule(mob,loss*.36,later+70,at,'ninjaEcho',{...option,magic:false});
      }
    }
    if(id==='mage'){
      const runtime=skills();
      if(rank(5)&&effect.skillId&&time>=advancedSkillReady&&neighbors(at,time,2.75,mob).length&&random()<.25){
        advancedSkillReady=time+3000;
        area(at,loss*.30,later,'astral',{...option,skillId:'mage-pas-5'},mob,2.75);
      }
      if(effect.element&&effect.elementCombo&&!effect.elementCombo.used){
        effect.elementCombo.used=true;
        const alternate=lastElement&&lastElement!==effect.element&&time-lastElementAt<=7000;
        lastElement=effect.element;lastElementAt=time;
        if(level&&alternate){
          schedule(mob,loss*.30,later,at,'astral',option);
          if(time>=resonanceReady){
            resonanceReady=time+5000;
            runtime.restoreTomeMana(hero,time,runtime.maxMp*.025);
            wardUp(player.maxHp*.06,time,5000);
          }
        }
      }
      if(active&&(effect.basic||effect.elementCombo&&!effect.elementCombo.astral)){
        if(effect.elementCombo)effect.elementCombo.astral=true;
        area(at,loss*.32,later,'astral',option,mob,3.1);
      }
    }
    if(id==='jester'){
      cardRelease=time;
      const card=effect.basic||['jester-atk-1','jester-atk-6','jester-atk-7'].includes(effect.skillId);
      if(level&&card&&effect.critical&&random()<.30){
        const skillId='jester-pas-1',origin=effect.origin??hero;
        schedule(mob,loss*rankScale(level,.28,.40),time+185,origin,'jesterEcho',{...option,skillId,onHit:target=>{
          const damage=Math.max(1,Math.round(loss*.10));
          skills().spreadTalentStatus(target,[['bleed',{value:1,damage,weight:level,until:time+4185,style:'bleed',color:'#ef86b8',skillId,
            tick:(unit,amount,stamp)=>hit(unit,amount,stamp,'#ef86b8',{...option,origin,proc:true,condition:'bleed',skillId})}]],time+185);
        }});
      }
      if(active)schedule(mob,loss*.32,time+230,hero,'jesterEcho',option);
    }
    if(!active)return;
    if(id==='samurai'&&effect.basic){
      schedule(mob,loss*.38,later,hero,'inferno',{...option,magic:false});
      schedule(mob,loss*.30,later+85,hero,'inferno',{...option,magic:false});
    }
    if(id==='greatsword'&&effect.basic){
      for(let i=0;i<6;i++)schedule(mob,loss*.115,later+i*36,hero,'blades',{...option,magic:true});
    }
    if(id==='taoist'&&(effect.basic||effect.rune))schedule(mob,loss*.54,later,hero,'talisman',option);
    if(id==='berserker'&&(effect.basic||effect.pulse&&!effect.pulse.axeWave)){
      if(effect.pulse)effect.pulse.axeWave=true;
      show('quake',at,at,time);
      area(at,loss*.47,later,'quake',{...option,magic:false},null,2.45);
    }
    if(id==='alchemist'&&(effect.alchemyCast?!effect.alchemyCast.truthEcho:effect.basic||effect.primary)){
      if(effect.alchemyCast)effect.alchemyCast.truthEcho=true;
      const echo={...option,magic:true};
      schedule(mob,loss*.32,later,at,'transmute',echo);
      area(at,loss*.32,later,'transmute',echo,mob,2.4);
    }
  }

  function incoming(mob,damage,time,at,physical,melee,guardedPreview=false,onBlock) {
    const mage=role()==='mage';
    const shield=mage?(skills().shieldAt?.(time)?.value??0):0;
    if(role()==='archer'&&mob&&(!physical||!melee))damage*=1-skills().buff('rangedGuard',time);
    if(mage&&rank(6)&&(shield||wardUntil>time&&ward>0))damage*=.88;
    if(!guardedPreview){
      if(role()==='ninja'&&rank(7)&&player.hp>0&&damage>0&&player.hp-Math.max(0,damage-(skills().shieldAt?.(time)?.value??0)-(wardUntil>time?ward:0))<=player.maxHp*.35&&time>=advancedWardReady){
        advancedWardReady=time+30000;
        skills().ninjaWard(at,time);
        return 0;
      }
      if(mage&&rank(7)&&player.hp>0&&damage>0&&player.hp-Math.max(0,damage-shield-(wardUntil>time?ward:0))<=player.maxHp*.35&&time>=advancedWardReady){
        advancedWardReady=time+30000;
        skills().magePanic(at,time);
        show('astral',at,at,time,'六角晶體大結界');
      }
      if(role()==='priest'&&rank(7)&&player.hp>0&&damage>0&&time>=advancedWardReady){
        const shield=(skills().shieldAt?.(time)?.value??0)+(wardUntil>time?ward:0);
        if(player.hp-Math.max(0,damage-shield)<=player.maxHp*.35){
          advancedWardReady=time+30000;
          wardUp(player.maxHp*.18*(1+(player.profile.passives?.shieldPower??0)),time,5000);
          skills().respond({cleanse:'all'},time,at,'priest');
          skills().priestRecover(at,time,.15);
          show('seraphWard',at,at,time,'神蹟復甦・熾天使守護');
        }
      }
      if(role()==='archer'&&rank(7)&&player.hp>0&&damage>0&&time>=advancedWardReady){
        const shield=(skills().shieldAt?.(time)?.value??0)+(wardUntil>time?ward:0);
        if(player.hp-Math.max(0,damage-shield)<=player.maxHp*.35){
          advancedWardReady=time+30000;
          wardUp(player.maxHp*.16,time,5000);
          skills().respond({cleanse:'all'},time,at,'archer');
          skills().projectionRetreat(at,mob?pointAt(mob,time):null,time,2.5);
          show('projectionPetals',at,at,time,'英靈守護・熾天結界');
        }
      }
      if(role()==='alchemist'&&rank(7)&&player.hp>0&&damage>0&&time>=advancedWardReady){
        const absorbed=(skills().shieldAt?.(time)?.value??0)+(wardUntil>time?ward:0);
        if(player.hp-Math.max(0,damage-absorbed)<=player.maxHp*.35){
          advancedWardReady=time+30000;
          wardUp(player.maxHp*.18,time,5000);
          skills().respond({cleanse:'all'},time,at,'alchemist');
          skills().recoverTomeHealth(at,time,player.maxHp*.10,{fixed:true});
          show('transmute',at,at,time,'賢者之石的奇蹟');
        }
      }
      const martial=role()==='greatsword'||role()==='berserker';
      const afterShield=role()==='berserker'?Math.max(0,damage-(skills().shieldAt?.(time)?.value??0)):damage;
      if(role()==='jester'&&rank(7)&&player.hp>0&&damage>0&&player.hp-afterShield<=player.maxHp*.35&&time>=advancedWardReady){
        advancedWardReady=time+30000;
        skills().jesterWard(at,time);
      }
      if(martial&&mob&&rank(7)&&player.hp>0&&damage>0&&player.hp-afterShield<=player.maxHp*.35&&time>=advancedWardReady){
        advancedWardReady=time+30000;
        skills().showMartialResolve(at,time,role()==='berserker'?.16:rankScale(rank(7),.20,.30));
      }
      if(!['knight','greatsword','berserker','jester','mage','ninja','alchemist','archer','priest'].includes(role())&&rank(7)&&player.hp<=player.maxHp*.35&&time>=advancedWardReady){
        advancedWardReady=time+30000;
        const fraction=rankScale(rank(7),.08,.16);
        if(role()==='samurai'){
          skills().samuraiWard(at,time,fraction);
          show('inferno',at,at,time,'修羅護體');
        }else{
          wardUp(player.maxHp*fraction,time,5000);
          if(['priest','taoist'].includes(role()))skills().priestWard(at,time,0);
          show(role()==='priest'?'holy':'wind',at,at,time,'護身');
        }
      }
      if(physical&&role()==='knight'&&hasShield()&&rank()&&random()<.22){
        onBlock?.();
        lastStand(time,at);
        show('holy',at,at,time,'聖盾格擋');
        area(at,player.profile.power*rankScale(rank(),.30,.55),time+50,'holy',{scaled:false},null,2.65);
        skills().recoverTomeHealth(at,time,Math.round(player.maxHp*rankScale(rank(),.025,.05)));
        return 0;
      }
    }
    if(!guardedPreview&&damage>0)lastStand(time,at,damage);
    const prevention=wardUntil>time?Math.min(damage,guardedPreview?ward:Math.floor(ward)):0;
    if(!guardedPreview)ward-=prevention;
    return Math.max(0,damage-prevention);
  }


  function support(skill,hero,_allies,time,permit){
    if(role()!=='priest')return;
    const vow=rank()&&(skill.category==='support'||skill.heal||skill.renew);
    const awakened=form(time);
    if(!vow&&!awakened)return;
    show('seraphPulse',hero,hero,time);
    const power=player.profile.spellPower??player.profile.power;
    const amount=power*((vow?.30:0)+(awakened?.22:0));
    for(const mob of neighbors(hero,time,4.5,null)){
      if(permit&&!permit(mob))continue;
      schedule(mob,amount*(isUnholyMonster(mob)?1.30:1),time+150,hero,'seraphPulse',
        {magic:true,scaled:false,radius:4.5,skillId:vow?'priest-pas-1':undefined});
    }
  }

  return {
    form,offense,beforeHit,onHit,incoming,support,stealth,lastStand,deadline,
    gainRage:(amount,time)=>gauge.gain(amount,time),
    castResolved(hero,time){
      if(role()==='ninja'&&rank(2))skills().ninjaFlow(time);
      if(role()!=='greatsword'||!rank(2))return;
      const runtime=skills();
      runtime.restoreTomeMana(hero,time,Math.ceil(runtime.maxMp*rankScale(rank(2),.020,.035)));
      crystalChargeUntil=time+6000;
    },
    dodge(time,hero){
      if(role()==='ninja'&&rank(3)&&hero){
        skills().restoreTomeMana(hero,time,skills().maxMp*.025);
        skills().shortenAttacks('ninja',time,600);
      }
      if(role()==='archer'&&rank(6))skills().shortenAttacks('archer',time,600);
      if(role()==='samurai'&&rank(4))skills().shortenSamuraiAttacks(time,500);
      if(role()==='jester'&&rank(4)&&hero){
        skills().restoreTomeMana(hero,time,skills().maxMp*.03);
        skills().shortenAttacks('jester',time,500);
      }
    },
    targetCritical:mob=>role()==='jester'&&rank(6)&&mob.hp<mob.attrs.hp*.35?.30:0,
    rangedCritical:(origin,target)=>role()==='archer'&&rank()>0&&gap(origin,target)>5,
    bossPoise(mob,effect){
      if(role()==='jester'&&rank(2)&&direct(effect))return .20;
      if(mob.rank!=='boss')return 0;
      if(role()==='archer'&&rank(3)&&(direct(effect)||effect.skillId==='archer-pas-3'))return .20;
      if(role()==='greatsword'&&rank()&&(direct(effect)||effect.proc&&!effect.magic))return .30;
      if(role()==='berserker'&&rank(2)&&(direct(effect)||effect.skillId==='berserker-pas-2'))return .25;
      return 0;
    },
    spellTargetCritical:(mob,time)=>role()==='mage'&&rank(3)&&['root','slow','exposed'].some(type=>skills().status(mob,type,time)) ? .15:0,
    element:skill=>Object.hasOwn(skill,'element')?skill.element:elements[skill.icon]??(/blizzard|frost/.test(skill.style)?'冰':/thunder|bolt/.test(skill.style)?'雷':/ember|meteor|flame/.test(skill.style)?'火':null),
    evasion:time=>form(time)?.evasion??0,
    dotBonus(mob,time,condition){
      if(role()==='alchemist'&&rank(2)&&['poison','burn','bleed'].includes(condition))return 1.18;
      if(role()==='ninja'&&rank(5)&&['poison','burn'].includes(condition))return 1.20;
      if(role()==='berserker'&&rank(3)&&['bleed','burn'].includes(condition))return 1.18;
      const level=rank();
      if(role()!=='hexer'||!level)return 1;
      return 1+skills().supportMarks(mob,time).filter(([type])=>flammable.has(type)).length*.12;
    },
    death(mob,at,time,hero){
      if(['berserker','jester'].includes(role())&&rank(6)&&hero&&player.hp&&!mob.trainingDummy&&!mob.localRival){
        skills().recoverTomeHealth(hero,time,player.maxHp*.03,{fixed:true});
        gauge.gain(role()==='jester'?8:6,time);
      }
      if(role()!=='hexer'||!rank()||!hero)return;
      const curses=skills().supportMarks(mob,time).filter(([type])=>flammable.has(type));
      if(!curses.length)return;
      show('miasma',at,at,time,'蠱咒蔓延');
      area(at,player.profile.spellPower*rankScale(rank(),.48,.72),time+125,'miasma',{
        scaled:false,onHit:target=>skills().spreadTalentStatus(target,curses,time+125),
      },mob,2.9);
    },
    advance(time,hero){
      if(!player.hp){pending.length=0;crystalChargeUntil=0;return;}
      if(form(time)?.style==='charge'&&previousPoint&&gap(previousPoint,hero)>.16){
        for(const mob of neighbors(hero,time,1.4,null).slice(0,3)){
          if(time<(rammed.get(mob)??0))continue;
          rammed.set(mob,time+1100);
          schedule(mob,player.profile.power*.55,time+15,hero,'charge',{magic:false,scaled:false,
            onHit:target=>skills().knockbackTalent(target,hero,time,1.15)});
        }
      }
      previousPoint={x:hero.x,y:hero.y};
      for(let i=0;i<pending.length;){
        const effect=pending[i];
        if(effect.time>time){i++;continue;}
        pending.splice(i,1);
        if(!canHit(effect.mob,time,effect.origin)||gap(effect.origin,pointAt(effect.mob,time))>effect.radius)continue;
        hit(effect.mob,effect.amount,time,rageForms[role()].color,{origin:effect.origin,proc:true,scaled:effect.scaled,
          magic:effect.magic,critical:effect.critical,skillId:effect.skillId,inheritedDamageScale:effect.inheritedDamageScale});
        if(effect.mob.hp)effect.onHit?.(effect.mob);
      }
    },
    addWard:wardUp,
    wardAt:time=>wardUntil>time?Math.floor(ward):0,
    clear(){pending.length=0;ward=wardUntil=windUntil=advancedCritReady=advancedWardReady=advancedSkillReady=plagueReady=deadlineUntil=0;lastElement=null;previousPoint=null;stealthUsed=-1;comboTarget=null;comboStacks=0;comboAt=-Infinity;},
  };
}
