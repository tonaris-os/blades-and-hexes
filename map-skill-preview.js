import { meleeCastPose } from './map-hero-cast-motion.js';
import { basicChainLength,demoStrikeRange } from './map-action-timeline-runner.js';
import { alchemistActionPose, archerActionPose, archerVolleyFrame, heroHeadingOf, heroActionFrame,heroMotionFrame, paintHero } from './map-hero-art.js';
import { paintTaoistJiangshi } from './map-taoist-jiangshi-art.js';
import { paintKuman } from './map-kuman-thong-art.js';
import { setLowPowerEffects } from './map-vfx-drawing.js';
import { createHeroSkills } from './map-hero-skill-combat.js';
import { paintKnightFieldEffects,paintSkillEffects } from './map-skill-fx.js';
import { conditions, skillCosts, skillConditions } from './map-skill-conditions.js';
import { skillsFor,taoistSummon } from './map-hero-skills.js';
import { attackAfflictions, counterFor } from './map-hero-afflictions.js';
import { paintProtection, paintSupportGround, paintSupportEffects, paintSupportMarks, paintSupportPet, paintSpiritFamiliar, summonArtKind } from './map-support-fx.js';
import { paintPhysicalGround, paintPhysicalHits, strikeContact } from './map-strike-effects.js';
import { HitFeedback } from './map-hit-feedback.js';
import { fallbackImpact, VFXManager } from './map-vfx-manager.js';
import { ProceduralActionAnimator } from './map-procedural-action-animator.js';
import { basicDamage,buildBasicStrike } from './map-basic-strike.js';
import { createHeroProgression } from './map-hero-progression.js';

