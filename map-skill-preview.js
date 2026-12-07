import { basicChainLength,demoStrikeRange } from './map-action-timeline-runner.js';
import { heroHeadingOf, heroMotionFrame, paintHero } from './map-hero-art.js';
import { createHeroSkills } from './map-hero-skill-combat.js';
import { paintSkillEffects } from './map-skill-fx.js';
import { conditions, skillBacklash, skillConditions } from './map-skill-conditions.js';
import { skillsFor } from './map-hero-skills.js';
import { attackAfflictions, counterFor } from './map-hero-afflictions.js';
import { paintProtection, paintSupportGround, paintSupportEffects, paintSupportMarks, paintSupportPet } from './map-support-fx.js';
import { paintPhysicalGround, paintPhysicalHits, strikeContact } from './map-strike-effects.js';
import { HitFeedback } from './map-hit-feedback.js';
import { fallbackImpact, VFXManager } from './map-vfx-manager.js';
import { ProceduralActionAnimator } from './map-procedural-action-animator.js';
import { basicDamage,buildBasicStrike } from './map-basic-strike.js';
import { createHeroProgression } from './map-hero-progression.js';

export function mountSkillPreview(panel,{manual=false,drawFloor,impactMode=()=> 'full'}={}) {
  const canvas=panel.querySelector('canvas'), ctx=canvas.getContext('2d');
  const label=panel.querySelector('h3'), progress=panel.querySelector('[role="status"]');
  const replay=panel.querySelector('[data-replay-skill]'), close=panel.querySelector('[data-close-skill-preview]');
  const jungle={id:'jiangshi'};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let chosen, frame=0, drawAt;

  function renderFloor(){
    if(drawFloor){drawFloor(ctx,canvas);return;}
    const gradient=ctx.createLinearGradient(0,0,0,canvas.height);
    gradient.addColorStop(0,'#162322');gradient.addColorStop(.72,'#243229');gradient.addColorStop(1,'#101916');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.strokeStyle='#5e6e5b38';ctx.lineWidth=1;
    for(let i=-10;i<12;i++){
      const x=100+i*30;
      ctx.beginPath();ctx.moveTo(x-180,198);ctx.lineTo(x+170,71);ctx.stroke();
      ctx.beginPath();ctx.moveTo(x+180,198);ctx.lineTo(x-170,71);ctx.stroke();
    }
  }

  function stop() {
    cancelAnimationFrame(frame);
    drawAt=null;panel.hidden=true;
  }
  close.addEventListener('click',stop);
  replay.addEventListener('click',()=>{if(chosen)show(...chosen);});

  function showBasic(role){return show(role,{basic:true,name:role.attack,range:role.range,mp:0},1);}

  function show(role,skill,rank){
    if(!skill)return;
    chosen=[role,skill,rank];cancelAnimationFrame(frame);
    panel.hidden=false;
    label.textContent=skill.name;progress.textContent='';
    const hero={x:0,y:0};
    const distance=demoStrikeRange(role,skill);
    const monster={x:distance*.64,y:distance*.77,name:'木樁',hp:100000,rank:'normal',attrs:{armor:16},family:'wisp',trainingDummy:true};
    const player={hp:150,maxHp:280,level:24,profile:{maxMp:320,power:75,spellPower:80,manaRegen:8,support:1}};
    const impacts=[], healing=[], visibleHits=[], seenConditions=new Set();
    const feedback=new HitFeedback({impactMode:impactMode()}), vfx=new VFXManager(), animator=new ProceduralActionAnimator();
    const skills=skillsFor(role);
    const isBasic=Boolean(skill.basic), markDemo=skill.id==='hexer-cast-4';
    const prerequisite=markDemo?skills.find(item=>item.id==='hexer-cast-1'):skills.find(item=>item.summon);
    const loadout=prerequisite?[skill,prerequisite]:[skill];
    function recordHit(target,damage,time,color,meta={}){
      target.hp-=damage;
      const presentation=strikeContact(meta.strikeType,meta);
      const impact={x:target.x,y:target.y,height:27,family:'sentinel',time,damage,amount:damage,
        color,role:role.id,confirmed:true,...meta,presentation};
      impacts.push(impact);visibleHits.push(impact);feedback.hit(target,impact);
    }
    const engine=createHeroSkills({
      player,roleAt:()=>role,selectedAt:()=>monster,unitsAt:()=>[monster],
      loadoutAt:()=>loadout,rankAt:id=>id===skill.id?rank:1,initialMp:skill.mana?115:320,
      positionAt:mob=>mob,safe:()=>false,clear:()=>true,
      hurt:recordHit,
      notify(point,time,text,color){healing.push({time,text});visibleHits.push({...point,time,amount:text,color});},
      onHeavy:(target,time,actionStart)=>feedback.promote(target,time,actionStart),
      onRelease:(effect,time)=>feedback.cast(effect,time),
    });
    const begin=2200;
    const seeded=skill.requiresSummon||skill.consume||markDemo;
    if(seeded){
      engine.cast(1,hero,0);
      for(let time=0;time<begin;time+=16)engine.update(time,hero);
      // Keep the summoned template in the preview, and start the chosen spell with a clean visual timeline.
      engine.visuals.length=0;
      engine.supportEffects.length=0;
      impacts.length=0;visibleHits.length=0;
      for(const pet of engine.summons)pet.ready=begin+4200;
    }
    const counter=counterFor(skill);
    const trialType={all:counter?.emergency?'dirge':'breath',wounds:'pool',mobility:'frostBreath'}[counter?.cleanse];
    if(trialType)for(const effect of attackAfflictions(trialType))engine.afflict(effect,begin-16,hero,40);
    engine.update(begin,hero);
    const cast=isBasic?{spec:skill}:engine.cast(0,hero,begin);
    if(cast.error){progress.textContent=cast.error;return;}
    const responseAt=skill.buff?.type==='guard'?begin+cast.spec.windup+520:Infinity;
    const challengeAt=counter?.ward?begin+cast.spec.windup+640:Infinity;
    const challenge={control:'quake',ward:'frostBreath',mobility:'frostBreath'}[counter?.ward];
    const dotSpan=Math.max(0,...skillConditions(cast.spec).filter(entry=>entry.factor).map(entry=>entry.duration));
    const basicProfile=isBasic?createHeroProgression().profile(role):null;
    const strikes=isBasic?Array.from({length:basicChainLength(role.id)},(_,side)=>
      buildBasicStrike(role,basicProfile,hero,monster,begin+side*760,0,side)):[];
    const contacts=strikes.flatMap(strike=>strike.followHit?
      [{strike,at:strike.hitAt,weight:.39},{strike,at:strike.followHit,weight:.61,follow:true}]:[{strike,at:strike.hitAt,weight:1}]);
    const duration=isBasic?strikes.at(-1).ends-begin+390:Math.min(8000,Math.max(1450,engine.visuals.at(-1).ends-begin+560,
      dotSpan?dotSpan+cast.spec.windup+850:0,skillBacklash(skill)?(cast.spec.hits??1)*(engine.motion?.hitInterval??112)+cast.spec.windup+1800:0));
    let shake={x:0,y:0};
    const project=(x,y)=>[94+(x+y)*32+shake.x,147+(y-x)*16+shake.y];
    const direction=heroHeadingOf(monster.x,monster.y), start=performance.now();
    let time=begin, showedGuard=false, challenged=false, protectedOnce=false, nextBasic=0, travel=null;
    function tick(real){
      const next=begin+Math.min(duration,Math.max(0,real-start));
      while(time<next){
        time=Math.min(time+16,next);
        if(travel){
          const t=Math.min(1,(time-travel.at)/travel.duration);
          hero.x=travel.from.x+(travel.to.x-travel.from.x)*t;
          hero.y=travel.from.y+(travel.to.y-travel.from.y)*t;
          if(t===1)travel=null;
        }
        engine.update(time,hero);
        const move=engine.takeMove(time);
        if(move){
          if(move.mode==='run')travel={from:{...hero},to:move,at:time,duration:Math.max(115,Math.hypot(move.x-hero.x,move.y-hero.y)*50)};
          else Object.assign(hero,{x:move.x,y:move.y});
        }
        const contact=contacts[nextBasic];
        if(contact&&time>=contact.at){
          const due=contact.strike;
          nextBasic++;
          const {loss,critical,magic}=basicDamage(basicProfile,monster.attrs.armor,{random:()=>due.side===1?.03:.9});
          recordHit(monster,Math.max(1,Math.round(loss*contact.weight)),time,critical?'#fff2a2':role.color,{critical,magic,origin:hero,
            strikeType:contact.follow?'blade':due.strikeType,basicCombo:due.side,role:role.id,actionStart:due.time,actor:!due.flight,
            heavy:role.id==='samurai'&&due.side===2});
        }
        if(!challenged&&time>=challengeAt){
          challenged=true;
          const effect=attackAfflictions(challenge)[0];
          protectedOnce=engine.afflict(effect,time,hero,40)==='immune';
        }
        if(!showedGuard&&time>=responseAt){
          const prevented=40-Math.round(40*(1-engine.buff('guard',time)));
          engine.guardContact(hero,monster,time,prevented);
          showedGuard=prevented>0;
        }
      }
      shake=feedback.camera(time,reduced.matches);
      const auras=engine.supportState(time);
      const marks=engine.supportMarks(monster,time);
      const self=engine.selfCondition(time);
      for(const [type] of marks)seenConditions.add(conditions[type].name);
      if(self)seenConditions.add('自身過載');
      const petBoon=auras.find(entry=>entry.type==='summonPower');
      const subjects=[{...monster,unit:monster,height:45,entries:marks}];
      const current=engine.afflictions.active(time);
      if(self)current.push([self.type,self]);
      if(current.length)subjects.push({...hero,unit:player,height:52,entries:current});
      const strike=strikes.findLast(item=>item.time<=time);
      const secondaryImpacts=impacts.filter(fallbackImpact);
      vfx.sync(engine.visuals,visibleHits,engine.supportEffects,time,strike);
      if(!reduced.matches)vfx.emitAfterimages(engine.motion??strike,time,{role,facing:direction});
      renderFloor();
      vfx.collectLights(engine.visuals,strike,project,time,canvas);
      vfx.paintLights(ctx);
      feedback.paintImpactGround(ctx,project,time,canvas);
      vfx.paintGround(ctx,engine.visuals,engine.supportEffects,subjects,project,time,reduced.matches);
      vfx.paintBasicGround(ctx,strike,project,time);
      if(!reduced.matches)vfx.paintAfterimages(ctx,project,time,paintHero);
      paintSupportGround(ctx,engine.supportEffects,auras,project,hero,time);
      paintPhysicalGround(ctx,secondaryImpacts,project,time,()=> 'stone');
      const [tx,ty]=project(monster.x,monster.y);
      ctx.fillStyle='#0f1511aa';ctx.beginPath();ctx.ellipse(tx,ty+2,16,5,0,0,Math.PI*2);ctx.fill();
      const hit=feedback.pose(monster,time,reduced.matches);
      ctx.save();ctx.translate(hit?.x??0,hit?.y??0);
      if(hit?.flash)ctx.filter='brightness(0) invert(1)';
      ctx.fillStyle='#8c694a';ctx.fillRect(tx-7,ty-43,14,42);
      ctx.fillStyle='#c39a69';ctx.fillRect(tx-18,ty-35,36,6);
      ctx.strokeStyle='#593b2c';ctx.lineWidth=2;ctx.strokeRect(tx-7,ty-43,14,42);
      ctx.strokeStyle='#e2d5b2';ctx.beginPath();ctx.arc(tx,ty-27,9,0,Math.PI*2);ctx.stroke();
      ctx.strokeStyle='#bd6b51';ctx.beginPath();ctx.arc(tx,ty-27,5,0,Math.PI*2);ctx.stroke();
      ctx.restore();
      const motion=engine.motion;
      const poseTime=feedback.actorTime(time,motion?.time??strike?.time,reduced.matches);
      for(const pet of engine.summons){
        const [x,y]=project(pet.x,pet.y);
        paintHero(ctx,jungle,x,y,{facing:direction,marker:false,scale:.69,emerge:Math.min(1,(time-pet.born)/610)});
        paintSupportPet(ctx,x,y,petBoon,time);
      }
      const action=motion&&time<motion.lock?'skill':strike&&time<strike.ends?'attack':'idle';
      const pose=action==='attack'?animator.sampleBasic(poseTime,strike,project,reduced.matches):
        animator.sample(poseTime,action==='skill'?motion:null,project,action==='idle'&&auras.some(e=>e.style==='dome'),reduced.matches);
      const opacity=auras.some(entry=>entry.id==='ninja-cast-7')?.66:1;
      const active=action==='skill'?motion:action==='attack'?strike:null;
      const spriteFrame=active?heroMotionFrame(action,poseTime-active.time,(active.lock??active.ends)-active.time):0;
      paintHero(ctx,role,...project(hero.x,hero.y),{facing:heroHeadingOf(monster.x-hero.x,monster.y-hero.y,direction),scale:.94,marker:false,action,pose,frame:spriteFrame,opacity});
      vfx.paintSustained(ctx,auras,...project(hero.x,hero.y),direction,time);
      vfx.paintLights(ctx,true);
      paintSkillEffects(ctx,engine.visuals,project,time,hero,true);
      paintPhysicalHits(ctx,secondaryImpacts,project,time,feedback.impactMode);
      feedback.paintImpactAir(ctx,project,time,canvas);
      paintSupportEffects(ctx,engine.supportEffects,auras,project,hero,time,mob=>mob);
      if(engine.afflictions.protectedBy(time).length)paintProtection(ctx,...project(hero.x,hero.y),time);
      vfx.paintAir(ctx,engine.visuals,subjects,project,hero,time,canvas);
      vfx.paintBasic(ctx,strike,project,time,2,hero);
      feedback.paintLightningFlash(ctx,canvas.width,canvas.height,time,reduced.matches);
      for(const subject of subjects)paintSupportMarks(ctx,...project(subject.x,subject.y),subject.height,subject.entries,time,true);
      vfx.paintText(ctx,project,time);
      if(!panel.hidden&&time<begin+duration){if(!manual)frame=requestAnimationFrame(tick);}
      else {
        const recovered=player.hp-150;
        const summary=[];
        const ticks=impacts.filter(impact=>impact.condition).length;
        if(impacts.length>ticks)summary.push('直接命中 '+(impacts.length-ticks)+' 次');
        if(ticks)summary.push('持續傷害 '+ticks+' 次');
        if(seenConditions.size)summary.push([...seenConditions].join('、'));
        if(markDemo)summary.push('已引爆預先施加的骨印');
        if(recovered>0)summary.push('恢復 '+recovered+' 生命');
        if(showedGuard)summary.push('已示範護盾受擊');
        const cleansed=healing.find(entry=>entry.text.startsWith('淨化'));
        if(cleansed)summary.push(cleansed.text);
        if(protectedOnce)summary.push('抵抗再次施加的控制');
        progress.textContent=summary.join(' · ')||'施放完成';
      }
    }
    if(manual)drawAt=elapsed=>tick(start+elapsed);
    else frame=requestAnimationFrame(tick);
  }
  return {show,showBasic,stop,renderAt(elapsed){drawAt?.(elapsed);}};
}