function paintTrialDummy(ctx,dummy,x,y,hit){
  ctx.fillStyle='#0f1511af';ctx.beginPath();ctx.ellipse(x,y+2,16*dummy.scale,5*dummy.scale,0,0,Math.PI*2);ctx.fill();
  ctx.save();ctx.translate(x+(hit?.x??0),y+(hit?.y??0));ctx.scale(dummy.scale,dummy.scale);
  if(hit?.flash)ctx.filter='brightness(0) invert(1)';
  const oak=ctx.createLinearGradient(-8,0,9,0);
  oak.addColorStop(0,'#4c3025');oak.addColorStop(.38,'#ac8054');oak.addColorStop(1,'#64402c');
  ctx.fillStyle=oak;ctx.fillRect(-7,-44,14,42);ctx.fillRect(-18,-34,36,6);
  ctx.fillStyle='#49342a';ctx.fillRect(-10,-6,20,5);
  ctx.fillStyle='#bc9b6b';ctx.fillRect(-6,-43,2,36);
  ctx.fillStyle='#633c32';ctx.beginPath();ctx.arc(0,-28,10,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle=dummy.scale===1?'#e5cf9a':'#ad9465';ctx.lineWidth=1.5;
  for(const r of [9,5]){ctx.beginPath();ctx.arc(0,-28,r,0,Math.PI*2);ctx.stroke();}
  ctx.restore();
  if(dummy.hp===dummy.maxHp)return;
  const width=28*dummy.scale;
  ctx.fillStyle='#24150e';ctx.fillRect(x-width/2,y-49*dummy.scale,width,3);
  ctx.fillStyle='#d59d55';ctx.fillRect(x-width/2,y-49*dummy.scale,width*dummy.hp/dummy.maxHp,3);
}

export function mountSkillPreview(panel,{manual=false,drawFloor,impactMode=()=> 'full',lowPower=()=>false}={}) {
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
    canvas.setAttribute('aria-label','試招舞台：中央主木樁與三隻陪練木樁');
    const hero={x:0,y:0};
    const distance=demoStrikeRange(role,skill);
    const dummies=[[0,0],[0,-.95],[1.08,.07],[.06,1.16]].map(([dx,dy],index)=>({
      x:distance*.64+dx,y:distance*.77+dy,name:index?'陪練木樁 '+index:'主木樁',
      scale:index?.73:1,hp:1500,maxHp:1500,rank:'normal',attrs:{armor:16},family:'wisp',trainingDummy:true,
      impactMaterial:'flesh',recoverAt:0,
    }));
    const [monster]=dummies;
    const player={hp:150,maxHp:280,level:24,profile:{maxMp:320,power:75,spellPower:80,armor:50,magicArmor:40,manaRegen:8,support:1}};
    const impacts=[], healing=[], visibleHits=[], seenConditions=new Set(),hitDummies=new Set();
    const feedback=new HitFeedback({impactMode:impactMode()}), vfx=new VFXManager(), animator=new ProceduralActionAnimator();
    const skills=skillsFor(role);
    const isBasic=Boolean(skill.basic), markDemo=skill.id==='hexer-cast-4';
    const prerequisite=markDemo?skills.find(item=>item.id==='hexer-cast-1'):skills.find(item=>item.summon);
    const loadout=prerequisite?[skill,prerequisite]:[skill];
    function recordHit(target,damage,time,color,meta={}){
      target.hp=Math.max(1,target.hp-damage);
      target.recoverAt=time+800;
      hitDummies.add(target);
      const presentation=strikeContact(meta.strikeType,meta);
      const impact={x:target.x,y:target.y,height:27*target.scale,family:'sentinel',time,damage,amount:damage,
        color,role:role.id,confirmed:true,...meta,presentation};
      impacts.push(impact);visibleHits.push(impact);feedback.hit(target,impact);
    }
    const engine=createHeroSkills({
      player,roleAt:()=>role,selectedAt:()=>monster,unitsAt:()=>dummies,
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
      if(role.id==='taoist'){
        engine.update(-taoistSummon.summonInterval,hero);
        engine.update(0,hero);
      }else engine.cast(1,hero,0);
      for(let time=0;time<begin;time+=16)engine.update(time,hero);
      // Keep the summoned template in the preview, and start the chosen spell with a clean visual timeline.
      engine.visuals.length=0;
      engine.supportEffects.length=0;
      impacts.length=0;visibleHits.length=0;hitDummies.clear();
      for(const dummy of dummies){dummy.hp=dummy.maxHp;dummy.recoverAt=0;}
      for(const pet of engine.summons)pet.ready=begin+4200;
    }
    const counter=counterFor(skill);
    const trialType={all:counter?.emergency?'dirge':'breath',wounds:'pool',mobility:'frostBreath'}[counter?.cleanse];
    if(trialType)for(const effect of attackAfflictions(trialType))engine.afflict(effect,begin-16,hero,40);
    engine.update(begin,hero);
    if(skill.guardianBurst)for(let i=0;i<5;i++)engine.knightContact(hero,monster,begin-20+i*4,false);
    const cast=isBasic?{spec:skill}:engine.cast(0,hero,begin);
    if(cast.error){progress.textContent=cast.error;return;}
    const responseAt=skill.buff?.type==='guard'||skill.lifeShield?begin+cast.spec.windup+520:Infinity;
    const challenge={control:'quake',ward:'frostBreath',mobility:'frostBreath',steadfast:'quake',ironBody:'dirge'}[counter?.ward];
    const challengeAt=challenge?begin+cast.spec.windup+640:Infinity;
    const dotSpan=Math.max(0,...skillConditions(cast.spec).filter(entry=>entry.factor).map(entry=>entry.duration));
    const basicProfile=isBasic?createHeroProgression().profile(role):null;
    const strikes=isBasic?Array.from({length:basicChainLength(role.id)},(_,side)=>
      buildBasicStrike(role,basicProfile,hero,monster,begin+side*760,0,side)):[];
    const contacts=strikes.flatMap(strike=>strike.followHit?
      [{strike,at:strike.hitAt,weight:strike.automail?.5:.39},{strike,at:strike.followHit,weight:strike.automail?.5:.61,follow:true}]:[{strike,at:strike.hitAt,weight:1}]);
    const duration=isBasic?strikes.at(-1).ends-begin+850:Math.min(8000,Math.max(1450,engine.visuals.at(-1).ends-begin+900,
      dotSpan?dotSpan+cast.spec.windup+850:0,skillCosts(skill).length?(cast.spec.hits??1)*(engine.motion?.hitInterval??112)+cast.spec.windup+1800:0));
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
        for(const dummy of dummies)if(dummy.recoverAt&&time>=dummy.recoverAt){dummy.hp=dummy.maxHp;dummy.recoverAt=0;}
        const move=engine.takeMove(time);
        if(move){
          if(move.mode==='run'||move.mode==='projectionBackstep')travel={from:{...hero},to:move,at:time,duration:move.duration??Math.max(115,Math.hypot(move.x-hero.x,move.y-hero.y)*(move.mode==='projectionBackstep'?85:50))};
          else Object.assign(hero,{x:move.x,y:move.y});
        }
        const contact=contacts[nextBasic];
        if(contact&&time>=contact.at){
          const due=contact.strike;
          nextBasic++;
          const {loss,critical,magic}=basicDamage(basicProfile,monster.attrs.armor,{physical:due.automail,random:()=>due.side===1?.03:.9});
          recordHit(monster,Math.max(1,Math.round(loss*contact.weight)),time,critical?'#fff2a2':role.color,{critical,magic,origin:hero,
            strikeType:contact.follow&&!due.automail?'blade':due.strikeType,index:due.automail?Number(Boolean(contact.follow)):undefined,total:due.hits,basicCombo:due.side,role:role.id,actionStart:due.time,actor:!due.flight,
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
          engine.knightContact(hero,monster,time,prevented>0);
          showedGuard=prevented>0||engine.absorbKnightShield(40,time)<40;
        }
      }
      if(time>=begin+duration)for(const dummy of dummies){dummy.hp=dummy.maxHp;dummy.recoverAt=0;}
      shake=feedback.camera(time,reduced.matches);
      const auras=engine.supportState(time);
      const subjects=dummies.map(dummy=>({x:dummy.x,y:dummy.y,unit:dummy,height:45*dummy.scale,entries:engine.supportMarks(dummy,time)}));
      const self=engine.selfCondition(time);
      for(const subject of subjects)for(const [type] of subject.entries)seenConditions.add(conditions[type].name);
      if(self)seenConditions.add('自身'+conditions[self.type].name);
      const petBoon=auras.find(entry=>entry.type==='summonPower');
      const current=engine.afflictions.active(time);
      if(current.length)subjects.push({...hero,unit:player,height:52,entries:current});
      const strike=strikes.findLast(item=>item.time<=time);
      const secondaryImpacts=impacts.filter(fallbackImpact);
      vfx.sync(engine.visuals,visibleHits,engine.supportEffects,time,strike);
      if(!reduced.matches)vfx.emitAfterimages(engine.motion??strike,time,{role,facing:direction});
      const lite=lowPower();
      setLowPowerEffects(ctx,lite);
      renderFloor();
      vfx.collectLights(engine.visuals,strike,project,time,canvas);
      vfx.paintLights(ctx);
      feedback.paintImpactGround(ctx,project,time,canvas);
      vfx.paintGround(ctx,engine.visuals,engine.supportEffects,subjects,project,time,reduced.matches);
      vfx.paintBasicGround(ctx,strike,project,time);
      if(!reduced.matches)vfx.paintAfterimages(ctx,project,time,paintHero);
      paintSupportGround(ctx,engine.supportEffects,auras,project,hero,time);
      paintPhysicalGround(ctx,secondaryImpacts,project,time,()=> 'stone');
      const drawDummy=dummy=>paintTrialDummy(ctx,dummy,...project(dummy.x,dummy.y),feedback.pose(dummy,time,reduced.matches));
      const byDepth=dummies.slice().sort((a,b)=>(a.y-a.x)-(b.y-b.x));
      const heroDepth=hero.y-hero.x;
      for(const dummy of byDepth)if(dummy.y-dummy.x<heroDepth)drawDummy(dummy);
      const motion=engine.motion;
      const poseTime=feedback.actorTime(time,motion?.time??strike?.time,reduced.matches);
      for(const pet of engine.summons){
        const [x,y]=project(pet.x,pet.y);
        const kind=summonArtKind(pet), settings={lowPower:lite,reduced:reduced.matches};
        if(pet.bonded)paintTaoistJiangshi(ctx,pet,x,y,time,{boon:petBoon,project,scale:.94,...settings});
        else if(kind==='kuman')paintKuman(ctx,pet,x,y,time,settings);
        else if(kind==='imp'||kind==='familiar')paintSpiritFamiliar(ctx,pet,x,y,time,kind,settings);
        else{
          paintHero(ctx,jungle,x,y,{facing:direction,marker:false,scale:.69,emerge:Math.min(1,(time-pet.born)/610)});
          paintSupportPet(ctx,x,y,petBoon,time);
        }
      }
      const action=motion&&time<motion.lock?'skill':strike&&time<strike.ends?'attack':'idle';
      let pose=action==='attack'?animator.sampleBasic(poseTime,strike,project,reduced.matches):
        animator.sample(poseTime,action==='skill'?motion:null,project,action==='idle'&&auras.some(e=>e.style==='dome'),reduced.matches);
      const opacity=auras.some(entry=>entry.type==='ninjaStealth')?.66:1;
      const active=action==='skill'?motion:action==='attack'?strike:null;
      const crystalPose=meleeCastPose(action==='skill'?motion:null,poseTime);
      if(crystalPose?.lift&&!reduced.matches)pose={...pose,offsetY:(pose.offsetY??0)-crystalPose.lift};
      const spriteFrame=active?heroMotionFrame(action,poseTime-active.time,(active.lock??active.ends)-active.time):0;
      paintHero(ctx,role,...project(hero.x,hero.y),{facing:heroHeadingOf(monster.x-hero.x,monster.y-hero.y,direction),scale:.94,marker:false,action,pose,frame:spriteFrame,opacity,time,reduced:reduced.matches,bladeBeat:crystalPose?.beat??active?.bladeBeat,castClip:active?.clip,
        alchemistPose:alchemistActionPose(role,action,active,poseTime),
        archerPose:archerActionPose(role,action,active,poseTime,travel?.to.mode==='projectionBackstep'),
        releasePose:crystalPose?.frame??archerVolleyFrame(active,poseTime)??(active?heroActionFrame(poseTime,active.time,active.releaseAt,active.lock??active.ends):undefined)});
      for(const dummy of byDepth)if(dummy.y-dummy.x>=heroDepth)drawDummy(dummy);
      vfx.paintSustained(ctx,auras,...project(hero.x,hero.y),direction,time,{reduced:reduced.matches});
      vfx.paintLights(ctx,true);
      paintSkillEffects(ctx,engine.visuals,project,time,hero,true);
      if(role.id==='knight'){
        const fangActive=motion?.spec.id==='knight-atk-7'&&time<motion.lock;
        paintKnightFieldEffects(ctx,auras,engine.supportEffects,subjects,project,hero,direction,time,reduced.matches,fangActive);
      }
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
        if(hitDummies.size)summary.push('命中木樁 '+hitDummies.size+'／4');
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
